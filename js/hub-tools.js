/*
 * hub-tools.js - copyright (c) 2026 EAG
 *
 * Runs on top of the hub code that arrives from Supabase. The gallery itself is
 * still built by that code; this file only decorates the cards (cover art, star
 * buttons), and adds sorting, the recent rail, the favourites filter and the
 * keyboard shortcuts. Nothing here talks to the network.
 */

(function () {
    "use strict";

    var TONE_COUNT = 6;
    var SORT_KEY = "eag-hub-sort-v2";
    var ART_KEY = "eag-hub-artwork";
    var RECENT_PREF_KEY = "eag-recent-prefs-v1";
    var LAYOUT_KEY = "eag-layout-v1";
    var started = false;

    function cards(gallery) {
        return Array.prototype.slice.call(gallery.children).filter(function (node) {
            return node.classList && node.classList.contains("game-card");
        });
    }

    function cardInfo(card) {
        var titleElement = card.querySelector(".game-title");
        var title = titleElement ? titleElement.textContent.trim() : "";
        var id = card.dataset.gameId || title;

        return {
            id: id,
            title: title || id || "Game",
            categories: card.dataset.categories || ""
        };
    }

    function toneFor(title) {
        var hash = 0;
        for (var index = 0; index < title.length; index += 1) {
            hash = (hash * 31 + title.charCodeAt(index)) % 9973;
        }
        return hash % TONE_COUNT;
    }

    function initials(title) {
        var words = title
            .replace(/[^A-Za-z0-9 ]+/g, " ")
            .split(/\s+/)
            .filter(Boolean);

        if (!words.length) {
            return "?";
        }
        if (words.length === 1) {
            return words[0].slice(0, 2);
        }
        return words[0].charAt(0) + words[1].charAt(0);
    }

    function timeAgo(timestamp) {
        var elapsed = Math.floor((Date.now() - Number(timestamp)) / 1000);

        if (!isFinite(elapsed) || elapsed < 0) {
            return "";
        }
        if (elapsed < 60) {
            return "now";
        }

        var minutes = Math.floor(elapsed / 60);
        if (minutes < 60) {
            return minutes + "m";
        }

        var hours = Math.floor(minutes / 60);
        if (hours < 24) {
            return hours + "h";
        }

        var days = Math.floor(hours / 24);
        if (days < 7) {
            return days + "d";
        }

        return Math.floor(days / 7) + "w";
    }

    function shortPlaytime(seconds) {
        if (seconds >= 3600) {
            return Math.floor(seconds / 3600) + "h";
        }
        if (seconds >= 60) {
            return Math.floor(seconds / 60) + "m";
        }
        return Math.max(1, Math.floor(seconds)) + "s";
    }

    function longPlaytime(seconds) {
        var hours = Math.floor(seconds / 3600);
        var minutes = Math.floor((seconds % 3600) / 60);

        if (hours) {
            return hours + "h " + minutes + "m";
        }
        if (minutes) {
            return minutes + "m";
        }
        return Math.max(1, Math.floor(seconds)) + "s";
    }

    function firstCategory(value) {
        var first = String(value || "").split(",")[0].trim();
        return first || "game";
    }

    function start() {
        if (started || !window.EagLibrary) {
            return;
        }

        var gallery = document.getElementById("gameGallery");
        var categoryBar = document.getElementById("gameCategories");
        var searchInput = document.getElementById("gameSearch");
        var sortSelect = document.getElementById("gameSort");
        var favoritesToggle = document.getElementById("favoritesOnly");
        var randomButton = document.getElementById("randomGameButton");
        var noGamesMessage = document.getElementById("noGamesMessage");
        var statsLabel = document.getElementById("hubStats");
        var recentRail = document.getElementById("recentRail");
        var recentList = document.getElementById("recentList");
        var clearRecent = document.getElementById("clearRecent");

        if (!gallery) {
            return;
        }

        started = true;

        var settingsButton = document.getElementById("hubSettingsButton");
        var settingsPanel = document.getElementById("hubSettingsPanel");
        var artworkToggle = document.getElementById("artworkToggle");
        var themeGrid = document.getElementById("hubThemeGrid");
        var clearSearch = document.getElementById("clearSearch");
        var spotlight = document.getElementById("spotlight");
        var spotlightArt = document.getElementById("spotlightArt");
        var spotlightCover = document.getElementById("spotlightCover");
        var spotlightInitials = document.getElementById("spotlightInitials");
        var spotlightTitle = document.getElementById("spotlightTitle");
        var spotlightCategory = document.getElementById("spotlightCategory");
        var spotlightPlay = document.getElementById("spotlightPlay");
        var spotlightShuffle = document.getElementById("spotlightShuffle");
        var factGames = document.getElementById("factGames");
        var factSaved = document.getElementById("factSaved");
        var factCategories = document.getElementById("factCategories");
        var spotlightCard = null;
        var recentNav = document.getElementById("recentNav");
        var recentPrev = document.getElementById("recentPrev");
        var recentNext = document.getElementById("recentNext");
        var recentToggle = document.getElementById("recentToggle");
        var recentSizeGroup = document.getElementById("recentSizeGroup");
        var recentLimitGroup = document.getElementById("recentLimitGroup");
        var recentPrefs = readRecentPrefs();
        var continueButton = document.getElementById("continueGame");
        var densityGroup = document.getElementById("densityGroup");
        var spotlightToggle = document.getElementById("spotlightToggle");
        var hubAccentGrid = document.getElementById("hubAccentGrid");
        var hubPatternGroup = document.getElementById("hubPatternGroup");
        var layoutPrefs = readLayoutPrefs();

        // Covers on or off. Off leaves the tiles as a plain index of game names.
        function setArtwork(show, remember) {
            gallery.classList.toggle("is-plain", !show);
            document.documentElement.classList.toggle("hub-plain", !show);

            if (artworkToggle) {
                artworkToggle.checked = show;
            }
            if (!remember) {
                return;
            }

            try {
                window.localStorage.setItem(ART_KEY, show ? "on" : "off");
            } catch (error) {
                // Ignore a blocked storage write.
            }
        }

        function spotlightCoverFor(card) {
            if (!spotlightCover || !spotlightArt) {
                return;
            }

            var image = card.querySelector(".game-art img");
            var src = image ? image.getAttribute("src") : "";

            spotlightArt.classList.remove("has-cover");
            spotlightCover.hidden = !src;

            if (!src) {
                spotlightCover.removeAttribute("src");
                return;
            }

            // Only reload when the cover actually changed.
            if (spotlightCover.getAttribute("src") !== src) {
                spotlightCover.src = src;
            }
            if (spotlightCover.complete && spotlightCover.naturalWidth > 0) {
                spotlightArt.classList.add("has-cover");
            }
        }

        function paintSpotlight(card) {
            if (!spotlight || !card) {
                return;
            }

            var info = cardInfo(card);

            spotlightCard = card;
            spotlight.hidden = !layoutPrefs.spotlight;
            spotlightTitle.textContent = info.title;
            spotlightCategory.textContent = firstCategory(info.categories);
            spotlightInitials.textContent = initials(info.title);
            spotlightArt.dataset.tone = String(toneFor(info.title));
            spotlightPlay.setAttribute("aria-label", "Play " + info.title);
            spotlightCoverFor(card);
        }

        function paintDailySpotlight() {
            var list = cards(gallery);
            if (!list.length) {
                return;
            }

            var today = new Date();
            var seed = today.getFullYear() * 10000 +
                (today.getMonth() + 1) * 100 +
                today.getDate();
            paintSpotlight(list[seed % list.length]);
        }

        function shuffleSpotlight() {
            var list = cards(gallery);
            if (!list.length) {
                return;
            }

            var next = spotlightCard;
            var guard = 0;

            while (next === spotlightCard && guard < 20) {
                next = list[Math.floor(Math.random() * list.length)];
                guard += 1;
            }

            paintSpotlight(next || list[0]);
        }

        if (spotlightPlay) {
            spotlightPlay.addEventListener("click", function () {
                if (spotlightCard) {
                    spotlightCard.click();
                }
            });
        }

        if (spotlightShuffle) {
            spotlightShuffle.addEventListener("click", shuffleSpotlight);
        }

        if (spotlightCover) {
            spotlightCover.addEventListener("load", function () {
                if (spotlightCover.naturalWidth > 0) {
                    spotlightArt.classList.add("has-cover");
                }
            });
            spotlightCover.addEventListener("error", function () {
                spotlightCover.hidden = true;
                spotlightArt.classList.remove("has-cover");
            });
        }

        function renderFavourite(card, isSaved) {
            var star = card.querySelector(".game-fav");
            var info = cardInfo(card);

            card.classList.toggle("is-fav", isSaved);
            if (!star) {
                return;
            }

            star.textContent = isSaved ? "\u2605" : "\u2606";
            star.setAttribute("aria-pressed", isSaved ? "true" : "false");
            star.setAttribute(
                "aria-label",
                (isSaved ? "Remove " : "Save ") + info.title +
                    (isSaved ? " from favourites" : " to favourites")
            );
        }

        /*
         * The hub code served from Supabase may attach a game image to a card.
         * Left alone it renders at its natural size and stretches the tile into a
         * tall column, so fold it into the cover area and let CSS crop it.
         */
        function revealCover(art, image) {
            if (image.parentNode && image.naturalWidth > 0) {
                art.classList.add("has-cover");
            }
        }

        // Keep the monogram and drop the image when a cover fails or has no source.
        function dropCover(art, image) {
            image.remove();
            art.classList.remove("has-cover");
        }

        // The catalog wraps its icon in a holder that also carries "No icon
        // loaded" text. Drop those wrappers once the image has moved out, and
        // stop at anything that still holds card content.
        function dropIconHolder(holder, card) {
            while (holder && holder !== card) {
                if (
                    holder.querySelector(".game-art, .game-overlay, .game-title, .game-fav, img") ||
                    holder.textContent.trim().length > 40
                ) {
                    return;
                }

                var parent = holder.parentElement;
                holder.remove();
                holder = parent;
            }
        }

        function adoptCover(card, art) {
            // Cover images are moved in and carry .game-art-image, so this only
            // ever picks up an image the hub has just attached.
            var image = card.querySelector("img:not(.game-art-image)");

            if (!image) {
                return;
            }

            var holder = image.parentElement;

            if (!(image.getAttribute("src") || "").trim()) {
                image.remove();
                dropIconHolder(holder, card);
                return;
            }

            image.removeAttribute("width");
            image.removeAttribute("height");
            image.classList.add("game-art-image");
            art.insertBefore(image, art.firstChild);
            dropIconHolder(holder, card);

            image.addEventListener("load", function () {
                revealCover(art, image);
            });
            image.addEventListener("error", function () {
                dropCover(art, image);
            });

            // A cached image never fires another load, so decide right away; a
            // broken one would otherwise leave the tile blank.
            if (image.complete) {
                if (image.naturalWidth > 0) {
                    revealCover(art, image);
                } else {
                    dropCover(art, image);
                }
            }
        }

        function decorate(card, shelfIndex) {
            if (card.dataset.decorated === "1") {
                return;
            }

            var info = cardInfo(card);

            var art = document.createElement("div");
            art.className = "game-art";
            art.dataset.tone = String(toneFor(info.title));
            art.setAttribute("aria-hidden", "true");

            var letter = document.createElement("span");
            letter.className = "game-art-letter";
            letter.textContent = initials(info.title);

            var meta = document.createElement("span");
            meta.className = "game-meta";
            meta.textContent = firstCategory(info.categories);

            art.append(letter, meta);

            var playedSeconds = window.EagLibrary.playtime(info.id);
            if (playedSeconds > 0) {
                var played = document.createElement("span");
                played.className = "game-playtime";
                played.textContent = shortPlaytime(playedSeconds);
                played.title = "Played " + longPlaytime(playedSeconds);
                art.appendChild(played);
            }

            var play = document.createElement("span");
            play.className = "game-play";
            play.textContent = "\u25b6";
            art.appendChild(play);

            card.insertBefore(art, card.firstChild);

            adoptCover(card, art);

            var star = document.createElement("button");
            star.type = "button";
            star.className = "game-fav";
            star.textContent = "\u2606";
            star.setAttribute("aria-pressed", "false");
            star.addEventListener("click", function (event) {
                event.preventDefault();
                event.stopPropagation();
                renderFavourite(card, window.EagLibrary.toggleFavourite(info));
                refreshStats();
                applyFilters();
            });

            card.appendChild(star);
            card.dataset.decorated = "1";
            card.dataset.shelf = String(shelfIndex);
            card.tabIndex = 0;
            card.setAttribute("role", "button");
            card.setAttribute("aria-label", "Play " + info.title);
            card.addEventListener("keydown", function (event) {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    card.click();
                }
            });

            renderFavourite(card, window.EagLibrary.isFavourite(info.id));
        }

        function refreshStats() {
            var list = cards(gallery);
            var total = list.length;
            var saved = 0;
            var categories = {};

            list.forEach(function (card) {
                if (window.EagLibrary.isFavourite(card.dataset.gameId)) {
                    saved += 1;
                }

                String(card.dataset.categories || "").split(",").forEach(function (value) {
                    var name = value.trim().toLowerCase();
                    if (name) {
                        categories[name] = true;
                    }
                });
            });

            if (statsLabel) {
                statsLabel.textContent = total + (total === 1 ? " game" : " games") +
                    (saved ? " \u00b7 " + saved + " saved" : "");
            }
            if (factGames) {
                factGames.textContent = String(total);
            }
            if (factSaved) {
                factSaved.textContent = String(saved);
            }
            if (factCategories) {
                factCategories.textContent = String(Object.keys(categories).length);
            }
        }

        function readRecentPrefs() {
            var fallback = { enabled: true, size: "compact", limit: 6 };

            try {
                var raw = window.localStorage.getItem(RECENT_PREF_KEY);
                var value = raw ? JSON.parse(raw) : null;

                if (!value || typeof value !== "object") {
                    return fallback;
                }

                return {
                    enabled: value.enabled !== false,
                    size: value.size === "roomy" ? "roomy" : "compact",
                    limit: value.limit === 4 || value.limit === 8 ? value.limit : 6
                };
            } catch (error) {
                return fallback;
            }
        }

        function saveRecentPrefs() {
            try {
                window.localStorage.setItem(RECENT_PREF_KEY, JSON.stringify(recentPrefs));
            } catch (error) {
                // Ignore a blocked storage write.
            }
        }

        function paintRecentPrefs() {
            if (recentRail) {
                recentRail.classList.toggle("is-compact", recentPrefs.size === "compact");
                recentRail.classList.toggle("is-roomy", recentPrefs.size === "roomy");
            }

            if (recentToggle) {
                recentToggle.checked = recentPrefs.enabled;
            }

            if (recentSizeGroup) {
                Array.prototype.forEach.call(
                    recentSizeGroup.querySelectorAll(".segment"),
                    function (button) {
                        var active = button.dataset.size === recentPrefs.size;
                        button.classList.toggle("is-active", active);
                        button.setAttribute("aria-pressed", active ? "true" : "false");
                    }
                );
            }

            if (recentLimitGroup) {
                Array.prototype.forEach.call(
                    recentLimitGroup.querySelectorAll(".segment"),
                    function (button) {
                        var active = Number(button.dataset.limit) === recentPrefs.limit;
                        button.classList.toggle("is-active", active);
                        button.setAttribute("aria-pressed", active ? "true" : "false");
                    }
                );
            }
        }

        function readLayoutPrefs() {
            var fallback = { density: "cozy", spotlight: true };

            try {
                var raw = window.localStorage.getItem(LAYOUT_KEY);
                var value = raw ? JSON.parse(raw) : null;

                if (!value || typeof value !== "object") {
                    return fallback;
                }

                return {
                    density: value.density === "dense" ? "dense" : "cozy",
                    spotlight: value.spotlight !== false
                };
            } catch (error) {
                return fallback;
            }
        }

        function saveLayoutPrefs() {
            try {
                window.localStorage.setItem(LAYOUT_KEY, JSON.stringify(layoutPrefs));
            } catch (error) {
                // Ignore a blocked storage write.
            }
        }

        function paintLayoutPrefs() {
            document.documentElement.setAttribute("data-density", layoutPrefs.density);

            if (spotlightToggle) {
                spotlightToggle.checked = layoutPrefs.spotlight;
            }

            if (densityGroup) {
                Array.prototype.forEach.call(
                    densityGroup.querySelectorAll(".segment"),
                    function (button) {
                        var active = button.dataset.density === layoutPrefs.density;
                        button.classList.toggle("is-active", active);
                        button.setAttribute("aria-pressed", active ? "true" : "false");
                    }
                );
            }

            if (spotlight) {
                if (!layoutPrefs.spotlight) {
                    spotlight.hidden = true;
                } else if (spotlightCard) {
                    spotlight.hidden = false;
                }
            }
        }

        function updateContinue() {
            if (!continueButton) {
                return;
            }

            var byId = {};
            cards(gallery).forEach(function (card) {
                byId[card.dataset.gameId] = card;
            });

            var entry = null;
            var list = window.EagLibrary.recent();

            for (var index = 0; index < list.length; index += 1) {
                if (byId[list[index].id]) {
                    entry = list[index];
                    break;
                }
            }

            if (!entry) {
                continueButton.hidden = true;
                continueButton.removeAttribute("data-game-id");
                return;
            }

            continueButton.hidden = false;
            continueButton.dataset.gameId = entry.id;
            continueButton.title = "Continue " + entry.title;
        }

        function updateRecentScroll() {
            if (!recentList) {
                return;
            }

            var maxScroll = recentList.scrollWidth - recentList.clientWidth;
            var overflows = maxScroll > 4;

            if (recentNav) {
                recentNav.hidden = !overflows || !recentPrefs.enabled;
            }
            if (recentPrev) {
                recentPrev.disabled = !overflows || recentList.scrollLeft <= 2;
            }
            if (recentNext) {
                recentNext.disabled = !overflows || recentList.scrollLeft >= maxScroll - 2;
            }
        }

        function renderRecent() {
            if (!recentRail || !recentList) {
                return;
            }

            paintRecentPrefs();

            var byId = {};
            cards(gallery).forEach(function (card) {
                byId[card.dataset.gameId] = card;
            });

            var entries = window.EagLibrary.recent()
                .filter(function (entry) {
                    return Boolean(byId[entry.id]);
                })
                .slice(0, recentPrefs.limit);

            recentList.replaceChildren();

            entries.forEach(function (entry) {
                var slot = document.createElement("div");
                slot.className = "recent-slot";

                var button = document.createElement("button");
                button.type = "button";
                button.className = "recent-item";
                button.title = "Play " + entry.title;

                var mark = document.createElement("span");
                mark.className = "recent-mark";
                mark.textContent = initials(entry.title);

                var label = document.createElement("span");
                label.className = "recent-label";
                label.textContent = entry.title;

                button.append(mark, label);

                if (entry.playedAt) {
                    var time = document.createElement("span");
                    time.className = "recent-time";
                    time.textContent = timeAgo(entry.playedAt);
                    time.title = "Last played " + new Date(entry.playedAt).toLocaleString();
                    button.appendChild(time);
                }

                button.addEventListener("click", function () {
                    byId[entry.id].click();
                });

                var remove = document.createElement("button");
                remove.type = "button";
                remove.className = "recent-remove";
                remove.textContent = "\u00d7";
                remove.title = "Remove from recently played";
                remove.setAttribute(
                    "aria-label",
                    "Remove " + entry.title + " from recently played"
                );
                remove.addEventListener("click", function (event) {
                    event.preventDefault();
                    event.stopPropagation();
                    window.EagLibrary.forgetOne(entry.id);
                    renderRecent();
                });

                slot.append(button, remove);
                recentList.appendChild(slot);
            });

            recentRail.hidden = !recentPrefs.enabled || entries.length === 0;
            if (clearRecent) {
                clearRecent.hidden = !recentPrefs.enabled || entries.length === 0;
            }

            updateContinue();
            window.requestAnimationFrame(updateRecentScroll);
        }

        function sortCards() {
            if (!sortSelect) {
                return;
            }

            var mode = sortSelect.value;
            var recentOrder = {};
            var list = cards(gallery);

            window.EagLibrary.recent().forEach(function (entry, index) {
                recentOrder[entry.id] = index;
            });

            list.sort(function (left, right) {
                var leftTitle = cardInfo(left).title.toLowerCase();
                var rightTitle = cardInfo(right).title.toLowerCase();

                if (mode === "az") {
                    return leftTitle.localeCompare(rightTitle);
                }
                if (mode === "za") {
                    return rightTitle.localeCompare(leftTitle);
                }
                if (mode === "played") {
                    var leftPlayed = window.EagLibrary.playtime(left.dataset.gameId);
                    var rightPlayed = window.EagLibrary.playtime(right.dataset.gameId);

                    if (leftPlayed !== rightPlayed) {
                        return rightPlayed - leftPlayed;
                    }
                    return leftTitle.localeCompare(rightTitle);
                }

                if (mode === "recent") {
                    var leftRank = Object.prototype.hasOwnProperty.call(recentOrder, left.dataset.gameId)
                        ? recentOrder[left.dataset.gameId]
                        : Infinity;
                    var rightRank = Object.prototype.hasOwnProperty.call(recentOrder, right.dataset.gameId)
                        ? recentOrder[right.dataset.gameId]
                        : Infinity;

                    if (leftRank !== rightRank) {
                        return leftRank - rightRank;
                    }
                    return leftTitle.localeCompare(rightTitle);
                }

                return Number(left.dataset.shelf || 0) - Number(right.dataset.shelf || 0);
            });

            list.forEach(function (card) {
                gallery.appendChild(card);
            });
        }

        function applyFilters() {
            var onlySaved = favoritesToggle
                ? favoritesToggle.getAttribute("aria-pressed") === "true"
                : false;
            var visible = 0;

            cards(gallery).forEach(function (card) {
                var hiddenBySearch = card.hidden;
                var saved = window.EagLibrary.isFavourite(card.dataset.gameId);
                card.classList.toggle("fg-hide", onlySaved && !saved);

                if (!hiddenBySearch && !card.classList.contains("fg-hide")) {
                    visible += 1;
                }
            });

            if (noGamesMessage) {
                noGamesMessage.hidden = visible > 0;
                noGamesMessage.textContent = onlySaved
                    ? "No saved games here yet \u2014 tap the star on a tile to keep it."
                    : "Nothing matches that search. Try a shorter word or another category.";
            }
        }

        /*
         * The admin panel keeps a sort_order per game. When the catalog JSON
         * carries it, rank the cards by that value so the panel's order wins
         * even if the server handed the catalog back in another order.
         */
        function applyCatalogOrder() {
            var catalog = Array.isArray(window.__EAG_CATALOG__) ? window.__EAG_CATALOG__ : [];
            var hasSortOrder = catalog.some(function (entry) {
                return entry && typeof entry.sort_order === "number";
            });

            if (!hasSortOrder) {
                return;
            }

            var ordered = catalog.slice().sort(function (left, right) {
                var leftOrder = Number(left && left.sort_order);
                var rightOrder = Number(right && right.sort_order);

                if (!isFinite(leftOrder)) {
                    leftOrder = 0;
                }
                if (!isFinite(rightOrder)) {
                    rightOrder = 0;
                }
                if (leftOrder !== rightOrder) {
                    return leftOrder - rightOrder;
                }
                return String(left.title || "").localeCompare(String(right.title || ""));
            });

            var rank = {};
            ordered.forEach(function (entry, index) {
                if (entry && entry.game_id) {
                    rank[entry.game_id] = index;
                }
            });

            cards(gallery).forEach(function (card) {
                if (Object.prototype.hasOwnProperty.call(rank, card.dataset.gameId)) {
                    card.dataset.shelf = String(rank[card.dataset.gameId]);
                }
            });
        }

        try {
            setArtwork(window.localStorage.getItem(ART_KEY) !== "off", false);
        } catch (error) {
            setArtwork(true, false);
        }

        paintLayoutPrefs();
        cards(gallery).forEach(decorate);
        applyCatalogOrder();
        paintDailySpotlight();
        renderRecent();
        refreshStats();

        // Covers can arrive after the card is built; adopt those too.
        var coverTimer = null;
        var coverObserver = new MutationObserver(function () {
            if (coverTimer) {
                return;
            }
            coverTimer = window.setTimeout(function () {
                coverTimer = null;
                cards(gallery).forEach(function (card) {
                    var art = card.querySelector(".game-art");
                    if (art) {
                        adoptCover(card, art);
                    }
                });

                if (spotlightCard) {
                    spotlightCoverFor(spotlightCard);
                }
            }, 60);
        });

        coverObserver.observe(gallery, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ["src"]
        });

        if (sortSelect) {
            try {
                var storedSort = window.localStorage.getItem(SORT_KEY);
                if (storedSort) {
                    sortSelect.value = storedSort;
                }
            } catch (error) {
                // Ignore a blocked storage read.
            }

            sortCards();
            sortSelect.addEventListener("change", function () {
                sortCards();
                try {
                    window.localStorage.setItem(SORT_KEY, sortSelect.value);
                } catch (error) {
                    // Ignore.
                }
            });
        }

        if (favoritesToggle) {
            favoritesToggle.addEventListener("click", function () {
                var active = favoritesToggle.getAttribute("aria-pressed") === "true";
                favoritesToggle.setAttribute("aria-pressed", active ? "false" : "true");
                favoritesToggle.classList.toggle("is-active", !active);
                favoritesToggle.textContent = (active ? "\u2606" : "\u2605") + " Favourites";
                applyFilters();
            });
        }

        if (window.EagTheme) {
            if (themeGrid) {
                window.EagTheme.mount(themeGrid);
            }
            if (hubAccentGrid) {
                window.EagTheme.mountAccents(hubAccentGrid);
            }
            if (hubPatternGroup) {
                window.EagTheme.mountPatterns(hubPatternGroup);
            }
        }

        if (settingsButton && settingsPanel) {
            var setSettingsOpen = function (open) {
                settingsPanel.hidden = !open;
                settingsButton.setAttribute("aria-expanded", open ? "true" : "false");
            };

            setSettingsOpen(false);

            settingsButton.addEventListener("click", function (event) {
                event.stopPropagation();
                setSettingsOpen(settingsPanel.hidden);
            });

            // Clicks inside the panel must not fall through to the close handler.
            settingsPanel.addEventListener("click", function (event) {
                event.stopPropagation();
            });

            document.addEventListener("click", function () {
                if (!settingsPanel.hidden) {
                    setSettingsOpen(false);
                }
            });

            document.addEventListener("keydown", function (event) {
                if (event.key === "Escape" && !settingsPanel.hidden) {
                    setSettingsOpen(false);
                    settingsButton.focus();
                }
            });
        }

        if (artworkToggle) {
            artworkToggle.addEventListener("change", function () {
                setArtwork(artworkToggle.checked, true);
                applyFilters();
            });
        }

        if (continueButton) {
            continueButton.addEventListener("click", function () {
                var id = continueButton.dataset.gameId;
                var target = null;

                if (!id) {
                    return;
                }

                cards(gallery).forEach(function (card) {
                    if (card.dataset.gameId === id) {
                        target = card;
                    }
                });

                if (target) {
                    target.click();
                }
            });
        }

        if (densityGroup) {
            densityGroup.addEventListener("click", function (event) {
                var button = event.target.closest(".segment");
                if (!button) {
                    return;
                }
                layoutPrefs.density = button.dataset.density === "dense" ? "dense" : "cozy";
                saveLayoutPrefs();
                paintLayoutPrefs();
            });
        }

        if (spotlightToggle) {
            spotlightToggle.addEventListener("change", function () {
                layoutPrefs.spotlight = spotlightToggle.checked;
                saveLayoutPrefs();
                paintLayoutPrefs();

                if (layoutPrefs.spotlight && !spotlightCard) {
                    paintDailySpotlight();
                }
            });
        }

        if (recentToggle) {
            recentToggle.addEventListener("change", function () {
                recentPrefs.enabled = recentToggle.checked;
                saveRecentPrefs();
                renderRecent();
            });
        }

        if (recentSizeGroup) {
            recentSizeGroup.addEventListener("click", function (event) {
                var button = event.target.closest(".segment");
                if (!button) {
                    return;
                }
                recentPrefs.size = button.dataset.size === "roomy" ? "roomy" : "compact";
                saveRecentPrefs();
                renderRecent();
            });
        }

        if (recentLimitGroup) {
            recentLimitGroup.addEventListener("click", function (event) {
                var button = event.target.closest(".segment");
                if (!button) {
                    return;
                }
                var limit = Number(button.dataset.limit);
                recentPrefs.limit = limit === 4 || limit === 8 ? limit : 6;
                saveRecentPrefs();
                renderRecent();
            });
        }

        function scrollRecent(direction) {
            if (!recentList) {
                return;
            }

            recentList.scrollBy({ left: direction * 260, behavior: "smooth" });
            // Smooth scrolling reports its final position late; refresh the arrows
            // without relying on a scroll event that may arrive after a frame.
            window.setTimeout(updateRecentScroll, 360);
        }

        if (recentPrev) {
            recentPrev.addEventListener("click", function () {
                scrollRecent(-1);
            });
        }

        if (recentNext) {
            recentNext.addEventListener("click", function () {
                scrollRecent(1);
            });
        }

        if (recentList) {
            recentList.addEventListener("scroll", updateRecentScroll, { passive: true });
            recentList.addEventListener("scrollend", updateRecentScroll);
        }
        window.addEventListener("resize", updateRecentScroll);

        if (clearRecent) {
            clearRecent.addEventListener("click", function () {
                window.EagLibrary.forgetRecent();
                renderRecent();
                sortCards();
            });
        }

        // Remember a game the moment it is opened, before the player page loads.
        gallery.addEventListener("click", function (event) {
            if (event.target.closest(".game-fav")) {
                return;
            }
            var card = event.target.closest(".game-card");
            if (card) {
                var info = cardInfo(card);
                var catalog = Array.isArray(window.__EAG_CATALOG__) ? window.__EAG_CATALOG__ : [];
                var gameUrl = "";

                catalog.forEach(function (entry) {
                    if (entry && entry.game_id === info.id && entry.game_url) {
                        try {
                            gameUrl = new URL(entry.game_url, document.baseURI).href;
                        } catch (error) {
                            gameUrl = String(entry.game_url);
                        }
                    }
                });

                window.EagLibrary.remember({
                    id: info.id,
                    title: info.title,
                    url: gameUrl,
                    category: firstCategory(info.categories)
                });

                try {
                    window.localStorage.setItem("selectedGameCategory", info.categories || "");
                } catch (error) {
                    // Ignore a blocked storage write.
                }

                renderRecent();
            }
        }, true);

        if (categoryBar) {
            categoryBar.addEventListener("click", applyFilters);
        }

        function paintSearchClear() {
            if (clearSearch && searchInput) {
                clearSearch.hidden = searchInput.value === "";
            }
        }

        if (clearSearch && searchInput) {
            clearSearch.addEventListener("click", function () {
                searchInput.value = "";
                searchInput.dispatchEvent(new Event("input", { bubbles: true }));
                searchInput.focus();
                paintSearchClear();
            });
        }

        if (searchInput) {
            searchInput.addEventListener("input", function () {
                applyFilters();
                paintSearchClear();
            });
            paintSearchClear();
        }

        document.addEventListener("keydown", function (event) {
            if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) {
                return;
            }

            var tag = (event.target.tagName || "").toLowerCase();
            var isTyping = tag === "input" || tag === "textarea" ||
                tag === "select" || event.target.isContentEditable;

            if (event.key === "/" && !isTyping) {
                event.preventDefault();
                searchInput.focus();
                searchInput.select();
                return;
            }

            if (event.key === "Escape" && isTyping) {
                searchInput.value = "";
                searchInput.dispatchEvent(new Event("input", { bubbles: true }));
                searchInput.blur();
                return;
            }

            if (isTyping) {
                return;
            }

            if (event.key === "r" || event.key === "R") {
                event.preventDefault();
                if (randomButton) {
                    randomButton.click();
                }
                return;
            }

            if (event.key === "c" || event.key === "C") {
                event.preventDefault();
                if (continueButton && !continueButton.hidden) {
                    continueButton.click();
                }
            }
        });

        applyFilters();

        // games.xhtml sends people back here with ?surprise=1 for a random pick.
        try {
            var params = new URLSearchParams(window.location.search);
            if (params.get("surprise") === "1") {
                params.delete("surprise");
                var cleaned = window.location.pathname +
                    (params.toString() ? "?" + params.toString() : "") +
                    window.location.hash;
                if (window.history && window.history.replaceState) {
                    window.history.replaceState(null, "", cleaned);
                }
                window.setTimeout(function () {
                    if (randomButton) {
                        randomButton.click();
                    }
                }, 350);
            }
        } catch (error) {
            // file:// pages can refuse replaceState; a random pick still works.
        }
    }

    function whenUnlocked(callback) {
        var app = document.getElementById("hubApp");
        if (!app) {
            return;
        }

        if (!app.hasAttribute("hidden")) {
            callback();
            return;
        }

        var observer = new MutationObserver(function () {
            if (!app.hasAttribute("hidden")) {
                observer.disconnect();
                callback();
            }
        });

        observer.observe(app, { attributes: true, attributeFilter: ["hidden"] });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", function () {
            whenUnlocked(start);
        });
    } else {
        whenUnlocked(start);
    }
}());
