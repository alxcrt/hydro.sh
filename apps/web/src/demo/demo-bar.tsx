import { Link } from "@tanstack/react-router";
import { useSyncExternalStore } from "react";
import { Icons } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { useDemo } from "./demo-context";

export function DemoBar({ isSignedIn }: { isSignedIn: boolean }) {
	const demo = useDemo();
	if (!demo) throw new Error("DemoBar must be inside DemoProvider");

	const { subscribe, getState, takeSip } = demo.bluetooth;
	const bottle = useSyncExternalStore(subscribe, getState, getState);

	return (
		<aside
			aria-label="Demo"
			className="sticky bottom-0 z-10 flex flex-col gap-3 border-t border-(--stroke-soft-200) bg-(--bg-white-0) px-4 py-3 sm:flex-row sm:items-center sm:justify-between lg:px-8"
		>
			<p className="text-paragraph-sm text-(--text-sub-600)">
				<strong className="font-semibold text-(--text-strong-950)">
					This is a demo.
				</strong>{" "}
				Sample data, simulated bottle, nothing is saved.
			</p>
			<div className="flex shrink-0 gap-2">
				<Button
					$type="neutral"
					$style="stroke"
					$size="sm"
					className="flex-1 whitespace-nowrap sm:flex-none"
					disabled={bottle !== "ready"}
					onClick={takeSip}
				>
					<Icons.waterDroplet className="h-4 w-4 text-(--color-blue-500)" />
					{bottle === "drinking" ? "Drinking..." : "Sip from the bottle"}
				</Button>
				<Button
					asChild
					$type="primary"
					$size="sm"
					className="flex-1 whitespace-nowrap sm:flex-none"
				>
					{isSignedIn ? (
						<Link to="/dashboard">My dashboard</Link>
					) : (
						<Link to="/login">Sign up free</Link>
					)}
				</Button>
			</div>
		</aside>
	);
}
