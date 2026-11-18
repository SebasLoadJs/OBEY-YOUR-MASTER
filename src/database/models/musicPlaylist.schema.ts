import { model, Schema } from "mongoose";

export interface MusicPlaylistTrackRecord {
	url: string;
	info: Record<string, unknown> | null;
}

export interface MusicPlaylistRecord {
	userId: string;
	name: string;
	tracks: MusicPlaylistTrackRecord[];
	createdAt: Date;
	updatedAt: Date;
}

const trackSchema = new Schema<MusicPlaylistTrackRecord>(
	{
		url: { type: String, required: true },
		info: { type: Schema.Types.Mixed, default: null },
	},
	{ _id: true },
);

const schema = new Schema<MusicPlaylistRecord>(
	{
		userId: { type: String, required: true },
		name: { type: String, required: true },
		tracks: { type: [trackSchema], default: [] },
	},
	{ timestamps: true, strict: false },
);

schema.index({ userId: 1, name: 1 }, { unique: true });

export const MusicPlaylistModel = model<MusicPlaylistRecord>("MusicPlaylist", schema);
