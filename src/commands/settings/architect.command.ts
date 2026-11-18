import { randomUUID } from "node:crypto";
import { ButtonStyle, ChannelType, type Guild, Message, PermissionFlagsBits } from "discord.js";
import { emojiComponent, emojiText } from "@config/emojis";
import { defineCommand, inGuild } from "@core/command";
import { readerLanguage } from "@core/language";
import {
	button,
	container,
	containerMessage,
	divider,
	option,
	reply,
	row,
	select,
	selectRow,
	text,
	withoutPings,
} from "@lib/discord";

interface TemplateCategorySpec {
	name: string;
	channels: { name: string; type: "text" | "voice" }[];
}

interface ServerTemplate {
	id: string;
	nameEn: string;
	nameEs: string;
	summaryEn: string;
	summaryEs: string;
	roles: { name: string; color: number }[];
	categories: TemplateCategorySpec[];
}

const TEMPLATES: readonly ServerTemplate[] = [
	{
		id: "community",
		nameEn: "Community Hub",
		nameEs: "Comunidad General",
		summaryEn: "Welcome lounge, announcements, general chats, media and community voice rooms.",
		summaryEs: "Bienvenidas, anuncios, chat general, multimedia y salas de voz comunitarias.",
		roles: [
			{ name: "Staff", color: 0x5865f2 },
			{ name: "VIP", color: 0xffd36f },
			{ name: "Member", color: 0x99aab5 },
		],
		categories: [
			{
				name: "INFORMATION",
				channels: [
					{ name: "announcements", type: "text" },
					{ name: "rules", type: "text" },
					{ name: "welcome", type: "text" },
				],
			},
			{
				name: "COMMUNITY",
				channels: [
					{ name: "general", type: "text" },
					{ name: "media", type: "text" },
					{ name: "bot-commands", type: "text" },
					{ name: "General Lounge", type: "voice" },
				],
			},
		],
	},
	{
		id: "music-studio",
		nameEn: "OBEY Music Studio",
		nameEs: "Estudio Musical OBEY",
		summaryEn: "Listening lounges, song requests, lyrics live stage and DJ roles.",
		summaryEs: "Salas de escucha, peticiones musicales, escenario de letras y rol DJ.",
		roles: [
			{ name: "DJ", color: 0x8a63ff },
			{ name: "Listener", color: 0x1db954 },
		],
		categories: [
			{
				name: "MUSIC LOUNGE",
				channels: [
					{ name: "song-requests", type: "text" },
					{ name: "live-lyrics", type: "text" },
					{ name: "Listening Room 1", type: "voice" },
					{ name: "Listening Room 2", type: "voice" },
				],
			},
		],
	},
	{
		id: "gaming",
		nameEn: "Gaming Arena",
		nameEs: "Arena Gaming",
		summaryEn: "LFG channels, clips sharing, squad voice channels and gamer roles.",
		summaryEs: "Canales de búsqueda de equipo, clips, salas de voz y roles de juego.",
		roles: [
			{ name: "Squad Leader", color: 0xed4245 },
			{ name: "Gamer", color: 0x57f287 },
		],
		categories: [
			{
				name: "GAMING HUB",
				channels: [
					{ name: "looking-for-group", type: "text" },
					{ name: "clips-and-highlights", type: "text" },
					{ name: "Squad Voice 1", type: "voice" },
					{ name: "Squad Voice 2", type: "voice" },
				],
			},
		],
	},
	{
		id: "anime-hub",
		nameEn: "Anime & Collections",
		nameEs: "Anime y Colecciones",
		summaryEn: "Anime discussion, spoiler zone, art gallery and watch party voice.",
		summaryEs: "Charla anime, spoilers, galería y sala de voz para watch parties.",
		roles: [
			{ name: "Collector", color: 0xf47fff },
			{ name: "Otaku", color: 0xfaa61a },
		],
		categories: [
			{
				name: "ANIME LOUNGE",
				channels: [
					{ name: "anime-chat", type: "text" },
					{ name: "spoilers", type: "text" },
					{ name: "fan-art", type: "text" },
					{ name: "Watch Party", type: "voice" },
				],
			},
		],
	},
	{
		id: "support-clan",
		nameEn: "Support & Helpdesk",
		nameEs: "Soporte y Atención",
		summaryEn: "Support queue, FAQ, bug reports and private voice support desk.",
		summaryEs: "Canal de soporte, preguntas frecuentes, reportes y voz de asistencia.",
		roles: [
			{ name: "Support Team", color: 0x3ba55d },
			{ name: "Helper", color: 0x5865f2 },
		],
		categories: [
			{
				name: "SUPPORT DESK",
				channels: [
					{ name: "faq", type: "text" },
					{ name: "help-desk", type: "text" },
					{ name: "bug-reports", type: "text" },
					{ name: "Support Voice", type: "voice" },
				],
			},
		],
	},
];

function normName(value: string): string {
	return value.trim().toLowerCase().replace(/\s+/g, "-");
}

function diffTemplate(guild: Guild, template: ServerTemplate) {
	const existingRoleNames = new Set(guild.roles.cache.map((role) => role.name.trim().toLowerCase()));
	const existingCategoryNames = new Set(
		guild.channels.cache
			.filter((channel) => channel.type === ChannelType.GuildCategory)
			.map((channel) => channel.name.trim().toLowerCase()),
	);
	const existingChannelNames = new Set(guild.channels.cache.map((channel) => normName(channel.name)));

	const missingRoles = template.roles.filter((role) => !existingRoleNames.has(role.name.trim().toLowerCase()));
	const missingCategories = template.categories.filter(
		(cat) => !existingCategoryNames.has(cat.name.trim().toLowerCase()),
	);
	const missingChannels = template.categories.flatMap((cat) =>
		cat.channels
			.filter((ch) => !existingChannelNames.has(normName(ch.name)))
			.map((ch) => ({ ...ch, categoryName: cat.name })),
	);
	return { missingRoles, missingCategories, missingChannels };
}

async function applyTemplateDiff(
	guild: Guild,
	template: ServerTemplate,
): Promise<{ createdRoles: number; createdChannels: number }> {
	const diff = diffTemplate(guild, template);
	let createdRoles = 0;
	let createdChannels = 0;

	for (const roleSpec of diff.missingRoles.slice(0, 10)) {
		await guild.roles.create({
			name: roleSpec.name,
			colors: { primaryColor: roleSpec.color },
			reason: `OBEY Architect: ${template.id}`,
		});
		createdRoles += 1;
	}

	const categoryMap = new Map<string, string>();
	for (const channel of guild.channels.cache.values()) {
		if (channel.type === ChannelType.GuildCategory) {
			categoryMap.set(channel.name.trim().toLowerCase(), channel.id);
		}
	}

	for (const cat of diff.missingCategories.slice(0, 6)) {
		const created = await guild.channels.create({
			name: cat.name,
			type: ChannelType.GuildCategory,
			reason: `OBEY Architect: ${template.id}`,
		});
		categoryMap.set(cat.name.trim().toLowerCase(), created.id);
		createdChannels += 1;
	}

	for (const ch of diff.missingChannels.slice(0, 15)) {
		const parentId = categoryMap.get(ch.categoryName.trim().toLowerCase());
		await guild.channels.create({
			name: ch.name,
			type: ch.type === "voice" ? ChannelType.GuildVoice : ChannelType.GuildText,
			...(parentId !== undefined ? { parent: parentId } : {}),
			reason: `OBEY Architect: ${template.id}`,
		});
		createdChannels += 1;
	}

	return { createdRoles, createdChannels };
}

function renderMarketPanel(params: {
	guild: Guild;
	template: ServerTemplate;
	prefix: string;
	es: boolean;
	disabled: boolean;
	statusNote?: string;
}) {
	const { guild, template, prefix, es, disabled, statusNote } = params;
	const diff = diffTemplate(guild, template);
	const title = es ? template.nameEs : template.nameEn;
	const summary = es ? template.summaryEs : template.summaryEn;
	const nothingMissing =
		diff.missingRoles.length === 0 && diff.missingCategories.length === 0 && diff.missingChannels.length === 0;

	const lines = [
		`**${title}** — ${summary}`,
		"",
		es ? `**Cambios propuestos en ${guild.name}:**` : `**Proposed additions for ${guild.name}:**`,
		`• ${es ? "Roles nuevos" : "New roles"}: ${diff.missingRoles.map((r) => `\`${r.name}\``).join(", ") || (es ? "ninguno" : "none")}`,
		`• ${es ? "Categorías nuevas" : "New categories"}: ${diff.missingCategories.map((c) => `\`${c.name}\``).join(", ") || (es ? "ninguna" : "none")}`,
		`• ${es ? "Canales nuevos" : "New channels"}: ${diff.missingChannels.map((c) => `${c.type === "voice" ? emojiText("voice") : emojiText("channel")} \`${c.name}\``).join(", ") || (es ? "ninguno" : "none")}`,
	];
	if (statusNote) lines.push("", `${emojiText("success")} ${statusNote}`);

	return withoutPings(
		containerMessage(
			container({
				category: "settings",
				parts: [
					text(`## ${emojiText("blueprint")} Architect · Server Market`),
					text(lines.join("\n")),
					divider(),
					selectRow(
						select({
							id: `${prefix}pick`,
							placeholder: es ? "Elige una plantilla de servidor…" : "Choose a server template…",
							disabled,
							options: TEMPLATES.map((item) =>
								option({
									label: es ? item.nameEs : item.nameEn,
									value: item.id,
									description: es ? item.summaryEs : item.summaryEn,
									emoji: emojiComponent("template"),
									selected: item.id === template.id,
								}),
							),
						}),
					),
					row(
						button({
							id: `${prefix}apply`,
							label: es ? "Aplicar faltantes" : "Apply missing",
							emoji: emojiComponent("success"),
							style: ButtonStyle.Success,
							disabled: disabled || nothingMissing,
						}),
						button({
							id: `${prefix}close`,
							label: es ? "Cerrar" : "Close",
							emoji: emojiComponent("close"),
							style: ButtonStyle.Danger,
							disabled,
						}),
					),
				],
			}),
		),
	);
}

export default defineCommand({
	name: "architect",
	description: "Inspects your server structure and applies Server Market templates safely.",
	category: "settings",
	aliases: ["servermarket", "builder"],
	guildOnly: true,
	permissions: [PermissionFlagsBits.ManageGuild],
	botPermissions: [PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageRoles],
	subcommands: [
		{
			name: "status",
			description: "Analyzes your server categories, channels and roles.",
			async run(interaction) {
				const guild = inGuild(interaction);
				const es = readerLanguage(interaction) === "es";
				const categories = guild.channels.cache.filter((c) => c.type === ChannelType.GuildCategory).size;
				const textCount = guild.channels.cache.filter((c) => c.type === ChannelType.GuildText).size;
				const voiceCount = guild.channels.cache.filter((c) => c.type === ChannelType.GuildVoice).size;
				const roleCount = guild.roles.cache.size;

				await reply(
					interaction,
					withoutPings(
						containerMessage(
							container({
								category: "settings",
								parts: [
									text(`## ${emojiText("blueprint")} Architect · ${guild.name}`),
									text(
										es
											? `• **Categorías:** \`${String(categories)}\`\n• **Canales de texto:** \`${String(textCount)}\`\n• **Canales de voz:** \`${String(voiceCount)}\`\n• **Roles:** \`${String(roleCount)}\`\n\nUsa \`/architect market\` para previsualizar e instalar plantillas sin borrar canales ni roles existentes.`
											: `• **Categories:** \`${String(categories)}\`\n• **Text channels:** \`${String(textCount)}\`\n• **Voice channels:** \`${String(voiceCount)}\`\n• **Roles:** \`${String(roleCount)}\`\n\nUse \`/architect market\` to preview and apply missing template structure non-destructively.`,
									),
								],
							}),
						),
					),
				);
			},
		},
		{
			name: "market",
			description: "Opens the Server Market to preview and apply templates.",
			async run(interaction) {
				const guild = inGuild(interaction);
				const es = readerLanguage(interaction) === "es";
				const prefix = `arch:${randomUUID()}:`;
				const firstTemplate = TEMPLATES[0];
				if (firstTemplate === undefined) return;
				let selected: ServerTemplate = firstTemplate;

				await reply(interaction, renderMarketPanel({ guild, template: selected, prefix, es, disabled: false }));
				let fetched: Awaited<ReturnType<typeof interaction.fetchReply>>;
				try {
					fetched = await interaction.fetchReply();
				} catch {
					return;
				}
				if (!(fetched instanceof Message)) return;
				const message = fetched;

				let closed = false;
				const collector = message.createMessageComponentCollector({
					time: 180_000,
					filter: (item) => item.customId.startsWith(prefix),
				});

				collector.on("collect", (item) => {
					if (item.user.id !== interaction.user.id) {
						void item
							.reply({
								content: es ? "Solo quien abrió Architect puede usarlo." : "Only the command runner can use this.",
								ephemeral: true,
							})
							.catch(() => undefined);
						return;
					}
					if (closed) return;
					const cmd = item.customId.slice(prefix.length);

					if (cmd === "close") {
						closed = true;
						collector.stop("closed");
						void item.deferUpdate().catch(() => undefined);
						return;
					}
					if (cmd === "pick" && item.isStringSelectMenu()) {
						const found = TEMPLATES.find((t) => t.id === item.values[0]);
						if (found !== undefined) selected = found;
						void item
							.update(renderMarketPanel({ guild, template: selected, prefix, es, disabled: false }))
							.catch(() => undefined);
						return;
					}
					if (cmd === "apply" && item.isButton()) {
						void (async () => {
							await item.deferUpdate().catch(() => undefined);
							const applied = await applyTemplateDiff(guild, selected);
							const note = es
								? `Creados ${String(applied.createdRoles)} roles y ${String(applied.createdChannels)} canales/categorías.`
								: `Created ${String(applied.createdRoles)} roles and ${String(applied.createdChannels)} channels/categories.`;
							await message
								.edit(renderMarketPanel({ guild, template: selected, prefix, es, disabled: false, statusNote: note }))
								.catch(() => undefined);
						})();
					}
				});

				collector.once("end", (_c, reason) => {
					closed = true;
					if (reason === "closed") {
						void message
							.edit(
								containerMessage(
									container({
										category: "settings",
										parts: [text(`-# ${es ? "Architect cerrado." : "Architect closed."}`)],
									}),
								),
							)
							.catch(() => undefined);
						return;
					}
					void message
						.edit(renderMarketPanel({ guild, template: selected, prefix, es, disabled: true }))
						.catch(() => undefined);
				});
			},
		},
	],
});
