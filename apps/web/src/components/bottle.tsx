import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { useDemo } from "@/demo/demo-context";
import { useORPC } from "@/hooks/use-orpc";
import { useBottle } from "@/hooks/useBottle";
import { cn } from "@/utils/cn";
import { Icons } from "./icons";
import { DonateModal } from "./modals/donate-modal";
import { SupportToast } from "./toasts/support-toast";
import { Button } from "./ui/button";
import * as Modal from "./ui/modal";
import { toast } from "./ui/toast";
import * as AlertToast from "./ui/toast-alert";

export default function Bottle() {
	const demo = useDemo();
	const orpc = useORPC();
	const queryClient = useQueryClient();

	const { mutateAsync: createWaterIntake } = useMutation(
		orpc.waterIntake.create.mutationOptions(),
	);

	const [isDrinking, setIsDrinking] = useState(false);
	const [ledColor1, setLedColor1] = useState("#3b82f6");
	const [ledColor2, setLedColor2] = useState("#06b6d4");
	const [showConnectHint, setShowConnectHint] = useState(false);
	const [showDonateModal, setShowDonateModal] = useState(false);
	const [isBluetoothSupported, setIsBluetoothSupported] = useState(true);

	useEffect(() => {
		setIsBluetoothSupported(
			demo !== null ||
				(typeof navigator !== "undefined" && "bluetooth" in navigator),
		);
	}, [demo]);

	const showSupportPrompt = useCallback(() => {
		if (demo) return;
		if (!localStorage.getItem("hydro:donate-prompted")) {
			localStorage.setItem("hydro:donate-prompted", "1");
			setTimeout(() => {
				toast.custom(
					(t) => (
						<SupportToast t={t} onSupport={() => setShowDonateModal(true)} />
					),
					{ duration: 15000 },
				);
			}, 4000);
		}
	}, [demo]);

	const onHandleSipData = useCallback(
		// biome-ignore lint/suspicious/noExplicitAny: <explanation>
		async (sipData: any) => {
			await createWaterIntake({
				amount: sipData.sipSize,
				timestamp: sipData.timestamp,
				bottleBrand: demo ? "Demo bottle" : "Hydro Bottle 1",
				source: "bottle",
			});

			await queryClient.invalidateQueries({
				queryKey: orpc.waterIntake.key(),
			});

			toast.custom((t) => (
				<AlertToast.Root
					t={t}
					$status="success"
					$variant="stroke"
					message={
						demo
							? `${sipData.sipSize}ml sip synced from the simulated bottle`
							: "Sip synced from your bottle!"
					}
				/>
			));

			showSupportPrompt();
		},
		[createWaterIntake, queryClient, orpc, demo, showSupportPrompt],
	);

	// biome-ignore lint/suspicious/noExplicitAny: <explanation>
	const onHandleDebug = useCallback((data: any) => {
		if (data.data[0] === 129) {
			setIsDrinking(true);
		} else {
			setIsDrinking(false);
		}
	}, []);

	const {
		isConnected,
		isConnecting,
		batteryLevel,
		device,
		connect,
		disconnect,
		setLedColor,
	} = useBottle({ onHandleSipData, onHandleDebug });

	// A bottle that goes away while tilted never reports being put down.
	useEffect(() => {
		if (!isConnected) setIsDrinking(false);
	}, [isConnected]);

	// The simulated bottle needs no pairing: it is connected on arrival.
	const hasAutoConnected = useRef(false);
	useEffect(() => {
		if (demo && !hasAutoConnected.current) {
			hasAutoConnected.current = true;
			connect();
		}
	}, [demo, connect]);

	const handleConnect = useCallback(() => {
		if (demo) {
			connect();
			return;
		}
		setShowConnectHint(true);
	}, [demo, connect]);

	const handleConfirmConnect = useCallback(() => {
		setShowConnectHint(false);
		connect();
	}, [connect]);

	const handleApplyColors = useCallback(() => {
		setLedColor(ledColor1, ledColor2);

		toast.custom((t) => (
			<AlertToast.Root
				t={t}
				$status="success"
				$variant="stroke"
				message="LED colors applied!"
			/>
		));

		showSupportPrompt();
	}, [setLedColor, ledColor1, ledColor2, showSupportPrompt]);

	return (
		<div
			className={cn(
				"group rounded-16 relative overflow-hidden border bg-(--bg-white-0) transition-all duration-300",
				isConnected
					? "border-(--color-blue-200)"
					: "border-(--stroke-soft-200)",
				isDrinking && "border-(--color-blue-400) shadow-lg shadow-blue-200/50",
			)}
		>
			{/* Tilt/Drinking Indicator - Full width banner at top */}
			<div
				className={cn(
					"flex items-center justify-center gap-3 overflow-hidden bg-[length:200%_100%] bg-gradient-to-r from-blue-500 via-cyan-500 to-blue-500 transition-all duration-300",
					isDrinking
						? "h-14 animate-[shimmer_2s_linear_infinite] opacity-100"
						: "h-0 opacity-0",
				)}
				style={{
					"--tw-animate-shimmer": "shimmer 2s linear infinite",
				}}
			>
				<div className="flex items-center gap-3">
					{/* Animated water drops */}
					<div className="flex gap-1">
						<span className="h-2 w-2 animate-bounce rounded-full bg-white/80 [animation-delay:0ms]" />
						<span className="h-2 w-2 animate-bounce rounded-full bg-white/80 [animation-delay:150ms]" />
						<span className="h-2 w-2 animate-bounce rounded-full bg-white/80 [animation-delay:300ms]" />
					</div>

					<span className="text-label-sm sm:text-label-md font-semibold whitespace-nowrap text-white sm:tracking-wide">
						Bottle Tilted — Recording Intake
					</span>

					{/* Pulsing indicator */}
					<span className="relative flex h-3 w-3">
						<span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
						<span className="relative inline-flex h-3 w-3 rounded-full bg-white" />
					</span>
				</div>
			</div>

			{/* Main content */}
			<div className="p-4">
				<div className="relative flex items-center gap-4">
					{/* Bottle icon with status */}
					<div className="relative">
						<div
							className={cn(
								"rounded-12 flex h-12 w-12 items-center justify-center transition-all duration-300",
								isConnected
									? isDrinking
										? "bg-gradient-to-br from-blue-400 to-cyan-400"
										: "bg-(--color-blue-100)"
									: "bg-(--bg-weak-50)",
							)}
						>
							{isDrinking ? (
								<svg
									aria-hidden="true"
									className="h-6 w-6 text-white"
									viewBox="0 0 24 24"
									fill="none"
									stroke="currentColor"
									strokeWidth="2"
									strokeLinecap="round"
									strokeLinejoin="round"
								>
									<path d="M12 2v6" />
									<path d="M12 22a8 8 0 0 0 8-8c0-3.5-2-7-8-10-6 3-8 6.5-8 10a8 8 0 0 0 8 8" />
								</svg>
							) : (
								<Icons.bluetooth
									className={cn(
										"h-6 w-6 transition-all duration-300",
										isConnected
											? "text-(--color-blue-500)"
											: "text-(--text-soft-400)",
									)}
								/>
							)}
						</div>

						{/* Connection status dot */}
						<div
							className={cn(
								"absolute -right-0.5 -bottom-0.5 h-3.5 w-3.5 rounded-full border-2 border-white transition-colors duration-300",
								isDrinking
									? "animate-pulse bg-(--color-blue-500)"
									: isConnected
										? "bg-(--color-green-500)"
										: "bg-(--text-soft-400)",
							)}
						/>
					</div>

					{/* Device info */}
					<div className="min-w-0 flex-1">
						<div className="flex items-center gap-2">
							<span className="text-label-sm truncate font-semibold text-(--text-strong-950)">
								{device?.name || "No device connected"}
							</span>
						</div>

						<div className="text-paragraph-xs mt-1 flex flex-wrap items-center gap-x-2 text-(--text-sub-600)">
							{isConnected ? (
								<>
									{isDrinking ? (
										<span className="inline-flex items-center gap-1.5 font-medium text-(--color-blue-600)">
											<span className="h-1.5 w-1.5 animate-pulse rounded-full bg-(--color-blue-500)" />
											Active
										</span>
									) : (
										<span className="inline-flex items-center gap-1">
											<span className="h-1.5 w-1.5 rounded-full bg-(--color-green-500)" />
											Connected
										</span>
									)}
									{batteryLevel !== null && batteryLevel !== undefined && (
										<>
											<span className="hidden text-(--text-soft-400) sm:inline">
												·
											</span>
											<span className="inline-flex items-center gap-1">
												<svg
													aria-hidden="true"
													className="h-3.5 w-3.5"
													viewBox="0 0 24 24"
													fill="none"
													stroke="currentColor"
													strokeWidth="2"
												>
													<rect x="2" y="7" width="18" height="10" rx="2" />
													<path d="M22 11v2" />
													<rect
														x="4"
														y="9"
														width={Math.max(1, (batteryLevel / 100) * 14)}
														height="6"
														fill="currentColor"
														className={cn(
															batteryLevel > 20
																? "text-(--color-green-500)"
																: "text-(--color-red-500)",
														)}
													/>
												</svg>
												{batteryLevel}%
											</span>
										</>
									)}
								</>
							) : (
								<span className="text-(--text-soft-400)">
									Tap connect to pair your bottle
								</span>
							)}
						</div>
					</div>

					{/* Connect button */}
					<Button
						type="button"
						$style={isConnected ? "stroke" : "filled"}
						$type={isConnected ? "neutral" : "primary"}
						$size="sm"
						onClick={isConnected ? disconnect : handleConnect}
						disabled={isConnecting || !isBluetoothSupported}
						className="shrink-0"
					>
						{isConnecting ? (
							<>
								<svg
									aria-hidden="true"
									className="h-4 w-4 animate-spin"
									viewBox="0 0 24 24"
									fill="none"
								>
									<circle
										cx="12"
										cy="12"
										r="10"
										stroke="currentColor"
										strokeWidth="3"
										strokeLinecap="round"
										className="opacity-25"
									/>
									<path
										d="M12 2a10 10 0 0 1 10 10"
										stroke="currentColor"
										strokeWidth="3"
										strokeLinecap="round"
									/>
								</svg>
								Connecting
							</>
						) : isConnected ? (
							"Disconnect"
						) : (
							"Connect"
						)}
					</Button>
				</div>

				{/* Bluetooth unsupported banner */}
				{!isBluetoothSupported && (
					<div className="rounded-12 relative mt-3 overflow-hidden border border-blue-100 bg-gradient-to-br from-blue-50/80 via-white to-cyan-50/60 p-3.5">
						{/* Subtle decorative water drop */}
						<div className="pointer-events-none absolute -right-2 -bottom-2 text-blue-100/60">
							<svg
								aria-hidden="true"
								className="h-16 w-12"
								viewBox="0 0 24 36"
								fill="currentColor"
							>
								<path d="M12 0C12 0 0 14 0 24C0 30.627 5.373 36 12 36C18.627 36 24 30.627 24 24C24 14 12 0 12 0Z" />
							</svg>
						</div>

						<div className="relative flex items-start gap-3">
							<div className="rounded-10 flex h-8 w-8 shrink-0 items-center justify-center bg-blue-100">
								<Icons.bluetooth className="h-4 w-4 text-blue-400" />
							</div>
							<div className="min-w-0">
								<p className="text-label-xs font-medium text-(--text-strong-950)">
									Browser doesn't support Bluetooth
								</p>
								<p className="text-paragraph-xs mt-1 leading-relaxed text-(--text-sub-600)">
									Open in{" "}
									<span className="font-medium text-(--text-strong-950)">
										Chrome
									</span>
									,{" "}
									<span className="font-medium text-(--text-strong-950)">
										Edge
									</span>
									, or{" "}
									<span className="font-medium text-(--text-strong-950)">
										Opera
									</span>{" "}
									to connect your bottle.
								</p>
							</div>
						</div>
					</div>
				)}

				{/* LED Color Controls - Only show when connected */}
				{isConnected && (
					<div className="relative mt-4 flex items-center gap-3 border-t border-(--stroke-soft-200) pt-4">
						<span className="text-paragraph-xs text-(--text-sub-600)">
							LED Colors
						</span>
						<div className="flex items-center gap-2">
							<label className="group/color relative cursor-pointer">
								<input
									type="color"
									className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
									value={ledColor1}
									onChange={(e) => setLedColor1(e.target.value)}
								/>
								<div
									className="rounded-8 h-7 w-7 shadow-sm ring-2 ring-white transition-transform group-hover/color:scale-110"
									style={{ backgroundColor: ledColor1 }}
								/>
							</label>
							<label className="group/color relative cursor-pointer">
								<input
									type="color"
									className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
									value={ledColor2}
									onChange={(e) => setLedColor2(e.target.value)}
								/>
								<div
									className="rounded-8 h-7 w-7 shadow-sm ring-2 ring-white transition-transform group-hover/color:scale-110"
									style={{ backgroundColor: ledColor2 }}
								/>
							</label>
						</div>
						<Button
							$size="xs"
							$style="stroke"
							onClick={handleApplyColors}
							className="ml-auto"
						>
							Apply Colors
						</Button>
					</div>
				)}
			</div>

			<DonateModal open={showDonateModal} onOpenChange={setShowDonateModal} />

			{/* Connection Help Modal */}
			<Modal.Root open={showConnectHint} onOpenChange={setShowConnectHint}>
				<Modal.Content className="max-w-[400px]">
					<Modal.Header
						title="Connect Your Bottle"
						description="Follow these steps to pair your smart water bottle"
					/>
					<Modal.Body className="space-y-4">
						<div className="rounded-12 flex items-start gap-4 border border-(--stroke-soft-200) bg-(--bg-weak-50) p-4">
							<div className="text-label-sm flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-(--color-blue-500) font-semibold text-white">
								1
							</div>
							<div>
								<p className="text-label-sm font-medium text-(--text-strong-950)">
									Wake up your bottle
								</p>
								<p className="text-paragraph-xs mt-0.5 text-(--text-sub-600)">
									Give it a gentle shake to activate the Bluetooth sensor
								</p>
							</div>
						</div>

						<div className="rounded-12 flex items-start gap-4 border border-(--stroke-soft-200) bg-(--bg-weak-50) p-4">
							<div className="text-label-sm flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-(--color-blue-500) font-semibold text-white">
								2
							</div>
							<div>
								<p className="text-label-sm font-medium text-(--text-strong-950)">
									Select from device list
								</p>
								<p className="text-paragraph-xs mt-0.5 text-(--text-sub-600)">
									Look for a device starting with{" "}
									<code className="text-paragraph-xs rounded bg-(--bg-soft-200) px-1 py-0.5 font-mono">
										h2o
									</code>{" "}
									(e.g., h2oC915E)
								</p>
							</div>
						</div>

						<p className="text-paragraph-xs text-center text-(--text-soft-400)">
							Don't see your bottle? Try shaking it again.
						</p>
					</Modal.Body>
					<Modal.Footer className="justify-end gap-2">
						<Button $style="stroke" onClick={() => setShowConnectHint(false)}>
							Cancel
						</Button>
						<Button $type="primary" onClick={handleConfirmConnect}>
							Continue to Pair
						</Button>
					</Modal.Footer>
				</Modal.Content>
			</Modal.Root>
		</div>
	);
}
