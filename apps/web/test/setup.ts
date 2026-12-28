import { plugin } from "bun";
import { JSDOM } from "jsdom";

// Vite builds these from icon files; tests only need something to render.
plugin({
	name: "virtual-icons",
	setup(build) {
		build.onResolve({ filter: /^virtual:icons\// }, ({ path }) => ({
			path,
			namespace: "icons",
		}));
		build.onLoad({ filter: /.*/, namespace: "icons" }, () => ({
			contents: "export default () => null;",
			loader: "js",
		}));
	},
});

process.env.VITE_SERVER_URL ??= "http://api.invalid";

const { window } = new JSDOM("<!doctype html><body></body>", {
	url: "http://localhost/demo",
	pretendToBeVisual: true,
});
const globals = globalThis as Record<string, unknown>;
globals.window = window;
for (const key of [
	"document",
	"NodeFilter",
	"CustomEvent",
	"navigator",
	"localStorage",
	"history",
	"location",
	"Node",
	"Element",
	"HTMLElement",
	"HTMLInputElement",
	"HTMLIFrameElement",
	"SVGElement",
	"DocumentFragment",
	"MutationObserver",
	"getComputedStyle",
	"requestAnimationFrame",
	"cancelAnimationFrame",
] as const) {
	globals[key] = window[key];
}
globals.scrollTo = () => {};
globals.IS_REACT_ACT_ENVIRONMENT = true;
