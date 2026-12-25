import { createTanstackQueryUtils } from "@orpc/tanstack-query";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode, useEffect, useState } from "react";
import { ORPCContext } from "@/hooks/use-orpc";
import { createDemoClient } from "./demo-client";
import { DemoContext } from "./demo-context";
import { createSimulatedBluetooth } from "./simulated-bluetooth";

/**
 * Runs the real screens on sample data. It swaps the API client, the query
 * cache and Bluetooth for in-memory ones; a reload starts a fresh demo.
 */
export function DemoProvider({ children }: { children: ReactNode }) {
	const [queryClient] = useState(() => new QueryClient());
	const [orpc] = useState(() => createTanstackQueryUtils(createDemoClient()));
	const [demo] = useState(() => ({ bluetooth: createSimulatedBluetooth() }));

	useEffect(() => () => demo.bluetooth.stop(), [demo]);

	return (
		<QueryClientProvider client={queryClient}>
			<ORPCContext value={orpc}>
				<DemoContext value={demo}>{children}</DemoContext>
			</ORPCContext>
		</QueryClientProvider>
	);
}
