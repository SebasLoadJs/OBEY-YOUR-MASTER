import { type TestifyClient } from "@core/client";
import { AUDIT_EVENTS, writeAuditLog } from "@lib/moderation/auditLog.util";
import { createMockClient, createMockGuild, GUILD_ID } from "@tests/helpers/mocks";

jest.mock("@database/repositories/auditLogRepository", () => ({ getAuditLogConfig: jest.fn() }));

const { getAuditLogConfig } = jest.requireMock("@database/repositories/auditLogRepository");

type SendMock = jest.Mock<Promise<unknown>, [{ embeds: { toJSON(): Record<string, unknown> }[] }]>;

function clientWith(send: SendMock, channel: Record<string, unknown> | null = null): TestifyClient {
	return createMockClient({
		logger: { warn: jest.fn() },
		channels: {
			fetch: jest.fn(() =>
				Promise.resolve(channel ?? { guildId: GUILD_ID, isTextBased: () => true, isSendable: () => true, send }),
			),
		},
	} as never);
}

const entry = { event: "banAdd", title: "Member banned" } as const;

describe("AUDIT_EVENTS", () => {
	/** The list feeds a Discord choice list, which caps at 25. */
	it("fits in a Discord choice list", () => {
		expect(AUDIT_EVENTS.length).toBeLessThanOrEqual(25);
	});
});

describe("writeAuditLog", () => {
	it("routes a moderation event to its category channel", async () => {
		const send: SendMock = jest.fn((_payload) => Promise.resolve({}));
		getAuditLogConfig.mockResolvedValue({ channelId: "1", channelIds: { moderation: "2" }, enabledLogs: ["all"] });
		const client = clientWith(send);

		await writeAuditLog(client, createMockGuild(), entry);

		expect(client.channels.fetch).toHaveBeenCalledWith("2");
		expect(send).toHaveBeenCalledTimes(1);
	});

	it("respects an explicitly disabled category", async () => {
		const send: SendMock = jest.fn();
		getAuditLogConfig.mockResolvedValue({ channelId: "1", channelIds: { moderation: null }, enabledLogs: ["all"] });
		const client = clientWith(send);

		await writeAuditLog(client, createMockGuild(), entry);

		expect(client.channels.fetch).not.toHaveBeenCalled();
	});

	it("refuses message content without a source channel", async () => {
		const send: SendMock = jest.fn();
		getAuditLogConfig.mockResolvedValue({ channelId: "1", enabledLogs: ["all"] });

		await writeAuditLog(clientWith(send), createMockGuild(), { event: "messageDelete", title: "Message deleted" });

		expect(send).not.toHaveBeenCalled();
	});

	it("does not post NSFW source content to a non-NSFW log channel", async () => {
		const send: SendMock = jest.fn();
		getAuditLogConfig.mockResolvedValue({ channelId: "1", enabledLogs: ["all"] });

		await writeAuditLog(clientWith(send), createMockGuild(), {
			event: "messageDelete",
			title: "Message deleted",
			sourceChannel: { guildId: GUILD_ID, nsfw: true, isThread: () => false } as never,
		});

		expect(send).not.toHaveBeenCalled();
	});

	it("passes description, fields and thumbnail through when given", async () => {
		const send: SendMock = jest.fn((_payload) => Promise.resolve({}));
		getAuditLogConfig.mockResolvedValue({ channelId: "1", enabledLogs: ["all"] });

		await writeAuditLog(clientWith(send), createMockGuild(), {
			...entry,
			description: "the body",
			fields: [{ name: "Author", value: "alice" }],
			thumbnail: "https://cdn.discord/x.png",
		});

		const rendered = JSON.stringify(send.mock.calls[0]?.[0].embeds[0]?.toJSON());

		expect(rendered).toContain("the body");
		expect(rendered).toContain("alice");
		expect(rendered).toContain("x.png");
	});

	it("skips a channel it cannot send to", async () => {
		const send: SendMock = jest.fn();
		getAuditLogConfig.mockResolvedValue({ channelId: "1", enabledLogs: ["all"] });

		await writeAuditLog(
			clientWith(send, { guildId: GUILD_ID, isTextBased: () => true, isSendable: () => false, send }),
			createMockGuild(),
			entry,
		);

		expect(send).not.toHaveBeenCalled();
	});

	/** Audit logging is a side effect; it must never take the originating action down. */
	it("warns rather than throwing when the lookup fails", async () => {
		getAuditLogConfig.mockRejectedValue(new Error("mongo down"));
		const client = clientWith(jest.fn() as SendMock);

		await expect(writeAuditLog(client, createMockGuild(), entry)).resolves.toBeUndefined();
		expect(client.logger.warn).toHaveBeenCalled();
	});
});
