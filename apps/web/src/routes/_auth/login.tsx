import { createFileRoute, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import SignInForm from "@/components/sign-in-form";
import SignUpForm from "@/components/sign-up-form";
import { HOME, safeRedirect } from "@/lib/redirect-to";

export const Route = createFileRoute("/_auth/login")({
	validateSearch: (search: Record<string, unknown>) =>
		search.redirect_to === undefined
			? {}
			: { redirect_to: safeRedirect(search.redirect_to) },
	component: RouteComponent,
});

function RouteComponent() {
	// Not Route.useSearch(), so the page also works under a test's own routes.
	const search: { redirect_to?: string } = useSearch({ strict: false });
	const redirectTo = search.redirect_to ?? HOME;
	const [showSignIn, setShowSignIn] = useState(false);

	return showSignIn ? (
		<SignInForm
			redirectTo={redirectTo}
			onSwitchToSignUp={() => setShowSignIn(false)}
		/>
	) : (
		<SignUpForm
			redirectTo={redirectTo}
			onSwitchToSignIn={() => setShowSignIn(true)}
		/>
	);
}
