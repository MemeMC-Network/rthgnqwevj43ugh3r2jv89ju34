/*
 * admin.js - copyright (c) 2026 EAG
 */

(function () {
    "use strict";
    const supabaseKey = window.EAG_SUPABASE_PUBLISHABLE_KEY || window.EAG_SUPABASE_ANON_KEY;
    const client = window.supabase.createClient(window.EAG_SUPABASE_URL, supabaseKey);
    const loginPanel = document.getElementById("adminLoginPanel");
    const createPanel = document.getElementById("adminCreatePanel");
    const result = document.getElementById("adminResult");
    const gameList = document.getElementById("gameList");
    const accessRequestList = document.getElementById("accessRequestList");
    const passwordResetList = document.getElementById("passwordResetList");
    const gameForm = document.getElementById("createGameForm");
    const gameIdInput = document.getElementById("gameId");
    const cancelGameEdit = document.getElementById("cancelGameEdit");
    const adminSummary = document.getElementById("adminSummary");
    const adminRefresh = document.getElementById("adminRefresh");
    const adminSignOut = document.getElementById("adminSignOut");
    const exportRequests = document.getElementById("exportRequests");
    const announcementForm = document.getElementById("announcementForm");
    const announcementText = document.getElementById("announcementText");
    const announcementStatus = document.getElementById("announcementStatus");
    let editingGameId = null;
    let latestRequests = [];
    let latestGames = [];
    let latestPasswordResets = [];

    /*
     * Write a whole new catalog order. Sort values are spaced by 10 so a game can
     * later be inserted between two others by hand without rewriting the list.
     */
    async function persistGameOrder(games) {
        for (let index = 0; index < games.length; index += 1) {
            const nextOrder = (index + 1) * 10;
            if (Number(games[index].sort_order) === nextOrder) {
                continue;
            }
            const { error } = await client.rpc("admin_upsert_game", {
                input_game_id: games[index].game_id,
                input_title: games[index].title,
                input_url: games[index].game_url,
                input_category: games[index].category,
                input_sort_order: nextOrder,
                input_enabled: games[index].enabled
            });
            if (error) {
                result.textContent = `Could not save the new order: ${error.message}`;
                return false;
            }
        }
        return true;
    }

    async function moveGame(index, direction) {
        const target = index + direction;
        if (target < 0 || target >= latestGames.length) {
            return;
        }
        const reordered = latestGames.slice();
        const moved = reordered.splice(index, 1)[0];
        reordered.splice(target, 0, moved);

        if (await persistGameOrder(reordered)) {
            result.textContent = `Moved ${moved.title} to position ${target + 1}. The hub shows this order next time it loads.`;
        }
        await loadGames();
    }

    async function loadGames() {
        const { data, error } = await client.rpc("admin_list_games");
        if (error) {
            result.textContent = error.message;
            return [];
        }
        latestGames = data || [];
        gameList.replaceChildren(...latestGames.map(function (game, index) {
            const item = document.createElement("li");
            const details = document.createElement("span");
            // The Enable/Disable button already says which state the game is in.
            details.textContent = `${index + 1}. ${game.title} | ${game.category}`;
            details.title = `${game.game_id} - sort position ${game.sort_order} - ${game.game_url}`;
            const actions = document.createElement("span");
            actions.className = "admin-game-actions";

            const moveUp = document.createElement("button");
            moveUp.type = "button";
            moveUp.className = "admin-small-button admin-move";
            moveUp.textContent = "Up";
            moveUp.title = "Move up";
            moveUp.setAttribute("aria-label", `Move ${game.title} up`);
            moveUp.disabled = index === 0;
            moveUp.addEventListener("click", function () {
                moveGame(index, -1);
            });

            const moveDown = document.createElement("button");
            moveDown.type = "button";
            moveDown.className = "admin-small-button admin-move";
            moveDown.textContent = "Down";
            moveDown.title = "Move down";
            moveDown.setAttribute("aria-label", `Move ${game.title} down`);
            moveDown.disabled = index === latestGames.length - 1;
            moveDown.addEventListener("click", function () {
                moveGame(index, 1);
            });

            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.className = "admin-small-button";
            editButton.textContent = "Edit";
            editButton.addEventListener("click", function () {
                editingGameId = game.game_id;
                gameIdInput.value = game.game_id;
                gameIdInput.disabled = true;
                document.getElementById("gameTitle").value = game.title;
                document.getElementById("gameUrl").value = game.game_url;
                document.getElementById("gameCategory").value = game.category;
                document.getElementById("gameSortOrder").value = game.sort_order;
                document.getElementById("gameEnabled").checked = game.enabled;
                gameForm.querySelector("button[type='submit']").textContent = "Update game";
                cancelGameEdit.hidden = false;
                gameIdInput.focus();
            });

            const toggleButton = document.createElement("button");
            toggleButton.type = "button";
            toggleButton.className = "admin-small-button";
            toggleButton.textContent = game.enabled ? "Disable" : "Enable";
            toggleButton.addEventListener("click", async function () {
                const response = await client.rpc("admin_set_game_enabled", {
                    input_game_id: game.game_id,
                    input_enabled: !game.enabled
                });
                result.textContent = response.error ? response.error.message : "Game visibility updated.";
                await loadGames();
            });

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.className = "admin-small-button danger";
            deleteButton.textContent = "Delete";
            deleteButton.addEventListener("click", async function () {
                if (!window.confirm(`Delete ${game.title}?`)) return;
                const response = await client.rpc("admin_delete_game", { input_game_id: game.game_id });
                result.textContent = response.error ? response.error.message : "Game deleted.";
                await loadGames();
            });

            actions.append(moveUp, moveDown, editButton, toggleButton, deleteButton);
            item.append(details, actions);
            return item;
        }));
        return latestGames;
    }

    async function loadAccessRequests() {
        const { data, error } = await client.rpc("admin_list_access_requests");
        if (error) {
            result.textContent = error.message;
            return [];
        }
        latestRequests = data || [];
        accessRequestList.replaceChildren(...latestRequests.map(function (request) {
            const item = document.createElement("li");
            const details = document.createElement("span");
            details.textContent = `${request.id_number} | ${request.contact} | ${request.reason} | ${request.status} | ${new Date(request.created_at).toLocaleString()}`;
            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.className = "admin-small-button danger";
            deleteButton.textContent = "Delete";
            deleteButton.addEventListener("click", async function () {
                if (!window.confirm("Delete this access request?")) return;
                const response = await client.rpc("admin_delete_access_request", {
                    input_request_id: request.id
                });
                result.textContent = response.error ? response.error.message : "Access request deleted.";
                await loadAccessRequests();
            });
            item.append(details, deleteButton);
            return item;
        }));
        return data || [];
    }

    async function loadPasswordResets() {
        if (!passwordResetList) {
            return [];
        }

        const { data, error } = await client.rpc("admin_list_password_resets");
        if (error) {
            result.textContent = error.message;
            return [];
        }

        latestPasswordResets = data || [];
        passwordResetList.replaceChildren(...latestPasswordResets.map(function (request) {
            const item = document.createElement("li");
            const details = document.createElement("span");
            const status = request.status.charAt(0).toUpperCase() + request.status.slice(1);
            const when = request.status === "pending"
                ? request.requested_at
                : (request.reviewed_at || request.requested_at);
            details.textContent = `${request.id_label} | ${status}${request.revoked ? " | revoked" : ""} | ${request.device_bound ? "device bound" : "no device"} | ${new Date(when).toLocaleString()}`;

            const actions = document.createElement("span");
            actions.className = "admin-game-actions";

            if (request.status === "pending") {
                const approveButton = document.createElement("button");
                approveButton.type = "button";
                approveButton.className = "admin-small-button";
                approveButton.textContent = "Approve & unbind";
                approveButton.title = "Set the new password, unbind the device, and revoke old sessions";
                approveButton.addEventListener("click", async function () {
                    if (!window.confirm(`Approve the password reset for ${request.id_label}? This unbinds the linked device and signs out existing sessions.`)) {
                        return;
                    }
                    const response = await client.rpc("admin_approve_password_reset", {
                        input_request_id: request.id
                    });
                    result.textContent = response.error
                        ? response.error.message
                        : `Password reset approved for ${request.id_label}.${response.data && response.data.device_unbound ? " The linked device was unbound." : ""}`;
                    await refreshDashboard();
                });

                const rejectButton = document.createElement("button");
                rejectButton.type = "button";
                rejectButton.className = "admin-small-button danger";
                rejectButton.textContent = "Reject";
                rejectButton.addEventListener("click", async function () {
                    if (!window.confirm(`Reject the password reset for ${request.id_label}?`)) {
                        return;
                    }
                    const response = await client.rpc("admin_reject_password_reset", {
                        input_request_id: request.id
                    });
                    result.textContent = response.error
                        ? response.error.message
                        : `Password reset rejected for ${request.id_label}.`;
                    await refreshDashboard();
                });

                actions.append(approveButton, rejectButton);
            }

            item.append(details, actions);
            return item;
        }));

        return latestPasswordResets;
    }

    async function loadHubSettings() {
        const { data, error } = await client.rpc("admin_get_hub_settings");
        if (error) {
            announcementStatus.textContent = error.message;
            return;
        }
        announcementText.value = data?.announcement || "";
    }

    function resetGameForm() {
        editingGameId = null;
        gameForm.reset();
        gameIdInput.disabled = false;
        document.getElementById("gameEnabled").checked = true;
        gameForm.querySelector("button[type='submit']").textContent = "Save game";
        cancelGameEdit.hidden = true;
    }

    async function refreshDashboard() {
        const games = await loadGames();
        const requests = await loadAccessRequests();
        const resets = await loadPasswordResets();
        await loadHubSettings();
        const pendingResets = resets.filter(function (request) {
            return request.status === "pending";
        }).length;
        if (adminSummary) {
            adminSummary.textContent = `${games.length} games | ${requests.length} access requests | ${pendingResets} pending reset${pendingResets === 1 ? "" : "s"}`;
        }
    }

    document.getElementById("adminLoginForm").addEventListener("submit", async function (event) {
        event.preventDefault();
        result.textContent = "";
        let loginEmail = document.getElementById("adminEmail").value.trim();
        if (!loginEmail.includes("@")) {
            const { data: resolvedEmail, error: resolveError } = await client.rpc("resolve_admin_username", {
                input_username: loginEmail
            });
            if (resolveError || !resolvedEmail) {
                result.textContent = resolveError?.message || "Unknown admin username.";
                return;
            }
            loginEmail = resolvedEmail;
        }
        const { error } = await client.auth.signInWithPassword({
            email: loginEmail,
            password: document.getElementById("adminPassword").value
        });
        if (error) {
            result.textContent = error.message;
            return;
        }
        loginPanel.hidden = true;
        createPanel.hidden = false;
        await refreshDashboard();
    });

    document.getElementById("createCodeForm").addEventListener("submit", async function (event) {
        event.preventDefault();
        const expiry = document.getElementById("codeExpiry").value;
        const { data, error } = await client.rpc("create_access_code", {
            input_code: document.getElementById("newCode").value,
            input_mode: document.getElementById("codeMode").value,
            input_label: document.getElementById("codeLabel").value,
            input_expires_at: expiry ? new Date(expiry).toISOString() : null
        });
        result.textContent = error ? error.message : `Password created: ${data.id}`;
        if (!error) event.target.reset();
    });

    gameForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        const { data, error } = await client.rpc("admin_upsert_game", {
            input_game_id: document.getElementById("gameId").value.trim(),
            input_title: document.getElementById("gameTitle").value.trim(),
            input_url: document.getElementById("gameUrl").value.trim(),
            input_category: document.getElementById("gameCategory").value,
            input_sort_order: Number(document.getElementById("gameSortOrder").value) || 0,
            input_enabled: document.getElementById("gameEnabled").checked
        });
        result.textContent = error ? error.message : `Game saved: ${data.game_id}`;
        if (!error) {
            resetGameForm();
            await loadGames();
        }
    });

    announcementForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        const { data, error } = await client.rpc("admin_set_announcement", {
            input_announcement: announcementText.value
        });
        if (error) {
            announcementStatus.textContent = error.message;
            return;
        }
        announcementText.value = data.announcement;
        announcementStatus.textContent = data.announcement
            ? "Announcement saved. It appears when the hub is next unlocked."
            : "Announcement cleared; the hub announcement bar is hidden.";
    });

    cancelGameEdit.addEventListener("click", resetGameForm);
    adminRefresh.addEventListener("click", refreshDashboard);
    adminSignOut.addEventListener("click", async function () {
        await client.auth.signOut();
        createPanel.hidden = true;
        loginPanel.hidden = false;
        result.textContent = "Signed out.";
    });

    exportRequests.addEventListener("click", function () {
        const escapeCsv = function (value) {
            return `"${String(value ?? "").replace(/"/g, '""')}"`;
        };
        const rows = ["ID number,Contact,Reason,Status,Created"].concat(latestRequests.map(function (request) {
            return [request.id_number, request.contact, request.reason, request.status, request.created_at].map(escapeCsv).join(",");
        }));
        const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = "eag-access-requests.csv";
        link.click();
        URL.revokeObjectURL(link.href);
    });
}());