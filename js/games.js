/*
 * games.js - copyright (c) 2026 EAG
 */

document.addEventListener("DOMContentLoaded", async function () {
    // The player page is only usable with a session the server still accepts. The game
    // list itself is never read here: the hub hands over one already-chosen game.
    if (!window.EagSession || !window.EagSession.isConfigured()) {
        window.location.replace("index.xhtml");
        return;
    }

    const sessionIsValid = await window.EagSession.validateSession();
    if (!sessionIsValid) {
        window.EagSession.clearSession();
        window.location.replace("index.xhtml");
        return;
    }

    const library = window.EagLibrary || null;
    const queryGame = new URLSearchParams(window.location.search).get("g");
    const gameId = queryGame || localStorage.getItem("selectedGame") || "";
    const gameTitleText =
        localStorage.getItem("selectedGameTitle") || gameId || "Game Player";
    const iframe = document.getElementById("gameFrame");
    const gameTitle = document.getElementById("currentGameTitle");
    const gameStatus = document.getElementById("gameStatus");
    const reloadButton = document.getElementById("reloadGame");
    const shuffleButton = document.getElementById("shuffleGame");
    const openButton = document.getElementById("openGame");
    const favoriteButton = document.getElementById("favoriteGame");
    const timerLabel = document.getElementById("playTimer");
    const gameUrl = localStorage.getItem("selectedGameUrl");
    const gameCategory = (localStorage.getItem("selectedGameCategory") || "")
        .split(",")[0]
        .trim();

    if (!gameUrl) {
        window.location.replace("index.xhtml");
        return;
    }

    gameTitle.textContent = gameTitleText;
    document.title = gameTitleText + " - EAG";

    /* ---------------------------------------------------------------- */
    /* Theme                                                             */
    /* ---------------------------------------------------------------- */

    if (window.EagTheme) {
        const themeGrid = document.getElementById("playerThemeGrid");
        const accentGrid = document.getElementById("playerAccentGrid");
        const patternGroup = document.getElementById("playerPatternGroup");

        if (themeGrid) {
            window.EagTheme.mount(themeGrid);
        }
        if (accentGrid) {
            window.EagTheme.mountAccents(accentGrid);
        }
        if (patternGroup) {
            window.EagTheme.mountPatterns(patternGroup);
        }

        window.EagTheme.wirePopover(
            document.getElementById("playerThemeButton"),
            document.getElementById("playerThemePanel")
        );
    }

    /* ---------------------------------------------------------------- */
    /* Theater mode                                                      */
    /* ---------------------------------------------------------------- */

    const theaterToggle = document.getElementById("theaterToggle");
    const exitTheater = document.getElementById("exitTheater");

    function setTheater(enabled) {
        document.body.classList.toggle("theater-mode", enabled);

        if (theaterToggle) {
            theaterToggle.setAttribute("aria-pressed", enabled ? "true" : "false");
        }
        if (exitTheater) {
            exitTheater.hidden = !enabled;
        }
    }

    if (theaterToggle) {
        theaterToggle.addEventListener("click", function () {
            setTheater(!document.body.classList.contains("theater-mode"));
        });
    }

    if (exitTheater) {
        exitTheater.addEventListener("click", function () {
            setTheater(false);
        });
    }

    /* ---------------------------------------------------------------- */
    /* Game meta                                                         */
    /* ---------------------------------------------------------------- */

    const categoryLabel = document.getElementById("gameCategory");
    const playtimeLabel = document.getElementById("gamePlaytime");

    if (categoryLabel && gameCategory) {
        categoryLabel.textContent = gameCategory;
        categoryLabel.hidden = false;
    }

    /* ---------------------------------------------------------------- */
    /* Favourites                                                        */
    /* ---------------------------------------------------------------- */

    function paintFavorite() {
        if (!favoriteButton) {
            return;
        }

        const saved = library ? library.isFavourite(gameId) : false;
        favoriteButton.textContent = saved ? "\u2605" : "\u2606";
        favoriteButton.setAttribute("aria-pressed", saved ? "true" : "false");
        favoriteButton.setAttribute(
            "aria-label",
            (saved ? "Remove " : "Save ") + gameTitleText +
                (saved ? " from favourites" : " to favourites")
        );
        favoriteButton.title = saved ? "Saved to favourites" : "Save to favourites";
    }

    if (favoriteButton) {
        paintFavorite();
        favoriteButton.addEventListener("click", function () {
            if (!library) {
                return;
            }
            library.toggleFavourite({ id: gameId, title: gameTitleText });
            paintFavorite();
        });
    }

    /* ---------------------------------------------------------------- */
    /* Session timer and total play time                                 */
    /* ---------------------------------------------------------------- */

    let elapsedSeconds = 0;
    let savedPlaytime = library ? library.playtime(gameId) : 0;
    let persistedSeconds = 0;

    function pad(value) {
        return String(value).padStart(2, "0");
    }

    function paintTimer() {
        if (!timerLabel) {
            return;
        }

        const hours = Math.floor(elapsedSeconds / 3600);
        const minutes = Math.floor((elapsedSeconds % 3600) / 60);
        const seconds = elapsedSeconds % 60;

        timerLabel.textContent = hours
            ? `${hours}:${pad(minutes)}:${pad(seconds)}`
            : `${pad(minutes)}:${pad(seconds)}`;
    }

    function formatPlaytime(totalSeconds) {
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);

        if (hours) {
            return `${hours}h ${minutes}m`;
        }
        return `${Math.max(1, minutes)}m`;
    }

    function paintPlaytime() {
        if (!playtimeLabel) {
            return;
        }

        const total = savedPlaytime + elapsedSeconds;
        if (total < 60) {
            playtimeLabel.hidden = true;
            return;
        }

        playtimeLabel.hidden = false;
        playtimeLabel.textContent = formatPlaytime(total) + " played";
    }

    function persistPlaytime() {
        if (!library) {
            return;
        }

        const delta = elapsedSeconds - persistedSeconds;
        if (delta <= 0) {
            return;
        }

        library.addPlaytime(gameId, delta);
        persistedSeconds = elapsedSeconds;
    }

    window.setInterval(function () {
        elapsedSeconds += 1;
        paintTimer();
        paintPlaytime();
        if (elapsedSeconds % 10 === 0) {
            persistPlaytime();
        }
    }, 1000);

    window.addEventListener("pagehide", persistPlaytime);
    document.addEventListener("visibilitychange", function () {
        if (document.hidden) {
            persistPlaytime();
        }
    });

    // Keep the current game at the front of the shared recent list.
    if (library) {
        library.remember({
            id: gameId,
            title: gameTitleText,
            url: gameUrl,
            category: gameCategory
        });
    }

    /* ---------------------------------------------------------------- */
    /* Jump back in                                                      */
    /* ---------------------------------------------------------------- */

    const playerRecent = document.getElementById("playerRecent");
    const playerRecentList = document.getElementById("playerRecentList");

    function timeAgo(timestamp) {
        const elapsed = Math.floor((Date.now() - Number(timestamp)) / 1000);

        if (!isFinite(elapsed) || elapsed < 0) {
            return "";
        }
        if (elapsed < 60) {
            return "now";
        }

        const minutes = Math.floor(elapsed / 60);
        if (minutes < 60) {
            return minutes + "m";
        }

        const hours = Math.floor(minutes / 60);
        if (hours < 24) {
            return hours + "h";
        }

        const days = Math.floor(hours / 24);
        if (days < 7) {
            return days + "d";
        }

        return Math.floor(days / 7) + "w";
    }

    function initials(title) {
        const words = String(title || "")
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

    function openRecent(entry) {
        try {
            localStorage.setItem("selectedGame", entry.id);
            localStorage.setItem("selectedGameTitle", entry.title);
            localStorage.setItem("selectedGameUrl", entry.url);
            localStorage.setItem("selectedGameCategory", entry.category || "");
        } catch (error) {
            // If storage is blocked, still try the player with the query id.
        }

        window.location.href = "games.xhtml?g=" + encodeURIComponent(entry.id);
    }

    function renderPlayerRecent() {
        if (!library || !playerRecent || !playerRecentList) {
            return;
        }

        const entries = library.recent().filter(function (entry) {
            return entry.id !== gameId && Boolean(entry.url);
        }).slice(0, 5);

        playerRecentList.replaceChildren();

        entries.forEach(function (entry) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "recent-item";
            button.title = "Play " + entry.title;

            const mark = document.createElement("span");
            mark.className = "recent-mark";
            mark.textContent = initials(entry.title);

            const label = document.createElement("span");
            label.className = "recent-label";
            label.textContent = entry.title;

            button.append(mark, label);

            if (entry.playedAt) {
                const time = document.createElement("span");
                time.className = "recent-time";
                time.textContent = timeAgo(entry.playedAt);
                time.title = "Last played " + new Date(entry.playedAt).toLocaleString();
                button.appendChild(time);
            }

            button.addEventListener("click", function () {
                openRecent(entry);
            });

            playerRecentList.appendChild(button);
        });

        playerRecent.hidden = entries.length === 0;
    }

    renderPlayerRecent();

    /* ---------------------------------------------------------------- */
    /* Toolbar                                                           */
    /* ---------------------------------------------------------------- */

    reloadButton.addEventListener("click", function () {
        gameStatus.textContent = "Reloading...";
        gameStatus.classList.remove("is-ready");
        iframe.src = iframe.src;
    });

    if (shuffleButton) {
        shuffleButton.addEventListener("click", function () {
            // The hub owns the catalog, so it makes the random pick.
            window.location.href = "index.xhtml?surprise=1";
        });
    }

    if (openButton) {
        openButton.addEventListener("click", function () {
            window.open(iframe.src || gameUrl, "_blank", "noopener,noreferrer");
        });
    }

    /* ---------------------------------------------------------------- */
    /* Loading                                                           */
    /* ---------------------------------------------------------------- */

    let hasLoaded = false;

    const slowLoadTimer = window.setTimeout(function () {
        if (hasLoaded) {
            return;
        }
        gameStatus.textContent = "Still loading...";
        gameStatus.title = "Some games are large and take a while on slower machines.";
    }, 12000);

    iframe.addEventListener("load", function () {
        hasLoaded = true;
        window.clearTimeout(slowLoadTimer);

        gameStatus.textContent = "Ready";
        gameStatus.classList.add("is-ready");
    });

    iframe.src = gameUrl;
    paintTimer();
    paintPlaytime();

    /* ---------------------------------------------------------------- */
    /* Keyboard                                                          */
    /* ---------------------------------------------------------------- */

    document.addEventListener("keydown", function (event) {
        if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) {
            return;
        }

        const tag = (event.target.tagName || "").toLowerCase();
        if (tag === "input" || tag === "textarea" || tag === "select") {
            return;
        }

        if (event.key === "f" || event.key === "F") {
            event.preventDefault();
            toggleFullScreen();
        } else if (event.key === "r" || event.key === "R") {
            event.preventDefault();
            reloadButton.click();
        } else if (event.key === "t" || event.key === "T") {
            event.preventDefault();
            setTheater(!document.body.classList.contains("theater-mode"));
        } else if (event.key === "Escape") {
            if (document.body.classList.contains("theater-mode")) {
                setTheater(false);
            } else if (!document.fullscreenElement) {
                goBack();
            }
        }
    });
});

function goBack() {
    window.location.href = "index.xhtml";
}

function toggleFullScreen() {
    const iframe = document.getElementById("gameFrame");
    if (!document.fullscreenElement) {
        const request = iframe.requestFullscreen();
        if (request && request.catch) {
            request.catch(function () {
                const status = document.getElementById("gameStatus");
                if (status) {
                    status.textContent = "Fullscreen blocked";
                }
            });
        }
    } else {
        document.exitFullscreen();
    }
}
