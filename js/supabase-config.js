/*
 * supabase-config.js - copyright (c) 2026 EAG
 */

window.EAG_SUPABASE_URL = "https://xpgihnxblpkpvsllnyik.supabase.co";
window.EAG_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_5crgZ104dt5XZU525yNs3A_dKRrfvzq";

window.getEagSupabaseClient = function () {
	const key = window.EAG_SUPABASE_PUBLISHABLE_KEY || window.EAG_SUPABASE_ANON_KEY;
	if (!window.supabase || !window.EAG_SUPABASE_URL || !key) {
		return null;
	}

	if (!window.EAG_SUPABASE_CLIENT) {
		window.EAG_SUPABASE_CLIENT = window.supabase.createClient(window.EAG_SUPABASE_URL, key);
	}

	return window.EAG_SUPABASE_CLIENT;
};