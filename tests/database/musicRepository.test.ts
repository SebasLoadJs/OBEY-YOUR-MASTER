import { describeWithMongo } from "../helpers/mongo";
import { MusicGuild } from "@database/models/musicGuild.schema";
import { MusicSessionModel } from "@database/models/musicSession.schema";
import { findMusicGuild, findRecoverableMusicSessions } from "@database/repositories/musicRepository";

const GUILD = "900000000000000001";

describeWithMongo("music data compatibility", () => {
	it("reads original server settings without changing fields outside the new schema", async () => {
		expect(MusicGuild.collection.name).toBe("musicguilds");
		await MusicGuild.collection.insertOne({
			id: GUILD,
			defaultVolume: 75,
			enabled247: true,
			setupChannelId: "400000000000000001",
			radioSource: "original-radio",
		});

		const settings = await findMusicGuild(GUILD);
		expect(settings).toMatchObject({
			id: GUILD,
			defaultVolume: 75,
			enabled247: true,
			setupChannelId: "400000000000000001",
			radioSource: "original-radio",
		});
		expect(await findMusicGuild("900000000000000002")).toBeNull();
		expect(await MusicGuild.collection.countDocuments()).toBe(1);
	});

	it("finds only sessions with a current song and preserves their queue", async () => {
		expect(MusicSessionModel.collection.name).toBe("musicsessions");
		await MusicSessionModel.collection.insertMany([
			{
				guildId: GUILD,
				sessionId: "session-a",
				currentTrack: { title: "Playing", encoded: "original-encoded" },
				queue: [{ title: "Next" }],
				customFilters: { bassboost: true },
			},
			{ guildId: "900000000000000002", currentTrack: null, queue: [{ title: "Orphan" }] },
		]);

		expect(await findRecoverableMusicSessions()).toEqual([
			expect.objectContaining({
				guildId: GUILD,
				sessionId: "session-a",
				currentTrack: { title: "Playing", encoded: "original-encoded" },
				queue: [{ title: "Next" }],
				customFilters: { bassboost: true },
			}),
		]);
		expect(await MusicSessionModel.collection.countDocuments()).toBe(2);
	});
});
