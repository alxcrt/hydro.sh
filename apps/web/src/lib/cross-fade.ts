/** Longer than a page takes to render, short enough not to feel stuck. */
const LONGEST_HOLD = 500;

/**
 * Cross-fades from one page to the next. Stands in for the router's own
 * version, which had two problems when someone navigates quickly:
 *
 * - The browser keeps the page still until `update` is done. The router can
 *   miss that moment, and then the page was frozen for 4 seconds.
 * - A fade that a newer one, a resize or a hidden tab cuts short was reported
 *   as an error, though the new page is there.
 */
export function crossFade(update: () => Promise<void>): Promise<void> {
	if (typeof document === "undefined" || !document.startViewTransition) {
		return update();
	}
	return new Promise((resolve, reject) => {
		const fade = document.startViewTransition(() => {
			const updated = update();
			updated.then(resolve, reject);
			return Promise.race([
				updated.catch(() => {}),
				new Promise<void>((done) => setTimeout(done, LONGEST_HOLD)),
			]);
		});
		fade.ready.catch(() => {});
		fade.finished.catch(() => {});
	});
}
