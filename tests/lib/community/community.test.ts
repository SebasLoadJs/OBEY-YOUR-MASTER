import {
	assertCommunityGuild,
	type CommunityPanelAdapter,
	COMMUNITY_ZONES,
	upsertCommunityPanel,
} from "@lib/community/community.util";

function createAdapter(overrides: Partial<CommunityPanelAdapter> = {}): CommunityPanelAdapter {
	return {
		hasChannelAccess: jest.fn().mockResolvedValue(true),
		editMessage: jest.fn().mockResolvedValue(true),
		sendMessage: jest.fn().mockResolvedValue("msg-new-1"),
		...overrides,
	};
}

describe("OBEY Community panels", () => {
	it("covers all 9 official community zones", () => {
		expect(COMMUNITY_ZONES.map((z) => z.id)).toEqual([
			"inicio",
			"obey-system",
			"music-stage",
			"support",
			"community",
			"updates",
			"development",
			"staff",
			"voz",
		]);
	});

	it("blocks writes when guild ID is unconfigured or mismatches", async () => {
		const adapter = createAdapter();
		expect(assertCommunityGuild("111", undefined)).toBe(false);
		expect(assertCommunityGuild("111", "222")).toBe(false);
		expect(assertCommunityGuild("111", "111")).toBe(true);

		const unconfigured = await upsertCommunityPanel(
			adapter,
			undefined,
			{ guildId: "111", channelId: "ch-1", panelKey: "rules", existingMessageId: null },
			{ title: "Reglas", body: "Texto" },
		);
		expect(unconfigured).toEqual({ action: "blocked", reason: "unconfigured_guild" });

		const mismatch = await upsertCommunityPanel(
			adapter,
			"222",
			{ guildId: "111", channelId: "ch-1", panelKey: "rules", existingMessageId: null },
			{ title: "Reglas", body: "Texto" },
		);
		expect(mismatch).toEqual({ action: "blocked", reason: "guild_mismatch" });
		expect(adapter.sendMessage).not.toHaveBeenCalled();
	});

	it("updates an existing panel in place without duplicating messages", async () => {
		const adapter = createAdapter();
		const res = await upsertCommunityPanel(
			adapter,
			"111",
			{ guildId: "111", channelId: "ch-1", panelKey: "rules", existingMessageId: "msg-existing" },
			{ title: "Reglas", body: "Actualizado" },
		);

		expect(res).toEqual({ action: "updated", messageId: "msg-existing" });
		expect(adapter.editMessage).toHaveBeenCalledWith("ch-1", "msg-existing", {
			title: "Reglas",
			body: "Actualizado",
		});
		expect(adapter.sendMessage).not.toHaveBeenCalled();
	});

	it("recreates the panel when the previous message was deleted", async () => {
		const adapter = createAdapter({
			editMessage: jest.fn().mockResolvedValue(false),
			sendMessage: jest.fn().mockResolvedValue("msg-recreated"),
		});
		const res = await upsertCommunityPanel(
			adapter,
			"111",
			{ guildId: "111", channelId: "ch-1", panelKey: "faq", existingMessageId: "msg-deleted" },
			{ title: "FAQ", body: "Contenido" },
		);

		expect(res).toEqual({ action: "recreated", messageId: "msg-recreated" });
		expect(adapter.sendMessage).toHaveBeenCalledTimes(1);
	});

	it("blocks cleanly when channel is missing or permissions are revoked", async () => {
		const adapter = createAdapter({
			hasChannelAccess: jest.fn().mockResolvedValue(false),
		});
		const res = await upsertCommunityPanel(
			adapter,
			"111",
			{ guildId: "111", channelId: "ch-gone", panelKey: "faq", existingMessageId: null },
			{ title: "FAQ", body: "Contenido" },
		);

		expect(res).toEqual({ action: "blocked", reason: "missing_channel_or_permissions" });
		expect(adapter.sendMessage).not.toHaveBeenCalled();
	});
});
