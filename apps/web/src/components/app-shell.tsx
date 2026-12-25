import type { ReactNode } from "react";
import Sidebar from "@/components/sidebar";

/** The frame around every signed-in page. The demo uses the same one. */
export function AppShell({ children }: { children: ReactNode }) {
	return (
		<div className="flex min-h-screen flex-col items-start lg:grid lg:grid-cols-[auto_minmax(0,1fr)]">
			<Sidebar />

			<div className="relative z-50 mx-auto flex w-full max-w-[1360px] flex-1 flex-col self-stretch">
				{children}
			</div>
		</div>
	);
}
