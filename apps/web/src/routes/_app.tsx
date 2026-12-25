import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";
import { AddDeviceModal } from "@/components/modals/add-device-modal";

export const Route = createFileRoute("/_app")({
	async beforeLoad({ context: { queryClient, orpc, ...context }, location }) {
		if (!context.session?.id) {
			throw redirect({
				to: "/login",
				search: {
					redirect_to: location.href,
				},
			});
		}

		await queryClient.prefetchQuery(orpc.users.me.queryOptions());
	},
	component: RouteComponent,
});

function RouteComponent() {
	return (
		<>
			<AppShell>
				<Outlet />
			</AppShell>

			<AddDeviceModal />
		</>
	);
}
