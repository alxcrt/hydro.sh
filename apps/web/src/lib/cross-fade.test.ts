import { afterEach, expect, test } from "bun:test";
import { getRouter } from "@/router";
import { crossFade } from "./cross-fade";

afterEach(() => {
	Reflect.deleteProperty(document, "startViewTransition");
});

/** Chrome's version: runs the update, and says how long the page was held. */
function fakeBrowser(cutShort?: Error) {
	const held = { ms: Number.NaN };
	Object.assign(document, {
		startViewTransition: (update: () => Promise<void>) => {
			const start = performance.now();
			const updateCallbackDone = update().then(() => {
				held.ms = performance.now() - start;
			});
			const ready = cutShort ? Promise.reject(cutShort) : updateCallbackDone;
			return { ready, updateCallbackDone, finished: updateCallbackDone };
		},
	});
	return held;
}

test("the page is let go when an update never finishes", async () => {
	const held = fakeBrowser();
	crossFade(() => new Promise(() => {}));
	await Bun.sleep(800);
	expect(held.ms).toBeLessThan(700);
});

test("a fade that is cut short is not an error", async () => {
	fakeBrowser(new DOMException("Transition was skipped", "AbortError"));
	const errors: unknown[] = [];
	const listen = (error: unknown) => errors.push(error);
	process.on("unhandledRejection", listen);
	let updated = false;
	await crossFade(async () => {
		updated = true;
	});
	await Bun.sleep(20);
	process.off("unhandledRejection", listen);
	expect(updated).toBe(true);
	expect(errors).toEqual([]);
});

test("a failed update is still an error", async () => {
	fakeBrowser();
	expect(
		crossFade(async () => {
			throw new Error("broken page");
		}),
	).rejects.toThrow("broken page");
});

test("the router uses it", () => {
	expect(getRouter().startViewTransition).toBe(crossFade);
});
