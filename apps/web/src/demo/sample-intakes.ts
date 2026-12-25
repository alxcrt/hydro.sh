import { startOfDay } from "date-fns";

export type SampleIntake = {
	amount: number;
	timestamp: Date;
	source: "bottle" | "manual";
	bottleBrand: string;
};

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

// Bottle sips are whole percentages of a 640 ml bottle, as the real one sends.
const POURS = [
	{ amount: 300, source: "manual" },
	{ amount: 224, source: "bottle" },
	{ amount: 288, source: "bottle" },
	{ amount: 192, source: "bottle" },
	{ amount: 250, source: "manual" },
	{ amount: 256, source: "bottle" },
	{ amount: 224, source: "bottle" },
] as const;

// Small shifts so the times do not look machine-made.
const JITTER = [0, 0.22, -0.18, 0.12, -0.25, 0.16, -0.1];

/**
 * A believable day so far, in the visitor's own time zone. Every entry is
 * today and in the past, and the total stays under the goal, so there is
 * something left to fill.
 */
export function createSampleIntakes(now: Date): SampleIntake[] {
	const midnight = startOfDay(now).getTime();
	const last = Math.max(midnight, now.getTime() - 12 * MINUTE);
	const wakeUp = midnight + 7 * HOUR + 10 * MINUTE;
	const first =
		last - wakeUp >= 2 * HOUR ? wakeUp : Math.max(midnight, last - 3 * HOUR);

	const span = last - first;
	const count = Math.min(
		POURS.length,
		Math.max(1, Math.min(3, Math.floor(span / (20 * MINUTE)))) +
			Math.floor(span / (3 * HOUR)),
	);
	const step = count > 1 ? span / (count - 1) : 0;

	return POURS.slice(0, count).map(({ amount, source }, index) => {
		const jitter = index === count - 1 ? 0 : JITTER[index] * step;
		return {
			amount,
			source,
			timestamp: new Date(first + index * step + jitter),
			bottleBrand: source === "bottle" ? "Demo bottle" : "Manual",
		};
	});
}
