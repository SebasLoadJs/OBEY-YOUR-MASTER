import {
  extractCatalogId,
  fetchCatalogAlbumDetail,
  fetchCatalogArtistProfile,
  fetchCatalogChart,
  playableCatalogQuery,
  recommendSimilarTracks,
  searchMusicCatalog,
} from "@lib/music/musicCatalog.util";

function response(body: unknown, ok = true): Response {
  return {
    ok,
    json: jest.fn(() => Promise.resolve(body)),
  } as unknown as Response;
}

describe("musicCatalog utilities", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it("extracts numeric IDs from bare IDs, prefixed values, and Deezer URLs", () => {
    expect(extractCatalogId("12345", "artist")).toBe("12345");
    expect(extractCatalogId("artist:67890", "artist")).toBe("67890");
    expect(
      extractCatalogId("https://www.deezer.com/es/artist/24680", "artist"),
    ).toBe("24680");
    expect(extractCatalogId("album:54321", "album")).toBe("54321");
    expect(extractCatalogId("https://deezer.com/album/999", "album")).toBe(
      "999",
    );
    expect(
      extractCatalogId("https://deezer.com/track/999", "album"),
    ).toBeNull();
    expect(extractCatalogId("artist:not-a-number", "artist")).toBeNull();
  });

  it("prefers direct playable URLs and otherwise builds a title and author search", () => {
    expect(
      playableCatalogQuery({
        title: "Track",
        author: "Artist",
        uri: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      }),
    ).toBe("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    expect(
      playableCatalogQuery({
        title: "Set",
        author: "DJ",
        uri: "https://soundcloud.com/a/b",
      }),
    ).toBe("https://soundcloud.com/a/b");
    expect(
      playableCatalogQuery({
        title: "Starboy",
        author: "The Weeknd",
        uri: "https://www.deezer.com/track/13791930",
      }),
    ).toBe("Starboy The Weeknd");
    expect(playableCatalogQuery({ title: "Solo", author: "" })).toBe("Solo");
  });

  it("combines rich Deezer metadata with valid NyxLink results", async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce(
        response({
          data: [
            {
              id: 11,
              title: "Duplicate",
              title_short: "Duplicate",
              link: "https://deezer.com/track/11",
              duration: 123,
              artist: { id: 2, name: "Singer" },
              album: { id: 3, title: "Record", cover_big: "track.jpg" },
            },
            { id: 12 },
          ],
        }),
      )
      .mockResolvedValueOnce(
        response({
          data: [
            {
              id: 3,
              title: "Record",
              cover_big: "album.jpg",
              nb_tracks: 9,
              release_date: "2026-04-03",
              artist: { name: "Singer" },
            },
            { title: "invalid" },
          ],
        }),
      )
      .mockResolvedValueOnce(
        response({
          data: [
            { id: 2, name: "Singer", picture_xl: "artist.jpg", nb_fan: 5000 },
            { id: 4 },
          ],
        }),
      ) as typeof fetch;
    const search = jest.fn(() =>
      Promise.resolve({
        tracks: [
          {
            title: "Duplicate",
            author: "Singer",
            uri: "https://youtu.be/dup",
            length: 120_000,
          },
          {
            info: {
              title: "Nested",
              author: "Other",
              uri: "https://youtu.be/nested",
              length: 180_000,
              artworkUrl: "nested.jpg",
              sourceName: "youtube",
              identifier: "nested-id",
            },
          },
          {
            title: "#shorts",
            author: "Other",
            uri: "https://youtu.be/short",
            length: 10_000,
          },
          {
            title: "Channel",
            author: "Other",
            uri: "https://youtube.com/@other",
            length: 10_000,
          },
          null,
        ],
      }),
    );
    const signal = new AbortController().signal;
    const bundle = await searchMusicCatalog(
      { musicManager: { search } } as never,
      "  rich result  ",
      {
        trackLimit: 5,
        albumLimit: 4,
        artistLimit: 3,
        timeoutMs: 500,
        signal,
      },
    );

    expect(search).toHaveBeenCalledWith(
      expect.objectContaining({
        query: "rich result",
        source: "youtubemusic",
        signal,
      }),
    );
    expect(bundle.tracks.map((track) => track.title)).toEqual([
      "Duplicate",
      "Nested",
    ]);
    expect(bundle.tracks[1]).toEqual(
      expect.objectContaining({ id: "nested-id", artworkUrl: "nested.jpg" }),
    );
    expect(bundle.albums[0]).toEqual(
      expect.objectContaining({
        author: "Singer",
        totalTracks: 9,
        releaseDate: "2026-04-03",
      }),
    );
    expect(bundle.artists[0]).toEqual(
      expect.objectContaining({ fans: 5000, artworkUrl: "artist.jpg" }),
    );
  });

  it("falls back cleanly when providers fail or the music manager is absent", async () => {
    global.fetch = jest.fn(() =>
      Promise.resolve(response({}, false)),
    ) as typeof fetch;
    const empty = await searchMusicCatalog(
      { musicManager: null } as never,
      "no providers 6401",
    );
    expect(empty).toEqual({
      query: "no providers 6401",
      tracks: [],
      albums: [],
      artists: [],
    });

    global.fetch = jest.fn(() =>
      Promise.reject(new Error("network down")),
    ) as typeof fetch;
    const nyxSearch = jest.fn(() =>
      Promise.resolve({
        tracks: [
          {
            title: "Fallback Track",
            author: "Artist",
            uri: "https://youtu.be/abc",
            length: 180_000,
          },
        ],
      }),
    );
    const bundle = await searchMusicCatalog(
      { musicManager: { search: nyxSearch } } as never,
      "fallback 6402",
    );
    expect(bundle.tracks).toHaveLength(1);
    expect(bundle.tracks[0]?.title).toBe("Fallback Track");
  });

  it("loads and caches complete artist, album, and chart metadata", async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce(
        response({ id: 701, name: "Artist", picture_medium: "artist.jpg" }),
      )
      .mockResolvedValueOnce(
        response({
          data: [
            {
              id: 702,
              title: "Top",
              duration: 60,
              artist: { id: 701, name: "Artist" },
              album: { id: 703, title: "Album" },
            },
          ],
        }),
      )
      .mockResolvedValueOnce(
        response({ data: [{ id: 703, title: "Album", nb_tracks: 1 }] }),
      )
      .mockResolvedValueOnce(
        response({
          id: 704,
          title: "Detailed Album",
          artist: { name: "Album Artist" },
          tracks: {
            data: [
              {
                id: 705,
                title: "Track",
                duration: 42,
                artist: { name: "Album Artist" },
              },
            ],
          },
        }),
      )
      .mockResolvedValueOnce(
        response({
          tracks: {
            data: [
              {
                id: 706,
                title: "Chart Track",
                artist: { name: "Chart Artist" },
              },
            ],
          },
          albums: { data: [{ id: 707, title: "Chart Album" }] },
          artists: { data: [{ id: 708, name: "Chart Artist" }] },
        }),
      ) as typeof fetch;

    const profile = await fetchCatalogArtistProfile("701");
    expect(profile).toEqual(
      expect.objectContaining({
        artist: expect.objectContaining({ title: "Artist" }),
        topTracks: [expect.objectContaining({ title: "Top" })],
        albums: [expect.objectContaining({ author: "Artist" })],
      }),
    );
    await expect(fetchCatalogArtistProfile("artist:701")).resolves.toBe(
      profile,
    );

    const album = await fetchCatalogAlbumDetail("album:704");
    expect(album).toEqual(
      expect.objectContaining({
        album: expect.objectContaining({ title: "Detailed Album" }),
        tracks: [
          expect.objectContaining({
            albumTitle: "Detailed Album",
            length: 42_000,
          }),
        ],
      }),
    );
    await expect(fetchCatalogAlbumDetail("704")).resolves.toBe(album);

    const chart = await fetchCatalogChart("not-valid");
    expect(chart.tracks).toHaveLength(1);
    expect(chart.albums).toHaveLength(1);
    expect(chart.artists).toHaveLength(1);
    await expect(fetchCatalogChart("0")).resolves.toBe(chart);
  });

  it("returns null for invalid or unavailable artist and album records", async () => {
    await expect(fetchCatalogArtistProfile("invalid")).resolves.toBeNull();
    await expect(fetchCatalogAlbumDetail("invalid")).resolves.toBeNull();

    global.fetch = jest
      .fn()
      .mockResolvedValueOnce(response({}))
      .mockResolvedValueOnce(response({ data: [] }))
      .mockResolvedValueOnce(response({ data: [] }))
      .mockResolvedValueOnce(response({})) as typeof fetch;
    await expect(fetchCatalogArtistProfile("801")).resolves.toBeNull();
    await expect(fetchCatalogAlbumDetail("802")).resolves.toBeNull();
  });

  it("builds unique recommendations from artist metadata, catalog, and NyxLink fallback", async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce(
        response({
          data: [
            { id: 901, title: "Seed", artist: { name: "Band" }, duration: 100 },
          ],
        }),
      )
      .mockResolvedValueOnce(response({ data: [] }))
      .mockResolvedValueOnce(response({ data: [{ id: 902, name: "Band" }] }))
      .mockResolvedValueOnce(response({ id: 902, name: "Band" }))
      .mockResolvedValueOnce(
        response({
          data: [
            { id: 903, title: "Second", artist: { name: "Band" } },
            { id: 904, title: "Third", artist: { name: "Band" } },
          ],
        }),
      )
      .mockResolvedValueOnce(response({ data: [] })) as typeof fetch;
    const search = jest
      .fn()
      .mockResolvedValueOnce({ tracks: [] })
      .mockResolvedValueOnce({
        tracks: [
          {
            title: "Fourth",
            author: "Band",
            uri: "https://youtu.be/fourth",
            length: 123,
          },
        ],
      });

    const recommendations = await recommendSimilarTracks(
      { musicManager: { search } } as never,
      { title: "Seed", author: "Band" },
      4,
    );
    expect(recommendations.map((track) => track.title)).toEqual([
      "Second",
      "Third",
      "Fourth",
    ]);
    expect(search).toHaveBeenLastCalledWith(
      expect.objectContaining({
        query: "Band Seed",
        requester: "mix",
        source: "youtubemusic",
      }),
    );
  });
});
