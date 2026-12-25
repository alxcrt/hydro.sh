import { createContext, use } from "react";
import type { SimulatedBluetooth } from "./simulated-bluetooth";

/** Set only under /demo. Null everywhere in the signed-in app. */
export const DemoContext = createContext<{
	bluetooth: SimulatedBluetooth;
} | null>(null);

export function useDemo() {
	return use(DemoContext);
}
