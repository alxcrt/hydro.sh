import { afterAll, beforeAll, expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import { join } from "node:path";

// Runs the production build; `bun run test` builds it first.
const output = join(import.meta.dir, "../.output");
const port = 38_417;
const origin = `http://127.0.0.1:${port}`;
let server: ReturnType<typeof Bun.spawn>;

beforeAll(async () => {
	server = Bun.spawn(["node", join(output, "server/index.mjs")], {
		env: { ...process.env, HOST: "127.0.0.1", PORT: String(port) },
		stdout: "ignore",
		stderr: "ignore",
	});
	for (let attempt = 0; attempt < 50; attempt++) {
		if (await fetch(origin).catch(() => null)) return;
		await Bun.sleep(100);
	}
	throw new Error("The built server did not start");
}, 10_000);

afterAll(() => server.kill());

test("assets are cached for good, but a missing one never is", async () => {
	const [file] = readdirSync(join(output, "public/assets"));
	const found = await fetch(`${origin}/assets/${file}`);
	expect(found.status).toBe(200);
	expect(found.headers.get("cache-control")).toContain("immutable");

	const missing = await fetch(`${origin}/assets/not-deployed-yet.js`);
	// 404 in production; 500 here, where no API answers the session lookup.
	expect(missing.ok).toBe(false);
	expect(missing.headers.get("cache-control")).toBe("no-store");
});
