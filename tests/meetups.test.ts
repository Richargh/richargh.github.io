import assert from "node:assert/strict";
import test from "node:test";
import { renderTalkStats } from "../_ui/blocks/CollectionStats/CollectionStats.ts";
import { renderWrappedDocument } from "../_ui/pages/Wrapped/Wrapped.ts";
import { loadTalkAppearances, parseTalks } from "../lib/talks.ts";
import { collectWrappedEntries } from "../lib/wrapped.ts";

const source = `
- id: sample
  title: A talk
  appearances:
    - conference: Conference
      location: in-person
      city: Conference city
      country: Germany
      date: 2026-01-01
    - conference: Conference
      meetup: false
      location: remote
      date: 2026-02-01
    - conference: JUG Darmstadt
      meetup: true
      location: in-person
      city: Darmstadt
      country: Germany
      date: 2026-03-01
    - conference: ObjektForum Frankfurt
      meetup: true
      location: in-person
      city: Frankfurt
      country: Germany
      date: 2026-04-01
`;

test("meetup is an optional strictly boolean appearance field", () => {
  const appearances = parseTalks(source)[0].appearances;
  assert.deepEqual(appearances.map((appearance) => appearance.meetup), [undefined, false, true, true]);
  for (const invalid of ['"true"', "1", "null"]) {
    assert.throws(() => parseTalks(source.replace("meetup: true", `meetup: ${invalid}`)), /meetup must be a boolean/);
  }
});

test("talk conference pill excludes meetups from both count and details, but retains all talks and cities", () => {
  const html = renderTalkStats(parseTalks(source));
  assert.match(html, /aria-label="Show counted conferences"><strong>1<\/strong> conferences/);
  const details = html.split('id="collection-stats-talks-conferences"')[1].split('</div>')[0];
  assert.match(details, /Conference/);
  assert.doesNotMatch(details, /JUG Darmstadt|ObjektForum Frankfurt/);
  assert.match(html, /aria-label="Show counted meetups"><strong>2<\/strong> meetups/);
  const meetupDetails = html.split('id="collection-stats-talks-meetups"')[1].split('</div>')[0];
  assert.match(meetupDetails, /JUG Darmstadt/);
  assert.match(meetupDetails, /ObjektForum Frankfurt/);
  assert.doesNotMatch(meetupDetails, /<li>Conference/);
  assert.match(html, /aria-label="Show counted talks"><strong>4<\/strong> talks/);
  assert.match(html, /aria-label="Show counted cities"><strong>3<\/strong> cities/);
  assert.match(html, /JUG Darmstadt/);
  assert.match(html, /ObjektForum Frankfurt/);
});

test("wrapped excludes meetups only from conference counts, including for meetup-only years", () => {
  const sources = { talks: parseTalks(source), articles: [], posts: [], interviews: [] };
  const entries = collectWrappedEntries(2026, sources, "2026-12-31");
  assert.equal(entries.filter((entry) => entry.meetup).length, 2);
  const html = renderWrappedDocument(2026, sources, "2026-12-31");
  assert.match(html, /<dt>conferences<\/dt><dd><button[^>]*>1<\/button><\/dd>/);
  assert.match(html, /<dt>talks held<\/dt><dd><button[^>]*>4<\/button><\/dd>/);
  assert.match(html, /<dt>cities<\/dt><dd><button[^>]*>3<\/button><\/dd>/);
  const talkDetails = html.split('id="wrapped-2026-talks"')[1].split('</div>')[0];
  assert.deepEqual([...talkDetails.matchAll(/2026-\d{2}-\d{2}/g)].map(([date]) => date), [
    "2026-04-01", "2026-03-01", "2026-02-01", "2026-01-01",
  ]);
  const conferences = html.split('id="wrapped-2026-conferences"')[1].split('</div>')[0];
  assert.match(conferences, /Conference — 2×/);
  assert.doesNotMatch(conferences, /JUG Darmstadt|ObjektForum Frankfurt/);
  assert.match(html, /JUG Darmstadt/);
  assert.match(html, /ObjektForum Frankfurt/);
  const meetupOnly = { ...sources, talks: sources.talks.map((talk) => ({ ...talk, appearances: talk.appearances.filter((appearance) => appearance.meetup) })) };
  assert.doesNotMatch(renderWrappedDocument(2026, meetupOnly, "2026-12-31"), /<dt>conferences<\/dt>/);
});

test("all configured Darmstadt and Frankfurt meetup appearances are marked", async () => {
  const appearances = await loadTalkAppearances();
  const meetups = appearances.filter((appearance) => ["JUG Darmstadt", "ObjektForum Frankfurt"].includes(appearance.conference));
  assert.equal(meetups.length, 4);
  assert.ok(meetups.every((appearance) => appearance.meetup === true));
  assert.ok(appearances.some((appearance) => !appearance.meetup));
});
