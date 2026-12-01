import {
  activeLyricIndex,
  stopLiveLyrics,
  toggleLiveLyrics,
} from "@lib/music/musicLiveLyrics.util";
import { fetchTrackLyrics } from "@lib/music/musicLyrics.util";

jest.mock("@lib/music/musicLyrics.util", () => ({
  fetchTrackLyrics: jest.fn(),
}));

const current = {
  title: "Song",
  author: "Artist",
  uri: "https://example.test/song",
  artworkUrl: null,
  length: 180_000,
  elapsed: 1_500,
  sourceName: "youtube",
};

function snapshot(overrides: Record<string, unknown> = {}) {
  return {
    guildId: "guild-live",
    active: true,
    status: "playing",
    paused: false,
    current,
    playbackId: "playback-1",
    updatedAt: Date.now(),
    queue: [],
    volume: 100,
    ...overrides,
  };
}

function target(send = jest.fn()) {
  return {
    channel: {
      isSendable: () => true,
      send,
    },
  } as never;
}

describe("live lyrics", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    for (const guildId of [
      "guild-live",
      "guild-empty",
      "guild-fallback",
      "guild-error",
    ]) {
      stopLiveLyrics(guildId);
    }
    jest.useRealTimers();
  });

  it("finds the active line before, during, and after synced lyrics", () => {
    const lines = [
      { ms: 1_000, text: "one" },
      { ms: 2_000, text: "two" },
      { ms: 3_000, text: "three" },
    ];
    expect(activeLyricIndex([], 1_000)).toBe(-1);
    expect(activeLyricIndex(lines, 500)).toBe(-1);
    expect(activeLyricIndex(lines, 2_500)).toBe(1);
    expect(activeLyricIndex(lines, 9_000)).toBe(2);
  });

  it("reports no lyrics when there is no current track", async () => {
    const send = jest.fn(() => Promise.resolve({ edit: jest.fn() }));
    const engine = {
      snapshot: jest.fn(() =>
        snapshot({ guildId: "guild-empty", current: null }),
      ),
    } as never;

    await expect(
      toggleLiveLyrics(
        target(send),
        {} as never,
        engine,
        "guild-empty",
        "es",
        true,
      ),
    ).resolves.toBe(false);
    expect(send).toHaveBeenCalledTimes(1);
    expect(stopLiveLyrics("guild-empty")).toBe(false);
  });

  it("starts a synced node-lyrics session and toggles it off", async () => {
    const edit = jest.fn(() => Promise.resolve());
    const send = jest.fn(() => Promise.resolve({ edit }));
    const unsubscribe = jest.fn();
    const engine = {
      snapshot: jest.fn(() => snapshot()),
      loadNodeLyrics: jest.fn(() =>
        Promise.resolve({
          synced: true,
          plain: "plain",
          lines: [
            { ms: 0, text: "♪" },
            { ms: 1_000, text: "line" },
          ],
        }),
      ),
      subscribe: jest.fn(() => unsubscribe),
    } as never;

    await expect(
      toggleLiveLyrics(
        target(send),
        {} as never,
        engine,
        "guild-live",
        "en",
        true,
      ),
    ).resolves.toBe(true);
    expect(send).toHaveBeenCalledTimes(1);
    expect(fetchTrackLyrics).not.toHaveBeenCalled();
    expect(stopLiveLyrics("guild-live")).toBe(true);
    expect(unsubscribe).toHaveBeenCalledTimes(1);
    expect(stopLiveLyrics("guild-live")).toBe(false);
  });

  it("falls back to provider lyrics and reacts to disconnect snapshots", async () => {
    const edit = jest.fn(() => Promise.resolve());
    const send = jest.fn(() => Promise.resolve({ edit }));
    const unsubscribe = jest.fn();
    let listener: ((value: ReturnType<typeof snapshot>) => void) | undefined;
    const engine = {
      snapshot: jest.fn(() => snapshot({ guildId: "guild-fallback" })),
      loadNodeLyrics: jest.fn(() =>
        Promise.reject(new Error("node unavailable")),
      ),
      subscribe: jest.fn(
        (callback: (value: ReturnType<typeof snapshot>) => void) => {
          listener = callback;
          return unsubscribe;
        },
      ),
    } as never;
    jest.mocked(fetchTrackLyrics).mockResolvedValue({
      synced: false,
      plain: "Provider lyrics",
      lines: [],
    } as never);

    await expect(
      toggleLiveLyrics(
        target(send),
        {} as never,
        engine,
        "guild-fallback",
        "en",
        true,
      ),
    ).resolves.toBe(true);
    expect(fetchTrackLyrics).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Song",
        author: "Artist",
        durationMs: 180_000,
      }),
    );
    listener?.(
      snapshot({
        guildId: "guild-fallback",
        active: false,
        status: "disconnected",
      }),
    );
    await Promise.resolve();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
    expect(edit).toHaveBeenCalledTimes(1);
  });

  it("returns false when the follow-up channel cannot deliver the panel", async () => {
    const engine = {
      snapshot: jest.fn(() => snapshot({ guildId: "guild-error" })),
      loadNodeLyrics: jest.fn(() =>
        Promise.resolve({ synced: false, plain: null, lines: [] }),
      ),
      subscribe: jest.fn(),
    } as never;
    const unavailable = { channel: { isSendable: () => false } } as never;
    await expect(
      toggleLiveLyrics(
        unavailable,
        {} as never,
        engine,
        "guild-error",
        "en",
        true,
      ),
    ).resolves.toBe(false);

    const rejected = target(
      jest.fn(() => Promise.reject(new Error("missing access"))),
    );
    await expect(
      toggleLiveLyrics(
        rejected,
        {} as never,
        engine,
        "guild-error",
        "en",
        true,
      ),
    ).resolves.toBe(false);
  });
});
