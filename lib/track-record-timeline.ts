import { convertAsciiDocFragment } from "./asciidoc.ts";
import type { TrackRecord, TrackRecordEntry } from "./track-record.ts";
import { escapeHtml } from "./html.ts";

/** Enhance the compatibility HTML without changing heading IDs or cross-references. */
export async function renderTrackRecordTimeline(record: TrackRecord): Promise<string> {
  let html = await convertAsciiDocFragment(record.body);
  // Attribution moves into the metadata row, rather than appearing twice.
  for (const entry of record.entries) {
    const attributions = [
      entry.quotedSource && `Quoted source: ${entry.quotedSource}`,
      entry.author && `Author: ${entry.author}${entry.authorRole ? ` (${entry.authorRole})` : ""}`,
      entry.authors && `Authors: ${entry.authors}`,
    ];
    for (const attribution of attributions) {
      if (attribution) html = html.replace(await convertAsciiDocFragment(attribution), "");
    }
  }
  const sectionCount = [...html.matchAll(/<div class="sect1">/g)].length;
  const introCount = sectionCount - record.entries.length;
  let section = 0;
  let entryIndex = 0;
  let previousYear: string | undefined;
  const timeline = html.replaceAll(/<div class="sect1">\n(<h2[^\n]*<\/h2>)/g, (opening, heading: string) => {
    if (section++ < introCount) return opening;
    const entry = record.entries[entryIndex++];
    const year = entry.date.slice(0, 4);
    const start = entryIndex === 1 ? '<div class="track-record-timeline">\n' : "";
    const separator = year !== previousYear
      ? `<div class="track-record-year"><span>${year}</span></div>\n`
      : "";
    previousYear = year;
    // Retain the original heading ID and inline title formatting, but remove
    // both the source link and Asciidoctor's enclosing heading self-link.
    const id = /<h2\b[^>]*\bid="([^"]+)"/.exec(heading)?.[1];
    const permalink = id
      ? `<a class="track-record-date track-record-permalink" href="#${id}" data-tag="${escapeHtml(entry.tags[0] ?? "")}" aria-label="Permalink to entry dated ${escapeHtml(entry.date)}"><time datetime="${escapeHtml(entry.date)}">${escapeHtml(entry.date)}</time> #</a>`
      : "";
    const title = heading.replace(
      /(<h2\b[^>]*>)[\s\S]*?<a href="[^"]*">([\s\S]*)<\/a><\/a><\/h2>/,
      "$1$2</h2>",
    ).replace(/\s+id="[^"]+"/, "");
    const entryId = id ? ` id="${id}"` : "";
    return `${start}${separator}<div class="sect1 track-record-entry"${entryId}>\n${renderEntryMetadata(entry, permalink)}\n${renderEntryTags(entry)}\n${title}`;
  });
  return record.entries.length ? `${timeline}\n</div>` : timeline;
}

function renderEntryMetadata(entry: TrackRecordEntry, permalink: string): string {
  const quotedSource = entry.quotedSource
    ? `<span class="track-record-attribution">Quote from: <a href="${escapeHtml(entry.quotedSource)}">${escapeHtml(new URL(entry.quotedSource).hostname.replace(/^www\./, ""))}</a></span>`
    : "";
  const author = entry.author ? `${entry.author}${entry.authorRole ? `, ${entry.authorRole}` : ""}` : undefined;
  const authors = [author, entry.authors].filter(Boolean).join("; ");
  const byline = authors ? `<span class="track-record-attribution">By ${escapeHtml(authors)}</span>` : "";
  return `<div class="track-record-meta">
${permalink || `<time class="track-record-date" datetime="${escapeHtml(entry.date)}">${escapeHtml(entry.date)}</time>`}
<span class="track-record-attribution"><a class="track-record-publisher" href="${escapeHtml(entry.source)}">${escapeHtml(entry.publication)}</a></span>
${quotedSource}
${byline}
</div>`;
}

function renderEntryTags(entry: TrackRecordEntry): string {
  const tags = entry.tags.map((tag) =>
    `<li class="track-record-tag" data-tag="${escapeHtml(tag)}">${escapeHtml(tag.replaceAll("-", " ").replace(/\bllm\b/g, "LLM"))}</li>`,
  ).join("");
  const type = escapeHtml(entry.type.replaceAll("-", " "));
  return `<div class="track-record-classifications"><ul class="track-record-tags" aria-label="Topics">${tags}</ul><span class="track-record-type">${type}</span></div>`;
}
