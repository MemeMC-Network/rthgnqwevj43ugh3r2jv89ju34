/*
 * library.js - copyright (c) 2026 EAG
 *
 * Small shared store for the things that belong to the player rather than the
 * server: saved favourites, the last games played, and the volume they picked.
 * Everything is plain localStorage JSON so it survives a reload but stays private
 * to the device.
 */

(function () {
    "use strict";

    var FAV_KEY = "eag-favourites";
    var RECENT_KEY = "eag-recent-played";
    var VOLUME_KEY = "eag-volume";
    var PLAYTIME_KEY = "eag-playtime";
    var RECENT_LIMIT = 8;

    function readList(key) {
        try {
            var raw = window.localStorage.getItem(key);
            var value = raw ? JSON.parse(raw) : [];
            return Array.isArray(value) ? value : [];
        } catch (error) {
            return [];
        }
    }

    function writeList(key, list) {
        try {
            window.localStorage.setItem(key, JSON.stringify(list));
        } catch (error) {
            // Storage can be full or blocked; the hub then simply forgets.
        }
    }

    function clean(entry) {
        if (!entry || typeof entry.id !== "string" || !entry.id) {
            return null;
        }
        var cleaned = {
            id: entry.id,
            title: typeof entry.title === "string" && entry.title.trim()
                ? entry.title.trim()
                : entry.id
        };

        if (typeof entry.url === "string" && entry.url) {
            cleaned.url = entry.url;
        }
        if (typeof entry.category === "string" && entry.category) {
            cleaned.category = entry.category;
        }
        if (typeof entry.playedAt === "number" && entry.playedAt > 0) {
            cleaned.playedAt = entry.playedAt;
        }

        return cleaned;
    }

    function normalise(list) {
        return list.map(clean).filter(Boolean);
    }

    function favourites() {
        return normalise(readList(FAV_KEY));
    }

    function isFavourite(id) {
        return favourites().some(function (entry) {
            return entry.id === id;
        });
    }

    function toggleFavourite(game) {
        var entry = clean(game);
        if (!entry) {
            return false;
        }

        var list = favourites();
        var index = -1;

        list.forEach(function (item, itemIndex) {
            if (item.id === entry.id) {
                index = itemIndex;
            }
        });

        if (index === -1) {
            list.unshift(entry);
            writeList(FAV_KEY, list);
            return true;
        }

        list.splice(index, 1);
        writeList(FAV_KEY, list);
        return false;
    }

    function recent() {
        return normalise(readList(RECENT_KEY));
    }

    function remember(game) {
        var entry = clean(game);
        if (!entry) {
            return recent();
        }

        var list = recent().filter(function (item) {
            return item.id !== entry.id;
        });

        entry.playedAt = Date.now();
        list.unshift(entry);
        if (list.length > RECENT_LIMIT) {
            list.length = RECENT_LIMIT;
        }

        writeList(RECENT_KEY, list);
        return list;
    }

    function forgetRecent() {
        writeList(RECENT_KEY, []);
    }

    function forgetOne(id) {
        var list = recent().filter(function (entry) {
            return entry.id !== id;
        });
        writeList(RECENT_KEY, list);
        return list;
    }

    function volume() {
        try {
            var raw = window.localStorage.getItem(VOLUME_KEY);
            if (raw === null) {
                return null;
            }
            var value = Number(raw);
            return isFinite(value) && value >= 0 && value <= 1 ? value : null;
        } catch (error) {
            return null;
        }
    }

    function setVolume(value) {
        var clamped = Math.min(1, Math.max(0, Number(value)));
        if (!isFinite(clamped)) {
            return;
        }
        try {
            window.localStorage.setItem(VOLUME_KEY, String(clamped));
        } catch (error) {
            // Ignore: the slider still works for this session.
        }
    }

    function playTime() {
        try {
            var raw = window.localStorage.getItem(PLAYTIME_KEY);
            var map = raw ? JSON.parse(raw) : {};
            return map && typeof map === "object" ? map : {};
        } catch (error) {
            return {};
        }
    }

    function playtime(id) {
        var value = Number(playTime()[id]);
        return isFinite(value) && value > 0 ? Math.floor(value) : 0;
    }

    function addPlaytime(id, seconds) {
        if (typeof id !== "string" || !id) {
            return;
        }

        var amount = Math.floor(Number(seconds));
        if (!isFinite(amount) || amount <= 0) {
            return;
        }

        var map = playTime();
        map[id] = Math.floor(Number(map[id]) || 0) + amount;

        try {
            window.localStorage.setItem(PLAYTIME_KEY, JSON.stringify(map));
        } catch (error) {
            // Ignore: the timer still runs for this visit.
        }
    }

    window.EagLibrary = {
        favourites: favourites,
        isFavourite: isFavourite,
        toggleFavourite: toggleFavourite,
        recent: recent,
        remember: remember,
        forgetRecent: forgetRecent,
        forgetOne: forgetOne,
        volume: volume,
        setVolume: setVolume,
        playtime: playtime,
        addPlaytime: addPlaytime
    };
}());
