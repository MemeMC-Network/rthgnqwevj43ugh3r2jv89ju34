/*
 * session.js - copyright (c) 2026 EAG
 *
 * Shared access-session helpers. The session token is random, opaque, stored hashed
 * in Supabase, bound to this device, and only accepted while the row is unexpired.
 * Nothing here can be forged: the server decides.
 */

(function () {
    "use strict";

    var DEVICE_KEY = "eag-device-id";
    var SESSION_KEY = "eag-access-session";
    var TOKEN_PATTERN = /^[a-f0-9]{64}$/;

    function read(key) {
        try {
            return window.localStorage.getItem(key);
        } catch (error) {
            return null;
        }
    }

    function write(key, value) {
        try {
            window.localStorage.setItem(key, value);
        } catch (error) {
            // Storage can be unavailable; the gate then simply asks again next time.
        }
    }

    function remove(key) {
        try {
            window.localStorage.removeItem(key);
        } catch (error) {
            // Ignore.
        }
    }

    function getDeviceId() {
        var deviceId = read(DEVICE_KEY);
        if (deviceId) {
            return deviceId;
        }

        deviceId = window.crypto && window.crypto.randomUUID
            ? window.crypto.randomUUID()
            : "device-" + Date.now() + "-" + Math.random().toString(16).slice(2);
        write(DEVICE_KEY, deviceId);
        return deviceId;
    }

    function supabaseKey() {
        return window.EAG_SUPABASE_PUBLISHABLE_KEY || window.EAG_SUPABASE_ANON_KEY;
    }

    function isConfigured() {
        var key = supabaseKey();
        return Boolean(
            window.supabase &&
            window.EAG_SUPABASE_URL &&
            window.EAG_SUPABASE_URL.indexOf("YOUR_PROJECT") === -1 &&
            key &&
            key.indexOf("YOUR_") !== 0
        );
    }

    function getSession() {
        var raw = read(SESSION_KEY);
        if (!raw) {
            return null;
        }

        try {
            var session = JSON.parse(raw);
            if (!session ||
                typeof session.token !== "string" ||
                !TOKEN_PATTERN.test(session.token) ||
                session.deviceId !== getDeviceId()) {
                clearSession();
                return null;
            }

            if (session.expiresAt && new Date(session.expiresAt).getTime() <= Date.now()) {
                clearSession();
                return null;
            }

            return session;
        } catch (error) {
            clearSession();
            return null;
        }
    }

    function saveSession(token, expiresAt) {
        if (typeof token !== "string" || !TOKEN_PATTERN.test(token)) {
            clearSession();
            return null;
        }

        var session = {
            token: token,
            deviceId: getDeviceId(),
            expiresAt: expiresAt || null
        };

        write(SESSION_KEY, JSON.stringify(session));
        return session;
    }

    function clearSession() {
        remove(SESSION_KEY);
    }

    function rpc(name, args) {
        if (!isConfigured() || !window.getEagSupabaseClient) {
            return Promise.reject(new Error("Access service is unavailable. Refresh the page and try again."));
        }

        var client = window.getEagSupabaseClient();
        if (!client) {
            return Promise.reject(new Error("Access service is unavailable. Refresh the page and try again."));
        }

        return client.rpc(name, args).then(function (result) {
            if (result.error) {
                throw new Error(result.error.message || "Access check failed.");
            }
            return result.data;
        });
    }

    function validateSession() {
        var session = getSession();
        if (!session) {
            return Promise.resolve(false);
        }

        return rpc("validate_access_session_v2", {
            p_token: session.token,
            p_device: session.deviceId
        }).then(function (valid) {
            if (!valid) {
                clearSession();
            }
            return valid === true;
        }).catch(function () {
            return false;
        });
    }

    window.EagSession = {
        getDeviceId: getDeviceId,
        isConfigured: isConfigured,
        getSession: getSession,
        saveSession: saveSession,
        clearSession: clearSession,
        rpc: rpc,
        validateSession: validateSession
    };
}());
