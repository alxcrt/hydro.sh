import { definePlugin } from "nitro";

/**
 * Nitro marks everything under /assets as cacheable for a year, 404s included.
 * While a deploy swaps containers, the old one 404s the new files, and a
 * browser that kept that answer stayed broken even after a reload.
 */
export default definePlugin((nitroApp) => {
	nitroApp.hooks.hook("response", (response) => {
		if (response.status >= 400) {
			response.headers.set("cache-control", "no-store");
		}
	});
});
