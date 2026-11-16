import {
	Collection,
	OverwriteType,
	PermissionFlagsBits,
	PermissionsBitField,
	type Guild,
	type GuildChannel,
} from "discord.js";
import { auditAudienceFits } from "@lib/moderation/auditAudience.util";

const GUILD = "400000000000000004";

function overwrite(id: string, type: OverwriteType, view: "allow" | "deny") {
	return {
		id,
		type,
		allow: new PermissionsBitField(view === "allow" ? PermissionFlagsBits.ViewChannel : 0n),
		deny: new PermissionsBitField(view === "deny" ? PermissionFlagsBits.ViewChannel : 0n),
	};
}

function channel(id: string, rules: ReturnType<typeof overwrite>[] = []): GuildChannel {
	return {
		id,
		guildId: GUILD,
		isThread: () => false,
		permissionOverwrites: { cache: new Collection(rules.map((rule) => [rule.id, rule])) },
	} as unknown as GuildChannel;
}

function guild(): Guild {
	const everyone = { id: GUILD, permissions: new PermissionsBitField(PermissionFlagsBits.ViewChannel) };
	return {
		id: GUILD,
		roles: { everyone, cache: new Collection([[GUILD, everyone]]) },
	} as unknown as Guild;
}

it("keeps a private source out of a public destination", () => {
	const source = channel("source", [overwrite(GUILD, OverwriteType.Role, "deny")]);
	const destination = channel("destination");

	expect(auditAudienceFits(source, destination, guild())).toBe(false);
});

it("allows a public source into a private destination", () => {
	const source = channel("source");
	const destination = channel("destination", [overwrite(GUILD, OverwriteType.Role, "deny")]);

	expect(auditAudienceFits(source, destination, guild())).toBe(true);
});

it("rejects a member allowed into the destination but denied at the source", () => {
	const source = channel("source", [overwrite("member", OverwriteType.Member, "deny")]);
	const destination = channel("destination", [overwrite("member", OverwriteType.Member, "allow")]);

	expect(auditAudienceFits(source, destination, guild())).toBe(false);
});

it("rejects a destination from another guild", () => {
	const destination = channel("destination");
	Object.assign(destination, { guildId: "another-guild" });

	expect(auditAudienceFits(channel("source"), destination, guild())).toBe(false);
});
