declare module "node:child_process" {
  export function execFileSync(file: string, args: readonly string[], options: { encoding: "utf8" }): string;
}

declare module "node:fs" {
  export function writeFileSync(path: string, data: Uint8Array): void;
  export function readFileSync(path: string | URL): Uint8Array;
}
