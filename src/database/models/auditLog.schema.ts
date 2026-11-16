import { model, Schema } from "mongoose";
import { type AuditChannelRoutes } from "@testify/shared";

export interface AuditLogSettings {
	guildId: string;
	channelId: string;
	channelIds?: AuditChannelRoutes;
	enabledLogs: string[];
	createdAt: Date;
	updatedAt: Date;
}

const auditLogSchema = new Schema<AuditLogSettings>(
	{
		guildId: { type: String, required: true, unique: true },
		channelId: { type: String, required: true },
		channelIds: {
			server: { type: String, default: undefined },
			members: { type: String, default: undefined },
			moderation: { type: String, default: undefined },
			messages: { type: String, default: undefined },
			voice: { type: String, default: undefined },
		},
		enabledLogs: { type: [String], required: true, default: ["all"] },
	},
	{ timestamps: true },
);

export const AuditLogConfig = model<AuditLogSettings>("AuditLogs", auditLogSchema);
