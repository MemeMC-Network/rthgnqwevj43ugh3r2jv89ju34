/*
 * access.js - copyright (c) 2026 EAG
 *
 * The hub shell on disk contains no game data and no hub logic: both are stored in
 * Supabase and released by get_hub_content() only for a valid, device-bound session.
 */

(function () {
    "use strict";

    var isSubmitting = false;

    function element(id) {
        return document.getElementById(id);
    }

    function showGate(message) {
        var gate = element("accessGate");
        var error = element("accessError");
        var app = element("hubApp");

        if (app) {
            app.hidden = true;
        }
        if (gate) {
            gate.hidden = false;
        }
        if (error && message) {
            error.textContent = message;
        }
    }

    function hideGate() {
        var gate = element("accessGate");
        if (gate) {
            gate.hidden = true;
        }
    }

    function setStatus(message) {
        var error = element("accessError");
        if (error) {
            error.textContent = message || "";
        }
    }

    function setBusy(busy, label) {
        var submit = element("accessSubmit");
        if (!submit) {
            return;
        }
        submit.disabled = busy;
        submit.textContent = busy ? (label || "Checking...") : "Unlock Game Hub";
    }

    function runHub(content) {
        if (!content || typeof content.js !== "string" || !content.js.trim()) {
            throw new Error("Hub content is not installed yet. Run supabase/hub-content.sql once.");
        }

        // hub-tools.js reads the catalog (with sort_order) back here so it can
        // honour the ordering set in the admin panel.
        var catalog = Array.isArray(content.catalog) ? content.catalog : [];
        window.__EAG_CATALOG__ = catalog;

        var run = new Function("__EAG_CATALOG__", content.js);
        run(catalog);

        var announcementBar = element("announcementBar");
        var announcementMessage = element("announcementMessage");
        if (announcementBar && announcementMessage) {
            var announcement = typeof content.announcement === "string"
                ? content.announcement.trim()
                : "";
            announcementMessage.textContent = announcement;
            announcementBar.hidden = announcement === "";
        }

        setStatus("");

        var app = element("hubApp");
        if (app) {
            app.hidden = false;
        }
        hideGate();
    }

    function unlockWithSession() {
        var session = window.EagSession.getSession();
        if (!session) {
            return Promise.resolve(false);
        }

        return window.EagSession.rpc("get_hub_content", {
            p_token: session.token,
            p_device: session.deviceId
        }).then(function (content) {
            runHub(content);
            return true;
        });
    }

    function wireRequestForm(requestPanel, requestForm, requestResult, resetPanel) {
        var showButton = element("showRequestForm");
        var cancelButton = element("cancelRequest");
        var submitButton = element("submitRequest");

        if (showButton && requestPanel) {
            showButton.addEventListener("click", function () {
                if (resetPanel) {
                    resetPanel.hidden = true;
                }
                requestPanel.hidden = false;
                element("requestIdNumber").focus();
            });
        }

        if (cancelButton && requestPanel) {
            cancelButton.addEventListener("click", function () {
                requestPanel.hidden = true;
                if (requestResult) {
                    requestResult.textContent = "";
                }
            });
        }

        if (!submitButton) {
            return;
        }

        submitButton.addEventListener("click", function () {
            var fields = [
                element("requestIdNumber"),
                element("requestReason"),
                element("requestContact")
            ];

            if (fields.some(function (field) { return !field || !field.value.trim(); })) {
                if (requestResult) {
                    requestResult.textContent = "Please complete all request fields.";
                }
                return;
            }

            submitButton.disabled = true;
            if (requestResult) {
                requestResult.textContent = "Sending...";
            }

            window.EagSession.rpc("submit_access_request", {
                input_id_number: fields[0].value.trim(),
                input_reason: fields[1].value.trim(),
                input_contact: fields[2].value.trim()
            }).then(function () {
                if (requestForm) {
                    requestForm.querySelectorAll("input, textarea").forEach(function (field) {
                        field.value = "";
                    });
                }
                if (requestResult) {
                    requestResult.textContent = "Request submitted.";
                }
            }).catch(function (requestError) {
                if (requestResult) {
                    requestResult.textContent = requestError.message || "The request could not be sent.";
                }
            }).then(function () {
                submitButton.disabled = false;
            });
        });
    }

    function wireResetForm(resetPanel, resetForm, resetResult, requestPanel, requestResult) {
        var showButton = element("showResetForm");
        var cancelButton = element("cancelReset");
        var submitButton = element("submitReset");

        if (showButton && resetPanel) {
            showButton.addEventListener("click", function () {
                if (requestPanel) {
                    requestPanel.hidden = true;
                }
                if (requestResult) {
                    requestResult.textContent = "";
                }
                resetPanel.hidden = false;
                if (resetResult) {
                    resetResult.textContent = "";
                }
                var idField = element("resetIdNumber");
                if (idField) {
                    idField.focus();
                }
            });
        }

        if (cancelButton && resetPanel) {
            cancelButton.addEventListener("click", function () {
                resetPanel.hidden = true;
                if (resetResult) {
                    resetResult.textContent = "";
                }
                if (resetForm) {
                    resetForm.querySelectorAll("input").forEach(function (field) {
                        field.value = "";
                    });
                }
            });
        }

        if (!submitButton) {
            return;
        }

        submitButton.addEventListener("click", function () {
            var idField = element("resetIdNumber");
            var oldField = element("resetOldPassword");
            var newField = element("resetNewPassword");
            var idValue = idField ? idField.value.trim() : "";
            var oldValue = oldField ? oldField.value : "";
            var newValue = newField ? newField.value : "";

            if (!idValue || !oldValue || !newValue) {
                if (resetResult) {
                    resetResult.textContent = "Enter your ID, old password, and new password.";
                }
                return;
            }

            if (newValue.length < 8 || newValue.length > 72) {
                if (resetResult) {
                    resetResult.textContent = "The new password must be 8-72 characters.";
                }
                return;
            }

            if (newValue === oldValue) {
                if (resetResult) {
                    resetResult.textContent = "Choose a new password that is different from the old one.";
                }
                return;
            }

            submitButton.disabled = true;
            if (resetResult) {
                resetResult.textContent = "Sending...";
            }

            window.EagSession.rpc("submit_password_reset", {
                input_id: idValue,
                input_old_password: oldValue,
                input_new_password: newValue
            }).then(function (response) {
                if (!response || response.ok !== true) {
                    throw new Error(
                        (response && response.error) || "The reset request could not be sent."
                    );
                }

                if (resetForm) {
                    resetForm.querySelectorAll("input").forEach(function (field) {
                        field.value = "";
                    });
                }
                if (resetResult) {
                    resetResult.textContent =
                        "Reset request sent. An admin must approve it before the new password works.";
                }
            }).catch(function (requestError) {
                if (resetResult) {
                    resetResult.textContent =
                        requestError.message || "The reset request could not be sent.";
                }
            }).then(function () {
                submitButton.disabled = false;
            });
        });

        if (resetForm) {
            // The panel lives inside the unlock form, so Enter must not submit the
            // access password field while someone is filling in a reset request.
            resetForm.addEventListener("keydown", function (event) {
                if (event.key === "Enter" && event.target.tagName === "INPUT") {
                    event.preventDefault();
                    submitButton.click();
                }
            });
        }
    }

    function start() {
        var form = element("accessForm");
        var input = element("accessPassword");
        var togglePassword = element("togglePassword");
        var requestPanel = element("accessRequestPanel");
        var requestForm = element("accessRequestForm");
        var requestResult = element("requestResult");
        var resetPanel = element("accessResetPanel");
        var resetForm = element("accessResetForm");
        var resetResult = element("resetResult");

        if (!form || !input) {
            return;
        }

        if (!window.EagSession || !window.EagSession.isConfigured()) {
            showGate("Access service is not configured yet.");
            setBusy(true, "Unavailable");
            return;
        }

        if (togglePassword) {
            togglePassword.addEventListener("click", function () {
                var isHidden = input.type === "password";
                var icon = element("toggleIcon");

                input.type = isHidden ? "text" : "password";
                togglePassword.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
                togglePassword.setAttribute("aria-pressed", isHidden ? "true" : "false");

                if (icon) {
                    icon.className = isHidden ? "fas fa-eye-slash" : "fas fa-eye";
                }
            });
        }

        wireRequestForm(requestPanel, requestForm, requestResult, resetPanel);
        wireResetForm(resetPanel, resetForm, resetResult, requestPanel, requestResult);

        form.addEventListener("submit", function (event) {
            event.preventDefault();
            if (isSubmitting) {
                return;
            }

            var code = input.value.trim();
            if (!code) {
                setStatus("Enter the access password.");
                return;
            }

            isSubmitting = true;
            setStatus("");
            setBusy(true);

            window.EagSession.rpc("redeem_access_code_v2", {
                p_code: code,
                p_device: window.EagSession.getDeviceId()
            }).then(function (result) {
                if (!result || result.ok !== true || typeof result.session_token !== "string") {
                    throw new Error(
                        (result && result.error) || "That password is invalid or unavailable."
                    );
                }

                window.EagSession.saveSession(result.session_token, result.expires_at);
                input.value = "";
                return unlockWithSession();
            }).then(function (unlocked) {
                if (!unlocked) {
                    throw new Error("Access could not be verified. Try again.");
                }
            }).catch(function (requestError) {
                window.EagSession.clearSession();
                setStatus(requestError.message || "That password is invalid or unavailable.");
                showGate();
            }).then(function () {
                isSubmitting = false;
                setBusy(false);
            });
        });

        if (!window.EagSession.getSession()) {
            showGate("Enter access password to continue.");
            return;
        }

        // A stored session is only trusted after the server confirms it.
        setBusy(true, "Checking access...");
        setStatus("Checking access...");

        window.EagSession.validateSession().then(function (valid) {
            if (!valid) {
                window.EagSession.clearSession();
                showGate("Enter access password to continue.");
                return null;
            }
            return unlockWithSession();
        }).catch(function () {
            window.EagSession.clearSession();
            showGate("Access could not be verified. Enter your password again.");
        }).then(function () {
            setBusy(false);
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", start);
    } else {
        start();
    }
}());
