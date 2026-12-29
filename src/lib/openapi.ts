import { slug } from "@/lib/pages";
import { pageHref, REFERENCE } from "@/lib/site";
import { isFetched, perFile } from "@/lib/source";

// Pley's HTTP API as its OpenAPI 3.1 description says it (scripts/sync.ts joins it into content/pley/openapi.json),
// read into what the reference shows: a page for each tag, with its operations and the objects they share. It knows
// what Pley's description uses, which the Pley repository's own checks hold it to, not all of OpenAPI.

export type Schema = {
  $ref?: string;
  type?: string | string[];
  description?: string;
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  additionalProperties?: Schema | boolean;
  enum?: unknown[];
  const?: unknown;
  allOf?: Schema[];
  oneOf?: Schema[];
  discriminator?: { propertyName: string; mapping?: Record<string, string> };
  format?: string;
  minimum?: number;
  maximum?: number;
  default?: unknown;
  examples?: unknown[];
};
type Content = Record<string, { schema?: Schema }>;
type Header = { description?: string; schema?: Schema };
export type Parameter = { name: string; in: "path" | "query" | "header"; description?: string; required?: boolean; schema?: Schema };
export type Response = { status: string; description: string; headers: Record<string, Header>; content: Content };
/** Ways in, any one of which opens the operation. Each names its scopes or roles. */
export type Security = Record<string, string[]>[];

export type Operation = {
  /** Its operationId, and its #fragment. */
  id: string;
  method: string;
  path: string;
  summary: string;
  description?: string;
  security: Security;
  parameters: Parameter[];
  body?: { required: boolean; description?: string; content: Content };
  responses: Response[];
};

/** A tag: one page of the reference. */
export type Area = { name: string; path: string; description: string; operations: Operation[]; objects: string[] };

type Raw<T> = T | { $ref: string };
type RawOperation = {
  operationId: string;
  tags?: string[];
  summary?: string;
  description?: string;
  security?: Security;
  parameters?: Raw<Parameter>[];
  requestBody?: { required?: boolean; description?: string; content: Content };
  responses: Record<string, Raw<{ description: string; headers?: Record<string, Header>; content?: Content }>>;
};
type Scheme = { type: string; description?: string; flows?: Record<string, { scopes?: Record<string, string> }> };
type Description = {
  openapi: string;
  info: { title: string; description?: string };
  tags?: { name: string; description?: string }[];
  security?: Security;
  paths: Record<string, Record<string, RawOperation>>;
  components: { schemas?: Record<string, Schema>; securitySchemes?: Record<string, Scheme>; [kind: string]: Record<string, unknown> | undefined };
};

export const OPENAPI_FILE = "openapi.json";
const METHODS = ["get", "post", "put", "patch", "delete"];

export const refName = (ref: string) => ref.split("/").at(-1) ?? "";

/** Calls `found` with every reference to a schema in one, itself included. */
function references(schema: Schema | undefined, found: (name: string) => void) {
  if (!schema) return;
  if (schema.$ref) found(refName(schema.$ref));
  for (const one of Object.values(schema.properties ?? {})) references(one, found);
  for (const one of [...(schema.allOf ?? []), ...(schema.oneOf ?? [])]) references(one, found);
  references(schema.items, found);
  if (typeof schema.additionalProperties === "object") references(schema.additionalProperties, found);
}

const contents = (operation: Operation) => [operation.body?.content ?? {}, ...operation.responses.map((response) => response.content)];

export function readReference(description: Description) {
  const { schemas = {}, securitySchemes = {} } = description.components;
  const problems: string[] = [];

  const resolve = <T>(value: Raw<T>, where: string): T => {
    const ref = (value as { $ref?: string }).$ref;
    if (!ref) return value as T;
    const [, , kind, name] = ref.split("/");
    const found = description.components[kind]?.[name];
    if (!found) problems.push(`${where} refers to ${ref}, which isn't there`);
    return (found ?? {}) as T;
  };

  const areas = new Map<string, Area>(
    (description.tags ?? []).map(({ name, description: words = "" }) => [
      name,
      { name, path: `${REFERENCE}/${slug(name)}`, description: words.trim(), operations: [], objects: [] },
    ]),
  );
  const byId = new Map<string, { operation: Operation; area: Area }>();
  const byCall = new Map<string, string>();

  for (const [path, item] of Object.entries(description.paths)) {
    for (const method of METHODS) {
      const raw = item[method];
      if (!raw) continue;
      const id = raw.operationId;
      const where = `${method.toUpperCase()} ${path}`;
      const area = areas.get(raw.tags?.[0] ?? "");
      if (!area) problems.push(`${where} has no tag that the description lists`);
      if (!id || byId.has(id)) problems.push(`${where} needs an operationId of its own`);
      if (!raw.summary) problems.push(`${where} has no summary`);
      if (!area || !id) continue;
      const operation: Operation = {
        id,
        method: method.toUpperCase(),
        path,
        summary: raw.summary ?? id,
        description: raw.description,
        security: raw.security ?? description.security ?? [],
        parameters: (raw.parameters ?? []).map((parameter) => resolve(parameter, where)),
        body: raw.requestBody && { ...raw.requestBody, required: raw.requestBody.required ?? false },
        responses: Object.entries(raw.responses).map(([status, response]) => {
          const { description: words, headers = {}, content = {} } = resolve(response, where);
          return { status, description: words, headers, content };
        }),
      };
      area.operations.push(operation);
      byId.set(id, { operation, area });
      byCall.set(where, id);
    }
  }

  // An object that one place alone uses is shown there. The others have an entry of their own, on the page of the area
  // that uses them most, or on the first page if most areas do, as with errors.
  const uses = new Map<string, Map<Area | string, number>>();
  const count = (user: Area | string) => (name: string) => {
    if (!schemas[name]) problems.push(`${typeof user === "string" ? user : user.name} refers to the schema ${name}, which isn't there`);
    const users = uses.get(name) ?? new Map<Area | string, number>();
    uses.set(name, users.set(user, (users.get(user) ?? 0) + 1));
  };
  for (const { operation, area } of byId.values()) {
    for (const content of contents(operation)) for (const { schema } of Object.values(content)) references(schema, count(area));
  }
  for (const [name, schema] of Object.entries(schemas)) references(schema, count(name));
  const total = (name: string) => [...(uses.get(name)?.values() ?? [])].reduce((sum, times) => sum + times, 0);

  const homes = new Map<string, string>();
  const homeOf = (name: string, above: string[] = []): string | undefined => {
    const known = homes.get(name);
    if (known || above.includes(name)) return known;
    const users = [...(uses.get(name) ?? [])];
    const direct = users.filter((user): user is [Area, number] => typeof user[0] !== "string").sort((a, b) => b[1] - a[1]);
    const home =
      direct.length > areas.size / 2
        ? REFERENCE
        : (direct[0]?.[0].path ?? users.map(([user]) => homeOf(user as string, [...above, name])).find((path) => path !== undefined));
    if (home) homes.set(name, home);
    return home;
  };
  const objects: string[] = [];
  for (const name of Object.keys(schemas).sort()) {
    if (total(name) < 2) continue;
    const home = homeOf(name);
    if (home === REFERENCE) objects.push(name);
    else [...areas.values()].find((area) => area.path === home)?.objects.push(name);
  }
  const shared = new Set([...objects, ...[...areas.values()].flatMap((area) => area.objects)]);

  const used = [...areas.values()].filter((area) => area.operations.length > 0);
  return {
    title: description.info.title,
    /** Markdown: how the whole API works. */
    description: description.info.description ?? "",
    areas: used,
    byPath: new Map(used.map((area) => [area.path, area])),
    objects,
    schemes: securitySchemes,
    problems,
    schema: (name: string): Schema => schemas[name] ?? {},
    /** The address of an object's own entry. Undefined for one that is shown where it's used. */
    objectHref: (name: string) => (shared.has(name) ? `${pageHref(homes.get(name))}#${name}` : undefined),
    operationHref: (id: string) => {
      const found = byId.get(id);
      return found && `${pageHref(found.area.path)}#${id}`;
    },
    /** Where some code in a description leads: `GET /api/items/{id}`, `getItem` or `Item`. */
    codeHref(code: string): string | undefined {
      const id = byCall.get(code) ?? (/^[a-z]+[A-Z]/.test(code) ? code : undefined);
      return id ? this.operationHref(id) : this.objectHref(code);
    },
  };
}

export type Reference = ReturnType<typeof readReference>;

const read = perFile((text) => readReference(JSON.parse(text) as Description));

/** The API reference, or undefined if Pley's docs came without a description of the API. */
export const reference = (): Reference | undefined => (isFetched(OPENAPI_FILE) ? read(OPENAPI_FILE) : undefined);

/** Titles and descriptions for search engines, and for the pages' own headings. */
export const REFERENCE_LABEL = "API reference";
export const REFERENCE_DESCRIPTION = "Every request of Pley's HTTP API: its parameters, its answers, the access it needs and an example with curl.";
export const areaTitle = (area: { name: string }) => `${area.name} API`;
export function areaDescription(area: Area) {
  const longer = `${area.description} Requests, answers and examples in Pley's HTTP API.`.replace(/\s+/g, " ");
  return longer.length <= 155 ? longer : area.description.replace(/\s+/g, " ");
}

/** A page's #fragments, for the links to it. */
export function referenceIds(path: string): ReadonlySet<string> | undefined {
  const api = reference();
  if (!api) return undefined;
  if (path === REFERENCE) return new Set([...api.objects, "access", "operations", "areas"]);
  const area = api.byPath.get(path);
  return area && new Set([...area.operations.map(({ id }) => id), ...area.objects, "objects"]);
}

// ---------------------------------------------------------------------------------------------------------------------
// Examples

type Values = Record<string, unknown>;
const typeOf = (schema: Schema) => [schema.type ?? []].flat().find((type) => type !== "null");

const placeholder = (name: string) => name.replace(/[^a-z0-9]+/gi, "_").toUpperCase();

/**
 * A value a schema allows: its own example, or one made from its fields, with words to replace such as PASSWORD.
 * `all`: with the fields that may be left out. `name`: the field it's for.
 */
export function exampleOf(schema: Schema | undefined, api: Reference, all = true, name = "text", above: string[] = []): unknown {
  if (!schema) return null;
  if (schema.examples?.length) return schema.examples[0];
  if (schema.$ref) {
    const to = refName(schema.$ref);
    return above.includes(to) ? null : exampleOf(api.schema(to), api, all, name, [...above, to]);
  }
  if (schema.const !== undefined) return schema.const;
  if (schema.allOf) return Object.assign({}, ...schema.allOf.map((one) => exampleOf(one, api, all, name, above)), schema.properties ? fieldsOf(schema, api, all, above) : {});
  if (schema.oneOf) return exampleOf(schema.oneOf.find((one) => one.type !== "null"), api, all, name, above);
  if (schema.enum) return schema.enum[0];
  if (schema.default !== undefined && schema.default !== null) return schema.default;
  switch (typeOf(schema)) {
    case "object":
      return fieldsOf(schema, api, all, above);
    case "array": {
      const item = exampleOf(schema.items, api, all, name.replace(/s$/, ""), above);
      return item === null ? [] : [item];
    }
    case "integer":
    case "number":
      return schema.minimum ?? 1;
    case "boolean":
      return true;
    case "string":
      return placeholder(name);
    default:
      return null;
  }
}

function fieldsOf(schema: Schema, api: Reference, all: boolean, above: string[]): Values {
  const fields = Object.entries(schema.properties ?? {});
  const required = fields.filter(([name]) => schema.required?.includes(name));
  // A body whose fields are all optional still shows one.
  const shown = all ? fields : required.length > 0 ? required : fields.slice(0, 1);
  return Object.fromEntries(shown.map(([name, one]) => [name, exampleOf(one, api, all, name, above)]));
}

/** JSON as a person would lay it out: a list of plain values stays on one line if it fits. `Infinity`: all of it does. */
export function layOut(value: unknown, room = 72, indent = ""): string {
  if (typeof value !== "object" || value === null) return JSON.stringify(value);
  const list = Array.isArray(value);
  const parts = list ? value.map((one) => ["", one] as const) : Object.entries(value).map(([name, one]) => [`${JSON.stringify(name)}: `, one] as const);
  if (parts.length === 0) return list ? "[]" : "{}";
  const [open, close] = list ? "[]" : "{}";
  const plain = parts.every(([, one]) => typeof one !== "object" || one === null);
  const line = `${open}${parts.map(([name, one]) => name + layOut(one, Infinity)).join(", ")}${close}`;
  if (room === Infinity || (list && plain && indent.length + line.length <= room)) return line;
  const deeper = `${indent}  `;
  return `${open}\n${parts.map(([name, one]) => deeper + name + layOut(one, room, deeper)).join(",\n")}\n${indent}${close}`;
}

const quote = (words: string) => `'${words.replaceAll("'", "'\\''")}'`;
/** A value for an address: 42 for a number, NAME for words the reader has to put in. */
function inAddress({ name, schema }: Parameter) {
  const type = schema && typeOf(schema);
  if (schema?.examples?.length) return String(schema.examples[0]);
  if (schema?.enum) return String(schema.enum[0]);
  return type === "integer" || type === "number" ? "42" : type === "boolean" ? "true" : placeholder(name);
}

const fits = (type: string, pattern: RegExp) => pattern.test(type);

/** The operation as a curl command, in the words of the guide's "Use the API". Undefined for one only Pley's page may use. */
export function curlOf(operation: Operation, api: Reference): string | undefined {
  const { id, method, path, parameters, security, body, responses } = operation;
  if (security.length > 0 && security.every((way) => "page" in way)) return undefined;
  const named = (place: string) => parameters.filter((parameter) => parameter.in === place);
  const address = path.replace(/\{(\w+)\}/g, (_, name: string) => inAddress(named("path").find((one) => one.name === name) ?? { name, in: "path" }));
  const query = named("query")
    .filter(({ required, schema }) => required || schema?.examples?.length)
    .map((parameter) => `${parameter.name}=${encodeURIComponent(inAddress(parameter))}`)
    .join("&");
  const options: string[] = [];
  const answers = responses.flatMap(({ status, content }) => (status.startsWith("2") ? Object.keys(content) : []));
  if (method !== "GET" && !(method === "POST" && body)) options.push(`-X ${method}`);
  // Signing out is open to anyone, but ends nothing without the token.
  if (security.length > 0 || id === "logOut") options.push('-H "Authorization: Bearer $ACCESS_TOKEN"');
  for (const parameter of named("header")) if (parameter.required) options.push(`-H "${parameter.name}: ${inAddress(parameter)}"`);

  const [type, media] = Object.entries(body?.content ?? {})[0] ?? [];
  if (type === "application/json") {
    const value = exampleOf(media?.schema, api, false);
    const line = layOut(value, Infinity);
    options.push("-H 'Content-Type: application/json'", `-d ${quote(line.length > 72 ? layOut(value) : line)}`);
  } else if (type === "application/x-www-form-urlencoded") {
    for (const [name, value] of Object.entries(exampleOf(media?.schema, api, false) as Values)) options.push(`--data-urlencode ${quote(`${name}=${value}`)}`);
  } else if (type === "multipart/form-data") {
    for (const [name, one] of Object.entries(media?.schema?.properties ?? {})) options.push(`-F ${quote(`${name}=${typeOf(one) === "string" && !one.enum ? "@file" : exampleOf(one, api)}`)}`);
  } else if (type) {
    options.push(`-H 'Content-Type: ${type.replace("image/*", "image/jpeg")}'`, `--data-binary @${fits(type, /^image/) ? "picture.jpg" : "file"}`);
  }
  if (answers.some((one) => fits(one, /event-stream/))) options.unshift("-N");
  else if (answers.length > 0 && !answers.some((one) => fits(one, /json|text|mpegurl/))) options.push(`-o ${answers.some((one) => fits(one, /^image/)) ? "picture" : "file"}`);
  return [`curl "$PLEY${address}${query && `?${query}`}"`, ...options].join(" \\\n  ");
}

/** The answer's JSON, for a successful answer that has one. */
export function answerOf(operation: Operation, api: Reference): { status: string; json: string } | undefined {
  for (const { status, content } of operation.responses) {
    const schema = content["application/json"]?.schema;
    if (status.startsWith("2") && schema) return { status, json: layOut(exampleOf(schema, api)) };
  }
  return undefined;
}
