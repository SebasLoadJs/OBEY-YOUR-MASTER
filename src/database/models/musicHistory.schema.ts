import { model, Schema } from "mongoose";

export interface MusicHistoryRecord {
	guildId: string;
	uri: string;
	title: string;
	author: string;
	artworkUrl: string | null;
	length: number;
	sourceName: string;
	albumName: string | null;
	releaseDate: string | null;
	isrc: string | null;
	requester: string;
	plays: number;
	lastPlayed: Date;
}

const schema = new Schema<MusicHistoryRecord>(
	{
		guildId: { type: String, required: true },
		uri: { type: String, required: true },
		title: { type: String, default: "" },
		author: { type: String, default: "" },
		artworkUrl: { type: String, default: null },
		length: { type: Number, default: 0 },
		sourceName: { type: String, default: "" },
		albumName: { type: String, default: null },
		releaseDate: { type: String, default: null },
		isrc: { type: String, default: null },
		requester: { type: String, default: "" },
		plays: { type: Number, default: 1 },
		lastPlayed: { type: Date, default: Date.now },
	},
	{ timestamps: false, strict: false },
);

schema.index({ guildId: 1, plays: -1 });
schema.index({ guildId: 1, uri: 1 }, { unique: true });

export const MusicHistoryModel = model<MusicHistoryRecord>("MusicHistory", schema);
