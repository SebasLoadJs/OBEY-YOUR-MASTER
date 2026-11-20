import { existsSync } from "node:fs";
import { resolve } from "node:path";
import pino from "pino";
import { type LogRecord, type LogRing, logRing, redact } from "@core/logRing";
import { colourEnabled } from "@core/terminal";

export type LogLevel = "trace" | "debug" | "info" | "warn" | "error" | "fatal";

export type Logger = pino.Logger;

const LEVELS: Record<number, LogLevel> = { 10: "trace", 20: "debug", 30: "info", 40: "warn", 50: "error", 60: "fatal" };

function prettyTransport(): string {
	const built = resolve(__dirname, "../assets/terminal-pretty.cjs");
	return existsSync(built) ? built : resolve(__dirname, "../../assets/terminal-pretty.cjs");
}

/** pino takes either `(message)` or `(context, message)`, and the ring wants them apart. */
function splitLogArgs(args: unknown[]): Pick<LogRecord, "message" | "context"> {
	const [first, second] = args;

	if (typeof first === "object" && first !== null) {
		return { context: first as Record<string, unknown>, message: typeof second === "string" ? second : "" };
	}

	return { context: {}, message: typeof first === "string" ? first : "" };
}

/** Pretty by default (via `pino-pretty` + `chalk`), JSON when `LOG_FORMAT=json` or `pretty=false`, and every line copied into `ring`. */
export function createLogger(
	level: LogLevel,
	pretty: boolean = process.env.LOG_FORMAT !== "json",
	ring: LogRing = logRing,
): Logger {
	const options: pino.LoggerOptions = {
		level,
		serializers: {
			err: pino.stdSerializers.err,
			error: pino.stdSerializers.err,
		},
		hooks: {
			logMethod(args, method, methodLevel) {
				// Redact before both the terminal and the log archive consume the payload.
				const safeArgs = args.map((arg) => redact(arg)) as typeof args;
				// Every level is captured, so the console can filter after the fact.
				ring.push({ at: Date.now(), level: LEVELS[methodLevel] ?? "info", ...splitLogArgs([...safeArgs]) });

				return method.apply(this, safeArgs);
			},
		},
	};

	if (!pretty) return pino(options);

	return pino({
		...options,
		transport: {
			target: prettyTransport(),
			options: { colorize: colourEnabled(), translateTime: "HH:MM:ss", ignore: "pid,hostname" },
		},
	});
}
