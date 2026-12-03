/*
 * main.js - copyright (c) 2026 EAG
 */

function loadGame(gameName, gameUrl) {
    localStorage.setItem("selectedGame", gameName);
    if (gameUrl) {
        localStorage.setItem("selectedGameUrl", new URL(gameUrl, document.baseURI).href);
    } else {
        localStorage.removeItem("selectedGameUrl");
    }
    window.location.href = "games.xhtml?g=" + encodeURIComponent(gameName);
}

/*
 * Add or remove categories here.
 *
 * The category name is the visible label.
 * The value is used internally by the filter.
 */
const categories = {
    all: "All Games",
    action: "Action",
    arcade: "Arcade",
    racing: "Racing",
    sports: "Sports",
    puzzle: "Puzzle",
    strategy: "Strategy",
    adventure: "Adventure",
    /* mathgames: "Cool Math Games", */
    emulator: "Emulators",
    app: "Apps"
};

async function loadGameCatalog() {
    const supabaseKey = window.EAG_SUPABASE_PUBLISHABLE_KEY || window.EAG_SUPABASE_ANON_KEY;

    if (!window.supabase || !window.EAG_SUPABASE_URL || !supabaseKey) {
        return false;
    }

    try {
        const client = window.getEagSupabaseClient
            ? window.getEagSupabaseClient()
            : null;
        if (!client) return false;
        const { data, error } = await client
            .from("game_catalog")
            .select("game_id, title, game_url, category, sort_order")
            .eq("enabled", true)
            .order("sort_order", { ascending: true })
            .order("title", { ascending: true });

        if (error || !data || !data.length) return false;

        const gallery = document.querySelector(".game-gallery");
        if (!gallery) return false;
        gallery.replaceChildren(...data.map(function (game) {
            const card = document.createElement("div");
            card.className = "game-card";
            card.dataset.gameId = game.game_id;
            card.dataset.gameUrl = game.game_url;
            card.dataset.categories = game.category;
            card.onclick = function () { loadGame(game.game_id, game.game_url); };
            const overlay = document.createElement("div");
            overlay.className = "game-overlay";
            const title = document.createElement("span");
            title.className = "game-title";
            title.textContent = game.title;
            card.append(overlay, title);
            return card;
        }));
        return true;
    } catch (error) {
        // Keep the built-in catalog if Supabase is unavailable.
        return false;
    }
}

document.addEventListener("DOMContentLoaded", async function () {
    const catalogLoaded = await loadGameCatalog();
    const searchInput = document.getElementById("gameSearch");
    const gameCards = Array.from(document.querySelectorAll(".game-card"));
    const noGamesMessage = document.getElementById("noGamesMessage");
    const categoryContainer = document.getElementById("gameCategories");
    const catalogStatus = document.getElementById("catalogStatus");
    const randomGameButton = document.getElementById("randomGameButton");

    catalogStatus.textContent = catalogLoaded ? "Catalog synced" : "Using local catalog";
    catalogStatus.classList.toggle("is-synced", catalogLoaded);

    let selectedCategory = "all";

    randomGameButton.addEventListener("click", function () {
        const availableGames = gameCards.filter(function (gameCard) { return !gameCard.hidden; });
        if (!availableGames.length) return;
        const selectedGame = availableGames[Math.floor(Math.random() * availableGames.length)];
        selectedGame.classList.add("random-pick");
        setTimeout(function () {
            selectedGame.classList.remove("random-pick");
            selectedGame.click();
        }, 350);
    });

function getCategoryCount(categoryId, gameCards) {
    if (categoryId === "all") {
        return gameCards.length;
    }

    return gameCards.filter(function (gameCard) {
        const gameId = gameCard.dataset.gameId;
        const assignedCategories = (gameCard.dataset.categories || "")
            .split(",")
            .map(function (category) { return category.trim().toLowerCase(); })
            .filter(Boolean);

        return assignedCategories.includes(categoryId);
    }).length;
}

function createCategoryButtons() {
    Object.entries(categories).forEach(function ([categoryId, categoryName]) {
        const button = document.createElement("button");
        const categoryCount = getCategoryCount(categoryId, gameCards);

        button.type = "button";
        button.className = "category-button";
        button.dataset.category = categoryId;
        button.textContent = `${categoryName} (${categoryCount})`;

        if (categoryId === "all") {
            button.classList.add("active");
        }

        button.addEventListener("click", function () {
            selectedCategory = categoryId;

            document
                .querySelectorAll(".category-button")
                .forEach(function (categoryButton) {
                    categoryButton.classList.remove("active");
                });

            button.classList.add("active");
            filterGames();
        });

        categoryContainer.appendChild(button);
    });
}

    function filterGames() {
        const searchTerm = searchInput
            ? searchInput.value.trim().toLowerCase()
            : "";

        let visibleGames = 0;

        gameCards.forEach(function (gameCard) {
            const gameId = gameCard.dataset.gameId;
            const titleElement = gameCard.querySelector(".game-title");
            const gameTitle = titleElement
                ? titleElement.textContent.trim().toLowerCase()
                : "";

            const assignedCategories = (gameCard.dataset.categories || "")
                .split(",")
                .map(function (category) { return category.trim().toLowerCase(); })
                .filter(Boolean);

            const matchesSearch = gameTitle.includes(searchTerm);
            const matchesCategory =
                selectedCategory === "all" ||
                assignedCategories.includes(selectedCategory);

            const isVisible = matchesSearch && matchesCategory;

            gameCard.hidden = !isVisible;

            if (isVisible) {
                visibleGames += 1;
            }
        });

        noGamesMessage.hidden = visibleGames > 0;
    }

    createCategoryButtons();

    if (searchInput) {
        searchInput.addEventListener("input", filterGames);
    }

    filterGames();
});