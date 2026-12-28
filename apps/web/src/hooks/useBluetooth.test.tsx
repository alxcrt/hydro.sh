import { afterEach, expect, test } from "bun:test";
import { act, cleanup, renderHook } from "@testing-library/react";
import { useBluetooth } from "./useBluetooth";

/** The parts of a BluetoothDevice the hook uses, with the events Chrome sends. */
class FakeDevice extends EventTarget {
	connects = 0;
	characteristic = Object.assign(new EventTarget(), {
		value: new DataView(new ArrayBuffer(1)),
		startNotifications: async () => {},
		stopNotifications: async () => {},
	});
	gatt = {
		connected: false,
		connect: async () => {
			this.connects++;
			this.gatt.connected = true;
			return this.gatt;
		},
		// Chrome fires this event for the page's own disconnect() too.
		disconnect: () => {
			this.gatt.connected = false;
			this.dispatchEvent(new Event("gattserverdisconnected"));
		},
		getPrimaryService: async () => ({
			getCharacteristic: async () => this.characteristic,
		}),
	};
}

const SERVICE = { serviceUUID: "service", characteristicUUID: "sips" };
const wait = (ms: number) =>
	act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

async function connectBottle() {
	const bottle = new FakeDevice();
	Object.defineProperty(navigator, "bluetooth", {
		configurable: true,
		value: { requestDevice: async () => bottle },
	});
	const hook = renderHook(() => useBluetooth({ reconnectDelay: 20 }));
	await act(() => hook.result.current.connect());
	expect(hook.result.current.isConnected).toBe(true);
	return { bottle, ...hook };
}

afterEach(() => {
	cleanup();
	Reflect.deleteProperty(navigator, "bluetooth");
});

test("a bottle that drops out is connected again", async () => {
	const { bottle, result } = await connectBottle();
	act(() => bottle.gatt.disconnect());
	expect(result.current.isConnected).toBe(false);
	await wait(60);
	expect(result.current.isConnected).toBe(true);
	expect(bottle.connects).toBe(2);
});

test("a bottle you disconnect stays disconnected", async () => {
	const { bottle, result } = await connectBottle();
	await act(() => result.current.disconnect());
	await wait(60);
	expect(result.current.isConnected).toBe(false);
	expect(result.current.device).toBeNull();
	expect(bottle.connects).toBe(1);
});

test("leaving the page lets go of the bottle", async () => {
	const { bottle, result, unmount } = await connectBottle();
	let sips = 0;
	await act(async () => {
		await result.current.subscribeToNotifications(SERVICE, () => sips++);
	});
	bottle.characteristic.dispatchEvent(new Event("characteristicvaluechanged"));
	expect(sips).toBe(1);

	unmount();
	await wait(60);
	expect(bottle.gatt.connected).toBe(false);
	expect(bottle.connects).toBe(1);
	// Coming back and connecting again must not log each sip twice.
	bottle.characteristic.dispatchEvent(new Event("characteristicvaluechanged"));
	expect(sips).toBe(1);
});

test("connecting by hand restores automatic reconnection", async () => {
	const { bottle, result } = await connectBottle();
	const connect = bottle.gatt.connect;
	bottle.gatt.connect = async () => {
		throw new Error("Out of range");
	};
	act(() => bottle.gatt.disconnect());
	await wait(150);
	expect(result.current.error).toContain("Failed to reconnect");

	bottle.gatt.connect = connect;
	await act(() => result.current.connect());
	act(() => bottle.gatt.disconnect());
	await wait(60);
	expect(result.current.isConnected).toBe(true);
});
