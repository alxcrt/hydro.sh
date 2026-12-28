/**
 * What every Hydro spec checks and does. A spec starts with:
 *
 *   export * from "./shared.ts";
 */
import { always } from "@antithesishq/bombadil";
import { actions, extract, weighted } from "@antithesishq/bombadil/browser";
import { defaultActions } from "@antithesishq/bombadil/browser/defaults";

export {
	noConsoleErrors,
	noHttpErrorCodes,
	noUncaughtExceptions,
	noUnhandledPromiseRejections,
} from "@antithesishq/bombadil/browser/defaults";

const isLoading = extract(
	({ document }) => document.querySelector("a, button, input") === null,
);

/**
 * The default actions, except that a page showing only its spinner is waited
 * for. With nothing to press, runs would otherwise reload it over and over and
 * hardly ever see the demo.
 */
export const hydroActions = weighted([
	[1, defaultActions.when(() => !isLoading.current)],
	[1, actions(() => (isLoading.current ? ["Wait"] : []))],
]);

const sideways = extract(({ document }) => {
	const page = document.documentElement;
	// While pages cross-fade, Chrome counts the scrollbar in the page's width.
	if (!page || page.matches(":active-view-transition")) return 0;
	return page.scrollWidth - page.clientWidth;
});

/** Hydro "works on any device" (README): no page is wider than its screen. */
export const noSidewaysScroll = always(() => sideways.current <= 1);

const toasts = extract(({ document }) =>
	Array.from(document.querySelectorAll("[data-sonner-toast]"), (toast) =>
		(toast.textContent ?? "").trim(),
	),
);

/** A toast is there to say something. */
export const noBlankToasts = always(() =>
	toasts.current.every(
		(text) => text !== "" && !/undefined|\[object/.test(text),
	),
);
