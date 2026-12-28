import { afterEach, expect, test } from "bun:test";
import { cleanup, render } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { DemoProvider } from "@/demo/demo-provider";
import { AddDeviceModal } from "./add-device-modal";

afterEach(cleanup);

test("Bluetooth support alone does not let Create submit an unpaired device", () => {
	Object.defineProperty(navigator, "bluetooth", {
		configurable: true,
		value: {},
	});
	try {
		const page = render(
			<NuqsTestingAdapter searchParams="?action=add&resource=device">
				<DemoProvider>
					<AddDeviceModal />
				</DemoProvider>
			</NuqsTestingAdapter>,
		);
		expect(page.getByText("Start Scanning")).toBeTruthy();
		expect(
			(page.getByRole("button", { name: "Create" }) as HTMLButtonElement)
				.disabled,
		).toBe(true);
	} finally {
		Reflect.deleteProperty(navigator, "bluetooth");
	}
});
