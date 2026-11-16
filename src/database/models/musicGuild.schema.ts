import { model, Schema } from "mongoose";

export interface MusicGuildRecord {
	id: string;
	defaultVolume: number | null;
	enabled247: boolean;
	channel247Id: string | null;
	text247Id: string | null;
	setupChannelId: string | null;
	setupTextId: string | null;
	lyricsLiveEnabled: boolean;
	lyricsLiveMessageId: string | null;
	lyricsLiveChannelId: string | null;
	createdAt: Date;
	updatedAt: Date;
}

const schema = new Schema<MusicGuildRecord>(
	{
		id: { type: String, required: true, unique: true },
		defaultVolume: { type: Number, default: null },
		enabled247: { type: Boolean, default: false },
		channel247Id: { type: String, default: null },
		text247Id: { type: String, default: null },
		setupChannelId: { type: String, default: null },
		setupTextId: { type: String, default: null },
		lyricsLiveEnabled: { type: Boolean, default: false },
		lyricsLiveMessageId: { type: String, default: null },
		lyricsLiveChannelId: { type: String, default: null },
	},
	{ timestamps: true, strict: false },
);

export const MusicGuild = model<MusicGuildRecord>("MusicGuild", schema);
