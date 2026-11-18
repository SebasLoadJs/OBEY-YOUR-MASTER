import { LikedSongsModel, type LikedSongRecord } from "@database/models/likedSongs.schema";
import { MusicHistoryModel, type MusicHistoryRecord } from "@database/models/musicHistory.schema";
import { MusicPlaylistModel, type MusicPlaylistRecord } from "@database/models/musicPlaylist.schema";

export interface LibraryTrackInput {
	trackId: string;
	uri: string;
	title: string;
	author: string;
	artworkUrl: string | null;
	length: number;
	sourceName: string;
	isStream?: boolean;
	requester?: string;
}

export function listLikedSongs(userId: string, limit = 50): Promise<LikedSongRecord[]> {
	return LikedSongsModel.find({ userId }).sort({ likedAt: -1 }).limit(limit).lean<LikedSongRecord[]>().exec();
}

export async function toggleLikedSong(userId: string, track: LibraryTrackInput): Promise<{ liked: boolean }> {
	const existing = await LikedSongsModel.findOne({ userId, trackId: track.trackId }).lean().exec();
	if (existing !== null) {
		await LikedSongsModel.deleteOne({ userId, trackId: track.trackId }).exec();
		return { liked: false };
	}
	await LikedSongsModel.updateOne(
		{ userId, trackId: track.trackId },
		{
			$set: {
				uri: track.uri,
				title: track.title,
				author: track.author,
				artworkUrl: track.artworkUrl,
				length: track.length,
				isStream: track.isStream ?? false,
				sourceName: track.sourceName,
				likedAt: new Date(),
			},
		},
		{ upsert: true },
	).exec();
	return { liked: true };
}

export async function recordMusicPlay(guildId: string, track: LibraryTrackInput): Promise<void> {
	if (!track.uri) return;
	await MusicHistoryModel.updateOne(
		{ guildId, uri: track.uri },
		{
			$inc: { plays: 1 },
			$set: {
				title: track.title,
				author: track.author,
				artworkUrl: track.artworkUrl,
				length: track.length,
				sourceName: track.sourceName,
				requester: track.requester ?? "",
				lastPlayed: new Date(),
			},
		},
		{ upsert: true },
	).exec();
}

export function listGuildHistory(guildId: string, limit = 25): Promise<MusicHistoryRecord[]> {
	return MusicHistoryModel.find({ guildId }).sort({ lastPlayed: -1 }).limit(limit).lean<MusicHistoryRecord[]>().exec();
}

export function listUserPlaylists(userId: string): Promise<MusicPlaylistRecord[]> {
	return MusicPlaylistModel.find({ userId }).sort({ updatedAt: -1 }).lean<MusicPlaylistRecord[]>().exec();
}

export async function addTrackToPlaylist(
	userId: string,
	name: string,
	track: LibraryTrackInput,
): Promise<MusicPlaylistRecord | null> {
	const trimmed = name.trim();
	if (!trimmed) return null;
	return MusicPlaylistModel.findOneAndUpdate(
		{ userId, name: trimmed },
		{
			$push: {
				tracks: {
					$each: [
						{
							url: track.uri || track.trackId,
							info: {
								title: track.title,
								author: track.author,
								artworkUrl: track.artworkUrl,
								length: track.length,
								sourceName: track.sourceName,
							},
						},
					],
					$slice: 200,
				},
			},
		},
		{ upsert: true, new: true },
	)
		.lean<MusicPlaylistRecord>()
		.exec();
}

export async function deleteUserPlaylist(userId: string, name: string): Promise<boolean> {
	const result = await MusicPlaylistModel.deleteOne({ userId, name: name.trim() }).exec();
	return result.deletedCount > 0;
}
