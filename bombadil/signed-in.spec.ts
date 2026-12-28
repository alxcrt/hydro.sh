export * from "./shared.ts";

import { always } from "@antithesishq/bombadil";
import { actions, extract } from "@antithesishq/bombadil/browser";

const dashboard = extract(({ document }) => {
	const manual = document.querySelector<HTMLInputElement>(
		'form input[type="number"]',
	);
	const quick = [
		...document.querySelectorAll<HTMLButtonElement>("button"),
	].filter((b) => !b.closest("form") && /^\d+ml$/.test(b.textContent.trim()));
	const progress = document
		.querySelector("#progressGradient")
		?.closest("svg")?.nextElementSibling;
	const [amount, goal, percent] = [...(progress?.children ?? [])].map((e) =>
		Number(e.textContent.replace(/[^\d.]/g, "")),
	);
	const log = [...document.querySelectorAll("h2")].find(
		(e) => e.textContent === "Today's Log",
	)?.nextElementSibling?.nextElementSibling;
	const theme = document.querySelector("[role=menuitem] [role=switch]");
	return {
		focused: !!manual && document.activeElement === manual,
		pending: quick.some((b) => b.disabled),
		submit:
			manual?.form?.querySelector<HTMLButtonElement>("button[type=submit]")
				?.disabled ?? null,
		progress:
			!progress ||
			(goal === 2500 &&
				amount >= 0 &&
				percent === Math.min(100, Math.round((100 * amount) / goal))),
		entries: [...(log?.children ?? [])].map((e) => e.textContent),
		theme:
			!theme ||
			(theme.getAttribute("aria-checked") === "true") ===
				document.documentElement.classList.contains("dark"),
	};
});
// Manual and quick add submit the same intake. Both must prevent repeat submissions.
export const noRepeatSubmit = always(
	() => !dashboard.current.pending || dashboard.current.submit !== false,
);
// Today's Progress shows the percentage of the displayed daily target.
export const progressMatchesTotal = always(() => dashboard.current.progress);
// Today's Log lists up to five recent entries, each with a volume and a time.
export const recentHistory = always(() => {
	const rows = dashboard.current.entries;
	return (
		rows.length <= 5 &&
		rows.every((row) =>
			row.includes("No entries yet")
				? rows.length === 1
				: /\d+ml.*\d+:\d\d [AP]M/.test(row),
		)
	);
});
export const darkModeMatchesSwitch = always(() => dashboard.current.theme);
export const enterAmount = actions(() =>
	dashboard.current.focused
		? [{ TypeText: { text: { Regexp: "-?[0-9]{1,6}" } } }]
		: [],
);

// Without a paired device there is no Bluetooth name or identifier to save.
const device = extract(({ document }) => {
	const create = document.querySelector<HTMLButtonElement>(
		'button[form="create-api-key-form"]',
	);
	return {
		createEnabled: !!create && !create.disabled,
		selected: !!document.querySelector("#create-api-key-form input[name=name]"),
		disconnected: [...document.querySelectorAll("span")]
			.filter((s) => s.textContent === "No device connected")
			.map((s) => s.parentElement?.parentElement?.textContent ?? ""),
	};
});
export const deviceRequired = always(
	() => !device.current.createEnabled || device.current.selected,
);
export const unpairedBottleHasPairingHint = always(() =>
	device.current.disconnected.every((status) =>
		status.includes("Tap connect to pair your bottle"),
	),
);
