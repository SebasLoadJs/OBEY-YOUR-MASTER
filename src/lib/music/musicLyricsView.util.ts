import { randomUUID } from "node:crypto";
import { ButtonStyle, ComponentType, Message } from "discord.js";
import { emojiText } from "@config/emojis";
import { type BotLanguage } from "@config/languages";
import { type CommandInput } from "@core/command";
import { button, row } from "@lib/discord/components.util";
import { container, containerMessage, divider, text } from "@lib/discord/containers.util";
import { type ContainerPart } from "@lib/discord/discord.types";
import { reply } from "@lib/discord/reply.util";
import { truncate } from "@lib/format/format.util";

interface LyricsCopy {
	empty: string;
	pageOf: (page: number, total: number) => string;
	previous: string;
	next: string;
	close: string;
	notYours: string;
	closed: string;
}

const COPY: Record<"en" | "es", LyricsCopy> = {
	en: {
		empty: "No lyrics found for this track.",
		pageOf: (page, total) => `Page ${String(page)}/${String(total)}`,
		previous: "Previous",
		next: "Next",
		close: "Close",
		notYours: "This lyrics view belongs to another request.",
		closed: "Lyrics view closed.",
	},
	es: {
		empty: "No se encontraron letras para esta canción.",
		pageOf: (page, total) => `Página ${String(page)}/${String(total)}`,
		previous: "Anterior",
		next: "Siguiente",
		close: "Cerrar",
		notYours: "Esta vista pertenece a otra solicitud de letras.",
		closed: "Vista de letras cerrada.",
	},
};

/** Splits long lyrics into clean page chunks along newline boundaries. */
export function paginateLyrics(rawText: string, maxLength = 1800): string[] {
	if (!rawText.trim()) return [];
	const pages: string[] = [];
	let offset = 0;
	while (offset < rawText.length) {
		let end = Math.min(offset + maxLength, rawText.length);
		if (end < rawText.length) {
			const newline = rawText.lastIndexOf("\n", end - 1);
			if (newline >= offset + Math.floor(maxLength / 2)) end = newline + 1;
			const last = rawText.charCodeAt(end - 1);
			if (last >= 0xd800 && last <= 0xdbff) end -= 1;
		}
		pages.push(rawText.slice(offset, end));
		offset = end;
	}
	return pages;
}

function buildLyricsPayload(params: {
	title: string;
	author?: string | undefined;
	pages: string[];
	page: number;
	prefix: string;
	disabled: boolean;
	language: BotLanguage;
}) {
	const copy = params.language === "es" ? COPY.es : COPY.en;
	const header = `${emojiText("queue")} ${truncate(params.title, 80)}${params.author ? ` — ${truncate(params.author, 40)}` : ""}`;
	const parts: ContainerPart[] = [
		text(`## ${header}`),
		text(params.pages[params.page] ?? ""),
		divider(),
		text(`-# ${copy.pageOf(params.page + 1, params.pages.length)}`),
	];
	if (params.pages.length > 1) {
		parts.push(
			row(
				button({
					id: `${params.prefix}prev`,
					label: copy.previous,
					style: ButtonStyle.Secondary,
					disabled: params.disabled || params.page === 0,
				}),
				button({
					id: `${params.prefix}next`,
					label: copy.next,
					style: ButtonStyle.Secondary,
					disabled: params.disabled || params.page === params.pages.length - 1,
				}),
				button({
					id: `${params.prefix}close`,
					label: copy.close,
					style: ButtonStyle.Secondary,
					disabled: params.disabled,
				}),
			),
		);
	}
	return containerMessage(container({ category: "music", parts }));
}

/** Sends paginated lyrics with Previous/Next/Close buttons for the requesting user. */
export async function showPaginatedLyrics(
	interaction: CommandInput,
	params: { title: string; author?: string; body: string; language: BotLanguage },
): Promise<void> {
	const copy = params.language === "es" ? COPY.es : COPY.en;
	const pages = paginateLyrics(params.body);
	if (pages.length === 0) {
		await reply(interaction, containerMessage(container({ category: "music", parts: [text(copy.empty)] })));
		return;
	}

	const prefix = `ly:${randomUUID()}:`;
	let page = 0;
	let active = true;
	let pending = Promise.resolve();
	const seen = new Set<string>();

	await reply(
		interaction,
		buildLyricsPayload({
			title: params.title,
			author: params.author,
			pages,
			page,
			prefix,
			disabled: false,
			language: params.language,
		}),
	);

	if (pages.length <= 1) return;

	let fetched: Awaited<ReturnType<CommandInput["fetchReply"]>>;
	try {
		fetched = await interaction.fetchReply();
	} catch {
		return;
	}
	if (!(fetched instanceof Message)) return;
	const message = fetched as Message;

	const collector = message.createMessageComponentCollector({
		componentType: ComponentType.Button,
		time: 300_000,
		filter: (item) => item.customId.startsWith(prefix),
	});

	collector.on("collect", (item) => {
		if (item.user.id !== interaction.user.id) {
			void item.reply({ content: copy.notYours, ephemeral: true }).catch(() => undefined);
			return;
		}
		if (seen.has(item.id)) return;
		seen.add(item.id);
		void item.deferUpdate().catch(() => undefined);
		pending = pending
			.then(async () => {
				if (!active) return;
				const action = item.customId.slice(prefix.length);
				if (action === "close") {
					collector.stop("closed");
					return;
				}
				const next = Math.max(0, Math.min(pages.length - 1, page + (action === "next" ? 1 : -1)));
				if (next === page) return;
				page = next;
				await message.edit(
					buildLyricsPayload({
						title: params.title,
						author: params.author,
						pages,
						page,
						prefix,
						disabled: false,
						language: params.language,
					}),
				);
			})
			.catch(() => {
				collector.stop("failed");
			});
	});

	collector.once("end", (_collected, reason) => {
		active = false;
		pending = pending
			.then(async () => {
				if (reason === "closed") {
					await message
						.edit(containerMessage(container({ category: "music", parts: [text(`-# ${copy.closed}`)] })))
						.catch(() => undefined);
					return;
				}
				await message
					.edit(
						buildLyricsPayload({
							title: params.title,
							author: params.author,
							pages,
							page,
							prefix,
							disabled: true,
							language: params.language,
						}),
					)
					.catch(() => undefined);
			})
			.catch(() => undefined);
	});
}
