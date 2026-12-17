import { convertAsciiDocFragment } from "./asciidoc.ts";
import type { TrackRecord } from "./track-record.ts";

/** Enhance the compatibility HTML without changing heading IDs or cross-references. */
export async function renderTrackRecordTimeline(record: TrackRecord): Promise<string> {
  const html = await convertAsciiDocFragment(record.body);
  const sectionCount = [...html.matchAll(/<div class="sect1">/g)].length;
  const introCount = sectionCount - record.entries.length;
  let section = 0;
  let entryIndex = 0;
  let previousYear: string | undefined;
  const timeline = html.replaceAll('<div class="sect1">', (opening) => {
    if (section++ < introCount) return opening;
    const entry = record.entries[entryIndex++];
    const year = entry.date.slice(0, 4);
    const start = entryIndex === 1 ? '<div class="track-record-timeline">\n' : "";
    const separator = year !== previousYear
      ? `<div class="track-record-year"><span>${year}</span></div>\n`
      : "";
    previousYear = year;
    return `${start}${separator}<div class="sect1 track-record-entry">`;
  });
  return record.entries.length ? `${timeline}\n</div>` : timeline;
}
