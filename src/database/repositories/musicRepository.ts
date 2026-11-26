import { MusicGuild, type MusicGuildRecord } from "@database/models/musicGuild.schema";
import { MusicSessionModel, type MusicSessionRecord } from "@database/models/musicSession.schema";

export function findMusicGuild(guildId: string): Promise<MusicGuildRecord | null> {
	return MusicGuild.findOne({ id: guildId }).lean<MusicGuildRecord>().exec();
}

export function findRecoverableMusicSessions(): Promise<MusicSessionRecord[]> {
	return MusicSessionModel.find({ currentTrack: { $ne: null } })
		.lean<MusicSessionRecord[]>()
		.exec();
}

export async function saveMusicSession(
	guildId: string,
	data: Partial<Omit<MusicSessionRecord, "guildId" | "createdAt" | "updatedAt">>,
): Promise<void> {
	await MusicSessionModel.updateOne({ guildId }, { $set: { ...data, guildId } }, { upsert: true }).exec();
}

export async function clearMusicSession(guildId: string): Promise<void> {
	await MusicSessionModel.updateOne(
		{ guildId },
		{
			$set: {
				currentTrack: null,
				queue: [],
				paused: false,
				position: 0,
			},
			$unset: {
				voiceChannelId: 1,
				textChannelId: 1,
			},
		},
	).exec();
}
