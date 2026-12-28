/**
 * What every Hydro spec checks and does. A spec starts with:
 *
 *   export * from "./shared.ts";
 */
import { always } from "@antithesishq/bombadil";
import { extract } from "@antithesishq/bombadil/browser";

export * from "@antithesishq/bombadil/browser/defaults";

const sideways = extract(({ document }) => {
	const page = document.documentElement;
	return page ? page.scrollWidth - page.clientWidth : 0;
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
