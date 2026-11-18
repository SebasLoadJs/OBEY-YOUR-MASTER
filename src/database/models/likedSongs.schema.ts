import { model, Schema } from "mongoose";

export interface LikedSongRecord {
	userId: string;
	trackId: string;
	uri: string;
	title: string;
	author: string;
	artworkUrl: string | null;
	length: number;
	isStream: boolean;
	sourceName: string;
	likedAt: Date;
}

const schema = new Schema<LikedSongRecord>(
	{
		userId: { type: String, required: true },
		trackId: { type: String, required: true },
		uri: { type: String, default: "" },
		title: { type: String, default: "" },
		author: { type: String, default: "" },
		artworkUrl: { type: String, default: null },
		length: { type: Number, default: 0 },
		isStream: { type: Boolean, default: false },
		sourceName: { type: String, default: "" },
		likedAt: { type: Date, default: Date.now },
	},
	{ timestamps: false, strict: false },
);

schema.index({ userId: 1, likedAt: -1 });
schema.index({ userId: 1, trackId: 1 }, { unique: true });

export const LikedSongsModel = model<LikedSongRecord>("LikedSongs", schema);
