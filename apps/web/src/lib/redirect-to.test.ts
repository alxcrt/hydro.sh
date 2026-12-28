import { expect, test } from "bun:test";
import { safeRedirect } from "./redirect-to";

test("only ever leads to a page of this site", () => {
	expect(safeRedirect("/devices?action=add#top")).toBe(
		"/devices?action=add#top",
	);
	for (const address of [
		undefined,
		"https://evil.example",
		"//evil.example",
		"/\\evil.example",
		"/.//evil.example",
		"/x/..//evil.example",
	]) {
		expect(safeRedirect(address)).toBe("/dashboard");
	}
});
