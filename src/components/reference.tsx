import type { ReactNode } from "react";
import { BUTTON, Neighbors, TITLE, TopRow } from "@/components/page";
import { Shell } from "@/components/shell";
import { Toc, TocBox } from "@/components/toc";
import { targets } from "@/lib/guide";
import { highlightHtml } from "@/lib/highlight";
import { resolveLink } from "@/lib/links";
import { checkLinks, type Heading, parseMarkdown, renderMarkdown, type Resolver } from "@/lib/markdown";
import { groupOf, navigation, neighbors } from "@/lib/navigation";
import {
  answerOf,
  type Area,
  areaDescription,
  areaTitle,
  curlOf,
  type Operation,
  type Reference,
  REFERENCE_DESCRIPTION,
  REFERENCE_LABEL,
  refName,
  type Schema,
  type Security,
} from "@/lib/openapi";
import { articleData, JsonLd } from "@/lib/seo";
import { BASE_PATH, OPENAPI_HREF, pageHref, REFERENCE } from "@/lib/site";

// The API reference (src/lib/openapi.ts): one page for each area of the API, and a first page for what they share.

/** Text from the description, which is Markdown. The names of operations and objects in it lead to them. */
async function Words({ children, api, className = "prose" }: { children?: string; api: Reference; className?: string }) {
  if (!children?.trim()) return null;
  const parsed = parseMarkdown(`# Text\n\n${children}`, "openapi");
  const resolver: Resolver = { link: (url, from) => resolveLink(url, from, targets), picture: async () => undefined, code: (code) => api.codeHref(code) };
  const wrong = [...parsed.problems, ...(await checkLinks(parsed, resolver))];
  if (wrong.length > 0) throw new Error(`The API's description: ${wrong.map(({ message }) => message).join(", ")}, in:\n${children}`);
  const html = await renderMarkdown(parsed, resolver);
  return <div className={className} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: html }} />;
}

async function Code({ title, language, children }: { title: string; language: string; children: string }) {
  return (
    <figure className="code titled" data-pagefind-ignore suppressHydrationWarning>
      <figcaption>{title}</figcaption>
      <button type="button" className="copy" data-copy="code">
        Copy
      </button>
      <pre data-language={language} suppressHydrationWarning>
        <code dangerouslySetInnerHTML={{ __html: await highlightHtml(children, language) }} />
      </pre>
    </figure>
  );
}

/** An address, which may break after its slashes on a narrow screen. */
const Address = ({ children }: { children: string }) => (
  <>
    {children.split(/(?<=\/)/).map((part, index) => (
      <span key={index}>
        {index > 0 ? <wbr /> : null}
        {part}
      </span>
    ))}
  </>
);

const Method = ({ children }: { children: string }) => <span className={`method ${children.toLowerCase()}`}>{children}</span>;

// ---------------------------------------------------------------------------------------------------------------------
// What a request or an answer holds

const literal = (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value));

const Choices = ({ values }: { values: unknown[] }) =>
  values.map((value, index) => (
    <span key={index}>
      {index > 0 ? ", " : null}
      <code>{literal(value)}</code>
    </span>
  ));

/** A schema in a few words, and the schema whose fields are shown under it, if they aren't somewhere else. */
function describe(schema: Schema, api: Reference): { name: ReactNode; inside?: Schema } {
  if (schema.$ref) {
    const name = refName(schema.$ref);
    const href = api.objectHref(name);
    return href ? { name: <a href={href}>{name}</a> } : describe(api.schema(name), api);
  }
  if (schema.const !== undefined) return { name: <code>{literal(schema.const)}</code> };
  if (schema.oneOf) {
    const orNull = schema.oneOf.some((one) => one.type === "null");
    const kinds = schema.oneOf.filter((one) => one.type !== "null");
    if (kinds.length === 1) {
      const { name, inside } = describe(kinds[0], api);
      return { name: orNull ? <>{name} or null</> : name, inside };
    }
    return { name: <>one of {kinds.length} objects</>, inside: schema };
  }
  if (schema.allOf) return { name: "object", inside: schema };
  const types = [schema.type ?? []].flat();
  const orNull = types.includes("null") ? " or null" : "";
  const type = types.find((one) => one !== "null");
  if (type === "array") {
    const { name, inside } = describe(schema.items ?? {}, api);
    return { name: <>array of {name}{orNull}</>, inside };
  }
  if (type === "object") {
    if (schema.properties) return { name: `object${orNull}`, inside: schema };
    if (typeof schema.additionalProperties === "object") {
      const { name, inside } = describe(schema.additionalProperties, api);
      return { name: <>object, with {name} under each name{orNull}</>, inside };
    }
  }
  // How many bits a number has says little in JSON.
  const format = schema.format && !/^(int|uint|double|float)/.test(schema.format) ? ` (${schema.format})` : "";
  return { name: type ? `${type}${format}${orNull}` : "any value" };
}

/** What else a schema says about its values. */
function Limits({ schema }: { schema: Schema }) {
  const values = schema.enum?.filter((value) => value !== null);
  const { minimum, maximum } = schema;
  const parts = [
    values ? <>One of <Choices values={values} />.</> : null,
    minimum !== undefined && maximum !== undefined ? `From ${minimum} to ${maximum}.` : minimum !== undefined && minimum !== 0 ? `${minimum} or more.` : null,
    minimum === undefined && maximum !== undefined ? `${maximum} at most.` : null,
    schema.default !== undefined && schema.default !== null && literal(schema.default) !== "[]" ? <>Default: <code>{literal(schema.default)}</code>.</> : null,
  ].filter((part) => part !== null);
  return parts.length > 0 ? <p className="limits">{parts.map((part, index) => <span key={index}>{part} </span>)}</p> : null;
}

/** The schema a reference leads to, unless it has an entry of its own. */
const follow = (schema: Schema, api: Reference): Schema =>
  schema.$ref && !api.objectHref(refName(schema.$ref)) ? { ...api.schema(refName(schema.$ref)), ...(schema.description ? { description: schema.description } : {}) } : schema;

/** The values themselves, of a list or of something that may be null too. */
function valuesOf(schema: Schema, api: Reference): Schema {
  const own = follow(schema, api);
  const kinds = own.oneOf?.filter((one) => one.type !== "null");
  const within = own.items ?? (kinds?.length === 1 ? kinds[0] : undefined);
  return within ? valuesOf(within, api) : own;
}

function Field({ name, note, required, schema: written, description, api }: { name: string; note?: string; required?: boolean; schema: Schema; description?: string; api: Reference }) {
  const schema = follow(written, api);
  const { name: type, inside } = describe(schema, api);
  return (
    <li>
      <p className="field">
        <code>{name}</code> <span className="type">{type}</span> {note ? <span className="type">{note}</span> : null}{" "}
        {required ? <span className="required">required</span> : null}
      </p>
      <Words api={api}>{description ?? schema.description}</Words>
      <Limits schema={valuesOf(schema, api)} />
      {inside ? <Inside of={<code>{name}</code>} schema={inside} api={api} /> : null}
    </li>
  );
}

/** Fields that are read when they're wanted. */
const Inside = ({ of, schema, api }: { of: ReactNode; schema: Schema; api: Reference }) => (
  <details className="inside">
    <summary>
      <span>Fields of {of}</span>
    </summary>
    <Fields schema={schema} api={api} />
  </details>
);

/** An object's fields. */
function Fields({ schema, api }: { schema: Schema; api: Reference }) {
  if (schema.$ref) {
    const name = refName(schema.$ref);
    const href = api.objectHref(name);
    return href ? <p className="also">Everything in <a href={href}>{name}</a>.</p> : <Fields schema={api.schema(name)} api={api} />;
  }
  if (schema.oneOf) {
    const names = Object.fromEntries(Object.entries(schema.discriminator?.mapping ?? {}).map(([value, ref]) => [ref, value]));
    const property = schema.discriminator?.propertyName;
    return (
      <ul className="fields">
        {schema.oneOf.map((one, index) => {
          const { name, inside } = describe(one, api);
          const value = one.$ref && names[one.$ref];
          return (
            <li key={index}>
              <p className="field">
                {value ? <>When <code>{property}</code> is <code>{value}</code> </> : null}
                <span className="type">{name}</span>
              </p>
              {inside ? <Inside of={value ? <code>{value}</code> : "this one"} schema={inside} api={api} /> : null}
            </li>
          );
        })}
      </ul>
    );
  }
  const own = Object.entries(schema.properties ?? {});
  return (
    <>
      {schema.allOf?.map((one, index) => <Fields key={index} schema={one} api={api} />)}
      {own.length > 0 ? (
        <ul className="fields">
          {own.map(([name, one]) => (
            <Field key={name} name={name} schema={one} required={schema.required?.includes(name)} api={api} />
          ))}
        </ul>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// An operation

/** Who may call it, in words. */
function Access({ security }: { security: Security }) {
  if (security.length === 0) return <>Open to anyone, without signing in.</>;
  const ways: ReactNode[] = [];
  const scopes = security.flatMap((way) => way.app ?? []);
  for (const way of security) {
    if (way.session) ways.push(way.session.includes("admin") ? <>an administrator&apos;s session</> : <>a session</>);
    if (way.page) ways.push(<>only the page where a person allows an app</>);
  }
  if (security.some((way) => way.app)) {
    ways.push(
      scopes.length === 0 ? (
        <>any app a person allowed</>
      ) : (
        <>
          an app with the scope{" "}
          {scopes.map((scope, index) => (
            <span key={scope}>
              {index > 0 ? " or " : null}
              <code>{scope}</code>
            </span>
          ))}
        </>
      ),
    );
  }
  return (
    <>
      <a href={`${pageHref(REFERENCE)}#access`}>Access</a>:{" "}
      {ways.map((way, index) => (
        <span key={index}>
          {index > 0 ? ", or " : null}
          {way}
        </span>
      ))}
      .
    </>
  );
}

const PLACES = { path: "in the address", query: "in the query", header: "a header" };

async function OperationEntry({ operation, api }: { operation: Operation; api: Reference }) {
  const { id, method, path, summary, description, security, parameters, body, responses } = operation;
  const curl = curlOf(operation, api);
  const answer = answerOf(operation, api);
  return (
    <section className="operation">
      <div className="prose">
        <h2 id={id} data-pagefind-index-attrs="id">
          <a href={`#${id}`} className="anchor">
            {summary}
          </a>
        </h2>
      </div>
      <div className="endpoint">
        <Method>{method}</Method>{" "}
        <code>
          <Address>{path}</Address>
        </code>{" "}
        <button type="button" className="needs-js" data-copy="link" data-pagefind-ignore aria-label={`Copy link to “${summary}”`}>
          <span>Copy link</span>
        </button>
      </div>
      <div className="operation-body">
        <div className="about">
          <Words api={api}>{description}</Words>
          <p className="access">
            <Access security={security} />
          </p>

          {parameters.length > 0 ? (
            <>
              <h3>Parameters</h3>
              <ul className="fields">
                {parameters.map((parameter) => (
                  <Field
                    key={`${parameter.in} ${parameter.name}`}
                    name={parameter.name}
                    note={PLACES[parameter.in]}
                    required={parameter.required}
                    schema={parameter.schema ?? {}}
                    description={parameter.description}
                    api={api}
                  />
                ))}
              </ul>
            </>
          ) : null}

          {body ? (
            <>
              <h3>Body</h3>
              <Words api={api}>{body.description}</Words>
              {Object.entries(body.content).map(([type, { schema }], index) => (
                <Body key={type} type={type} note={index > 0 ? "or" : body.required ? "required" : ""} schema={schema} api={api} />
              ))}
            </>
          ) : null}

          <h3>Answers</h3>
          <ul className="fields">
            {responses.map(({ status, description: words, headers, content }) => {
              const [kind, one] = Object.entries(content)[0] ?? [];
              const schema = one?.schema && follow(one.schema, api);
              const { name, inside } = schema ? describe(schema, api) : { name: undefined, inside: undefined };
              const kinds = Object.keys(content);
              return (
                <li key={status}>
                  <p className="field">
                    {status === "default" ? <strong>Any error</strong> : <code>{status}</code>}{" "}
                    <span className="type">{kind === "application/json" ? name : kinds.map((one) => one.replace("/*", " of any type")).join(", ")}</span>
                  </p>
                  {/* What errors look like is on the first page, once. */}
                  {status === "default" && api.objects.includes(refName(schema?.$ref ?? "")) ? null : <Words api={api}>{words}</Words>}
                  {kind === "application/json" && inside ? <Inside of="the answer" schema={inside} api={api} /> : null}
                  {Object.keys(headers).length > 0 ? (
                    <ul className="fields">
                      {Object.entries(headers).map(([header, { schema: value = {}, description: about }]) => (
                        <Field key={header} name={header} note="a header" schema={value} description={about} api={api} />
                      ))}
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ul>

        </div>
        {curl || answer ? (
          <div className="samples">
            {curl ? (
              <Code title="Request" language="sh">
                {curl}
              </Code>
            ) : null}
            {answer ? (
              <Code title={`Answer, ${answer.status}`} language="json">
                {answer.json}
              </Code>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}

function Body({ type, note, schema, api }: { type: string; note: string; schema?: Schema; api: Reference }) {
  const { name, inside } = schema && type === "application/json" ? describe(schema, api) : { name: null, inside: schema && describe(schema, api).inside };
  const fields = inside && !inside.oneOf && schema?.type !== "array";
  return (
    <>
      <p className="field">
        {note === "or" ? "Or " : null}
        <code>{type}</code> {name && !fields ? <span className="type">{name}</span> : null}{" "}
        {note === "required" ? <span className="required">required</span> : null}
      </p>
      {fields ? <Fields schema={inside} api={api} /> : inside ? <Inside of="the body" schema={inside} api={api} /> : null}
    </>
  );
}

/** Operations by address, for finding one with the browser's own search too. */
const OperationList = ({ area }: { area: Area }) => (
  <ul className="operations" data-pagefind-ignore>
    {area.operations.map(({ id, method, path, summary }) => (
      <li key={id}>
        <a href={`${pageHref(area.path)}#${id}`}>
          <Method>{method}</Method>
          <span className="call">
            <code>
              <Address>{path}</Address>
            </code>
            <span>{summary}</span>
          </span>
        </a>
      </li>
    ))}
  </ul>
);

/** The objects that more than one place uses. */
function Objects({ names, api }: { names: string[]; api: Reference }) {
  return names.map((name) => {
    const schema = api.schema(name);
    const { name: type, inside } = describe(schema, api);
    return (
      <section key={name} className="object">
        <div className="prose">
          <h3 id={name}>
            <a href={`#${name}`} className="anchor">
              {name}
            </a>
          </h3>
        </div>
        <Words api={api}>{schema.description}</Words>
        {inside ? null : <p className="also">{type}</p>}
        <Limits schema={valuesOf(schema, api)} />
        {inside ? <Fields schema={inside} api={api} /> : null}
      </section>
    );
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// The pages

/** The page at a path of the reference: its first page, or an area's. */
export function ReferencePage({ path, api }: { path: string; api: Reference }) {
  const area = api.byPath.get(path);
  const group = groupOf(path);
  const above = [
    { name: "Docs", href: pageHref() },
    ...(group ? [{ name: group.title, href: `${pageHref()}#${group.id}` }] : []),
    ...(area ? [{ name: REFERENCE_LABEL, href: pageHref(REFERENCE) }] : []),
  ];
  const title = area ? areaTitle(area) : REFERENCE_LABEL;
  const headings: Heading[] = area
    ? [
        ...area.operations.map(({ id, summary }) => ({ depth: 2 as const, id, text: summary })),
        ...(area.objects.length > 0 ? [{ depth: 2 as const, id: "objects", text: "Objects" }] : []),
      ]
    : [
        { depth: 2, id: "areas", text: "Areas" },
        ...parseMarkdown(`# Text\n\n${api.description}`, "openapi").headings.filter(({ depth }) => depth === 2),
        { depth: 2, id: "access", text: "Access" },
        ...(api.objects.length > 0 ? [{ depth: 2 as const, id: "objects", text: "Objects" }] : []),
        { depth: 2, id: "operations", text: "Every operation" },
      ];
  return (
    <Shell groups={navigation()} active={path}>
      <main id="ui-content" tabIndex={-1} className={area ? "column wide" : "column"}>
        <TopRow crumbs={above}>
          <a href={OPENAPI_HREF} className={`-mr-3 shrink-0 max-[24rem]:-ml-3 print:hidden ${BUTTON}`}>
            OpenAPI file
          </a>
        </TopRow>
        {/* "Live TV" finds the guide's page before this one: search counts a page's `title` for much, and `name` for less
            (src/browser/search.ts). */}
        <article data-pagefind-body data-pagefind-weight="0.5" data-title="-" data-name={title} data-pagefind-meta={`title[data-title], name[data-name], group:${REFERENCE_LABEL}`}>
          <h1 className={TITLE}>{title}</h1>
          <div data-pagefind-ignore>
            <TocBox headings={headings} />
          </div>
          {area ? <AreaContents area={area} api={api} /> : <FirstContents api={api} />}
        </article>
        <div className="mt-14 border-t border-border print:hidden" />
        <Neighbors {...neighbors(path)} />
        <JsonLd
          data={articleData({
            path,
            title: area ? title : `Pley ${REFERENCE_LABEL}`,
            description: area ? areaDescription(area) : REFERENCE_DESCRIPTION,
            crumbs: [...above, { name: title, href: pageHref(path) }],
          })}
        />
      </main>
      <Toc headings={headings} />
    </Shell>
  );
}

const Heading = ({ id, children }: { id: string; children: string }) => (
  <div className="prose">
    <h2 id={id} className="section">
      <a href={`#${id}`} className="anchor">
        {children}
      </a>
    </h2>
  </div>
);

/** What the examples' names stand for, for a reader who starts here. */
const InExamples = () => (
  <p className="also mt-4" data-pagefind-ignore>
    In the examples, <code>$PLEY</code> is your server&rsquo;s address and <code>$ACCESS_TOKEN</code> your token.{" "}
    <a href={pageHref("develop/api")}>Use the API</a> shows how to get and set both.
  </p>
);

const AreaContents = ({ area, api }: { area: Area; api: Reference }) => (
  <>
    <Words api={api} className="prose mt-6">
      {area.description}
    </Words>
    <OperationList area={area} />
    <InExamples />
    {area.operations.map((operation) => (
      <OperationEntry key={operation.id} operation={operation} api={api} />
    ))}
    {area.objects.length > 0 ? (
      <>
        <Heading id="objects">Objects</Heading>
        <Objects names={area.objects} api={api} />
      </>
    ) : null}
  </>
);

/** What a scheme in the description is called here. */
const SCHEMES: Record<string, string> = { session: "A session", app: "An app", page: "The page that allows an app" };

function FirstContents({ api }: { api: Reference }) {
  // The description opens with what the API is; its sections come after the list of areas.
  const at = api.description.search(/^## /m);
  const [intro, sections] = at === -1 ? [api.description, ""] : [api.description.slice(0, at), api.description.slice(at)];
  return (
    <>
      <Words api={api} className="prose mt-6">
        {intro}
      </Words>
      <Heading id="areas">Areas</Heading>
      <ul className="mt-5 grid gap-3 sm:grid-cols-2">
        {api.areas.map((area) => (
          <li key={area.path}>
            <a href={pageHref(area.path)} className="card group block h-full rounded-2xl px-5 py-4 transition-colors hover:border-border-strong">
              <span className="block font-semibold text-fg transition-colors group-hover:text-accent">{area.name}</span>
              <span className="mt-1 block text-sm leading-relaxed text-pretty text-muted">{area.description}</span>
            </a>
          </li>
        ))}
      </ul>
      <Words api={api} className="prose mt-12">
        {sections}
      </Words>

      <Heading id="access">Access</Heading>
      <InExamples />
      {Object.entries(api.schemes).map(([name, scheme]) => {
        const scopes = Object.values(scheme.flows ?? {}).flatMap((flow) => Object.entries(flow.scopes ?? {}));
        return (
          <section key={name} className="object">
            <h3>{SCHEMES[name] ?? name}</h3>
            <Words api={api}>{scheme.description}</Words>
            {scopes.length > 0 ? <p className="also">Its scopes:</p> : null}
            {scopes.length > 0 ? (
              <ul className="fields">
                {scopes.map(([scope, words]) => (
                  <li key={scope}>
                    <p className="field">
                      <code>{scope}</code>
                    </p>
                    <Words api={api}>{words}</Words>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        );
      })}

      {api.objects.length > 0 ? (
        <>
          <Heading id="objects">Objects</Heading>
          <Objects names={api.objects} api={api} />
        </>
      ) : null}

      <Heading id="operations">Every operation</Heading>
      <p className="also" data-pagefind-ignore>
        The same as one file, for tools that read OpenAPI: <a href={OPENAPI_HREF}>{`${BASE_PATH}/api/openapi.json`}</a>.
      </p>
      {api.areas.map((area) => (
        <section key={area.path} data-pagefind-ignore>
          <h3 className="mt-8 font-semibold text-fg">{area.name}</h3>
          <OperationList area={area} />
        </section>
      ))}
    </>
  );
}
