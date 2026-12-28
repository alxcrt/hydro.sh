/**
 * The built API on a port of our choosing, with every outside service stubbed.
 * Only `scripts/bombadil.ts` starts this.
 */
const web = process.env.CORS_ORIGIN;
const { default: server } = await import("../apps/server/dist/src/index.js");
const { stripe } = await import("../apps/server/dist/src/lib/stripe.js");

// Stripe: every checkout is paid at once.
stripe.checkout.sessions.create = async () => ({
	url: `${web}/donate-success`,
});

Bun.serve({
	port: Number(process.env.PORT),
	hostname: "localhost",
	async fetch(request) {
		const { pathname } = new URL(request.url);

		// Analytics and web fonts, which the runner points here.
		if (pathname.startsWith("/s/")) {
			const type = pathname.endsWith(".js") ? "text/javascript" : "text/css";
			return new Response("", { headers: { "Content-Type": type } });
		}

		const response = await server.fetch(request);
		// Google: the visitor comes straight back without signing in.
		if (pathname === "/api/auth/sign-in/social" && response.ok) {
			return new Response(
				JSON.stringify({ url: `${web}/login`, redirect: true }),
				{
					headers: response.headers,
				},
			);
		}
		return response;
	},
});
