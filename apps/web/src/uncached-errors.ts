import { definePlugin } from "nitro";

/**
 * Nitro marks every built file's path as cacheable for a year, 404s included.
 * While a deploy swaps containers, the old one 404s the new files, and
 * Cloudflare then served that answer to every visitor.
 */
export default definePlugin((nitroApp) => {
	nitroApp.hooks.hook("response", (response) => {
		if (response.status >= 400) {
			response.headers.set("cache-control", "no-store");
		}
	});
});
