import { useEffect, useState } from "react";

/** The house rose, used until a cover answers and whenever the canvas refuses it. */
const FALLBACK = "#f43f5e";

function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

/** An average is often muddy or nearly white, so it is lifted to a colour that can hold white text. */
function toAccent(red: number, green: number, blue: number): string {
	const r = red / 255;
	const g = green / 255;
	const b = blue / 255;
	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	const delta = max - min;
	const lightness = (max + min) / 2;
	const saturation = delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));

	let hue = 0;
	if (delta !== 0) {
		if (max === r) hue = ((g - b) / delta) % 6;
		else if (max === g) hue = (b - r) / delta + 2;
		else hue = (r - g) / delta + 4;
		hue *= 60;
		if (hue < 0) hue += 360;
	}

	return `hsl(${Math.round(hue)} ${Math.round(clamp(saturation, 0.55, 0.9) * 100)}% ${Math.round(clamp(lightness, 0.42, 0.58) * 100)}%)`;
}

/** Reads the cover at thumbnail size; a cross-origin image that will not hand over pixels keeps the fallback. */
export function useArtworkAccent(url: string | null | undefined): string {
	const [accent, setAccent] = useState(FALLBACK);

	useEffect(() => {
		setAccent(FALLBACK);
		if (!url) return;

		let cancelled = false;
		const image = new Image();
		image.crossOrigin = "anonymous";
		image.onload = () => {
			if (cancelled) return;
			try {
				const canvas = document.createElement("canvas");
				canvas.width = 16;
				canvas.height = 16;
				const context = canvas.getContext("2d");
				if (!context) return;
				context.drawImage(image, 0, 0, 16, 16);
				const { data } = context.getImageData(0, 0, 16, 16);

				let red = 0;
				let green = 0;
				let blue = 0;
				let pixels = 0;
				for (let at = 0; at < data.length; at += 4) {
					if ((data[at + 3] ?? 0) < 128) continue;
					red += data[at] ?? 0;
					green += data[at + 1] ?? 0;
					blue += data[at + 2] ?? 0;
					pixels += 1;
				}
				if (pixels === 0) return;
				setAccent(toAccent(red / pixels, green / pixels, blue / pixels));
			} catch {
				// A tainted canvas means the CDN sent no CORS header, so there is nothing to read.
			}
		};
		image.src = url;

		return () => {
			cancelled = true;
		};
	}, [url]);

	return accent;
}
