import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

type Description = {
  paths?: Record<string, unknown>;
  components?: Record<string, Record<string, unknown>>;
  [key: string]: unknown;
};

/** What every area of the API shares: its title, its tags, how requests sign in. */
const SHARED = "openapi.yaml";

/**
 * The description of Pley's HTTP API: openapi.json in its folder, or else the YAML files there, one for each area of
 * the API, joined into one. Undefined if the folder has neither.
 */
export function readOpenApi(folder: string): Description | undefined {
  if (existsSync(join(folder, "openapi.json"))) return JSON.parse(readFileSync(join(folder, "openapi.json"), "utf8"));
  if (!existsSync(join(folder, SHARED))) return undefined;
  const areas = readdirSync(folder)
    .filter((name) => name.endsWith(".yaml") && name !== SHARED)
    .sort();
  return joinOpenApi([SHARED, ...areas].map((name) => ({ name, text: readFileSync(join(folder, name), "utf8") })));
}

/** The first file's description, with the paths and components of all of them. */
export function joinOpenApi(files: { name: string; text: string }[]): Description {
  const paths: Record<string, unknown> = {};
  const components: Record<string, Record<string, unknown>> = {};
  let shared: Description = {};
  const add = (to: Record<string, unknown>, from: Record<string, unknown> | undefined, file: string) => {
    for (const [name, value] of Object.entries(from ?? {})) {
      if (name in to) throw new Error(`${file}: another file has ${name} too`);
      to[name] = value;
    }
  };
  files.forEach(({ name, text }, index) => {
    let read: Description;
    try {
      read = Bun.YAML.parse(text) as Description;
    } catch (error) {
      throw new Error(`${name}: ${error instanceof Error ? error.message : error}`);
    }
    if (index === 0) shared = read;
    add(paths, read.paths, name);
    for (const [kind, parts] of Object.entries(read.components ?? {})) add((components[kind] ??= {}), parts, name);
  });
  return { ...shared, paths, components };
}
