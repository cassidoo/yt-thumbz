import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, ReactElement } from "react";

const THUMBNAIL_WIDTH = 1280;
const THUMBNAIL_HEIGHT = 720;
const TEXT_MAX_WIDTH = 1160;
const TEXT_SAFE_MARGIN = (THUMBNAIL_WIDTH - TEXT_MAX_WIDTH) / 2;
const FONT_FAMILY =
	'"MonoLisa", "Monolisa", "Cascadia Mono", "Consolas", monospace';

type TypographySettings = {
	auto: boolean;
	fontSize: number;
	lineHeight: number;
	outlineWidth: number;
	shadowBlur: number;
	shadowOffsetX: number;
	shadowOffsetY: number;
	horizontalPosition: number;
	verticalPosition: number;
};

type ImageSettings = {
	positionX: number;
	positionY: number;
	zoom: number;
	overlayOpacity: number;
};

type DrawOptions = {
	image: HTMLImageElement | null;
	text: string;
	typography: Omit<TypographySettings, "auto">;
	imageSettings: ImageSettings;
};

const defaultTypography: TypographySettings = {
	auto: true,
	fontSize: 250,
	lineHeight: 220,
	outlineWidth: 8,
	shadowBlur: 18,
	shadowOffsetX: 10,
	shadowOffsetY: 12,
	horizontalPosition: 50,
	verticalPosition: 52,
};

const defaultImageSettings: ImageSettings = {
	positionX: 50,
	positionY: 50,
	zoom: 100,
	overlayOpacity: 0,
};

function setCanvasFont(ctx: CanvasRenderingContext2D, fontSize: number): void {
	ctx.font = `800 ${fontSize}px ${FONT_FAMILY}`;
	ctx.textAlign = "left";
	ctx.textBaseline = "middle";
}

function wrapText(
	ctx: CanvasRenderingContext2D,
	text: string,
	maxWidth: number,
): string[] {
	const paragraphs = text.trim().split(/\r?\n/);
	const lines: string[] = [];

	for (const paragraph of paragraphs) {
		const words = paragraph.trim().split(/\s+/).filter(Boolean);

		if (words.length === 0) {
			lines.push("");
			continue;
		}

		let currentLine = words[0];

		for (const word of words.slice(1)) {
			const nextLine = `${currentLine} ${word}`;
			if (ctx.measureText(nextLine).width <= maxWidth) {
				currentLine = nextLine;
			} else {
				lines.push(currentLine);
				currentLine = word;
			}
		}

		lines.push(currentLine);
	}

	return lines.length > 0 ? lines : [""];
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(Math.max(value, min), max);
}

function getAutoTypography(
	text: string,
): Pick<TypographySettings, "fontSize" | "lineHeight"> {
	const measuringCanvas = document.createElement("canvas");
	const ctx = measuringCanvas.getContext("2d");

	if (!ctx) {
		return { fontSize: 250, lineHeight: 220 };
	}

	setCanvasFont(ctx, 250);
	const largeLines = wrapText(ctx, text, TEXT_MAX_WIDTH);
	const fitsAsShortTitle =
		largeLines.length <= 2 &&
		largeLines.every((line) => ctx.measureText(line).width <= TEXT_MAX_WIDTH);

	return fitsAsShortTitle
		? { fontSize: 250, lineHeight: 220 }
		: { fontSize: 160, lineHeight: 150 };
}

function drawThumbnail(canvas: HTMLCanvasElement, options: DrawOptions): void {
	const ctx = canvas.getContext("2d");

	if (!ctx) {
		return;
	}

	canvas.width = THUMBNAIL_WIDTH;
	canvas.height = THUMBNAIL_HEIGHT;
	ctx.clearRect(0, 0, THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT);

	if (options.image) {
		const coverScale =
			Math.max(
				THUMBNAIL_WIDTH / options.image.naturalWidth,
				THUMBNAIL_HEIGHT / options.image.naturalHeight,
			) *
			(options.imageSettings.zoom / 100);
		const drawWidth = options.image.naturalWidth * coverScale;
		const drawHeight = options.image.naturalHeight * coverScale;
		const extraX = THUMBNAIL_WIDTH - drawWidth;
		const extraY = THUMBNAIL_HEIGHT - drawHeight;
		const drawX = extraX * (options.imageSettings.positionX / 100);
		const drawY = extraY * (options.imageSettings.positionY / 100);

		ctx.drawImage(options.image, drawX, drawY, drawWidth, drawHeight);
	} else {
		const gradient = ctx.createLinearGradient(
			0,
			0,
			THUMBNAIL_WIDTH,
			THUMBNAIL_HEIGHT,
		);
		gradient.addColorStop(0, "#171717");
		gradient.addColorStop(1, "#3d3d3d");
		ctx.fillStyle = gradient;
		ctx.fillRect(0, 0, THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT);
	}

	if (options.imageSettings.overlayOpacity > 0) {
		ctx.fillStyle = `rgba(0, 0, 0, ${options.imageSettings.overlayOpacity})`;
		ctx.fillRect(0, 0, THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT);
	}

	setCanvasFont(ctx, options.typography.fontSize);
	const lines = wrapText(ctx, options.text, TEXT_MAX_WIDTH);
	const blockWidth = Math.max(
		...lines.map((line) => ctx.measureText(line).width),
	);
	const maxTextLeft = THUMBNAIL_WIDTH - blockWidth - TEXT_SAFE_MARGIN;
	const textLeft =
		maxTextLeft >= TEXT_SAFE_MARGIN
			? TEXT_SAFE_MARGIN +
				(maxTextLeft - TEXT_SAFE_MARGIN) *
					(options.typography.horizontalPosition / 100)
			: clamp((THUMBNAIL_WIDTH - blockWidth) / 2, 0, TEXT_SAFE_MARGIN);
	const centerY =
		THUMBNAIL_HEIGHT * (options.typography.verticalPosition / 100);
	const blockHeight = (lines.length - 1) * options.typography.lineHeight;

	ctx.lineJoin = "round";
	ctx.miterLimit = 2;
	ctx.strokeStyle = "#000";
	ctx.fillStyle = "#fff";
	ctx.lineWidth = options.typography.outlineWidth;
	ctx.shadowColor = "rgba(0, 0, 0, 0.4)";
	ctx.shadowBlur = options.typography.shadowBlur;
	ctx.shadowOffsetX = options.typography.shadowOffsetX;
	ctx.shadowOffsetY = options.typography.shadowOffsetY;

	lines.forEach((line, index) => {
		const y = centerY - blockHeight / 2 + index * options.typography.lineHeight;
		ctx.strokeText(line, textLeft, y);
		ctx.fillText(line, textLeft, y);
	});
}

function fileToImage(file: File): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.addEventListener("load", () => resolve(String(reader.result)));
		reader.addEventListener("error", () => reject(reader.error));
		reader.readAsDataURL(file);
	});
}

function dataUrlToImage(dataUrl: string): Promise<HTMLImageElement> {
	return new Promise((resolve, reject) => {
		const image = new Image();
		image.addEventListener("load", () => resolve(image));
		image.addEventListener("error", () =>
			reject(new Error("Could not load the selected image.")),
		);
		image.src = dataUrl;
	});
}

function makeDefaultFileName(text: string): string {
	const slug = text
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "")
		.slice(0, 60);

	return `${slug || "thumbnail"}.png`;
}

function downloadDataUrl(defaultFileName: string, dataUrl: string): void {
	const link = document.createElement("a");
	link.href = dataUrl;
	link.download = defaultFileName;
	link.click();
}

export function App(): ReactElement {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const [text, setText] = useState("rendezvous with cassidoo");
	const [typography, setTypography] =
		useState<TypographySettings>(defaultTypography);
	const [imageSettings, setImageSettings] =
		useState<ImageSettings>(defaultImageSettings);
	const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
	const [imageName, setImageName] = useState<string | null>(null);
	const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);
	const [message, setMessage] = useState<string>(
		"Choose a screen grab to start.",
	);
	const [isSaving, setIsSaving] = useState(false);

	const effectiveTypography = useMemo(() => {
		if (!typography.auto) {
			return typography;
		}

		return {
			...typography,
			...getAutoTypography(text),
		};
	}, [text, typography]);

	useEffect(() => {
		if (!imageDataUrl) {
			setLoadedImage(null);
			return;
		}

		let canceled = false;
		dataUrlToImage(imageDataUrl)
			.then((image) => {
				if (!canceled) {
					setLoadedImage(image);
					setMessage(`Loaded ${imageName ?? "image"}.`);
				}
			})
			.catch((error: Error) => {
				if (!canceled) {
					setMessage(error.message);
				}
			});

		return () => {
			canceled = true;
		};
	}, [imageDataUrl, imageName]);

	useEffect(() => {
		const canvas = canvasRef.current;

		if (!canvas) {
			return;
		}

		drawThumbnail(canvas, {
			image: loadedImage,
			text,
			typography: effectiveTypography,
			imageSettings,
		});
	}, [effectiveTypography, imageSettings, loadedImage, text]);

	const handleImageChange = useCallback(
		async (event: ChangeEvent<HTMLInputElement>) => {
			const file = event.target.files?.[0];

			if (!file) {
				return;
			}

			if (!file.type.startsWith("image/")) {
				setMessage("Please choose an image file.");
				return;
			}

			setImageName(file.name);
			setImageDataUrl(await fileToImage(file));
		},
		[],
	);

	const updateTypography = <Key extends keyof TypographySettings>(
		key: Key,
		value: TypographySettings[Key],
	): void => {
		const changesFontSize = key === "fontSize" || key === "lineHeight";

		setTypography((current) => ({
			...current,
			[key]: value,
			auto:
				key === "auto"
					? Boolean(value)
					: changesFontSize
						? false
						: current.auto,
		}));
	};

	const updateImageSettings = <Key extends keyof ImageSettings>(
		key: Key,
		value: ImageSettings[Key],
	): void => {
		setImageSettings((current) => ({
			...current,
			[key]: value,
		}));
	};

	const saveThumbnail = useCallback(async () => {
		const canvas = canvasRef.current;

		if (!canvas) {
			setMessage("The preview canvas is not ready yet.");
			return;
		}

		setIsSaving(true);
		try {
			const dataUrl = canvas.toDataURL("image/png");
			const defaultFileName = makeDefaultFileName(text);

			if (!window.thumbnailApi) {
				downloadDataUrl(defaultFileName, dataUrl);
				setMessage("Saved through the browser download fallback.");
				return;
			}

			const result = await window.thumbnailApi.savePng(
				defaultFileName,
				dataUrl,
			);
			setMessage(
				result.canceled ? "Save canceled." : `Saved ${result.filePath}.`,
			);
		} catch (error) {
			setMessage(
				error instanceof Error ? error.message : "Could not save the PNG.",
			);
		} finally {
			setIsSaving(false);
		}
	}, [text]);

	const resetTypography = (): void => {
		setTypography(defaultTypography);
	};

	const resetImageSettings = (): void => {
		setImageSettings(defaultImageSettings);
	};

	return (
		<main className="app-shell">
			<section className="preview-panel" aria-label="Thumbnail preview">
				<div className="preview-frame">
					<canvas
						ref={canvasRef}
						width={THUMBNAIL_WIDTH}
						height={THUMBNAIL_HEIGHT}
					/>
				</div>
			</section>

			<aside className="controls-panel" aria-label="Thumbnail controls">
				<label className="file-picker">
					<span>Background image</span>
					<input type="file" accept="image/*" onChange={handleImageChange} />
				</label>

				<label>
					Thumbnail text
					<textarea
						value={text}
						rows={3}
						onChange={(event) => setText(event.target.value)}
					/>
				</label>

				<div className="control-row checkbox-row">
					<label>
						<input
							type="checkbox"
							checked={typography.auto}
							onChange={(event) =>
								updateTypography("auto", event.target.checked)
							}
						/>
						Auto title sizing
					</label>
					<button type="button" className="secondary" onClick={resetTypography}>
						Reset type
					</button>
				</div>

				<div className="grid-controls">
					<RangeControl
						label="Font size"
						value={effectiveTypography.fontSize}
						min={80}
						max={300}
						step={1}
						disabled={typography.auto}
						onChange={(value) => updateTypography("fontSize", value)}
					/>
					<RangeControl
						label="Line height"
						value={effectiveTypography.lineHeight}
						min={80}
						max={280}
						step={1}
						disabled={typography.auto}
						onChange={(value) => updateTypography("lineHeight", value)}
					/>
					<RangeControl
						label="Text box horizontal"
						value={typography.horizontalPosition}
						min={0}
						max={100}
						step={1}
						suffix="%"
						onChange={(value) => updateTypography("horizontalPosition", value)}
					/>
					<RangeControl
						label="Vertical position"
						value={typography.verticalPosition}
						min={25}
						max={75}
						step={1}
						suffix="%"
						onChange={(value) => updateTypography("verticalPosition", value)}
					/>
					<RangeControl
						label="Outline"
						value={typography.outlineWidth}
						min={0}
						max={28}
						step={1}
						onChange={(value) => updateTypography("outlineWidth", value)}
					/>
					<RangeControl
						label="Shadow blur"
						value={typography.shadowBlur}
						min={0}
						max={40}
						step={1}
						onChange={(value) => updateTypography("shadowBlur", value)}
					/>
					<RangeControl
						label="Shadow X"
						value={typography.shadowOffsetX}
						min={-30}
						max={30}
						step={1}
						onChange={(value) => updateTypography("shadowOffsetX", value)}
					/>
					<RangeControl
						label="Shadow Y"
						value={typography.shadowOffsetY}
						min={-30}
						max={30}
						step={1}
						onChange={(value) => updateTypography("shadowOffsetY", value)}
					/>
				</div>

				<div className="section-heading">
					<h2>Image framing</h2>
					<button
						type="button"
						className="secondary"
						onClick={resetImageSettings}
					>
						Reset image
					</button>
				</div>

				<div className="grid-controls">
					<RangeControl
						label="Zoom"
						value={imageSettings.zoom}
						min={100}
						max={200}
						step={1}
						suffix="%"
						onChange={(value) => updateImageSettings("zoom", value)}
					/>
					<RangeControl
						label="Horizontal"
						value={imageSettings.positionX}
						min={0}
						max={100}
						step={1}
						suffix="%"
						onChange={(value) => updateImageSettings("positionX", value)}
					/>
					<RangeControl
						label="Vertical"
						value={imageSettings.positionY}
						min={0}
						max={100}
						step={1}
						suffix="%"
						onChange={(value) => updateImageSettings("positionY", value)}
					/>
					<RangeControl
						label="Black overlay"
						value={imageSettings.overlayOpacity}
						min={0}
						max={1}
						step={0.01}
						suffix=""
						onChange={(value) => updateImageSettings("overlayOpacity", value)}
					/>
				</div>

				<button
					type="button"
					className="primary"
					disabled={isSaving}
					onClick={saveThumbnail}
				>
					{isSaving ? "Saving..." : "Save PNG"}
				</button>

				<p className="status" role="status">
					{message}
				</p>
			</aside>
		</main>
	);
}

type RangeControlProps = {
	label: string;
	value: number;
	min: number;
	max: number;
	step: number;
	suffix?: string;
	disabled?: boolean;
	onChange: (value: number) => void;
};

function RangeControl({
	label,
	value,
	min,
	max,
	step,
	suffix = "px",
	disabled = false,
	onChange,
}: RangeControlProps): ReactElement {
	return (
		<label className={disabled ? "disabled" : undefined}>
			<span className="range-label">
				{label}
				<output>
					{value}
					{suffix}
				</output>
			</span>
			<input
				type="range"
				value={value}
				min={min}
				max={max}
				step={step}
				disabled={disabled}
				onChange={(event) => onChange(Number(event.target.value))}
			/>
		</label>
	);
}
