import { Client, GatewayIntentBits } from "discord.js";
import { createMusicManager, parseMusicNodes } from "@lib/music/musicNodes.util";

const node = {
	id: "public-main",
	host: "music.example.com",
	port: 443,
	password: "node-secret",
	secure: true,
	visibility: "public",
};

it("accepts a secured node without exposing its password in an error", () => {
	expect(parseMusicNodes(JSON.stringify([node]))).toEqual([node]);
	expect(() => parseMusicNodes(JSON.stringify([{ ...node, port: 0 }]))).toThrow("invalid_music_nodes");
	try {
		parseMusicNodes(JSON.stringify([{ ...node, port: 0 }]));
	} catch (error) {
		expect(String(error)).not.toContain(node.password);
	}
});

it("rejects unsafe public nodes and duplicate identifiers", () => {
	expect(() => parseMusicNodes(JSON.stringify([{ ...node, secure: false }]))).toThrow("invalid_music_nodes");
	expect(() => parseMusicNodes(JSON.stringify([node, node]))).toThrow("invalid_music_nodes");
	expect(() => parseMusicNodes(JSON.stringify([{ ...node, host: "localhost/path" }]))).toThrow("invalid_music_nodes");
});

it("requires at least one enabled node", () => {
	expect(() => parseMusicNodes(JSON.stringify([{ ...node, enabled: false }]))).toThrow("no_audio_nodes_configured");
});

it("configures NyxLink without connecting to a node before bot login", async () => {
	const client = new Client({ intents: [GatewayIntentBits.Guilds] });
	const manager = createMusicManager(client, parseMusicNodes(JSON.stringify([node])));

	expect(manager.initialized).toBe(false);
	expect(manager.nodes.nodes.size).toBe(0);
	expect(manager.options.search?.resolver).toBeUndefined();
	expect(manager.options.node?.mixRecovery).toEqual({ mode: "restart" });
	expect(Object.keys(manager.options.customFilters ?? {})).toEqual(
		expect.arrayContaining(["echo", "chorus", "compressor", "highpass", "phaser", "spatial"]),
	);
	await manager.shutdown();
	await client.destroy();
});
