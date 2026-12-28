/**
 * Fuzzes a throwaway local copy of Hydro with Bombadil. See bombadil/README.md.
 */

import {
	cpSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";

type Campaign = { spec: string; path: string; signedIn?: boolean };

/** What runs when no spec file is named. */
const campaigns: Campaign[] = [
	{ spec: "bombadil/signed-in.spec.ts", path: "/dashboard", signedIn: true },
	{ spec: "bombadil/signed-in.spec.ts", path: "/devices", signedIn: true },
	{ spec: "bombadil/public.spec.ts", path: "/" },
	{ spec: "bombadil/public.spec.ts", path: "/login" },
	{ spec: "bombadil/public.spec.ts", path: "/demo" },
];

const sizes = {
	phone: { width: "390", height: "844" },
	desktop: { width: "1280", height: "800" },
};

const { values: options, positionals } = parseArgs({
	allowPositionals: true,
	options: {
		time: { type: "string", default: "5m" },
		size: { type: "string" },
		path: { type: "string" },
		"signed-in": { type: "boolean" },
		traces: { type: "string" },
		serve: { type: "boolean" },
		"web-port": { type: "string" },
		"api-port": { type: "string" },
	},
});

const root = resolve(import.meta.dir, "..");
process.chdir(root);

if (options.size && !(options.size in sizes)) {
	throw new Error(`--size is one of: ${Object.keys(sizes).join(", ")}`);
}
const chosenSizes = Object.entries(sizes).filter(
	([name]) => !options.size || name === options.size,
);

const listed = positionals.length
	? positionals.flatMap((spec) => {
			const known = campaigns.filter(
				(campaign) => resolve(campaign.spec) === resolve(spec),
			);
			return known.length ? known : [{ spec, path: "/" }];
		})
	: campaigns;
const chosen = [
	...new Map(
		listed
			.map((campaign) => ({
				spec: campaign.spec,
				path: options.path ?? campaign.path,
				signedIn: options["signed-in"] ?? campaign.signedIn,
			}))
			.map((campaign) => [JSON.stringify(campaign), campaign] as const),
	).values(),
];
for (const { spec } of chosen) {
	if (!existsSync(spec)) throw new Error(`No such spec: ${spec}`);
}

function freePort(): Promise<number> {
	return new Promise((done, fail) => {
		const probe = createServer();
		probe.on("error", fail);
		probe.listen(0, "127.0.0.1", () => {
			const { port } = probe.address() as { port: number };
			probe.close(() => done(port));
		});
	});
}

async function run(
	command: string[],
	{ cwd, env }: { cwd?: string; env?: Record<string, string> } = {},
) {
	const child = Bun.spawn(command, {
		cwd,
		env: { ...process.env, ...env },
		stdout: "pipe",
		stderr: "pipe",
	});
	const [out, err, code] = await Promise.all([
		new Response(child.stdout).text(),
		new Response(child.stderr).text(),
		child.exited,
	]);
	if (code !== 0) {
		throw new Error(`${command.join(" ")} exited with ${code}\n${out}${err}`);
	}
	return out.trim();
}

async function waitFor(what: string, check: () => Promise<boolean>) {
	for (let attempt = 0; attempt < 120; attempt++) {
		if (await check().catch(() => false)) return;
		await Bun.sleep(500);
	}
	throw new Error(`${what} did not start in time`);
}

const webPort = Number(options["web-port"] ?? (await freePort()));
const apiPort = Number(options["api-port"] ?? (await freePort()));
const web = `http://localhost:${webPort}`;
const api = `http://localhost:${apiPort}`;

const container = `hydro-bombadil-${process.pid}`;
const work = resolve(
	options.traces ??
		join(homedir(), ".cache", "bombadil", "hydro.sh", String(Date.now())),
);
const servers: Bun.Subprocess[] = [];
let campaign: Bun.Subprocess | undefined;
let webCopy: string | undefined;
let cleaned = false;

function cleanUp() {
	if (cleaned) return;
	cleaned = true;
	campaign?.kill();
	for (const server of servers) server.kill();
	// Succeeds as well when there is no such container.
	const removal = Bun.spawnSync(["podman", "rm", "-f", container]);
	if (!removal.success) {
		process.exitCode = 1;
		console.error(`Could not remove ${container}: ${removal.stderr}`);
	}
	if (webCopy) rmSync(webCopy, { recursive: true, force: true });
	if (existsSync(work) && readdirSync(work).length === 0)
		rmSync(work, { recursive: true });
}
for (const signal of ["SIGINT", "SIGTERM"] as const) {
	process.on(signal, () => {
		cleanUp();
		process.exit(130);
	});
}

const outsideHosts = [
	"https://rybbit.alexcretu.com/api/",
	"https://fonts.googleapis.com",
	"https://fonts.gstatic.com",
];

/** The analytics script and web fonts must not leave this machine. */
function stubOutsideHosts(directory: string) {
	for (const entry of readdirSync(directory, {
		recursive: true,
		withFileTypes: true,
	})) {
		if (!entry.isFile() || !/\.(js|mjs|css|html)$/.test(entry.name)) continue;
		const file = join(entry.parentPath, entry.name);
		const before = readFileSync(file, "utf8");
		const after = outsideHosts.reduce(
			// Nitro sends the sizes it measured while building, so keep them.
			(text, url) => text.replaceAll(url, `${api}/s/`.padEnd(url.length, "/")),
			before,
		);
		if (after !== before) writeFileSync(file, after);
	}
}

async function startHydro() {
	mkdirSync(work, { recursive: true });

	const password = crypto.randomUUID();
	await run([
		..."podman run -d --rm --tmpfs /var/lib/postgresql/data".split(" "),
		...["--name", container, "-p", "127.0.0.1::5432"],
		...["-e", `POSTGRES_PASSWORD=${password}`, "-e", "POSTGRES_DB=hydro"],
		"docker.io/library/postgres:16-alpine",
	]);
	const address = await run(["podman", "port", container, "5432"]);
	const env = {
		CORS_ORIGIN: web,
		BETTER_AUTH_URL: api,
		BETTER_AUTH_SECRET: crypto.randomUUID() + crypto.randomUUID(),
		DATABASE_URL: `postgresql://postgres:${password}@${address}/hydro`,
		RESEND_API_KEY: "stub",
		GOOGLE_CLIENT_ID: "stub",
		GOOGLE_CLIENT_SECRET: "stub",
		STRIPE_SECRET_KEY: "sk_test_stub",
		STRIPE_WEBHOOK_SECRET: "whsec_stub",
		STRIPE_PUBLISHABLE_KEY: "pk_test_stub",
		VITE_SERVER_URL: api,
	};

	console.log("Building Hydro...");
	await run(["bun", "run", "build"], { cwd: "apps/server", env });
	await run(["bun", "run", "build"], { cwd: "apps/web", env });
	// The copy keeps the stubs out of the build a later `bun start` would use.
	webCopy = mkdtempSync(join(work, "web-"));
	cpSync("apps/web/.output", webCopy, { recursive: true });
	stubOutsideHosts(webCopy);

	await waitFor("PostgreSQL", async () => {
		await run(["podman", "exec", container, "pg_isready", "-h", "127.0.0.1"]);
		return true;
	});
	await run(["bun", "run", "db:migrate"], { cwd: "apps/server", env });

	const log = Bun.file(join(work, "server.log"));
	const spawn = (command: string[], port: number) =>
		servers.push(
			Bun.spawn(command, {
				env: {
					...process.env,
					...env,
					PORT: String(port),
					HOST: "localhost",
					NITRO_PORT: String(port),
					NITRO_HOST: "localhost",
				},
				stdout: "ignore",
				stderr: log,
			}),
		);
	spawn(["bun", "bombadil/api.ts"], apiPort);
	spawn(["node", join(webCopy, "server/index.mjs")], webPort);
	await waitFor("The API", async () => (await fetch(api)).ok);
	await waitFor("The web app", async () => (await fetch(web)).ok);
}

/** Signs up a new throwaway account and returns its session cookies. */
async function signUp() {
	const response = await fetch(`${api}/api/auth/sign-up/email`, {
		method: "POST",
		headers: { "Content-Type": "application/json", Origin: web },
		body: JSON.stringify({
			name: "Bombadil",
			email: `bombadil-${crypto.randomUUID()}@example.invalid`,
			password: crypto.randomUUID(),
		}),
	});
	if (!response.ok) throw new Error(`Sign-up failed: ${response.status}`);
	// Bombadil takes NAME=VALUE; it refuses Max-Age.
	return response.headers
		.getSetCookie()
		.map((cookie) => cookie.split(";", 1)[0]);
}

let violated = false;
try {
	await run(["bunx", "tsc", "-p", "bombadil"]);
	await startHydro();

	if (options.serve) {
		console.log(`Hydro is at ${web}, its API at ${api}. Ctrl+C stops it.`);
		if (options["signed-in"]) {
			for (const cookie of await signUp()) console.log(`--cookie '${cookie}'`);
		}
		await Promise.race(servers.map((server) => server.exited));
		throw new Error("A server stopped by itself");
	}

	for (const { spec, path, signedIn } of chosen) {
		for (const [size, { width, height }] of chosenSizes) {
			const name = [
				spec.replace(/^.*\//, "").replace(/(\.spec)?\.ts$/, ""),
				path.replace(/\W+/g, "-").replace(/^-|-$/g, "") || "home",
				size,
			].join("_");
			const directory = join(work, name);
			mkdirSync(directory);
			const cookies = signedIn ? await signUp() : [];

			console.log(`\n== ${spec} from ${path}, ${size}, ${options.time}`);
			campaign = Bun.spawn(
				[
					..."bunx bombadil browser fuzz --headless".split(" "),
					...["--width", width, "--height", height],
					...["--time-limit-fuzz", options.time],
					...["--output-path", join(directory, "trace.bin")],
					...cookies.flatMap((cookie) => ["--cookie", cookie]),
					`${web}${path}`,
					spec,
				],
				{ stdout: "inherit", stderr: "inherit" },
			);
			const code = await campaign.exited;
			if (code === 0) {
				rmSync(directory, { recursive: true });
			} else if (code === 2) {
				violated = true;
				console.log(`Violations. Traces: ${directory}`);
			} else {
				throw new Error(`Bombadil exited with ${code}`);
			}
		}
	}
	if (!violated) rmSync(join(work, "server.log"), { force: true });
} finally {
	cleanUp();
}
console.log(violated ? "\nBombadil found violations." : "\nNo violations.");
process.exit(violated ? 1 : process.exitCode);
