import { AttachmentBuilder } from "discord.js";
import { renderObeyMusicV6, renderObeyWelcomeV6 } from "@lib/canvas/obeyV6Templates.util";

const UNREACHABLE = "http://127.0.0.1:1/avatar.png";

describe("OBEY V6 Canvas templates", () => {
	it("renders welcome and farewell V6 templates as PNG attachments", async () => {
		const welcome = await renderObeyWelcomeV6({
			displayName: "Sebas",
			avatarUrl: UNREACHABLE,
			serverName: "OBEY",
			memberCount: 42,
			variant: "welcome",
			message: "Bienvenido al servidor",
		});
		expect(welcome).toBeInstanceOf(AttachmentBuilder);
		const welcomeBytes = welcome?.attachment as Buffer;
		expect([...welcomeBytes.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);

		const farewell = await renderObeyWelcomeV6({
			displayName: "Sebas",
			avatarUrl: UNREACHABLE,
			serverName: "OBEY",
			memberCount: 41,
			variant: "farewell",
			message: "Hasta pronto",
		});
		expect(farewell).toBeInstanceOf(AttachmentBuilder);
	});

	it("renders the V6 now-playing music card as a JPEG buffer", async () => {
		const buffer = await renderObeyMusicV6({
			title: "Test Track",
			author: "Test Artist",
			requester: "Sebas",
			sourceName: "youtubemusic",
			queueTotal: 3,
			artwork: null,
		});
		expect(buffer).not.toBeNull();
		expect([...buffer!.subarray(0, 2)]).toEqual([0xff, 0xd8]);
	});
});
