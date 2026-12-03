/*
 * theme.js - copyright (c) 2026 EAG
 *
 * The theme is a device preference. It is applied to <html> before the body is
 * painted, and every picker on the page talks to this one store so the hub and
 * the player never disagree.
 */

(function () {
    "use strict";

    var KEY = "eag-theme";
    var ACCENT_KEY = "eag-accent";
    var PATTERN_KEY = "eag-pattern";
    var DEFAULT_THEME = "after-hours";
    var DEFAULT_ACCENT = "auto";
    var DEFAULT_PATTERN = "dots";
    var THEMES = [
        {
            id: "after-hours",
            name: "After Hours",
            note: "Warm dark",
            colors: ["#ff6a3d", "#1b1814"]
        },
        {
            id: "arcade",
            name: "Arcade",
            note: "Violet dark",
            colors: ["#a78bfa", "#14141f"]
        },
        {
            id: "paper",
            name: "Paper",
            note: "Daylight",
            colors: ["#c94f2a", "#fffbf3"]
        },
        {
            id: "moss",
            name: "Moss",
            note: "Deep green",
            colors: ["#c3e86b", "#151f19"]
        }
    ];
    var META_COLORS = {
        "after-hours": "#0d0b09",
        arcade: "#07070f",
        paper: "#e7dfd0",
        moss: "#090f0c"
    };
    var ACCENTS = [
        { id: "auto", name: "Theme" },
        { id: "tangerine", name: "Tangerine", color: "#ff6a3d" },
        { id: "lilac", name: "Lilac", color: "#a78bfa" },
        { id: "mint", name: "Mint", color: "#5fd3a8" },
        { id: "rose", name: "Rose", color: "#ff7b9c" },
        { id: "sky", name: "Sky", color: "#5cb8ff" }
    ];
    var PATTERNS = [
        { id: "dots", name: "Dots" },
        { id: "grid", name: "Grid" },
        { id: "plain", name: "Plain" }
    ];

    function find(id) {
        for (var index = 0; index < THEMES.length; index += 1) {
            if (THEMES[index].id === id) {
                return THEMES[index];
            }
        }
        return null;
    }

    function findAccent(id) {
        for (var index = 0; index < ACCENTS.length; index += 1) {
            if (ACCENTS[index].id === id) {
                return ACCENTS[index];
            }
        }
        return null;
    }

    function findPattern(id) {
        for (var index = 0; index < PATTERNS.length; index += 1) {
            if (PATTERNS[index].id === id) {
                return PATTERNS[index];
            }
        }
        return null;
    }

    function stored() {
        try {
            var value = window.localStorage.getItem(KEY);
            return find(value) ? value : DEFAULT_THEME;
        } catch (error) {
            return DEFAULT_THEME;
        }
    }

    function storedAccent() {
        try {
            var value = window.localStorage.getItem(ACCENT_KEY);
            return findAccent(value) ? value : DEFAULT_ACCENT;
        } catch (error) {
            return DEFAULT_ACCENT;
        }
    }

    function storedPattern() {
        try {
            var value = window.localStorage.getItem(PATTERN_KEY);
            return findPattern(value) ? value : DEFAULT_PATTERN;
        } catch (error) {
            return DEFAULT_PATTERN;
        }
    }

    function paintAccent(id) {
        var accent = findAccent(id) ? id : DEFAULT_ACCENT;
        document.documentElement.setAttribute("data-accent", accent);
        return accent;
    }

    function paintPattern(id) {
        var pattern = findPattern(id) ? id : DEFAULT_PATTERN;
        document.documentElement.setAttribute("data-pattern", pattern);
        return pattern;
    }

    function paint(id) {
        var theme = find(id) ? id : DEFAULT_THEME;
        document.documentElement.setAttribute("data-theme", theme);

        var meta = document.querySelector('meta[name="theme-color"]');
        if (meta) {
            meta.setAttribute("content", META_COLORS[theme] || META_COLORS[DEFAULT_THEME]);
        }

        return theme;
    }

    function set(id) {
        var theme = paint(id);

        try {
            window.localStorage.setItem(KEY, theme);
        } catch (error) {
            // Storage can be blocked; the theme still applies to this visit.
        }

        document.dispatchEvent(new CustomEvent("eag-theme-change", { detail: theme }));
        document.dispatchEvent(new CustomEvent("eag-look-change", { detail: theme }));
        return theme;
    }

    function setAccent(id) {
        var accent = paintAccent(id);

        try {
            window.localStorage.setItem(ACCENT_KEY, accent);
        } catch (error) {
            // Storage can be blocked; the accent still applies to this visit.
        }

        document.dispatchEvent(new CustomEvent("eag-look-change", { detail: accent }));
        return accent;
    }

    function setPattern(id) {
        var pattern = paintPattern(id);

        try {
            window.localStorage.setItem(PATTERN_KEY, pattern);
        } catch (error) {
            // Storage can be blocked; the pattern still applies to this visit.
        }

        document.dispatchEvent(new CustomEvent("eag-look-change", { detail: pattern }));
        return pattern;
    }

    function sync(container) {
        var current = document.documentElement.getAttribute("data-theme") || DEFAULT_THEME;
        var buttons = container.querySelectorAll(".theme-option");

        Array.prototype.forEach.call(buttons, function (button) {
            var active = button.dataset.theme === current;
            button.classList.toggle("is-active", active);
            button.setAttribute("aria-pressed", active ? "true" : "false");
        });
    }

    function mount(container) {
        if (!container || container.dataset.themeMounted === "1") {
            return;
        }

        container.dataset.themeMounted = "1";
        container.replaceChildren();

        THEMES.forEach(function (theme) {
            var button = document.createElement("button");
            button.type = "button";
            button.className = "theme-option";
            button.dataset.theme = theme.id;
            button.title = theme.name + " - " + theme.note;
            button.setAttribute("aria-pressed", "false");

            var swatch = document.createElement("span");
            swatch.className = "theme-swatch";
            swatch.style.background =
                "linear-gradient(135deg, " + theme.colors[0] + " 0%, " +
                theme.colors[0] + " 50%, " + theme.colors[1] + " 50%, " +
                theme.colors[1] + " 100%)";
            swatch.setAttribute("aria-hidden", "true");

            var name = document.createElement("span");
            name.className = "theme-name";
            name.textContent = theme.name;

            button.append(swatch, name);
            button.addEventListener("click", function () {
                set(theme.id);
            });

            container.appendChild(button);
        });

        sync(container);
        document.addEventListener("eag-theme-change", function () {
            sync(container);
        });
    }

    function syncAccents(container) {
        var current = document.documentElement.getAttribute("data-accent") || DEFAULT_ACCENT;
        var buttons = container.querySelectorAll(".accent-option");

        Array.prototype.forEach.call(buttons, function (button) {
            var active = button.dataset.accent === current;
            button.classList.toggle("is-active", active);
            button.setAttribute("aria-pressed", active ? "true" : "false");
        });
    }

    function mountAccents(container) {
        if (!container || container.dataset.accentMounted === "1") {
            return;
        }

        container.dataset.accentMounted = "1";
        container.replaceChildren();

        ACCENTS.forEach(function (accent) {
            var button = document.createElement("button");
            button.type = "button";
            button.className = "accent-option" + (accent.color ? "" : " is-auto");
            button.dataset.accent = accent.id;
            button.title = accent.name + " accent";
            button.setAttribute("aria-label", accent.name + " accent");
            button.setAttribute("aria-pressed", "false");

            var dot = document.createElement("span");
            dot.className = "accent-dot";
            dot.setAttribute("aria-hidden", "true");
            if (accent.color) {
                dot.style.background = accent.color;
            }

            button.appendChild(dot);
            button.addEventListener("click", function () {
                setAccent(accent.id);
            });
            container.appendChild(button);
        });

        syncAccents(container);
        document.addEventListener("eag-look-change", function () {
            syncAccents(container);
        });
    }

    function syncPatterns(container) {
        var current = document.documentElement.getAttribute("data-pattern") || DEFAULT_PATTERN;
        var buttons = container.querySelectorAll(".segment");

        Array.prototype.forEach.call(buttons, function (button) {
            var active = button.dataset.pattern === current;
            button.classList.toggle("is-active", active);
            button.setAttribute("aria-pressed", active ? "true" : "false");
        });
    }

    function mountPatterns(container) {
        if (!container || container.dataset.patternMounted === "1") {
            return;
        }

        container.dataset.patternMounted = "1";
        container.replaceChildren();

        PATTERNS.forEach(function (pattern) {
            var button = document.createElement("button");
            button.type = "button";
            button.className = "segment";
            button.dataset.pattern = pattern.id;
            button.textContent = pattern.name;
            button.setAttribute("aria-pressed", "false");
            button.addEventListener("click", function () {
                setPattern(pattern.id);
            });
            container.appendChild(button);
        });

        syncPatterns(container);
        document.addEventListener("eag-look-change", function () {
            syncPatterns(container);
        });
    }

    function wirePopover(button, panel) {
        if (!button || !panel) {
            return;
        }

        function open(next) {
            panel.hidden = !next;
            button.setAttribute("aria-expanded", next ? "true" : "false");
        }

        open(false);

        button.addEventListener("click", function (event) {
            event.stopPropagation();
            open(panel.hidden);
        });

        panel.addEventListener("click", function (event) {
            event.stopPropagation();
        });

        document.addEventListener("click", function () {
            if (!panel.hidden) {
                open(false);
            }
        });

        document.addEventListener("keydown", function (event) {
            if (event.key === "Escape" && !panel.hidden) {
                open(false);
                button.focus();
            }
        });
    }

    paint(stored());
    paintAccent(storedAccent());
    paintPattern(storedPattern());

    window.EagTheme = {
        list: THEMES,
        accents: ACCENTS,
        patterns: PATTERNS,
        get: stored,
        getAccent: storedAccent,
        getPattern: storedPattern,
        set: set,
        setAccent: setAccent,
        setPattern: setPattern,
        mount: mount,
        mountAccents: mountAccents,
        mountPatterns: mountPatterns,
        wirePopover: wirePopover
    };
}());
