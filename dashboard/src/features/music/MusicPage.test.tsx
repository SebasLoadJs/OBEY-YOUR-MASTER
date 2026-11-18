import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MusicPage } from "@/features/music/MusicPage";
import { expectNoViolations } from "@/test/axe";
import { renderWithProviders } from "@/test/renderWithProviders";
import { server } from "@/test/setup";

const GUILD = "900000000000000001";

function renderPage(): ReturnType<typeof renderWithProviders> {
	return renderWithProviders(<MusicPage />, {
		route: `/guilds/${GUILD}/music`,
		path: "/guilds/:guildId/music",
	});
}

describe("the music page", () => {
	/** `onError` rollback tells a reader what the state is, never why it moved. */
	it("says so when a write is refused", async () => {
		const user = userEvent.setup();
		server.use(
			http.patch(`/api/guilds/${GUILD}/music`, () =>
				HttpResponse.json({ error: { code: "forbidden", message: "You cannot manage that server." } }, { status: 403 }),
			),
		);
		renderPage();

		await user.click(await screen.findByRole("switch", { name: /enable the music system/i }));

		expect(await screen.findByText(/cannot manage that server/i)).toBeInTheDocument();
	});

	it("has no obvious accessibility problems", async () => {
		const { container } = renderPage();
		await screen.findByText(/open to everybody/i);
		await screen.findByText(/nothing is playing right now/i);

		await expectNoViolations(container);
	});

	it("renders active track and triggers transport actions", async () => {
		const user = userEvent.setup();
		let paused = false;
		server.use(
			http.get(`/api/guilds/${GUILD}/music/player`, () =>
				HttpResponse.json({
					guildId: GUILD,
					sessionId: "sess-live",
					revision: 3,
					status: paused ? "paused" : "playing",
					active: true,
					updatedAt: 1_700_000_000_000,
					voiceChannelId: "400000000000000001",
					textChannelId: null,
					current: {
						title: "Live Track",
						author: "Live Artist",
						uri: "https://example.com/live",
						artworkUrl: null,
						length: 120_000,
						elapsed: 15_000,
						sourceName: "youtube",
					},
					queue: [],
					queueTotal: 0,
					paused,
					volume: 100,
					loop: "none",
					playbackId: "pb-1",
				}),
			),
			http.post(`/api/guilds/${GUILD}/music/player/action`, async ({ request }) => {
				const body = (await request.json()) as { action: string };
				if (body.action === "pause") paused = true;
				return HttpResponse.json({
					snapshot: {
						guildId: GUILD,
						sessionId: "sess-live",
						revision: 4,
						status: "paused",
						active: true,
						updatedAt: 1_700_000_001_000,
						voiceChannelId: "400000000000000001",
						textChannelId: null,
						current: {
							title: "Live Track",
							author: "Live Artist",
							uri: "https://example.com/live",
							artworkUrl: null,
							length: 120_000,
							elapsed: 15_000,
							sourceName: "youtube",
						},
						queue: [],
						queueTotal: 0,
						paused: true,
						volume: 100,
						loop: "none",
						playbackId: "pb-1",
					},
				});
			}),
		);

		renderPage();
		expect(await screen.findByText("Live Track")).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Pause" }));
		expect(await screen.findByRole("button", { name: "Resume" })).toBeInTheDocument();

		await user.click(screen.getByRole("tab", { name: "Lyrics" }));
		expect(await screen.findByText(/no lyrics found/i)).toBeInTheDocument();

		await user.click(screen.getByRole("tab", { name: "Playlists" }));
		expect(await screen.findByText(/no playlists saved yet/i)).toBeInTheDocument();
	});
});
