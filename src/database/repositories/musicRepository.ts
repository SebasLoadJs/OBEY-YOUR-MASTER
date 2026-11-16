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
