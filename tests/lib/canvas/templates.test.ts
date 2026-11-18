import { AttachmentBuilder } from "discord.js";
import { renderMusicTemplate, renderProfileTemplate, renderWelcomeTemplate } from "@lib/canvas/templates.util";

const UNREACHABLE = "http://127.0.0.1:1/avatar.png";

describe("Canvas templates", () => {
	it("renders welcome and farewell templates as PNG attachments", async () => {
		const welcome = await renderWelcomeTemplate({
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

		const farewell = await renderWelcomeTemplate({
			displayName: "Sebas",
			avatarUrl: UNREACHABLE,
			serverName: "OBEY",
			memberCount: 41,
			variant: "farewell",
			message: "Hasta pronto",
		});
		expect(farewell).toBeInstanceOf(AttachmentBuilder);
	});

	it("renders the now-playing music card template as a JPEG buffer", async () => {
		const buffer = await renderMusicTemplate({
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

	it("renders the profile card template as a PNG attachment", async () => {
		const card = await renderProfileTemplate({
			username: "Sebas",
			handle: "@sebas",
			serverName: "OBEY",
			description: "Music lover",
			avatarUrl: UNREACHABLE,
		});
		expect(card).toBeInstanceOf(AttachmentBuilder);
		const bytes = card?.attachment as Buffer;
		expect([...bytes.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
	});
});
