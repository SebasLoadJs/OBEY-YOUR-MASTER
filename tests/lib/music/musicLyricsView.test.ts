import { Message } from "discord.js";
import { reply } from "@lib/discord/reply.util";
import { paginateLyrics, showPaginatedLyrics } from "@lib/music/musicLyricsView.util";

jest.mock("discord.js", () => {
	const actual = jest.requireActual<typeof import("discord.js")>("discord.js");
	return { ...actual, Message: class Message {} };
});
jest.mock("@lib/discord/reply.util", () => ({ reply: jest.fn() }));

type Callback = (...args: never[]) => void;

function collectorHarness() {
	let collect: Callback | undefined;
	let end: Callback | undefined;
	let options: { filter: (item: { customId: string }) => boolean } | undefined;
	const collector = {
		on: jest.fn((event: string, callback: Callback) => {
			if (event === "collect") collect = callback;
			return collector;
		}),
		once: jest.fn((event: string, callback: Callback) => {
			if (event === "end") end = callback;
			return collector;
		}),
		stop: jest.fn((reason: string) => {
			end?.(new Map() as never, reason as never);
		}),
	};
	const message = Object.assign(Object.create(Message.prototype) as Message, {
		edit: jest.fn(() => Promise.resolve()),
		createMessageComponentCollector: jest.fn((value: typeof options) => {
			options = value;
			return collector;
		}),
	});
	return {
		collector,
		message,
		emit(item: Record<string, unknown>) {
			collect?.(item as never);
		},
		end(reason: string) {
			end?.(new Map() as never, reason as never);
		},
		filter(customId: string) {
			return options?.filter({ customId }) ?? false;
		},
	};
}

function interaction(message: Message | object) {
	return {
		user: { id: "requester" },
		fetchReply: jest.fn(() => Promise.resolve(message)),
	} as never;
}

function prefixFromReply(): string {
	const call = jest.mocked(reply).mock.calls.at(-1);
	const match = JSON.stringify(call?.[1]).match(/ly:[0-9a-f-]+:/);
	if (match === null) throw new Error("Lyrics component prefix was not rendered.");
	return match[0];
}

async function flush(): Promise<void> {
	await new Promise<void>((resolve) => {
		setImmediate(resolve);
	});
	await Promise.resolve();
}

function component(id: string, customId: string, userId = "requester") {
	return {
		id,
		customId,
		user: { id: userId },
		reply: jest.fn(() => Promise.resolve()),
		deferUpdate: jest.fn(() => Promise.resolve()),
	};
}

describe("paginated lyrics", () => {
	beforeEach(() => {
		jest.clearAllMocks();
		jest.mocked(reply).mockResolvedValue(undefined);
	});

	it("splits on useful newlines and preserves surrogate pairs", () => {
		expect(paginateLyrics("   ")).toEqual([]);
		expect(paginateLyrics("short")).toEqual(["short"]);
		expect(paginateLyrics("first line\nsecond line\nthird line", 20)).toEqual([
			"first line\n",
			"second line\n",
			"third line",
		]);
		const emoji = "a".repeat(9) + "😀" + "tail";
		const pages = paginateLyrics(emoji, 10);
		expect(pages.join("")).toBe(emoji);
		expect(pages.every((page) => !/[\uD800-\uDBFF]$/.test(page))).toBe(true);
	});

	it("renders empty and single-page lyrics without a collector", async () => {
		const empty = { user: { id: "requester" } } as never;
		await showPaginatedLyrics(empty, { title: "Missing", body: "", language: "en" });
		expect(reply).toHaveBeenCalledTimes(1);

		const single = { user: { id: "requester" }, fetchReply: jest.fn() } as never;
		await showPaginatedLyrics(single, {
			title: "Canción",
			author: "Artista",
			body: "Una sola página",
			language: "es",
		});
		expect(single.fetchReply).not.toHaveBeenCalled();
	});

	it("navigates, deduplicates, rejects foreign controls, and closes cleanly", async () => {
		const harness = collectorHarness();
		const input = interaction(harness.message);
		await showPaginatedLyrics(input, {
			title: "Long Song",
			author: "Artist",
			body: "a".repeat(1900) + "\n" + "b".repeat(1900),
			language: "en",
		});
		const prefix = prefixFromReply();
		expect(harness.filter(`${prefix}next`)).toBe(true);
		expect(harness.filter("other")).toBe(false);

		const foreign = component("foreign", `${prefix}next`, "other-user");
		harness.emit(foreign);
		await flush();
		expect(foreign.reply).toHaveBeenCalledWith(expect.objectContaining({ ephemeral: true }));

		const next = component("same-event", `${prefix}next`);
		harness.emit(next);
		harness.emit(next);
		await flush();
		expect(next.deferUpdate).toHaveBeenCalledTimes(1);
		expect(harness.message.edit).toHaveBeenCalledTimes(1);

		const previous = component("previous-event", `${prefix}prev`);
		harness.emit(previous);
		await flush();
		expect(harness.message.edit).toHaveBeenCalledTimes(2);

		const bounded = component("bounded-event", `${prefix}prev`);
		harness.emit(bounded);
		await flush();
		expect(harness.message.edit).toHaveBeenCalledTimes(2);

		const close = component("close-event", `${prefix}close`);
		harness.emit(close);
		await flush();
		expect(harness.collector.stop).toHaveBeenCalledWith("closed");
		expect(harness.message.edit).toHaveBeenCalledTimes(3);
	});

	it("disables an expired view and tolerates unavailable replies", async () => {
		const unavailable = {
			user: { id: "requester" },
			fetchReply: jest.fn(() => Promise.reject(new Error("deleted"))),
		} as never;
		await expect(
			showPaginatedLyrics(unavailable, {
				title: "Song",
				body: "x".repeat(3700),
				language: "en",
			}),
		).resolves.toBeUndefined();

		const notMessage = interaction({});
		await expect(
			showPaginatedLyrics(notMessage, {
				title: "Song",
				body: "x".repeat(3700),
				language: "en",
			}),
		).resolves.toBeUndefined();

		const harness = collectorHarness();
		await showPaginatedLyrics(interaction(harness.message), {
			title: "Song",
			body: "x".repeat(3700),
			language: "en",
		});
		harness.end("time");
		await flush();
		expect(harness.message.edit).toHaveBeenCalledTimes(1);
	});
});
