import { fillTemplate, type WelcomeStyle } from "@testify/shared";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { PostPreview } from "@/features/welcome/components/PostPreview";

export function GreetingPreview({
	message,
	style,
	guildName,
	memberCount,
	leaving = false,
}: {
	message: string;
	style: WelcomeStyle;
	guildName: string;
	memberCount: number;
	/** A goodbye is posted once they have gone, so the count is one fewer rather than one more. */
	leaving?: boolean;
}): React.JSX.Element {
	const { t } = useTranslation();
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const person = leaving ? "someone" : "newcomer";
	const filled = fillTemplate(message, {
		mention: `@${person}`,
		username: person,
		serverName: guildName,
		memberCount: leaving ? Math.max(0, memberCount - 1) : memberCount + 1,
	});

	useEffect(() => {
		if (style !== "card") return;
		const canvas = canvasRef.current;
		if (canvas === null) return;
		const ctx = canvas.getContext("2d");
		if (ctx === null) return;

		let cancelled = false;
		const base = new Image();
		base.src = leaving ? "/canvas/farewell_base.png" : "/canvas/welcome_base.png";

		const draw = (): void => {
			if (cancelled) return;
			ctx.clearRect(0, 0, 1772, 886);
			if (base.complete && base.naturalWidth > 0) {
				ctx.drawImage(base, 0, 0, 1772, 886);
			} else {
				ctx.fillStyle = "#111216";
				ctx.fillRect(0, 0, 1772, 886);
			}

			// Coordinates match assets/obey-v7/.../obey_welcome_layout.json (1772x886)
			ctx.save();
			ctx.beginPath();
			ctx.arc(88 + 145, 300 + 145, 145, 0, Math.PI * 2);
			ctx.fillStyle = "#2b2d31";
			ctx.fill();
			ctx.lineWidth = 6;
			ctx.strokeStyle = "#ffffff";
			ctx.stroke();
			ctx.fillStyle = "#ffffff";
			ctx.font = "700 112px sans-serif";
			ctx.textAlign = "center";
			ctx.textBaseline = "middle";
			ctx.fillText(person.slice(0, 1).toUpperCase(), 88 + 145, 300 + 145);
			ctx.restore();

			ctx.textAlign = "left";
			ctx.textBaseline = "top";
			ctx.fillStyle = "#ffffff";
			ctx.font = "700 65px sans-serif";
			ctx.fillText(person, 495, 348, 450);

			ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
			ctx.font = "600 36px sans-serif";
			ctx.fillText(guildName, 569, 432, 354);

			ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
			ctx.font = "500 25px sans-serif";
			ctx.fillText(filled, 480, 514, 525);
		};

		base.onload = draw;
		draw();

		return () => {
			cancelled = true;
		};
	}, [style, leaving, person, guildName, filled]);

	return (
		<PostPreview text={filled} style={style}>
			{style === "card" && (
				<canvas
					ref={canvasRef}
					width={1772}
					height={886}
					role="img"
					aria-label={t("welcome.cardAlt")}
					className="border-border rounded-card mt-2 aspect-[2/1] w-full max-w-md border bg-black"
				/>
			)}
		</PostPreview>
	);
}
