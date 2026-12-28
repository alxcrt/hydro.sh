import { DATA_POINT, DEBUG } from "@hydro.sh/common";

const BATTERY = "00002a19-0000-1000-8000-00805f9b34fb";
const TILTED = 129;
const FIRST_SIP_DELAY = 2_500;
const DRINKING_TIME = 2_200;

// Percent of the 640 ml bottle, the unit the real bottle reports.
const SIP_PERCENTS = [35, 30, 45, 25, 40];

export type SimulatedBottleState = "disconnected" | "ready" | "drinking";

const bytes = (...values: number[]) =>
	new DataView(Uint8Array.from(values).buffer);

function sipPacket(percent: number, total: number) {
	const packet = new DataView(new ArrayBuffer(16));
	packet.setUint8(1, percent);
	packet.setUint16(2, total, true);
	return packet;
}

class Characteristic extends EventTarget {
	value: DataView;
	constructor(
		initial: DataView,
		private onSubscribe?: () => void,
	) {
		super();
		this.value = initial;
	}
	async readValue() {
		return this.value;
	}
	async writeValue() {}
	async startNotifications() {
		this.onSubscribe?.();
		return this;
	}
	async stopNotifications() {
		return this;
	}
	notify(value: DataView) {
		this.value = value;
		this.dispatchEvent(new Event("characteristicvaluechanged"));
	}
}

class SimulatedBottle extends EventTarget {
	readonly id = crypto.randomUUID();
	readonly name = "Simulated bottle";
	readonly sip = new Characteristic(sipPacket(0, 0));
	readonly debug: Characteristic;
	readonly gatt;

	constructor(onReady: () => void, onDisconnect: () => void) {
		super();
		// The app subscribes to this one last, so from here on it hears everything.
		this.debug = new Characteristic(bytes(0), onReady);
		const other = new Characteristic(bytes(82));
		const characteristics = new Map([
			[DATA_POINT.toLowerCase(), this.sip],
			[DEBUG.toLowerCase(), this.debug],
			[BATTERY, other],
		]);
		const gatt = {
			connected: false,
			connect: async () => {
				gatt.connected = true;
				return gatt;
			},
			disconnect: () => {
				gatt.connected = false;
				this.debug.notify(bytes(0));
				onDisconnect();
				// Chrome sends this for the page's own disconnect() too.
				this.dispatchEvent(new Event("gattserverdisconnected"));
			},
			getPrimaryService: async () => ({
				getCharacteristic: async (uuid: string) =>
					characteristics.get(uuid) ?? other,
			}),
		};
		this.gatt = gatt;
	}
}

/**
 * Stands in for `navigator.bluetooth` in the demo. It speaks the bottle's own
 * packets, so the app's real pairing, sip parsing and sync code runs unchanged.
 */
export function createSimulatedBluetooth() {
	let bottles: SimulatedBottle[] = [];
	let state: SimulatedBottleState = "disconnected";
	let hasSipped = false;
	let sipCount = 0;
	let total = 0;
	let timer: ReturnType<typeof setTimeout> | undefined;
	const listeners = new Set<() => void>();

	const setState = (next: SimulatedBottleState) => {
		state = next;
		for (const listener of listeners) listener();
	};

	/** Tilt the bottle, drink, then let it sync. */
	const takeSip = () => {
		const bottle = bottles[0];
		if (state !== "ready" || !bottle) return;
		clearTimeout(timer);
		hasSipped = true;
		setState("drinking");
		bottle.debug.notify(bytes(TILTED));
		timer = setTimeout(() => {
			const percent = SIP_PERCENTS[sipCount++ % SIP_PERCENTS.length];
			total += (640 * percent) / 100;
			bottle.debug.notify(bytes(0));
			bottle.sip.notify(sipPacket(percent, total));
			setState("ready");
		}, DRINKING_TIME);
	};

	const requestDevice = async () => {
		const bottle = new SimulatedBottle(
			() => {
				bottles.push(bottle);
				if (state !== "disconnected") return;
				setState("ready");
				// The first sip happens by itself, so visitors see what the app does.
				if (!hasSipped) timer = setTimeout(takeSip, FIRST_SIP_DELAY);
			},
			() => {
				const wasActive = bottles[0] === bottle;
				bottles = bottles.filter((other) => other !== bottle);
				if (!wasActive) return;
				clearTimeout(timer);
				setState(bottles.length > 0 ? "ready" : "disconnected");
			},
		);
		return bottle as unknown as BluetoothDevice;
	};

	return {
		requestDevice: requestDevice as Bluetooth["requestDevice"],
		takeSip,
		getState: () => state,
		subscribe: (listener: () => void) => {
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
			};
		},
		stop: () => clearTimeout(timer),
	};
}

export type SimulatedBluetooth = ReturnType<typeof createSimulatedBluetooth>;
