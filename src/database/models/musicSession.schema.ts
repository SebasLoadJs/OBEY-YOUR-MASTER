import { model, Schema } from "mongoose";

export interface MusicSessionRecord {
	guildId: string;
	sessionId?: string;
	revision: number;
	nodePreference?: string;
	voiceChannelId?: string;
	textChannelId?: string;
	currentTrack?: unknown;
	queue: unknown[];
	history: unknown[];
	position: number;
	paused?: boolean;
	volume: number;
	loop: "none" | "track" | "queue";
	filter?: string;
	autoplay?: boolean;
	shuffle?: boolean;
	radioMode?: boolean;
	createdAt: Date;
	updatedAt: Date;
}

const schema = new Schema<MusicSessionRecord>(
	{
		guildId: { type: String, required: true, unique: true },
		sessionId: String,
		revision: { type: Number, default: 0 },
		nodePreference: { type: String, default: "auto" },
		voiceChannelId: String,
		textChannelId: String,
		currentTrack: Schema.Types.Mixed,
		queue: [Schema.Types.Mixed],
		history: [Schema.Types.Mixed],
		position: { type: Number, default: 0 },
		paused: Boolean,
		volume: { type: Number, min: 0, max: 200, default: 100 },
		loop: { type: String, enum: ["none", "track", "queue"], default: "none" },
		filter: String,
		autoplay: Boolean,
		shuffle: Boolean,
		radioMode: Boolean,
	},
	{ timestamps: true, strict: false },
);

export const MusicSessionModel = model<MusicSessionRecord>("MusicSession", schema);
