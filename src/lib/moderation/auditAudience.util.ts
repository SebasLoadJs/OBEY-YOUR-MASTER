import { OverwriteType, PermissionFlagsBits, type Guild, type GuildBasedChannel, type GuildChannel } from "discord.js";

const BASE_VIEW = Symbol("base view permission");
type RoleId = string | typeof BASE_VIEW;
interface Term {
	any: ReadonlySet<RoleId> | null;
	none: ReadonlySet<RoleId>;
}
interface ViewRules {
	constant: boolean;
	base: Set<RoleId>;
	allow: Set<RoleId>;
	deny: Set<RoleId>;
	members: Map<string, boolean>;
}

function channelWithOverwrites(channel: GuildBasedChannel | GuildChannel): GuildChannel | null {
	const effective = channel.isThread() ? channel.parent : channel;
	return effective !== null && "permissionOverwrites" in effective ? effective : null;
}

function forcedView(
	overwrite:
		| {
				allow: { has(permission: bigint, checkAdmin?: boolean): boolean };
				deny: { has(permission: bigint, checkAdmin?: boolean): boolean };
		  }
		| undefined,
): boolean | undefined {
	if (overwrite?.allow.has(PermissionFlagsBits.ViewChannel, false)) return true;
	if (overwrite?.deny.has(PermissionFlagsBits.ViewChannel, false)) return false;
	return undefined;
}

function viewRules(channel: GuildChannel, guild: Guild): ViewRules {
	const overwrites = channel.permissionOverwrites.cache;
	let constant = guild.roles.everyone.permissions.has(PermissionFlagsBits.ViewChannel);
	const base = new Set<RoleId>([BASE_VIEW]);
	for (const role of guild.roles.cache.values()) {
		if (role.id !== guild.id && role.permissions.has(PermissionFlagsBits.ViewChannel)) base.add(role.id);
	}
	const everyone = forcedView(overwrites.get(guild.id));
	if (everyone !== undefined) {
		constant = everyone;
		base.clear();
	}
	if (constant) base.clear();
	const allow = new Set<RoleId>();
	const deny = new Set<RoleId>();
	const members = new Map<string, boolean>();
	for (const overwrite of overwrites.values()) {
		if (overwrite.id === guild.id) continue;
		if (overwrite.type === OverwriteType.Member) {
			const forced = forcedView(overwrite);
			if (forced !== undefined) members.set(overwrite.id, forced);
		} else {
			if (overwrite.allow.has(PermissionFlagsBits.ViewChannel, false)) allow.add(overwrite.id);
			if (overwrite.deny.has(PermissionFlagsBits.ViewChannel, false)) deny.add(overwrite.id);
		}
	}
	return { constant, base, allow, deny, members };
}

function visible(rules: ViewRules, forced: boolean | undefined): Term[] {
	if (forced !== undefined) return forced ? [{ any: null, none: new Set() }] : [];
	return [
		...(rules.allow.size > 0 ? [{ any: rules.allow, none: new Set<RoleId>() }] : []),
		...(rules.constant || rules.base.size > 0 ? [{ any: rules.constant ? null : rules.base, none: rules.deny }] : []),
	];
}

function hidden(rules: ViewRules, forced: boolean | undefined): Term[] {
	if (forced !== undefined) return forced ? [] : [{ any: null, none: new Set() }];
	return [
		...(rules.deny.size > 0 ? [{ any: rules.deny, none: rules.allow }] : []),
		...(!rules.constant ? [{ any: null, none: new Set([...rules.allow, ...rules.base]) }] : []),
	];
}

function overlaps(first: Term, second: Term): boolean {
	const forbidden = new Set([...first.none, ...second.none]);
	return [first.any, second.any].every((roles) => roles === null || [...roles].some((id) => !forbidden.has(id)));
}

/** Returns false when the source audience cannot be proved to include every destination reader. */
export function auditAudienceFits(
	source: GuildBasedChannel | GuildChannel,
	destination: GuildBasedChannel | GuildChannel,
	guild: Guild,
): boolean {
	if (source.guildId !== guild.id || destination.guildId !== guild.id) return false;
	const origin = channelWithOverwrites(source);
	const target = channelWithOverwrites(destination);
	if (origin === null || target === null) return false;
	if (origin.id === target.id) return true;
	const sourceRules = viewRules(origin, guild);
	const destinationRules = viewRules(target, guild);
	const identities = new Set<string | undefined>([
		undefined,
		...sourceRules.members.keys(),
		...destinationRules.members.keys(),
	]);
	for (const id of identities) {
		const readers = visible(destinationRules, id === undefined ? undefined : destinationRules.members.get(id));
		const excluded = hidden(sourceRules, id === undefined ? undefined : sourceRules.members.get(id));
		if (readers.some((reader) => excluded.some((nonReader) => overlaps(reader, nonReader)))) return false;
	}
	return true;
}
