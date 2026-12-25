import type { AppRouter } from "@hydro.sh/server/src/routers";
import type { RouterClient } from "@orpc/server";
import { createSampleIntakes } from "./sample-intakes";

type Client = RouterClient<AppRouter>;
type WaterIntake = Awaited<ReturnType<Client["waterIntake"]["create"]>>;

const DEMO_USER_ID = "demo";

async function notInDemo(): Promise<never> {
	throw new Error("This is not available in the demo");
}

/**
 * The server's API, answered from this tab's memory. It has no network access,
 * so a demo visitor cannot reach real data. Typing it as the full router client
 * makes the build fail when the real API changes shape and this does not.
 */
export function createDemoClient(now = new Date()): Client {
	const toRow = (
		intake: Parameters<Client["waterIntake"]["create"]>[0],
	): WaterIntake => ({
		...intake,
		id: crypto.randomUUID(),
		amount: intake.amount.toString(),
		createdAt: intake.timestamp,
		updatedAt: intake.timestamp,
		userId: DEMO_USER_ID,
	});

	const intakes = createSampleIntakes(now).map(toRow);

	const between = (startDate?: Date, endDate?: Date) =>
		intakes
			.filter(
				({ timestamp }) =>
					(!startDate || timestamp >= startDate) &&
					(!endDate || timestamp <= endDate),
			)
			.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

	return {
		healthCheck: async () => "OK",
		silviu: async () => "SAMSON",
		privateData: notInDemo,
		users: {
			me: async () => ({
				fullName: "Demo visitor",
				email: "Sample data",
				imageUrl: "",
				currentWorkspace: { id: "demo", name: "Demo", metadata: "{}" },
				apiKeys: [],
				workspaces: [],
				requestLimits: {
					totalRequests: 0,
					totalAllowedRequests: 0,
					remainingRequests: 0,
					plan: "free",
				},
			}),
			update: notInDemo,
		},
		devices: {
			list: async () => [],
			create: notInDemo,
			update: notInDemo,
			delete: notInDemo,
		},
		waterIntake: {
			list: async (input) => {
				const offset = input?.offset ?? 0;
				return between(input?.startDate, input?.endDate).slice(
					offset,
					offset + (input?.limit ?? 5),
				);
			},
			summary: async ({ startDate, endDate }) => {
				const rows = between(startDate, endDate);
				return {
					total: rows.reduce((sum, row) => sum + Number(row.amount), 0),
					entries: rows.length,
				};
			},
			create: async (input) => {
				const row = toRow(input);
				intakes.push(row);
				return row;
			},
		},
		stripe: { createCheckoutSession: notInDemo },
	};
}
