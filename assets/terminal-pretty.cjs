"use strict";

const chalk = require("chalk");
const pretty = require("pino-pretty");

const levelNames = { 10: "TRACE", 20: "DEBUG", 30: "INFO", 40: "WARN", 50: "ERROR", 60: "FATAL" };

/** Formats Pino's JSON as tagged terminal lines. */
module.exports = (options) => {
	const paint = new chalk.Instance({ level: options.colorize ? 3 : 0 });
	const tones = {
		info: paint.bgCyan.black.bold,
		warn: paint.bgYellow.black.bold,
		error: paint.bgRed.white.bold,
		fatal: paint.bgRed.white.bold,
		debug: paint.bgMagenta.white.bold,
		trace: paint.grey,
	};
	return pretty({
		...options,
		singleLine: true,
		errorLikeObjectKeys: ["err", "error"],
		customColors: "info:cyan,warn:yellow,error:red,fatal:redBright,debug:magenta,trace:gray",
		messageFormat(log, messageKey) {
			const message = String(log[messageKey] ?? "");
			const prefix = /^\[([^\]]+)\]\s*/.exec(message);
			const tag = `[${prefix?.[1] ?? "OBEY"}]`;
			const body = prefix ? message.slice(prefix[0].length) : message;
			if (!options.colorize) return `${tag} ${body}`;
			return `${paint.cyan.bold(tag)} ${paint.white(body)}`;
		},
		customPrettifiers: {
			time(timestamp) {
				return options.colorize ? paint.dim(timestamp) : timestamp;
			},
			level(value) {
				const name = levelNames[value] ?? "INFO";
				const badge = `[${name}]`;
				return options.colorize ? (tones[name.toLowerCase()] ?? paint.bgCyan.black.bold)(` ${name.padEnd(5)} `) : badge;
			},
		},
	});
};
