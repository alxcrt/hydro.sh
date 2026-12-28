export const HOME = "/dashboard";

/** Where to go after signing in. Only ever a page of this site. */
export function safeRedirect(value: unknown): string {
	if (typeof value !== "string" || !value.startsWith("/")) return HOME;
	// The same parser as the browser's, so "//evil.example" and "/\evil.example"
	// count as the other sites they are.
	const base = "https://hydro.invalid";
	try {
		const url = new URL(value, base);
		// "/.//evil.example" is a page here, but its path alone names another site.
		if (url.origin === base && !url.pathname.startsWith("//"))
			return url.pathname + url.search + url.hash;
	} catch {
		// Not an address at all.
	}
	return HOME;
}
