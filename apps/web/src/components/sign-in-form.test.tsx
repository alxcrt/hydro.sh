import { afterEach, expect, mock, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	createMemoryHistory,
	createRootRoute,
	createRoute,
	createRouter,
	RouterContextProvider,
	RouterProvider,
} from "@tanstack/react-router";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { renderToString } from "react-dom/server";

mock.module("@/lib/auth-client", () => ({
	authClient: {
		useSession: () => ({ isPending: false }),
		signIn: {
			email: async (_: unknown, { onSuccess }: { onSuccess: () => void }) =>
				onSuccess(),
		},
	},
}));
const { default: SignInForm } = await import("./sign-in-form");
const { default: SignUpForm } = await import("./sign-up-form");
const { Route: LoginRoute } = await import("@/routes/_auth/login");

afterEach(cleanup);

const wait = (ms: number) =>
	act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

/** Signs in from the login page at this address and says where that leads. */
async function signInFrom(address: string, queryClient = new QueryClient()) {
	const root = createRootRoute();
	const { component, validateSearch } = LoginRoute.options;
	const router = createRouter({
		routeTree: root.addChildren([
			createRoute({
				getParentRoute: () => root,
				path: "/login",
				component,
				validateSearch,
			}),
			...["/dashboard", "/devices"].map((path) =>
				createRoute({ getParentRoute: () => root, path }),
			),
		]),
		history: createMemoryHistory({ initialEntries: [address] }),
	});
	const page = render(
		<QueryClientProvider client={queryClient}>
			<RouterProvider router={router as never} />
		</QueryClientProvider>,
	);
	fireEvent.click(await page.findByText("Sign in", {}, { timeout: 5_000 }));
	fireEvent.change(page.getByPlaceholderText("Email"), {
		target: { value: "someone@example.com" },
	});
	fireEvent.change(page.getByPlaceholderText("Password"), {
		target: { value: "long enough" },
	});
	fireEvent.click(page.getByText("Sign in"));
	for (let i = 0; i < 40 && router.state.location.pathname === "/login"; i++) {
		await wait(50);
	}
	return router.state.location.href;
}

test("signing in leads back to the page that asked for it", async () => {
	expect(await signInFrom("/login?redirect_to=%2Fdevices%3Faction%3Dadd")).toBe(
		"/devices?action=add",
	);
});

test("signing in leads to the dashboard otherwise", async () => {
	expect(await signInFrom("/login")).toBe("/dashboard");
});

test("signing in forgets what the last account loaded", async () => {
	const queryClient = new QueryClient();
	queryClient.setQueryData(["me"], { name: "the last account" });
	await signInFrom("/login", queryClient);
	expect(queryClient.getQueryData(["me"])).toBeUndefined();
});

test("signing in never leads to another site", async () => {
	for (const address of ["https://evil.example", "//evil.example", "/\\evil"]) {
		const search = new URLSearchParams({ redirect_to: address });
		expect(await signInFrom(`/login?${search}`)).toBe("/dashboard");
		cleanup();
	}
});

test("the forms cannot be sent before the app has loaded", () => {
	const root = createRootRoute();
	const router = createRouter({ routeTree: root });
	const noop = () => {};
	for (const form of [
		<SignInForm key="in" redirectTo="/dashboard" onSwitchToSignUp={noop} />,
		<SignUpForm key="up" redirectTo="/dashboard" onSwitchToSignIn={noop} />,
	]) {
		document.body.innerHTML = renderToString(
			<QueryClientProvider client={new QueryClient()}>
				<RouterContextProvider router={router as never}>
					{form}
				</RouterContextProvider>
			</QueryClientProvider>,
		);
		const submit = document.querySelector<HTMLButtonElement>("[type=submit]");
		expect(submit?.disabled).toBe(true);
	}
	document.body.innerHTML = "";
});
