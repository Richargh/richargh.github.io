import { load, type AbstractBlock, type List, type ListItem } from "@asciidoctor/core";

export interface TrackRecordCompany {
  id: string;
  name: string;
  headquarters?: string;
}

export const trackRecordSourceTypes = [
  "article", "research-paper", "research-report", "research-note",
  "product-announcement", "specification", "social-post", "video",
  "reference-article", "press-release",
] as const;
export type TrackRecordSourceType = typeof trackRecordSourceTypes[number];

export type TrackRecordRelationType = "previous" | "discusses";
export interface TrackRecordRelation {
  type: TrackRecordRelationType;
  target: string;
  label?: string;
  reference: string;
}

export interface TrackRecordEntry {
  id?: string;
  title: string;
  date: string;
  source: string;
  quotedSource?: string;
  type: TrackRecordSourceType;
  publication: string;
  company?: TrackRecordCompany;
  author?: string;
  authorRole?: string;
  authors?: string;
  relations: TrackRecordRelation[];
  tags: string[];
  content: string;
  blocks: AbstractBlock<string>[];
}

export interface TrackRecord {
  companies: TrackRecordCompany[];
  entries: TrackRecordEntry[];
  // Compatibility rendering: fields are presented in the original layout;
  // registry and query-only tags are not additional visible post content.
  body: string;
}

export class TrackRecordValidationError extends Error {
  readonly sourcePath: string;
  readonly lineNumber: number;
  readonly sourceLine: string;

  constructor(sourcePath: string, lineNumber: number, sourceLine: string, message: string) {
    super(`${sourcePath}:${lineNumber}: ${message}\n  ${lineNumber} | ${sourceLine}`);
    this.name = "TrackRecordValidationError";
    this.sourcePath = sourcePath;
    this.lineNumber = lineNumber;
    this.sourceLine = sourceLine;
  }
}

type ValidationFailure = (message: string, lineNumber?: number) => never;
class Fields extends Map<string, string> {
  readonly locations = new Map<string, number>();
  readonly lists = new Map<string, string[]>();
  relations: LocatedRelation[] = [];
}

interface LocatedRelation {
  relation: TrackRecordRelation;
  lineNumber: number;
}
type DescriptionItem = [ListItem[], ListItem | null];
const entryFields = new Set(["Date", "Source", "Quoted source", "Type", "Publication", "Company", "Author", "Author role", "Authors", "Relations", "Tags"]);

export function isTrackRecord(source: string): boolean {
  return /^:content-type: track-record\r?$/m.test(source);
}

export async function parseTrackRecord(source: string, sourcePath = "track record", options: { lineOffset?: number } = {}): Promise<TrackRecord> {
  const lines = source.split("\n");
  const fail: ValidationFailure = (message, lineNumber = 1): never => {
    const line = Math.max(1, Math.min(lineNumber, lines.length));
    throw new TrackRecordValidationError(sourcePath, line + (options.lineOffset ?? 0), lines[line - 1], message);
  };
  const includeLine = lines.findIndex((line) => line.startsWith("include::"));
  if (includeLine !== -1) fail("include directives are not allowed in a track record", includeLine + 1);
  const document = await load(source, {
    safe: "secure",
    sourcemap: true,
    attributes: { idprefix: "", idseparator: "-" },
  });
  if (document.getAttribute("content-type") !== "track-record") fail("expected :content-type: track-record", lines.findIndex((line) => line.startsWith(":content-type:")) + 1);
  const sections = document.getSections();
  const registries = sections.filter((section) => section.getRoles().includes("company-registry"));
  if (registries.length !== 1) fail("expected exactly one [.company-registry] section", registries[1] ? sectionStart(registries[1], lines) + 1 : 1);
  const registry = registries[0];
  const companies = readCompanies(registry, lines, fail);
  const companyById = new Map(companies.map((company) => [company.id, company]));
  const entries: TrackRecordEntry[] = [];
  const entryLocations = new Map<TrackRecordEntry, { id: number; relations: LocatedRelation[] }>();
  const rendered: string[] = [];
  const starts = sections.map((section) => sectionStart(section, lines));
  rendered.push(lines.slice(0, starts[0] ?? lines.length).join("\n").replace(/^:content-type: track-record\r?\n/m, ""));

  for (const [index, section] of sections.entries()) {
    const start = starts[index];
    const end = starts[index + 1] ?? lines.length;
    const headingLine = (section.getLineNumber() ?? 1) - 1;
    if (section === registry) continue;
    const first = section.getBlocks()[0];
    const isMetadata = first?.getContext() === "open" && first.getRoles().includes("entry-metadata");
    // Introductory sections are not entries. A misplaced/mistyped metadata
    // block must fail rather than silently turning an entry into an intro.
    if (!isMetadata) {
      if (entries.length || (first && ["open", "dlist"].includes(first.getContext()))) {
        fail(`section ${section.getTitle()}: expected an [.entry-metadata] open block`, headingLine + 1);
      }
      rendered.push(lines.slice(start, end).join("\n") + (end < lines.length ? "\n" : ""));
      continue;
    }
    const duplicateMetadata = section.getBlocks().slice(1).find((block) => block.getRoles().includes("entry-metadata"));
    if (duplicateMetadata) fail("duplicate entry-metadata block", duplicateMetadata.getLineNumber());
    const metadataStart = (first.getLineNumber() ?? 1) - 1;
    const metadataEnd = lines.findIndex((line, position) => position > metadataStart && position < end && line === "--");
    if (metadataEnd === -1) fail("unclosed entry-metadata block: expected --", metadataStart + 1);
    const metadataBlocks = first.getBlocks();
    if (metadataBlocks.length !== 1 || metadataBlocks[0].getContext() !== "dlist") {
      fail("entry-metadata must contain only description-list fields", metadataStart + 1);
    }
    const items = descriptionItems(metadataBlocks[0]);
    const fields = readFields(items, lines, "::", fail);
    const fieldLine = (key: string) => fields.locations.get(key) ?? headingLine + 1;
    for (const key of fields.keys()) if (!entryFields.has(key)) fail(`unknown entry field: ${key}`, fieldLine(key));
    const required = (key: string): string => fields.get(key) || fail(`section ${section.getTitle()}: missing ${key}`, headingLine + 1);
    const date = required("Date");
    if (!validPublicationDate(date)) fail(`invalid publication date: ${date}`, fieldLine("Date"));
    const url = required("Source");
    const validateUrl = (key: string, value: string): void => {
      let protocol: string;
      try { protocol = new URL(value).protocol; }
      catch { fail(`invalid ${key} URL: ${value}`, fieldLine(key)); }
      if (!["https:", "http:"].includes(protocol!)) fail(`invalid ${key} URL: ${value}`, fieldLine(key));
    };
    validateUrl("Source", url);
    const quotedSource = fields.get("Quoted source");
    if (quotedSource) validateUrl("Quoted source", quotedSource);
    const type = required("Type");
    if (!(trackRecordSourceTypes as readonly string[]).includes(type)) fail(`unknown source Type: ${type}`, fieldLine("Type"));
    const publication = required("Publication");
    if (fields.has("Author role") && !fields.has("Author")) fail("Author role requires Author", fieldLine("Author role"));
    const tags = fields.lists.get("Tags") || fail(`section ${section.getTitle()}: missing Tags list`, headingLine + 1);
    const companyId = fields.get("Company");
    const company = companyId ? companyById.get(companyId) : undefined;
    if (companyId && !company) fail(`unknown company: ${companyId}`, fieldLine("Company"));
    const title = lines[headingLine].replace(/^== /, "");
    const remaining = lines.slice(metadataEnd + 1, end).join("\n") + (end < lines.length ? "\n" : "");
    if (!remaining.startsWith("\n")) fail(`section ${title}: add a blank line after the metadata block`, metadataEnd + 2);
    const content = remaining.slice(1);
    const relations = fields.relations.map((item) => item.relation);
    const entry: TrackRecordEntry = {
      id: start < headingLine && lines.slice(start, headingLine).some((line) => line.startsWith("[#")) ? section.getId() : undefined,
      title, date, source: url, quotedSource, type: type as TrackRecordSourceType, publication, company,
      author: fields.get("Author"), authorRole: fields.get("Author role"), authors: fields.get("Authors"),
      relations, tags,
      content,
      blocks: section.getBlocks().slice(1),
    };
    entries.push(entry);
    entryLocations.set(entry, { id: start + 1, relations: fields.relations });
    const anchor = lines.slice(start, headingLine).join("\n");
    rendered.push((anchor ? `${anchor}\n` : "") + renderEntry(entry));
  }
  const ids = new Set<string>();
  for (const entry of entries) {
    if (entry.id && ids.has(entry.id)) fail(`duplicate entry id: ${entry.id}`, entryLocations.get(entry)?.id);
    if (entry.id) ids.add(entry.id);
  }
  for (const entry of entries) {
    for (const { relation, lineNumber } of entryLocations.get(entry)?.relations ?? []) {
      if (!ids.has(relation.target)) fail(`unknown ${relation.type} relation target: ${relation.target}`, lineNumber);
      if (relation.target === entry.id) fail(`${relation.type} relation cannot target its own entry: ${relation.target}`, lineNumber);
    }
  }
  return { companies, entries, body: rendered.join("") };
}

function sectionStart(section: AbstractBlock<string>, lines: string[]): number {
  let start = (section.getLineNumber() ?? 1) - 1;
  while (start > 0 && /^\[[^\n]*\]$/.test(lines[start - 1])) start--;
  return start;
}

function descriptionItems(block: AbstractBlock<string>): DescriptionItem[] {
  // Asciidoctor's typings describe ordinary lists only; dlists expose tuples.
  return (block as unknown as List).getItems() as unknown as DescriptionItem[];
}

function readFields(items: DescriptionItem[], lines: string[], delimiter: string, fail: ValidationFailure): Fields {
  const fields = new Fields();
  for (const [terms, description] of items) {
    const lineNumber = terms[0]?.getLineNumber() ?? 1;
    const line = lines[lineNumber - 1].trimStart();
    if (terms.length !== 1) {
      if (delimiter === "::" && line === "Relations::") fail("Relations must have a non-empty nested description list", lineNumber);
      fail("expected one description-list term per field", lineNumber);
    }
    if (delimiter === "::" && (line === "Relations::" || line.startsWith("Relations:: "))) {
      if (fields.has("Relations")) fail("duplicate field: Relations", lineNumber);
      if (line !== "Relations::") fail("Relations must be a nested description list below Relations::", lineNumber);
      fields.relations = readRelations(description, lines, lineNumber, fail);
      fields.set("Relations", "relations");
      fields.locations.set("Relations", lineNumber);
      continue;
    }
    if (delimiter === "::" && (line === "Tags::" || line.startsWith("Tags:: "))) {
      if (fields.has("Tags")) fail("duplicate field: Tags", lineNumber);
      if (line !== "Tags::") fail("Tags must be a bullet list below Tags::", lineNumber);
      const tags = readTags(description, lines, lineNumber, fail);
      fields.set("Tags", tags.join(", "));
      fields.locations.set("Tags", lineNumber);
      fields.lists.set("Tags", tags);
      continue;
    }
    if (!description) fail("expected one description-list term and value per field", lineNumber);
    if (description.getBlocks().length) fail("expected a single-line field value", lineNumber);
    const position = line.indexOf(`${delimiter} `);
    if (position === -1) fail(`expected single-line field: ${line}`, lineNumber);
    const key = line.slice(0, position);
    const value = line.slice(position + delimiter.length + 1);
    if (!value.trim() || fields.has(key)) fail(`empty or duplicate field: ${key}`, lineNumber);
    // Read raw values using AST source locations: getText() substitutes links
    // into HTML and is therefore unsuitable for queryable URLs/xrefs.
    fields.set(key, value);
    fields.locations.set(key, lineNumber);
  }
  return fields;
}

function readRelations(description: ListItem | null, lines: string[], lineNumber: number, fail: ValidationFailure): LocatedRelation[] {
  const blocks = description?.getBlocks() ?? [];
  if (blocks.length !== 1 || blocks[0].getContext() !== "dlist") fail("Relations must have a non-empty nested description list", lineNumber);
  const fields = readFields(descriptionItems(blocks[0]), lines, ":::", fail);
  const labels = new Map<string, TrackRecordRelationType>([["Previous", "previous"], ["Discusses", "discusses"]]);
  const relations: LocatedRelation[] = [];
  for (const [label, value] of fields) {
    const at = fields.locations.get(label) ?? lineNumber;
    const type = labels.get(label) || fail(`unknown relation type: ${label}`, at);
    const pattern = /<<([^,>\s]+)(?:,([^>]*))?>>/g;
    const matches = [...value.matchAll(pattern)];
    if (!matches.length || !/^[,\s]*$/.test(value.replace(pattern, ""))) fail(`invalid ${label} cross-reference: ${value}`, at);
    for (const match of matches) {
      const target = match[1];
      if (relations.some((item) => item.relation.type === type && item.relation.target === target)) fail(`duplicate ${type} relation: ${target}`, at);
      relations.push({ relation: { type, target, label: match[2]?.trim(), reference: match[0] }, lineNumber: at });
    }
  }
  if (!relations.length) fail("Relations must have at least one typed cross-reference", lineNumber);
  return relations;
}

function readTags(description: ListItem | null, lines: string[], lineNumber: number, fail: ValidationFailure): string[] {
  const blocks = description?.getBlocks() ?? [];
  if (blocks.length !== 1 || blocks[0].getContext() !== "ulist") fail("Tags must have a non-empty bullet list", lineNumber);
  const items = (blocks[0] as unknown as List).getItems();
  if (!items.length) fail("Tags must have a non-empty bullet list", lineNumber);
  const tags: string[] = [];
  for (const item of items) {
    const itemLine = item.getLineNumber() ?? lineNumber;
    const raw = lines[itemLine - 1].trimStart().replace(/^(?:\*|-) /, "");
    if (item.getBlocks().length || item.getText() !== raw || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(raw)) {
      fail("each tag must be a single-line, flat, lowercase kebab-case list item", itemLine);
    }
    if (tags.includes(raw)) fail(`duplicate tag: ${raw}`, itemLine);
    tags.push(raw);
  }
  return tags;
}

function readCompanies(section: AbstractBlock<string>, lines: string[], fail: ValidationFailure): TrackRecordCompany[] {
  const blocks = section.getBlocks();
  if (blocks.length !== 1 || blocks[0].getContext() !== "dlist") fail("company registry must be a nested description list", section.getLineNumber());
  const companies: TrackRecordCompany[] = [];
  for (const [terms, description] of descriptionItems(blocks[0])) {
    const lineNumber = terms[0]?.getLineNumber() ?? section.getLineNumber();
    if (terms.length !== 1 || !description) fail("expected one company key and its property list", lineNumber);
    const id = lines[(lineNumber ?? 1) - 1].replace(/::$/, "");
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || companies.some((company) => company.id === id)) fail(`invalid or duplicate company: ${id}`, lineNumber);
    const properties = description.getBlocks();
    if (properties.length !== 1 || properties[0].getContext() !== "dlist") fail(`company ${id}: expected property list`, lineNumber);
    const fields = readFields(descriptionItems(properties[0]), lines, ":::", fail);
    for (const key of fields.keys()) if (!["Name", "Headquarters"].includes(key)) fail(`company ${id}: unknown field ${key}`, fields.locations.get(key));
    const name = fields.get("Name") || fail(`company ${id}: missing Name`, lineNumber);
    companies.push({ id, name, headquarters: fields.get("Headquarters") });
  }
  return companies;
}

function validPublicationDate(value: string): boolean {
  const match = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(value);
  if (!match) return false;
  if (match[2] && (+match[2] < 1 || +match[2] > 12)) return false;
  if (!match[3]) return true;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function renderEntry(entry: TrackRecordEntry): string {
  const heading = `== ${entry.date} link:${entry.source}[${entry.title}]\n`;
  const details: string[] = [];
  if (entry.company) {
    details.push(`Company: ${entry.company.name}`);
    if (entry.company.headquarters) details.push(`Headquarters: ${entry.company.headquarters}`);
  }
  const previous = entry.relations.filter((relation) => relation.type === "previous").map((relation) => relation.reference);
  if (previous.length) details.push(`Previous: ${previous.join(", ")}`);
  if (entry.author) details.push(`Author: ${entry.author}${entry.authorRole ? ` (${entry.authorRole})` : ""}`);
  if (entry.authors) details.push(`Authors: ${entry.authors}`);
  const metadata = details.map((detail, index) => detail + (index < details.length - 1 ? " +" : "")).join("\n");
  const attribution = entry.quotedSource ? `\nQuoted source: ${entry.quotedSource}\n` : "";
  // Source metadata is explicitly bounded, but the compatibility rendering uses
  // ordinary paragraphs, which still need a blank line before quotation lists.
  const content = entry.content.startsWith("\n") ? entry.content : `\n${entry.content}`;
  return heading + (metadata ? `\n${metadata}\n` : "") + attribution + content;
}
