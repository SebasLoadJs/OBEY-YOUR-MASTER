import { describeWithMongo } from "../helpers/mongo";
import { getAuditLogConfig, setAuditLogConfig } from "@database/repositories/auditLogRepository";

const GUILD = "900000000000000001";
const DEFAULT = "400000000000000001";
const MODERATION = "400000000000000002";

describeWithMongo("audit log category routes", () => {
	it("preserves category routes when an older client saves only the default channel", async () => {
		await setAuditLogConfig(GUILD, DEFAULT, ["all"], { messages: null, moderation: MODERATION });
		await setAuditLogConfig(GUILD, DEFAULT, ["banAdd"]);

		const stored = await getAuditLogConfig(GUILD);
		expect(stored?.enabledLogs).toEqual(["banAdd"]);
		expect(stored?.channelIds).toEqual({ messages: null, moderation: MODERATION });
	});
});
