import { randomUUID } from "node:crypto";
import { ButtonStyle, ComponentType, type GuildMember, Message } from "discord.js";
import { emojiComponent, emojiText } from "@config/emojis";
import { type BotLanguage } from "@config/languages";
import { type TestifyClient } from "@core/client";
import { asMember, type CommandInput, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import { readerLanguage } from "@core/language";
import { listGuildHistory, listLikedSongs } from "@database/repositories/musicLibraryRepository";
import { button, row } from "@lib/discord/components.util";
import {
	container,
	containerMessage,
	divider,
	sectionWithButton,
	sectionWithThumbnail,
	text,
	withoutPings,
} from "@lib/discord/containers.util";
import { type ContainerPart } from "@lib/discord/discord.types";
import { reply } from "@lib/discord/reply.util";
import { formatClock, truncate } from "@lib/format/format.util";
import {
	type CatalogAlbumDetail,
	type CatalogAlbumItem,
	type CatalogArtistItem,
	type CatalogArtistProfile,
	type CatalogSearchBundle,
	type CatalogTrackItem,
	fetchCatalogAlbumDetail,
	fetchCatalogArtistProfile,
	fetchCatalogChart,
	playableCatalogQuery,
	searchMusicCatalog,
} from "@lib/music/musicCatalog.util";
import {
	describeEnqueuedNotice,
	enqueueNative,
	requireMusicEngine,
	showNativePanel,
} from "@lib/music/musicNativeActions.util";

export type CatalogExplorerMode =
	| { kind: "search"; query: string; initialTab?: "tracks" | "albums" | "artists" }
	| { kind: "discover"; genreId?: string; initialTab?: "tracks" | "albums" | "artists" }
	| { kind: "artist"; artistId: string }
	| { kind: "album"; albumId: string }
	| { kind: "likes"; userId: string }
	| { kind: "history"; guildId: string };

type ExplorerTab = "tracks" | "albums" | "artists";
type ArtistTab = "top" | "albums";

interface ViewCopy {
	tracks: string;
	albums: string;
	artists: string;
	topTracks: string;
	discography: string;
	playAll: string;
	playTop: string;
	play: string;
	openAlbum: string;
	openArtist: string;
	back: string;
	close: string;
	prev: string;
	next: string;
	empty: string;
	notYours: string;
	closed: string;
	pageOf: (page: number, pages: number, count: number) => string;
	tracksCount: (count: number) => string;
	fansCount: (fans: number) => string;
	resultsTitle: (query: string) => string;
	discoverTitle: string;
	likesTitle: string;
	historyTitle: string;
	artistNotFound: string;
	albumNotFound: string;
	queuedBatch: (count: number) => string;
	playingNow: string;
	addedToQueue: string;
}

const COPY: Record<"en" | "es", ViewCopy> = {
	en: {
		tracks: "Tracks",
		albums: "Albums",
		artists: "Artists",
		topTracks: "Top Tracks",
		discography: "Discography",
		playAll: "Play Album",
		playTop: "Play Top",
		play: "Play",
		openAlbum: "Open",
		openArtist: "Artist",
		back: "Back",
		close: "Close",
		prev: "Prev",
		next: "Next",
		empty: "No results found in this category.",
		notYours: "Only the user who opened this explorer can control it.",
		closed: "Catalog explorer closed.",
		pageOf: (p, total, count) => `Page ${String(p)}/${String(total)} · ${String(count)} items`,
		tracksCount: (c) => `${String(c)} tracks`,
		fansCount: (f) => `${f.toLocaleString("en-US")} fans`,
		resultsTitle: (q) => `Results for "${q}"`,
		discoverTitle: "Top Charts & Trending",
		likesTitle: "Your Liked Songs",
		historyTitle: "Server Playback History",
		artistNotFound: "Could not load artist details.",
		albumNotFound: "Could not load album details.",
		queuedBatch: (c) => `Added ${String(c)} tracks to the queue.`,
		playingNow: "Playing now.",
		addedToQueue: "Added to the queue.",
	},
	es: {
		tracks: "Pistas",
		albums: "Álbumes",
		artists: "Artistas",
		topTracks: "Top Pistas",
		discography: "Discografía",
		playAll: "Reproducir álbum",
		playTop: "Reproducir Top",
		play: "Reproducir",
		openAlbum: "Abrir",
		openArtist: "Ver",
		back: "Volver",
		close: "Cerrar",
		prev: "Ant.",
		next: "Sig.",
		empty: "No hay resultados en esta categoría.",
		notYours: "Solo quien abrió este explorador puede controlarlo.",
		closed: "Explorador de catálogo cerrado.",
		pageOf: (p, total, count) => `Página ${String(p)}/${String(total)} · ${String(count)} elementos`,
		tracksCount: (c) => `${String(c)} pistas`,
		fansCount: (f) => `${f.toLocaleString("es-ES")} fans`,
		resultsTitle: (q) => `Resultados para "${q}"`,
		discoverTitle: "Tendencias y Top Charts",
		likesTitle: "Tus Favoritos",
		historyTitle: "Historial del Servidor",
		artistNotFound: "No se pudo cargar la ficha del artista.",
		albumNotFound: "No se pudo cargar la información del álbum.",
		queuedBatch: (c) => `Añadidas ${String(c)} canciones a la cola.`,
		playingNow: "Reproduciendo ahora.",
		addedToQueue: "Añadido a la cola.",
	},
};

const PAGE_SIZE = 5;

type StackFrame =
	| { kind: "bundle"; title: string; bundle: CatalogSearchBundle; tab: ExplorerTab; page: number }
	| { kind: "artist"; profile: CatalogArtistProfile; tab: ArtistTab; page: number }
	| { kind: "album"; detail: CatalogAlbumDetail; page: number };

function slicePage<T>(items: readonly T[], page: number): { page: number; pages: number; offset: number; slice: T[] } {
	const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
	const safe = Math.max(0, Math.min(pages - 1, page));
	const offset = safe * PAGE_SIZE;
	return { page: safe, pages, offset, slice: items.slice(offset, offset + PAGE_SIZE) };
}

function trackLine(index: number, track: CatalogTrackItem): string {
	const dur = track.length > 0 ? formatClock(track.length) : "LIVE";
	return `\`${String(index + 1)}.\` **${truncate(track.title, 58)}**\n-# ${truncate(track.author, 42)} · \`${dur}\``;
}

function albumLine(index: number, album: CatalogAlbumItem, copy: ViewCopy): string {
	const meta = album.totalTracks !== undefined ? ` · ${copy.tracksCount(album.totalTracks)}` : "";
	const year = album.releaseDate ? ` · ${album.releaseDate.slice(0, 4)}` : "";
	return `\`${String(index + 1)}.\` **${truncate(album.title, 58)}**\n-# ${truncate(album.author, 40)}${meta}${year}`;
}

function artistLine(index: number, artist: CatalogArtistItem, copy: ViewCopy): string {
	const fans = artist.fans !== undefined ? copy.fansCount(artist.fans) : "Deezer Artist";
	return `\`${String(index + 1)}.\` **${truncate(artist.title, 58)}**\n-# ${fans}`;
}

function renderFrame(params: {
	frame: StackFrame;
	canGoBack: boolean;
	prefix: string;
	disabled: boolean;
	language: BotLanguage;
}) {
	const copy = params.language === "es" ? COPY.es : COPY.en;
	const parts: ContainerPart[] = [];
	const { frame, prefix, disabled } = params;

	if (frame.kind === "bundle") {
		const list: readonly (CatalogTrackItem | CatalogAlbumItem | CatalogArtistItem)[] =
			frame.tab === "tracks"
				? frame.bundle.tracks
				: frame.tab === "albums"
					? frame.bundle.albums
					: frame.bundle.artists;
		const { page, pages, offset } = slicePage(list, frame.page);
		const firstItem = list.at(offset);
		const firstThumb = firstItem?.artworkUrl ?? frame.bundle.tracks[0]?.artworkUrl ?? null;
		const tabIcon =
			frame.tab === "tracks" ? emojiText("music") : frame.tab === "albums" ? emojiText("album") : emojiText("artist");
		const tabLabel = frame.tab === "tracks" ? copy.tracks : frame.tab === "albums" ? copy.albums : copy.artists;
		const headerMd = `## ${tabIcon} ${truncate(frame.title, 70)}\n-# ${tabLabel} · ${copy.pageOf(page + 1, pages, list.length)}`;
		parts.push(firstThumb !== null ? sectionWithThumbnail(headerMd, firstThumb) : text(headerMd), divider());

		if (list.length === 0) {
			parts.push(text(copy.empty));
		} else if (frame.tab === "tracks") {
			for (const [idx, item] of slicePage(frame.bundle.tracks, frame.page).slice.entries()) {
				parts.push(
					sectionWithButton(
						trackLine(offset + idx, item),
						button({
							id: `${prefix}pick:${String(offset + idx)}`,
							label: copy.play,
							emoji: emojiComponent("play"),
							style: ButtonStyle.Secondary,
							disabled,
						}),
					),
				);
			}
		} else if (frame.tab === "albums") {
			for (const [idx, item] of slicePage(frame.bundle.albums, frame.page).slice.entries()) {
				parts.push(
					sectionWithButton(
						albumLine(offset + idx, item, copy),
						button({
							id: `${prefix}pick:${String(offset + idx)}`,
							label: copy.openAlbum,
							emoji: emojiComponent("album"),
							style: ButtonStyle.Secondary,
							disabled,
						}),
					),
				);
			}
		} else {
			for (const [idx, item] of slicePage(frame.bundle.artists, frame.page).slice.entries()) {
				parts.push(
					sectionWithButton(
						artistLine(offset + idx, item, copy),
						button({
							id: `${prefix}pick:${String(offset + idx)}`,
							label: copy.openArtist,
							emoji: emojiComponent("artist"),
							style: ButtonStyle.Secondary,
							disabled,
						}),
					),
				);
			}
		}

		parts.push(divider({ spacer: true }));
		parts.push(
			row(
				button({
					id: `${prefix}tab:tracks`,
					label: `${copy.tracks} (${String(frame.bundle.tracks.length)})`,
					emoji: emojiComponent("music"),
					style: frame.tab === "tracks" ? ButtonStyle.Primary : ButtonStyle.Secondary,
					disabled,
				}),
				button({
					id: `${prefix}tab:albums`,
					label: `${copy.albums} (${String(frame.bundle.albums.length)})`,
					emoji: emojiComponent("album"),
					style: frame.tab === "albums" ? ButtonStyle.Primary : ButtonStyle.Secondary,
					disabled,
				}),
				button({
					id: `${prefix}tab:artists`,
					label: `${copy.artists} (${String(frame.bundle.artists.length)})`,
					emoji: emojiComponent("artist"),
					style: frame.tab === "artists" ? ButtonStyle.Primary : ButtonStyle.Secondary,
					disabled,
				}),
				...(pages > 1
					? [
							button({
								id: `${prefix}page:${String(page - 1)}`,
								label: copy.prev,
								emoji: emojiComponent("pagePrevious"),
								style: ButtonStyle.Secondary,
								disabled: disabled || page === 0,
							}),
							button({
								id: `${prefix}page:${String(page + 1)}`,
								label: copy.next,
								emoji: emojiComponent("pageNext"),
								style: ButtonStyle.Secondary,
								disabled: disabled || page === pages - 1,
							}),
						]
					: [
							button({
								id: `${prefix}close`,
								label: copy.close,
								emoji: emojiComponent("close"),
								style: ButtonStyle.Danger,
								disabled,
							}),
						]),
			),
		);
		if (pages > 1) {
			parts.push(
				row(
					button({
						id: `${prefix}close`,
						label: copy.close,
						emoji: emojiComponent("close"),
						style: ButtonStyle.Danger,
						disabled,
					}),
				),
			);
		}
	} else if (frame.kind === "artist") {
		const { artist, topTracks, albums } = frame.profile;
		const list: readonly (CatalogTrackItem | CatalogAlbumItem)[] = frame.tab === "top" ? topTracks : albums;
		const { page, pages, offset } = slicePage(list, frame.page);
		const fans = artist.fans !== undefined ? ` · ${copy.fansCount(artist.fans)}` : "";
		const headerMd = `## ${emojiText("artist")} ${truncate(artist.title, 70)}\n-# ${frame.tab === "top" ? copy.topTracks : copy.discography}${fans} · ${copy.pageOf(page + 1, pages, list.length)}`;
		parts.push(
			artist.artworkUrl !== null ? sectionWithThumbnail(headerMd, artist.artworkUrl) : text(headerMd),
			divider(),
		);

		if (list.length === 0) {
			parts.push(text(copy.empty));
		} else if (frame.tab === "top") {
			for (const [idx, item] of slicePage(topTracks, frame.page).slice.entries()) {
				parts.push(
					sectionWithButton(
						trackLine(offset + idx, item),
						button({
							id: `${prefix}pick:${String(offset + idx)}`,
							label: copy.play,
							emoji: emojiComponent("play"),
							style: ButtonStyle.Secondary,
							disabled,
						}),
					),
				);
			}
		} else {
			for (const [idx, item] of slicePage(albums, frame.page).slice.entries()) {
				parts.push(
					sectionWithButton(
						albumLine(offset + idx, item, copy),
						button({
							id: `${prefix}pick:${String(offset + idx)}`,
							label: copy.openAlbum,
							emoji: emojiComponent("album"),
							style: ButtonStyle.Secondary,
							disabled,
						}),
					),
				);
			}
		}

		parts.push(divider({ spacer: true }));
		parts.push(
			row(
				button({
					id: `${prefix}atab:top`,
					label: `${copy.topTracks} (${String(topTracks.length)})`,
					emoji: emojiComponent("fire"),
					style: frame.tab === "top" ? ButtonStyle.Primary : ButtonStyle.Secondary,
					disabled,
				}),
				button({
					id: `${prefix}atab:albums`,
					label: `${copy.discography} (${String(albums.length)})`,
					emoji: emojiComponent("album"),
					style: frame.tab === "albums" ? ButtonStyle.Primary : ButtonStyle.Secondary,
					disabled,
				}),
				button({
					id: `${prefix}playall`,
					label: copy.playTop,
					emoji: emojiComponent("play"),
					style: ButtonStyle.Success,
					disabled: disabled || topTracks.length === 0,
				}),
				...(params.canGoBack
					? [
							button({
								id: `${prefix}back`,
								label: copy.back,
								emoji: emojiComponent("back"),
								style: ButtonStyle.Secondary,
								disabled,
							}),
						]
					: []),
				button({
					id: `${prefix}close`,
					label: copy.close,
					emoji: emojiComponent("close"),
					style: ButtonStyle.Danger,
					disabled,
				}),
			),
		);
		if (pages > 1) {
			parts.push(
				row(
					button({
						id: `${prefix}page:${String(page - 1)}`,
						label: copy.prev,
						emoji: emojiComponent("pagePrevious"),
						style: ButtonStyle.Secondary,
						disabled: disabled || page === 0,
					}),
					button({
						id: `${prefix}page:${String(page + 1)}`,
						label: copy.next,
						emoji: emojiComponent("pageNext"),
						style: ButtonStyle.Secondary,
						disabled: disabled || page === pages - 1,
					}),
				),
			);
		}
	} else {
		const { album, tracks } = frame.detail;
		const { page, pages, offset, slice } = slicePage(tracks, frame.page);
		const year = album.releaseDate ? ` · ${album.releaseDate.slice(0, 4)}` : "";
		const headerMd = `## ${emojiText("album")} ${truncate(album.title, 70)}\n-# ${truncate(album.author, 45)} · ${copy.tracksCount(tracks.length)}${year} · ${copy.pageOf(page + 1, pages, tracks.length)}`;
		parts.push(
			album.artworkUrl !== null ? sectionWithThumbnail(headerMd, album.artworkUrl) : text(headerMd),
			divider(),
		);

		if (slice.length === 0) {
			parts.push(text(copy.empty));
		} else {
			for (const [idx, item] of slice.entries()) {
				parts.push(
					sectionWithButton(
						trackLine(offset + idx, item),
						button({
							id: `${prefix}pick:${String(offset + idx)}`,
							label: copy.play,
							emoji: emojiComponent("play"),
							style: ButtonStyle.Secondary,
							disabled,
						}),
					),
				);
			}
		}

		parts.push(divider({ spacer: true }));
		parts.push(
			row(
				button({
					id: `${prefix}playall`,
					label: copy.playAll,
					emoji: emojiComponent("play"),
					style: ButtonStyle.Success,
					disabled: disabled || tracks.length === 0,
				}),
				...(pages > 1
					? [
							button({
								id: `${prefix}page:${String(page - 1)}`,
								label: copy.prev,
								emoji: emojiComponent("pagePrevious"),
								style: ButtonStyle.Secondary,
								disabled: disabled || page === 0,
							}),
							button({
								id: `${prefix}page:${String(page + 1)}`,
								label: copy.next,
								emoji: emojiComponent("pageNext"),
								style: ButtonStyle.Secondary,
								disabled: disabled || page === pages - 1,
							}),
						]
					: []),
				...(params.canGoBack
					? [
							button({
								id: `${prefix}back`,
								label: copy.back,
								emoji: emojiComponent("back"),
								style: ButtonStyle.Secondary,
								disabled,
							}),
						]
					: []),
				button({
					id: `${prefix}close`,
					label: copy.close,
					emoji: emojiComponent("close"),
					style: ButtonStyle.Danger,
					disabled,
				}),
			),
		);
	}

	return withoutPings(containerMessage(container({ category: "music", parts })));
}

export async function enqueueCatalogTracks(
	client: TestifyClient,
	options: {
		guildId: string;
		member: GuildMember;
		textChannelId: string | null;
		requesterId: string;
		tracks: { title: string; author: string; uri?: string; sourceName?: string }[];
		limit?: number;
	},
) {
	const batch = options.tracks.slice(0, options.limit ?? 15);
	const first = batch[0];
	if (first === undefined) throw new UserFacingError("No playable tracks found.");
	let latest = await enqueueNative(client, {
		guildId: options.guildId,
		member: options.member,
		textChannelId: options.textChannelId,
		rawQuery: playableCatalogQuery(first),
		requesterId: options.requesterId,
		next: false,
	});
	for (const track of batch.slice(1)) {
		try {
			latest = await enqueueNative(client, {
				guildId: options.guildId,
				member: options.member,
				textChannelId: options.textChannelId,
				rawQuery: playableCatalogQuery(track),
				requesterId: options.requesterId,
				next: false,
			});
		} catch {
			// Skip individual unresolved tracks cleanly in batch enqueue.
		}
	}
	return latest;
}

/** Interactive Components V2 explorer for Tracks, Albums, Artists (Top Tracks + Discography), Likes & History. */
export async function showCatalogExplorer(
	interaction: CommandInput,
	client: TestifyClient,
	mode: CatalogExplorerMode,
): Promise<void> {
	const language = readerLanguage(interaction);
	const copy = language === "es" ? COPY.es : COPY.en;
	const guild = inGuild(interaction);
	const stack: StackFrame[] = [];

	if (mode.kind === "search") {
		const bundle = await searchMusicCatalog(client, mode.query);
		const defaultTab: ExplorerTab =
			mode.initialTab ?? (bundle.tracks.length > 0 ? "tracks" : bundle.albums.length > 0 ? "albums" : "artists");
		stack.push({ kind: "bundle", title: copy.resultsTitle(mode.query), bundle, tab: defaultTab, page: 0 });
	} else if (mode.kind === "discover") {
		const bundle = await fetchCatalogChart(mode.genreId ?? "0");
		stack.push({
			kind: "bundle",
			title: copy.discoverTitle,
			bundle,
			tab: mode.initialTab ?? "tracks",
			page: 0,
		});
	} else if (mode.kind === "artist") {
		const profile = await fetchCatalogArtistProfile(mode.artistId);
		if (profile === null) throw new UserFacingError(copy.artistNotFound);
		stack.push({ kind: "artist", profile, tab: "top", page: 0 });
	} else if (mode.kind === "album") {
		const detail = await fetchCatalogAlbumDetail(mode.albumId);
		if (detail === null) throw new UserFacingError(copy.albumNotFound);
		stack.push({ kind: "album", detail, page: 0 });
	} else if (mode.kind === "likes") {
		const liked = await listLikedSongs(mode.userId, 50);
		const tracks: CatalogTrackItem[] = liked.map((song) => ({
			kind: "track",
			id: song.trackId,
			title: song.title,
			author: song.author,
			uri: song.uri,
			artworkUrl: song.artworkUrl,
			length: song.length,
			sourceName: song.sourceName,
		}));
		stack.push({
			kind: "album",
			detail: {
				album: {
					kind: "album",
					id: `likes:${mode.userId}`,
					title: copy.likesTitle,
					author: interaction.user.username,
					uri: "",
					artworkUrl: tracks[0]?.artworkUrl ?? null,
					totalTracks: tracks.length,
					sourceName: "obey",
				},
				tracks,
			},
			page: 0,
		});
	} else {
		const records = await listGuildHistory(mode.guildId, 25);
		const tracks: CatalogTrackItem[] = records.map((item) => ({
			kind: "track",
			id: item.uri,
			title: item.title,
			author: item.author,
			uri: item.uri,
			artworkUrl: item.artworkUrl,
			length: item.length,
			sourceName: item.sourceName,
		}));
		stack.push({
			kind: "album",
			detail: {
				album: {
					kind: "album",
					id: `history:${mode.guildId}`,
					title: copy.historyTitle,
					author: guild.name,
					uri: "",
					artworkUrl: tracks[0]?.artworkUrl ?? null,
					totalTracks: tracks.length,
					sourceName: "obey",
				},
				tracks,
			},
			page: 0,
		});
	}

	const prefix = `cat:${randomUUID()}:`;
	const current = (): StackFrame => {
		const top = stack.at(-1);
		if (top === undefined) throw new UserFacingError(copy.empty);
		return top;
	};

	await reply(
		interaction,
		renderFrame({
			frame: current(),
			canGoBack: stack.length > 1,
			prefix,
			disabled: false,
			language,
		}),
	);

	let fetched: Awaited<ReturnType<CommandInput["fetchReply"]>>;
	try {
		fetched = await interaction.fetchReply();
	} catch {
		return;
	}
	if (!(fetched instanceof Message)) return;
	const message = fetched;

	let closed = false;
	let pending = Promise.resolve();
	const collector = message.createMessageComponentCollector({
		componentType: ComponentType.Button,
		time: 300_000,
		filter: (item) => item.customId.startsWith(prefix),
	});

	const updateMessage = async (disabled = false) => {
		await message.edit(
			renderFrame({
				frame: current(),
				canGoBack: stack.length > 1,
				prefix,
				disabled,
				language,
			}),
		);
	};

	collector.on("collect", (item) => {
		if (item.user.id !== interaction.user.id) {
			void item.reply({ content: copy.notYours, ephemeral: true }).catch(() => undefined);
			return;
		}
		if (closed) return;
		const cmd = item.customId.slice(prefix.length);

		pending = pending
			.then(async () => {
				if (closed) return;
				const frame = current();

				if (cmd === "close") {
					closed = true;
					collector.stop("closed");
					await item.deferUpdate().catch(() => undefined);
					return;
				}
				if (cmd === "back") {
					await item.deferUpdate().catch(() => undefined);
					if (stack.length > 1) stack.pop();
					await updateMessage(false);
					return;
				}
				if (cmd.startsWith("tab:") && frame.kind === "bundle") {
					await item.deferUpdate().catch(() => undefined);
					const nextTab = cmd.slice(4) as ExplorerTab;
					frame.tab = nextTab;
					frame.page = 0;
					await updateMessage(false);
					return;
				}
				if (cmd.startsWith("atab:") && frame.kind === "artist") {
					await item.deferUpdate().catch(() => undefined);
					frame.tab = cmd.slice(5) as ArtistTab;
					frame.page = 0;
					await updateMessage(false);
					return;
				}
				if (cmd.startsWith("page:")) {
					await item.deferUpdate().catch(() => undefined);
					const nextPage = Number(cmd.slice(5));
					if (Number.isInteger(nextPage) && nextPage >= 0) frame.page = nextPage;
					await updateMessage(false);
					return;
				}
				if (cmd === "playall") {
					await item.deferUpdate().catch(() => undefined);
					const batch =
						frame.kind === "artist" ? frame.profile.topTracks : frame.kind === "album" ? frame.detail.tracks : [];
					if (batch.length === 0) return;
					try {
						const member = asMember(interaction);
						const snapshot = await enqueueCatalogTracks(client, {
							guildId: guild.id,
							member,
							textChannelId: interaction.channel?.id ?? null,
							requesterId: interaction.user.id,
							tracks: batch,
							limit: 15,
						});
						closed = true;
						collector.stop("played");
						await showNativePanel(interaction, snapshot, copy.queuedBatch(Math.min(batch.length, 15)));
					} catch (error) {
						const msg = error instanceof Error ? error.message : String(error);
						await item.followUp({ content: msg, ephemeral: true }).catch(() => undefined);
					}
					return;
				}
				if (cmd.startsWith("pick:")) {
					const idx = Number(cmd.slice(5));
					if (!Number.isInteger(idx) || idx < 0) return;
					await item.deferUpdate().catch(() => undefined);

					if (frame.kind === "bundle") {
						if (frame.tab === "artists") {
							const picked = frame.bundle.artists.at(idx);
							if (picked === undefined) return;
							let profile: Awaited<ReturnType<typeof fetchCatalogArtistProfile>>;
							try {
								profile = await fetchCatalogArtistProfile(picked.id);
							} catch (error) {
								const msg = error instanceof Error ? error.message : String(error);
								await item.followUp({ content: msg, ephemeral: true }).catch(() => undefined);
								return;
							}
							if (profile === null) {
								await item.followUp({ content: copy.artistNotFound, ephemeral: true }).catch(() => undefined);
								return;
							}
							stack.push({ kind: "artist", profile, tab: "top", page: 0 });
							await updateMessage(false);
							return;
						}
						if (frame.tab === "albums") {
							const picked = frame.bundle.albums.at(idx);
							if (picked === undefined) return;
							let detail: Awaited<ReturnType<typeof fetchCatalogAlbumDetail>>;
							try {
								detail = await fetchCatalogAlbumDetail(picked.id);
							} catch (error) {
								const msg = error instanceof Error ? error.message : String(error);
								await item.followUp({ content: msg, ephemeral: true }).catch(() => undefined);
								return;
							}
							if (detail === null) {
								await item.followUp({ content: copy.albumNotFound, ephemeral: true }).catch(() => undefined);
								return;
							}
							stack.push({ kind: "album", detail, page: 0 });
							await updateMessage(false);
							return;
						}
						const picked = frame.bundle.tracks.at(idx);
						if (picked === undefined) return;
						try {
							const before = requireMusicEngine(client).snapshot(guild.id);
							const snapshot = await enqueueNative(client, {
								guildId: guild.id,
								member: asMember(interaction),
								textChannelId: interaction.channel?.id ?? null,
								rawQuery: playableCatalogQuery(picked),
								requesterId: interaction.user.id,
								next: false,
							});
							closed = true;
							collector.stop("played");
							await showNativePanel(
								interaction,
								snapshot,
								describeEnqueuedNotice(before, snapshot, language, { fallbackTrack: picked }),
							);
						} catch (error) {
							const msg = error instanceof Error ? error.message : String(error);
							await item.followUp({ content: msg, ephemeral: true }).catch(() => undefined);
						}
						return;
					}

					if (frame.kind === "artist") {
						if (frame.tab === "albums") {
							const picked = frame.profile.albums.at(idx);
							if (picked === undefined) return;
							let detail: Awaited<ReturnType<typeof fetchCatalogAlbumDetail>>;
							try {
								detail = await fetchCatalogAlbumDetail(picked.id);
							} catch (error) {
								const msg = error instanceof Error ? error.message : String(error);
								await item.followUp({ content: msg, ephemeral: true }).catch(() => undefined);
								return;
							}
							if (detail === null) {
								await item.followUp({ content: copy.albumNotFound, ephemeral: true }).catch(() => undefined);
								return;
							}
							stack.push({ kind: "album", detail, page: 0 });
							await updateMessage(false);
							return;
						}
						const picked = frame.profile.topTracks.at(idx);
						if (picked === undefined) return;
						try {
							const before = requireMusicEngine(client).snapshot(guild.id);
							const snapshot = await enqueueNative(client, {
								guildId: guild.id,
								member: asMember(interaction),
								textChannelId: interaction.channel?.id ?? null,
								rawQuery: playableCatalogQuery(picked),
								requesterId: interaction.user.id,
								next: false,
							});
							closed = true;
							collector.stop("played");
							await showNativePanel(
								interaction,
								snapshot,
								describeEnqueuedNotice(before, snapshot, language, { fallbackTrack: picked }),
							);
						} catch (error) {
							const msg = error instanceof Error ? error.message : String(error);
							await item.followUp({ content: msg, ephemeral: true }).catch(() => undefined);
						}
						return;
					}

					const picked = frame.detail.tracks.at(idx);
					if (picked === undefined) return;
					try {
						const before = requireMusicEngine(client).snapshot(guild.id);
						const snapshot = await enqueueNative(client, {
							guildId: guild.id,
							member: asMember(interaction),
							textChannelId: interaction.channel?.id ?? null,
							rawQuery: playableCatalogQuery(picked),
							requesterId: interaction.user.id,
							next: false,
						});
						closed = true;
						collector.stop("played");
						await showNativePanel(
							interaction,
							snapshot,
							describeEnqueuedNotice(before, snapshot, language, { fallbackTrack: picked }),
						);
					} catch (error) {
						const msg = error instanceof Error ? error.message : String(error);
						await item.followUp({ content: msg, ephemeral: true }).catch(() => undefined);
					}
				}
			})
			.catch(() => {
				collector.stop("failed");
			});
	});

	collector.once("end", (_collected, reason) => {
		closed = true;
		if (reason === "played") return;
		pending = pending
			.then(async () => {
				if (reason === "closed") {
					await message
						.edit(containerMessage(container({ category: "music", parts: [text(`-# ${copy.closed}`)] })))
						.catch(() => undefined);
					return;
				}
				await updateMessage(true).catch(() => undefined);
			})
			.catch(() => undefined);
	});
}
