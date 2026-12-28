import { afterEach, beforeEach, expect, spyOn, test } from "bun:test";
import {
	createMemoryHistory,
	createRootRoute,
	createRoute,
	createRouter,
	RouterContextProvider,
} from "@tanstack/react-router";
import {
	act,
	cleanup,
	fireEvent,
	render,
	within,
} from "@testing-library/react";
import { Dashboard } from "@/components/dashboard";
import { DemoBar } from "./demo-bar";
import { DemoProvider } from "./demo-provider";

let network: ReturnType<typeof spyOn>;

beforeEach(() => {
	network = spyOn(globalThis, "fetch").mockImplementation((() => {
		throw new Error("The demo must not use the network");
	}) as never);
});
afterEach(() => {
	cleanup();
	network.mockRestore();
});

const wait = (ms: number) =>
	act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

function renderDemo() {
	const rootRoute = createRootRoute();
	const router = createRouter({
		routeTree: rootRoute.addChildren(
			["/login", "/dashboard"].map((path) =>
				createRoute({ getParentRoute: () => rootRoute, path }),
			),
		),
		history: createMemoryHistory({ initialEntries: ["/demo"] }),
	});
	const { container } = render(
		<RouterContextProvider router={router as never}>
			<DemoProvider>
				<Dashboard />
				<DemoBar isSignedIn={false} />
			</DemoProvider>
		</RouterContextProvider>,
	);
	const page = within(container);
	return {
		page,
		total: () =>
			Number(page.getByText("of 2500 ml").previousElementSibling?.textContent),
		log: () =>
			page.getByText("Today's Log").parentElement?.querySelector(".divide-y")
				?.firstElementChild?.textContent,
	};
}

test("opens full, and quick add moves the total and the log", async () => {
	const { page, total, log } = renderDemo();
	await wait(50);

	const before = total();
	expect(before).toBeGreaterThan(0);
	expect(page.getByText("Sign up free").closest("a")?.pathname).toBe("/login");

	fireEvent.click(page.getAllByText("500ml")[0]);
	await wait(50);

	expect(total()).toBe(before + 500);
	expect(log()).toContain("500mlManual");
	expect(network).not.toHaveBeenCalled();
});

test("the simulated bottle sips by itself once, then on request", async () => {
	const { page, total, log } = renderDemo();
	await wait(300);
	const before = total();
	expect(page.getByText("Simulated bottle")).toBeTruthy();

	await wait(5_000);
	expect(total()).toBe(before + 224);
	expect(log()).toContain("224mlDemo bottle");

	fireEvent.click(page.getByText("Sip from the bottle"));
	await wait(50);
	expect(page.getByText("Drinking...")).toBeTruthy();
	await wait(2_400);

	// Exactly one entry per sip: a second subscription would log it twice.
	expect(total()).toBe(before + 224 + 192);
	expect(network).not.toHaveBeenCalled();
}, 15_000);

test("disconnecting mid-sip logs nothing, and it can connect again", async () => {
	const { page, total } = renderDemo();
	await wait(300);
	const before = total();
	fireEvent.click(page.getByText("Sip from the bottle"));
	await wait(50);
	fireEvent.click(page.getByText("Disconnect"));
	await wait(2_500);
	expect(total()).toBe(before);
	expect(page.queryByText("Active")).toBeNull();

	fireEvent.click(page.getByText("Connect"));
	await wait(300);
	expect(page.getByText("Simulated bottle")).toBeTruthy();
	fireEvent.click(page.getByText("Sip from the bottle"));
	await wait(2_500);
	expect(total()).toBeGreaterThan(before);
}, 15_000);

test("removing a connected bottle's card disconnects that bottle", async () => {
	const { page } = renderDemo();
	await wait(300);
	const buttons = page
		.getByText("Smart Bottles")
		.parentElement?.querySelectorAll("button") as NodeListOf<HTMLElement>;
	fireEvent.click(buttons[0]);
	await wait(300);
	expect(page.getAllByText("Disconnect")).toHaveLength(2);

	fireEvent.click(page.getAllByText("Disconnect")[0]);
	const sip = page.getByText("Sip from the bottle").closest("button");
	expect(sip?.disabled).toBe(false);

	// The minus button is the first one now that there are two cards.
	fireEvent.click(
		page
			.getByText("Smart Bottles")
			.parentElement?.querySelector("button") as HTMLElement,
	);
	await wait(50);
	expect(page.queryByText("Disconnect")).toBeNull();
	expect(sip?.disabled).toBe(true);
}, 15_000);
