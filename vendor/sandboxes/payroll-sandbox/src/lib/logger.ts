type LogLevel = "info" | "warn" | "error" | "debug";

function format(level: LogLevel, args: unknown[]): string {
  const ts = new Date().toISOString();
  const msg = args.map((item) => (typeof item === "string" ? item : JSON.stringify(item))).join(" ");
  return `[${ts}] [${level}] ${msg}`;
}

export const logger = {
  info(...args: unknown[]): void {
    console.info(format("info", args));
  },
  warn(...args: unknown[]): void {
    console.warn(format("warn", args));
  },
  error(...args: unknown[]): void {
    console.error(format("error", args));
  },
  debug(...args: unknown[]): void {
    console.info(format("debug", args));
  },
};
