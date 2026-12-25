import { expect, test } from "bun:test";
import { startOfDay } from "date-fns";
import { createSampleIntakes } from "./sample-intakes";

test("at every minute of the day, the sample is today, past and under goal", () => {
	for (let minute = 0; minute < 24 * 60; minute++) {
		const now = new Date(2026, 11, 25, 0, minute, 30);
		const intakes = createSampleIntakes(now);
		const times = intakes.map(({ timestamp }) => timestamp.getTime());

		expect(intakes.length).toBeGreaterThan(0);
		expect(Math.min(...times)).toBeGreaterThanOrEqual(
			startOfDay(now).getTime(),
		);
		expect(Math.max(...times)).toBeLessThanOrEqual(now.getTime());
		expect(times).toEqual(times.toSorted((a, b) => a - b));
		expect(intakes.reduce((sum, { amount }) => sum + amount, 0)).toBeLessThan(
			2000,
		);
	}
});

test("a daytime visitor sees a day already under way", () => {
	const total = (hour: number) =>
		createSampleIntakes(new Date(2026, 11, 25, hour)).reduce(
			(sum, { amount }) => sum + amount,
			0,
		);
	expect(total(10)).toBeGreaterThan(700);
	expect(total(15)).toBeGreaterThan(1000);
	expect(total(21)).toBeGreaterThan(1500);
});
