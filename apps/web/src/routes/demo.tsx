import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";
import { Dashboard } from "@/components/dashboard";
import { DemoBar } from "@/demo/demo-bar";
import { DemoProvider } from "@/demo/demo-provider";

const title = "Try Hydro.sh, no account needed";
const description =
	"Click around the real Hydro.sh dashboard with sample data and a simulated smart bottle. No login, nothing saved.";
const url = "https://hydro.alexcretu.com/demo";

export const Route = createFileRoute("/demo")({
	// The sample day follows the visitor's clock, which the server does not know.
	ssr: "data-only",
	head: () => ({
		meta: [
			{ title },
			{ name: "description", content: description },
			{ property: "og:url", content: url },
			{ property: "og:title", content: title },
			{ property: "og:description", content: description },
			{ name: "twitter:title", content: title },
			{ name: "twitter:description", content: description },
		],
		links: [{ rel: "canonical", href: url }],
	}),
	component: RouteComponent,
});

function RouteComponent() {
	const { session } = Route.useRouteContext();

	return (
		<DemoProvider>
			<AppShell>
				<Dashboard />
				<DemoBar isSignedIn={session !== null} />
			</AppShell>
		</DemoProvider>
	);
}
