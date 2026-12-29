import { describe, expect, test } from "bun:test";
import { answerOf, curlOf, layOut, readReference } from "@/lib/openapi";
import { joinOpenApi } from "../scripts/openapi";

const SHARED = `
openapi: 3.1.0
info: { title: Pley, description: "How it works." }
tags:
  - { name: Playlists, description: The profile's own playlists. }
  - { name: Home and search, description: What Home shows. }
  - { name: Sign-in, description: Sign in. }
  - { name: Empty, description: Nothing yet. }
components:
  parameters:
    Id: { name: id, in: path, required: true, description: The id., schema: { type: integer } }
  responses:
    Error: { description: It failed., content: { application/json: { schema: { $ref: "#/components/schemas/Error" } } } }
  securitySchemes:
    session: { type: http, scheme: bearer }
  schemas:
    Error: { type: object, required: [code], properties: { code: { type: string } } }
`;
const PLAYLISTS = `
paths:
  /api/playlists:
    get:
      operationId: listPlaylists
      tags: [Playlists]
      summary: List the playlists
      security: [{ session: [] }, { app: [library] }]
      responses:
        "200":
          description: The playlists.
          content: { application/json: { schema: { type: object, properties: { playlists: { type: array, items: { $ref: "#/components/schemas/Playlist" } } } } } }
        default: { $ref: "#/components/responses/Error" }
    post:
      operationId: createPlaylist
      tags: [Playlists]
      summary: Create a playlist
      security: [{ session: [] }]
      requestBody: { required: true, content: { application/json: { schema: { $ref: "#/components/schemas/NewPlaylist" } } } }
      responses:
        "201": { description: The playlist., content: { application/json: { schema: { $ref: "#/components/schemas/Playlist" } } } }
        default: { $ref: "#/components/responses/Error" }
  /api/playlists/{id}:
    delete:
      operationId: deletePlaylist
      tags: [Playlists]
      summary: Delete a playlist
      security: [{ session: [] }]
      parameters: [{ $ref: "#/components/parameters/Id" }]
      responses:
        "204": { description: It's gone. }
        default: { $ref: "#/components/responses/Error" }
components:
  schemas:
    Playlist:
      type: object
      properties: { id: { type: integer }, title: { type: string }, parent: { $ref: "#/components/schemas/Playlist" } }
      examples: [{ id: 12, title: Rainy Sundays }]
    NewPlaylist:
      type: object
      required: [title]
      properties: { title: { type: string }, kind: { type: string, enum: [video, audio] } }
`;
const BROWSE = `
paths:
  /api/search:
    get:
      operationId: search
      tags: [Home and search]
      summary: Search
      security: [{ session: [] }]
      parameters:
        - { name: q, in: query, required: true, description: The words., schema: { type: string } }
        - { name: limit, in: query, description: How many., schema: { type: integer } }
        - { name: genre, in: query, description: Only one genre., schema: { type: string, examples: [Drama] } }
      responses:
        default: { $ref: "#/components/responses/Error" }
  /api/auth/login:
    post:
      operationId: logIn
      tags: [Sign-in]
      summary: Sign in
      security: []
      requestBody: { required: true, content: { application/x-www-form-urlencoded: { schema: { type: object, required: [username], properties: { username: { type: string } } } } } }
      responses:
        default: { $ref: "#/components/responses/Error" }
  /api/allow:
    post:
      operationId: allowApp
      tags: [Sign-in]
      summary: Allow an app
      security: [{ page: [] }]
      responses:
        default: { $ref: "#/components/responses/Error" }
`;

const files = [
  { name: "openapi.yaml", text: SHARED },
  { name: "browse.yaml", text: BROWSE },
  { name: "playlists.yaml", text: PLAYLISTS },
];
const load = (from = files) => readReference(joinOpenApi(from) as unknown as Parameters<typeof readReference>[0]);
const api = load();
const operation = (id: string) => {
  const found = api.areas.flatMap(({ operations }) => operations).find((one) => one.id === id);
  if (!found) throw new Error(`There's no ${id}`);
  return found;
};

describe("the files that describe the API", () => {
  test("are joined into one", () => {
    const joined = joinOpenApi(files);
    expect(Object.keys(joined.paths ?? {})).toEqual(["/api/search", "/api/auth/login", "/api/allow", "/api/playlists", "/api/playlists/{id}"]);
    expect(Object.keys(joined.components?.schemas ?? {})).toEqual(["Error", "Playlist", "NewPlaylist"]);
    expect(joined.openapi).toBe("3.1.0");
  });

  test("can't have the same thing twice", () => {
    expect(() => joinOpenApi([...files, { name: "more.yaml", text: PLAYLISTS }])).toThrow("more.yaml: another file has /api/playlists too");
  });

  test("are named when one can't be read", () => {
    expect(() => joinOpenApi([...files, { name: "broken.yaml", text: "paths: [" }])).toThrow("broken.yaml: ");
  });
});

describe("the reference", () => {
  test("has a page for each tag with operations, in the tags' order", () => {
    expect(api.problems).toEqual([]);
    expect(api.areas.map(({ path }) => path)).toEqual(["api/reference/playlists", "api/reference/home-and-search", "api/reference/sign-in"]);
  });

  test("keeps an object where it's used most, and what every area uses on the first page", () => {
    expect(api.objectHref("Playlist")).toBe("/docs/api/reference/playlists/#Playlist");
    expect(api.objectHref("Error")).toBe("/docs/api/reference/#Error");
    expect(api.objectHref("NewPlaylist")).toBeUndefined();
  });

  test("links the names of operations and objects", () => {
    expect(api.codeHref("createPlaylist")).toBe("/docs/api/reference/playlists/#createPlaylist");
    expect(api.codeHref("DELETE /api/playlists/{id}")).toBe("/docs/api/reference/playlists/#deletePlaylist");
    expect(api.codeHref("Playlist")).toBe("/docs/api/reference/playlists/#Playlist");
    expect(api.codeHref("title")).toBeUndefined();
  });

  test("reports what it can't show", () => {
    const text = PLAYLISTS.replace("operationId: createPlaylist", "operationId: listPlaylists").replace("schemas/NewPlaylist", "schemas/Missing").replace("tags: [Playlists]", "tags: [Lists]");
    expect(load([files[0], { name: "playlists.yaml", text }]).problems).toEqual([
      "GET /api/playlists has no tag that the description lists",
      "Playlists refers to the schema Missing, which isn't there",
    ]);
  });
});

describe("examples", () => {
  test("say what the guide says: $PLEY and $ACCESS_TOKEN", () => {
    expect(curlOf(operation("listPlaylists"), api)).toBe('curl "$PLEY/api/playlists" \\\n  -H "Authorization: Bearer $ACCESS_TOKEN"');
    expect(curlOf(operation("deletePlaylist"), api)).toBe('curl "$PLEY/api/playlists/42" \\\n  -X DELETE \\\n  -H "Authorization: Bearer $ACCESS_TOKEN"');
  });

  test("send what's required, and nothing else", () => {
    expect(curlOf(operation("createPlaylist"), api)).toEndWith(`-H 'Content-Type: application/json' \\\n  -d '{"title": "TITLE"}'`);
    expect(curlOf(operation("search"), api)).toStartWith('curl "$PLEY/api/search?q=Q&genre=Drama"');
  });

  test("send no token where nobody is signed in, and a form as a form", () => {
    expect(curlOf(operation("logIn"), api)).toBe("curl \"$PLEY/api/auth/login\" \\\n  --data-urlencode 'username=USERNAME'");
  });

  test("leave out what only Pley's own page may call", () => {
    expect(curlOf(operation("allowApp"), api)).toBeUndefined();
  });

  test("show the answer from the description's own examples", () => {
    expect(JSON.parse(answerOf(operation("listPlaylists"), api)?.json ?? "")).toEqual({ playlists: [{ id: 12, title: "Rainy Sundays" }] });
    expect(answerOf(operation("deletePlaylist"), api)).toBeUndefined();
  });

  test("are laid out as people write JSON", () => {
    expect(layOut({ ids: [1, 2], caps: { hdr: true }, none: [] })).toBe('{\n  "ids": [1, 2],\n  "caps": {\n    "hdr": true\n  },\n  "none": []\n}');
    expect(layOut({ ids: [1, 2] }, Infinity)).toBe('{"ids": [1, 2]}');
  });
});
