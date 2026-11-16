"use strict";

const chalk = require("chalk");
const pretty = require("pino-pretty");

const levelNames = { 10: "TRACE", 20: "DEBUG", 30: "INFO", 40: "WARN", 50: "ERROR", 60: "FATAL" };

/** Formats Pino's JSON as tagged terminal lines. */
module.exports = (options) => {
	const paint = new chalk.Instance({ level: options.colorize ? 3 : 0 });
	const tones = {
		info: paint.bgCyan.black,
		warn: paint.bgYellow.black,
		error: paint.bgRed.white,
		fatal: paint.bgRed.white,
		debug: paint.bgMagenta.white,
		trace: paint.bgMagenta.white,
	};
	return pretty({
		...options,
		singleLine: true,
		messageFormat(log, messageKey) {
			const message = String(log[messageKey] ?? "");
			const prefix = /^\[([^\]]+)\]\s*/.exec(message);
			return `[${prefix?.[1] ?? "OBEY"}] ${prefix ? message.slice(prefix[0].length) : message}`;
		},
		customPrettifiers: {
			level(value) {
				const name = levelNames[value] ?? "INFO";
				const badge = `[${name}]`;
				return options.colorize ? (tones[name.toLowerCase()] ?? paint.bgCyan.black)(` ${name} `) : badge;
			},
		},
	});
};
