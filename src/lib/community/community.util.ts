export const COMMUNITY_ZONES = [
	{
		id: "inicio",
		channels: ["anuncios", "bienvenida", "reglas", "primeros-pasos", "seleccion-de-roles"],
	},
	{
		id: "obey-system",
		channels: ["sobre-obey", "invitar-obey", "funciones", "comandos", "estado-del-bot", "faq"],
	},
	{
		id: "music-stage",
		channels: ["music-chat", "playlists", "music-help", "music-feedback"],
	},
	{
		id: "support",
		channels: [
			"abrir-ticket",
			"ayuda-general",
			"reportar-errores",
			"sugerencias",
			"problemas-conocidos",
			"soluciones",
		],
	},
	{
		id: "community",
		channels: ["general", "presentaciones", "comandos", "mudae", "media", "creaciones"],
	},
	{
		id: "updates",
		channels: ["actualizaciones", "changelog", "roadmap", "proximas-funciones", "votaciones"],
	},
	{
		id: "development",
		channels: ["dev-chat", "resources", "beta-testing", "test-reports", "contributors"],
	},
	{
		id: "staff",
		channels: ["staff-chat", "staff-commands", "mod-log"],
	},
	{
		id: "voz",
		channels: ["afk"],
	},
] as const;

export type CommunityZoneId = (typeof COMMUNITY_ZONES)[number]["id"];

export interface CommunityPanelTarget {
	guildId: string;
	channelId: string;
	panelKey: string;
	existingMessageId: string | null;
}

export interface CommunityPanelPayload {
	title: string;
	body: string;
}

export interface CommunityPanelAdapter {
	hasChannelAccess: (guildId: string, channelId: string) => Promise<boolean>;
	editMessage: (channelId: string, messageId: string, payload: CommunityPanelPayload) => Promise<boolean>;
	sendMessage: (channelId: string, payload: CommunityPanelPayload) => Promise<string>;
}

export type UpsertPanelResult =
	| { action: "updated"; messageId: string }
	| { action: "created" | "recreated"; messageId: string }
	| { action: "blocked"; reason: "unconfigured_guild" | "guild_mismatch" | "missing_channel_or_permissions" };

/** Ensures community panels can never write to an unintended guild with homonymous channels. */
export function assertCommunityGuild(guildId: string, configuredGuildId: string | undefined): boolean {
	const target = configuredGuildId?.trim();
	if (!target) return false;
	return guildId === target;
}

/** Idempotently publishes, updates, or restores a persistent OBEY Community panel by message ID. */
export async function upsertCommunityPanel(
	adapter: CommunityPanelAdapter,
	configuredGuildId: string | undefined,
	target: CommunityPanelTarget,
	payload: CommunityPanelPayload,
): Promise<UpsertPanelResult> {
	const trimmedConfig = configuredGuildId?.trim();
	if (!trimmedConfig) {
		return { action: "blocked", reason: "unconfigured_guild" };
	}
	if (target.guildId !== trimmedConfig) {
		return { action: "blocked", reason: "guild_mismatch" };
	}

	const accessible = await adapter.hasChannelAccess(target.guildId, target.channelId);
	if (!accessible) {
		return { action: "blocked", reason: "missing_channel_or_permissions" };
	}

	if (target.existingMessageId !== null) {
		const edited = await adapter.editMessage(target.channelId, target.existingMessageId, payload);
		if (edited) {
			return { action: "updated", messageId: target.existingMessageId };
		}
		const recreatedId = await adapter.sendMessage(target.channelId, payload);
		return { action: "recreated", messageId: recreatedId };
	}

	const createdId = await adapter.sendMessage(target.channelId, payload);
	return { action: "created", messageId: createdId };
}
