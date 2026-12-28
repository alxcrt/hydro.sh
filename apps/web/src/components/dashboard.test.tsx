import { afterEach, expect, setSystemTime, test } from "bun:test";
import { createTanstackQueryUtils } from "@orpc/tanstack-query";
import {
	MutationCache,
	QueryClient,
	QueryClientProvider,
} from "@tanstack/react-query";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { createDemoClient } from "@/demo/demo-client";
import { ORPCContext } from "@/hooks/use-orpc";
import { Dashboard } from "./dashboard";
import { WaterIntakeForm } from "./water-intake-form";

afterEach(() => {
	cleanup();
	setSystemTime();
});

test("a slow or rejected intake cannot be submitted twice or lose the amount", async () => {
	const api = createDemoClient();
	const save = api.waterIntake.create;
	const first = Promise.withResolvers<never>();
	const writes: number[] = [];
	api.waterIntake.create = async (input) => {
		writes.push(input.amount);
		if (writes.length === 1) return first.promise;
		return save(input);
	};
	const failures: Error[] = [];
	const client = new QueryClient({
		mutationCache: new MutationCache({
			onError: (error) => {
				failures.push(error);
			},
		}),
	});
	const page = renderDashboard(api, client);
	const add = page.getByRole("button", {
		name: "Add Water",
	}) as HTMLButtonElement;
	const quick = page.getByRole("button", {
		name: "100ml",
	}) as HTMLButtonElement;
	const amount = page.getByRole("spinbutton") as HTMLInputElement;
	fireEvent.click(page.getByText("750ml"));
	fireEvent.click(add);
	await waitFor(() => expect(quick.disabled).toBe(true));
	const locked = add.disabled;
	first.reject(new Error("Service unavailable"));
	await waitFor(() => expect(quick.disabled).toBe(false));
	expect(failures).toHaveLength(1);
	expect(locked).toBe(true);
	expect(amount.value).toBe("750");
	fireEvent.click(add);
	await waitFor(() => expect(amount.value).toBe("250"));
	expect(writes).toEqual([750, 750]);
});

function renderDashboard(api = createDemoClient(), client = new QueryClient()) {
	return render(
		<QueryClientProvider client={client}>
			<ORPCContext value={createTanstackQueryUtils(api)}>
				<Dashboard />
			</ORPCContext>
		</QueryClientProvider>,
	);
}

test("returning after midnight shows only the new day's water", async () => {
	setSystemTime(new Date(2026, 11, 28, 21));
	const page = renderDashboard();
	const total = () =>
		Number(page.getByText("of 2500 ml").previousElementSibling?.textContent);
	await waitFor(() => expect(total()).toBeGreaterThan(0));
	setSystemTime(new Date(2026, 11, 29, 8));
	fireEvent.focus(window);
	fireEvent.click(page.getByRole("button", { name: "100ml" }));
	await waitFor(() => expect(total()).toBe(100));
	expect(page.getByText("Today's Log").parentElement?.textContent).toContain(
		"100mlManual",
	);
});

test("pending and failed reads never claim zero intake or empty history", async () => {
	const api = createDemoClient();
	const reads = Promise.withResolvers<never>();
	api.waterIntake.list = api.waterIntake.summary = () => reads.promise;
	const page = renderDashboard(
		api,
		new QueryClient({ defaultOptions: { queries: { retry: false } } }),
	);
	const hasEmptyLog = () => page.queryByText("No entries yet") !== null;
	const hasZeroProgress = () =>
		page.queryByText("of 2500 ml")?.previousElementSibling?.textContent === "0";
	const pending = [hasEmptyLog(), hasZeroProgress()];
	reads.reject(new Error("Service unavailable"));
	expect(pending).toEqual([false, false]);
	await page.findByText("Could not load today’s log");
	await page.findByText("Could not load today’s progress");
	expect([hasEmptyLog(), hasZeroProgress()]).toEqual([false, false]);
});

test("Add Water cannot submit a native form before hydration", () => {
	const host = document.createElement("div");
	host.innerHTML = renderToStaticMarkup(
		<WaterIntakeForm isPending={false} onAddWater={() => {}} />,
	);
	expect(
		host.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled,
	).toBe(true);
	expect(
		host.querySelector<HTMLInputElement>('input[type="number"]')?.disabled,
	).toBe(true);
});

test("rapid manual and quick clicks share one pending save", async () => {
	const api = createDemoClient();
	const save = api.waterIntake.create;
	const writes: number[] = [];
	const cache = new QueryClient();
	api.waterIntake.create = async (input) => {
		writes.push(input.amount);
		return save(input);
	};
	const page = renderDashboard(api, cache);
	const add = page.getByRole("button", { name: "Add Water" });
	const quick = page.getByRole("button", { name: "100ml" });
	fireEvent.click(page.getByText("750ml"));
	fireEvent.click(add);
	fireEvent.click(add);
	fireEvent.click(quick);
	await waitFor(() => expect(cache.isMutating()).toBe(0));
	expect(writes).toEqual([750]);
});

test("a save refreshes the log even when its initial read is still pending", async () => {
	const api = createDemoClient();
	const list = api.waterIntake.list;
	const initial = Promise.withResolvers<never[]>();
	let reads = 0;
	api.waterIntake.list = (input) =>
		++reads === 1 ? initial.promise : list(input);
	const page = renderDashboard(api);
	fireEvent.click(page.getByRole("button", { name: "100ml" }));
	await waitFor(() =>
		expect(page.getByText("Today's Log").parentElement?.textContent).toContain(
			"100mlManual",
		),
	);
	initial.resolve([]);
});
