/** The landing page, the sign-in screens and the no-login demo. */
import { always, eventually, next, now } from "@antithesishq/bombadil";
import {
	actions,
	extract,
	getFingerprint,
} from "@antithesishq/bombadil/browser";

export * from "./shared.ts";

const path = extract(({ window }) => window.location.pathname);

// --- Landing page -----------------------------------------------------------

const status = extract(({ document }) => {
	const text = document.body?.textContent ?? "";
	return (
		["Connecting...", "Service Offline", "All Systems Online"].find((label) =>
			text.includes(label),
		) ?? null
	);
});

/** The API is up for the whole run, so the status light must come to say so. */
export const statusTurnsOnline = always(
	now(() => path.current === "/" && status.current !== null).implies(
		eventually(
			() => path.current !== "/" || status.current === "All Systems Online",
		).within(10, "seconds"),
	),
);

// --- Sign-in screens --------------------------------------------------------

const form = extract(({ document, window }) => {
	if (window.location.pathname !== "/login") return null;
	const value = (name: string) =>
		document.querySelector<HTMLInputElement>(`form input[name="${name}"]`)
			?.value ?? null;
	const submit = document.querySelector<HTMLButtonElement>(
		"form button[type=submit]",
	);
	return {
		page: window.performance.timeOrigin,
		title:
			document.querySelector("form")?.parentElement?.querySelector("h1")
				?.textContent ?? null,
		name: value("name"),
		email: value("email"),
		password: value("password"),
		errors: Array.from(
			document.querySelectorAll("form p"),
			(error) => error.textContent ?? "",
		),
		submit: submit?.textContent ?? null,
		canSubmit: submit !== null && !submit.disabled,
	};
});

const emptyField = extract(({ document }) => {
	const field = Array.from(
		document.querySelectorAll<HTMLInputElement>("form input[name]"),
	).find((input) => input.value === "");
	if (!field || document.location.pathname !== "/login") return null;
	const { x, y, width, height } = field.getBoundingClientRect();
	return {
		name: field.name,
		isFocused: document.activeElement === field,
		fingerprint: getFingerprint(field),
		point: { x: x + width / 2, y: y + height / 2 },
	};
});

/**
 * Fills the form field by field, beside the default actions. Those alone never
 * got three valid fields in a row, so nobody ever signed up. The few addresses
 * and the one password are what lets a later sign-in match an account.
 */
export const fillSignInForm = actions(() => {
	const field = emptyField.current;
	if (!field) return [];
	if (!field.isFocused) {
		return [{ Click: { fingerprint: field.fingerprint, point: field.point } }];
	}
	const text = {
		name: "[A-Za-z ]{0,20}",
		email: "visitor[0-9]@example\\.com",
		password: "correct horse",
	}[field.name];
	return text ? [{ TypeText: { text: { Regexp: text } } }] : [];
});

/** "Creating account..." and "Signing in..." come to an end. */
export const submittingEnds = always(
	now(() => /\.\.\.$/.test(form.current?.submit ?? "")).implies(
		eventually(() => !/\.\.\.$/.test(form.current?.submit ?? "")).within(
			10,
			"seconds",
		),
	),
);

const signedInToast = extract(({ document }) =>
	Array.from(document.querySelectorAll("[data-sonner-toast]")).some((toast) =>
		toast.textContent?.includes("Sign in successful"),
	),
);

/** A successful sign-in leaves the sign-in screen. */
export const signingInLeavesLogin = always(
	now(() => signedInToast.current).implies(
		eventually(() => path.current !== "/login").within(10, "seconds"),
	),
);

// Only addresses that are valid beyond doubt, so this restates no parser.
const plainEmail = /^[a-z0-9]+@[a-z0-9]+\.[a-z]{2,}$/i;
const emailIsValid = () => plainEmail.test(form.current?.email ?? "");
const passwordIsValid = () => (form.current?.password ?? "").length >= 8;
const nameIsValid = () =>
	form.current?.name === null || (form.current?.name ?? "").length >= 2;
const says = (error: string) => form.current?.errors.includes(error) ?? false;

const query = extract(({ window }) => window.location.search);

/** A password is never part of an address, where logs and history keep it. */
export const passwordStaysOutOfTheAddress = always(
	() => !query.current.includes("password="),
);

/** "Invalid email address" goes away once the address is valid. */
export const emailErrorIsTrue = always(
	now(() => emailIsValid() && says("Invalid email address")).implies(
		eventually(() => !emailIsValid() || !says("Invalid email address")).within(
			2,
			"seconds",
		),
	),
);

/** "Password must be at least 8 characters" goes away at 8 characters. */
export const passwordErrorIsTrue = always(
	now(
		() => passwordIsValid() && says("Password must be at least 8 characters"),
	).implies(
		eventually(
			() =>
				!passwordIsValid() || !says("Password must be at least 8 characters"),
		).within(2, "seconds"),
	),
);

/** "Name must be at least 2 characters" goes away at 2 characters. */
export const nameErrorIsTrue = always(
	now(
		() => nameIsValid() && says("Name must be at least 2 characters"),
	).implies(
		eventually(
			() => !nameIsValid() || !says("Name must be at least 2 characters"),
		).within(2, "seconds"),
	),
);

/** A correctly filled form can be sent, also after a refused attempt. */
export const validFormCanBeSent = always(
	now(() => emailIsValid() && passwordIsValid() && nameIsValid()).implies(
		eventually(
			() =>
				form.current?.canSubmit === true ||
				!(emailIsValid() && passwordIsValid() && nameIsValid()),
		).within(10, "seconds"),
	),
);

/** The sign-in screen shows a form, not a spinner that never ends. */
export const loginShowsAForm = always(
	now(() => path.current === "/login").implies(
		eventually(
			() => path.current !== "/login" || form.current?.submit != null,
		).within(10, "seconds"),
	),
);

/** What a visitor typed stays while the page is left alone. */
const lastAction = extract(({ lastAction }) =>
	lastAction === null
		? null
		: typeof lastAction === "string"
			? lastAction
			: Object.keys(lastAction)[0],
);
export const typedTextStays = always(() => {
	const before = form.current;
	if (!before?.submit) return true;
	return next(() => {
		const after = form.current;
		const passive = ["Wait", "Scroll", "Hover"].includes(
			lastAction.current ?? "",
		);
		// A sign-up that was still on its way may swap the form for the next one.
		// "Continue with Google" leaves for another site, so its form is a new one.
		if (after?.page !== before.page) return true;
		if (!passive || !after?.submit || after.title !== before.title) return true;
		return (
			after.name === before.name &&
			after.email === before.email &&
			after.password === before.password
		);
	});
});

// --- Demo -------------------------------------------------------------------

const demo = extract(({ document, window }) => {
	// The demo is still on the page for a moment after leaving its address.
	if (window.location.pathname !== "/demo") return null;
	const bar = document.querySelector('aside[aria-label="Demo"]');
	const button = bar?.querySelector("button");
	if (!bar || !button) return null;
	const labels = Array.from(document.querySelectorAll("button"), (element) =>
		(element.textContent ?? "").trim(),
	);
	const cards = labels.filter((label) =>
		["Connect", "Connecting", "Disconnect"].includes(label),
	);
	const total = Array.from(document.querySelectorAll("span")).find((span) =>
		/^of \d+ ml$/.test(span.textContent ?? ""),
	)?.previousElementSibling?.textContent;
	return {
		total: Number(total),
		cards: cards.length,
		connected: cards.filter((label) => label === "Disconnect").length,
		canSip: !button.disabled,
		isDrinking: (button.textContent ?? "").includes("Drinking..."),
		apiCalls: window.performance
			.getEntriesByType("resource")
			.filter(({ name }) => new URL(name).pathname.startsWith("/rpc/")).length,
	};
});

/** The bar offers a sip only from a bottle that a card shows as connected. */
export const sipNeedsAConnectedBottle = always(
	() => !demo.current?.canSip || (demo.current?.connected ?? 0) > 0,
);

/** A connected bottle can be sipped from. */
export const connectedBottleCanSip = always(
	now(() => (demo.current?.connected ?? 0) > 0).implies(
		eventually(
			() =>
				demo.current === null ||
				demo.current.connected === 0 ||
				demo.current.canSip,
		).within(8, "seconds"),
	),
);

/** A finished sip lands in the total ("tracks every sip"). */
export const sipsAreCounted = always(() => {
	const before = demo.current;
	if (!before?.isDrinking) return true;
	return next(() => {
		const after = demo.current;
		const finished =
			after?.canSip === true && after.connected === before.connected;
		return now(() => finished).implies(
			eventually(
				() => demo.current === null || demo.current.total > before.total,
			).within(3, "seconds"),
		);
	});
});

/** "Sample data, simulated bottle": the demo never asks the real API. */
export const demoStaysOffTheApi = always(() => {
	const before = demo.current;
	if (!before) return true;
	return next(
		() => demo.current === null || demo.current.apiCalls <= before.apiCalls,
	);
});
