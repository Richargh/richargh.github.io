import assert from "node:assert/strict";
import test from "node:test";
import { renderWrappedDocument } from "../_ui/pages/Wrapped/Wrapped.ts";
import { loadArticles, parseArticles } from "../lib/articles.ts";
import { loadAllPosts } from "../lib/content.ts";
import { loadInterviews } from "../lib/interviews.ts";
import { buildRouteManifest } from "../lib/route-manifest.ts";
import { loadTalks, parseTalks } from "../lib/talks.ts";
import { collectWrappedEntries, collectWrappedTags, wrappedYears, type WrappedSources } from "../lib/wrapped.ts";

const empty: WrappedSources = { talks: [], articles: [], posts: [], interviews: [] };

const talks = parseTalks(`
- id: sample
  title: 'Code <&> ideas'
  appearances:
    - date: 2025-12-31
      conference: Old event
      location: remote
    - date: 2026-01-01
      conference: New event
      location: remote
      slideUrl: https://example.com/slides
      videoUrl: https://example.com/video
    - date: 2026-12-31
      conference: Announced event
      location: remote
      upcoming: true
    - date: 2027-01-01
      conference: Next event
      location: remote
`);

const articles = parseArticles(`
- id: series
  title: Example series
  articles:
    - part: 1/5
      subtitle: First steps
      publications:
        - publisher: Magazine
          date: 2026-06-01
          language: en
          url: https://example.com/en
        - publisher: Magazine
          date: 2026-07-01
          language: de
          url: https://example.com/de
        - publisher: Magazine
          date: 2027-02-01
          upcoming: true
    - part: 2/5
      publications:
        - publisher: Magazine
          date: 2026-12-01
          upcoming: true
`);

test("wrapped excludes upcoming content, preserves language editions, and prioritizes recordings", () => {
  const entries = collectWrappedEntries(2026, { ...empty, talks, articles }, "2026-12-31");
  assert.equal(entries.length, 3);
  assert.deepEqual(entries.map((entry) => entry.date), ["2026-01-01", "2026-07-01", "2026-06-01"]);
  assert.equal(entries[0].videoUrl, "https://example.com/video");
  assert.equal(entries[0].href, "/t/sample/2026-01-01/");
  assert.match(entries[1].title, /Part 1\/5 — First steps/);
  assert.match(entries[1].context, /DE/);
  assert.equal(collectWrappedEntries(2026, { ...empty, talks, articles }, "2026-06-15").length, 2);
});

test("wrapped uses one grid, omits zero counts, and links titles to their collections", () => {
  const html = renderWrappedDocument(2026, { ...empty, talks, articles }, "2026-12-31");
  const main = html.split('<main class="wrapped-page">')[1].split('</main>')[0];
  assert.match(main, /Code &lt;&amp;&gt; ideas/);
  assert.equal((main.match(/class="bento bento-grid"/g) ?? []).length, 1);
  assert.equal((main.split('</nav>')[1].match(/<a /g) ?? []).length, 3);
  const navigation = main.split('</nav>')[0];
  assert.match(navigation, /aria-label="Wrapped years"/);
  assert.equal((navigation.match(/<a /g) ?? []).length, wrappedYears.length);
  assert.equal((navigation.match(/aria-current="page"/g) ?? []).length, 1);
  assert.match(navigation, /href="\/wrapped\/2026\/" aria-current="page">2026/);
  assert.doesNotMatch(navigation, /bento/);
  assert.match(main, /class="wrapped-title-link" href="\/talks\/#sample"/);
  assert.match(main, /class="wrapped-title-link" href="\/articles\/#series"/);
  assert.match(main, /<a class="thumbnail-play" href="https:\/\/example.com\/video"/);
  assert.doesNotMatch(main, /interviews|cities|Old event|Next event|Announced event|wrapped-tags|example.com\/en|example.com\/de/);
  assert.match(main, /<dt>talks held<\/dt><dd><button[^>]*>1<\/button><\/dd>/);
  assert.match(main, /<dt>articles published<\/dt><dd><button[^>]*>2<\/button><\/dd>/);
  assert.match(main, /Magazine · EN \/ DE/);
  assert.match(renderWrappedDocument(2026, empty), /Nothing published yet/);
});

test("wrapped ranks tags across content types without inflating repeated appearances or editions", () => {
  const sources: WrappedSources = {
    talks: talks.map((talk) => ({ ...talk, tags: ["Shared", "Talk", "Shared"], appearances: [
      ...talk.appearances, { ...talk.appearances[1], date: "2026-02-01" },
    ] })),
    articles: articles.map((article) => ({ ...article, tags: ["Shared", "Article"] })),
    posts: [
      { sourcePath: "test.adoc", slug: "test", comments: false, html: "", title: "A post", date: "2026-03-01", urlPath: "/posts/test", tags: ["Shared", "Post <&>"], excerpt: "" },
      { sourcePath: "future.adoc", slug: "future", comments: false, html: "", title: "Future", date: "2026-12-01", urlPath: "/posts/future", tags: ["Future only"], excerpt: "" },
      { sourcePath: "old.adoc", slug: "old", comments: false, html: "", title: "Old", date: "2025-03-01", urlPath: "/posts/old", tags: ["Old only"], excerpt: "" },
    ],
    interviews: [{ sourcePath: "test.yaml", id: "conversation", type: "podcast", title: "Conversation", date: "2026-04-01", url: "https://example.com/podcast", show: "A show", tags: ["Shared", "Article", "Interview", "Sixth"], links: [] }],
  };
  const entries = collectWrappedEntries(2026, sources, "2026-08-01");
  assert.deepEqual(collectWrappedTags(entries), [
    { tag: "Shared", count: 4 }, { tag: "Article", count: 2 }, { tag: "Interview", count: 1 },
    { tag: "Post <&>", count: 1 }, { tag: "Sixth", count: 1 }, { tag: "Talk", count: 1 },
  ]);
  const html = renderWrappedDocument(2026, sources, "2026-08-01");
  const gold = html.split('aria-label="Gold topic"')[1].split('</section>')[0];
  const silver = html.split('aria-label="Silver topic"')[1].split('</section>')[0];
  const bronze = html.split('aria-label="Bronze topics"')[1].split('</section>')[0];
  assert.match(gold, /#Shared/);
  assert.doesNotMatch(gold + silver + bronze, /Tie between|content items?|Distinct content items/);
  assert.match(silver, /#Article/);
  assert.match(bronze, /#Post &lt;&amp;&gt;/);
  const bronzeList = bronze.split('</ul>')[0];
  assert.equal((bronzeList.match(/class="wrapped-tag"/g) ?? []).length, 3);
  assert.match(bronzeList, /aria-label="More topics">…/);
  assert.doesNotMatch(bronzeList, /#Talk/);
  assert.doesNotMatch(gold.split('</ul>')[0], /More topics/);
  const topicId = gold.match(/commandfor="([^"]+)"/)![1];
  const topicDetails = gold.split(`id="${topicId}"`)[1];
  assert.equal((topicDetails.match(/<li>/g) ?? []).length, 4);
  assert.deepEqual([...topicDetails.matchAll(/2026-\d{2}-\d{2}/g)].map(([date]) => date), [
    "2026-07-01", "2026-04-01", "2026-03-01", "2026-02-01",
  ]);
  assert.doesNotMatch(topicDetails, /Future|Old event|2025-|2027-/);
  assert.doesNotMatch(gold + silver + bronze, /Future only|Old only|Distinct content items/);
  assert.doesNotMatch(renderWrappedDocument(2026, empty), /class="wrapped-tags/);
});

test("wrapped tag counts treat article series parts as a single source item", () => {
  const published = articles.map((article) => ({ ...article, tags: ["Series"], articles: article.articles.map((part) => ({
    ...part, publications: part.publications.map((publication) => ({ ...publication, upcoming: false })),
  })) }));
  const entries = collectWrappedEntries(2026, { ...empty, articles: published }, "2026-12-31");
  assert.equal(entries.length, 3);
  assert.deepEqual(collectWrappedTags(entries), [{ tag: "Series", count: 1 }]);
  const html = renderWrappedDocument(2026, { ...empty, articles: published }, "2026-12-31");
  assert.match(html, /aria-label="Gold topic"/);
  assert.doesNotMatch(html, /aria-label="Silver topics?"|aria-label="Bronze topics?"/);
});

test("article and blog post popovers list newest dates first", () => {
  const post = { sourcePath: "test", slug: "test", comments: false, html: "", urlPath: "/posts/test", tags: [], excerpt: "" };
  const html = renderWrappedDocument(2026, { ...empty, articles, posts: [
    { ...post, title: "Alphabetically first", date: "2026-01-01" },
    { ...post, urlPath: "/posts/newer", title: "Z comes last", date: "2026-08-01" },
  ] }, "2026-12-31");
  for (const [kind, dates] of [
    ["articles", ["2026-07-01", "2026-06-01"]],
    ["posts", ["2026-08-01", "2026-01-01"]],
  ] as const) {
    const details = html.split(`id="wrapped-2026-${kind}"`)[1].split('</div>')[0];
    assert.deepEqual([...details.matchAll(/2026-\d{2}-\d{2}/g)].map(([date]) => date), dates);
  }
});

test("wrapped conferences are ordered by their most recent appearance", () => {
  const appearance = talks[0].appearances[1];
  const sources = { ...empty, talks: [{ ...talks[0], appearances: [
    { ...appearance, conference: "Alpha conference", date: "2026-01-01" },
    { ...appearance, conference: "Zebra conference", date: "2026-04-01" },
    { ...appearance, conference: "Alpha conference", date: "2026-03-01" },
  ] }] };
  const html = renderWrappedDocument(2026, sources, "2026-12-31");
  const details = html.split('id="wrapped-2026-conferences"')[1].split('</div>')[0];
  assert.deepEqual([...details.matchAll(/<li>(.*?)<\/li>/g)].map(([, item]) => item), [
    "Zebra conference — 1×", "Alpha conference — 2×",
  ]);
});

test("long titles widen icon-only talk cells without making them taller", () => {
  const html = renderWrappedDocument(2026, { ...empty, talks: talks.map((talk) => ({ ...talk, title: "A longer talk title that should not cover the whole conference icon" })) }, "2026-12-31");
  assert.match(html, /class="bento-cell bento-cell-wide"><article class="wrapped-topic wrapped-topic-text"/);
});

test("article series show a page per part and link the title and range to the series", () => {
  const publishedSeries = articles.map((article) => ({ ...article, articles: article.articles.map((part) => ({ ...part, publications: part.publications.map((publication) => ({ ...publication, upcoming: false })) })) }));
  const html = renderWrappedDocument(2026, { ...empty, articles: publishedSeries }, "2026-12-31");
  const main = html.split('<main class="wrapped-page">')[1].split('</main>')[0];
  assert.equal((main.match(/class="wrapped-series"/g) ?? []).length, 1);
  assert.equal((main.match(/class="wrapped-series-page"/g) ?? []).length, 2);
  assert.match(main, /Example series <span class="wrapped-series-range">01–02<\/span>/);
  assert.doesNotMatch(main, /class="wrapped-kind-icon"/);
  assert.match(main, /class="wrapped-caption-context"> · Magazine · EN \/ DE<\/span>/);
  assert.match(main, /class="wrapped-title-link" href="\/articles\/#series"/);
});

test("wrapped includes posts and interviews without extra post icons", () => {
  const entries = collectWrappedEntries(2026, {
    ...empty,
    posts: [{ sourcePath: "test.adoc", slug: "test", comments: false, html: "", title: "A post", date: "2026-03-01", urlPath: "/posts/test", tags: [], excerpt: "Post excerpt" }],
    interviews: [{ sourcePath: "test.yaml", id: "conversation", type: "podcast", title: "A conversation", date: "2026-04-01", url: "https://example.com/podcast", show: "A show", tags: [], links: [] }],
  });
  assert.deepEqual(entries.map((entry) => entry.kind), ["interviews", "posts"]);
  const html = renderWrappedDocument(2026, { ...empty, posts: [{ sourcePath: "test", slug: "test", comments: false, html: "", title: "A post", date: "2026-03-01", urlPath: "/posts/test", tags: [], excerpt: "" }] });
  assert.match(html, /class="wrapped-title-link" href="\/posts\/test">A post<\/a>/);
  assert.match(html, /class="wrapped-post-icon" aria-hidden="true"><svg class="icon-blog"/);
});

test("2025 wrapped uses only its own year and is included in the route manifest", async () => {
  const [talks, articles, posts, interviews] = await Promise.all([
    loadTalks(), loadArticles(), loadAllPosts({ buildDate: "2026-12-31", warn: () => {} }), loadInterviews(),
  ]);
  const sources = { talks, articles, posts, interviews };
  const entries = collectWrappedEntries(2025, sources, "2026-12-31");
  assert.ok(entries.length > 0);
  assert.ok(entries.every((entry) => entry.date.startsWith("2025-")));
  for (const kind of ["talks", "articles", "posts", "interviews"]) {
    assert.ok(entries.some((entry) => entry.kind === kind), `Expected 2025 ${kind}`);
  }
  const html = renderWrappedDocument(2025, sources, "2026-12-31");
  assert.match(html, /<h1>2025<span>Wrapped<\/span><\/h1>/);
  assert.match(html, /rel="canonical" href="https:\/\/richargh.de\/wrapped\/2025\/"/);
  assert.ok(buildRouteManifest([], []).some((entry) => entry.urlPath === "/wrapped/2025/"));
});

test("2018–2024 wrapped routes render their own year and appear in the manifest", async () => {
  const [talks, articles, posts, interviews] = await Promise.all([
    loadTalks(), loadArticles(), loadAllPosts({ buildDate: "2026-12-31", warn: () => {} }), loadInterviews(),
  ]);
  const sources = { talks, articles, posts, interviews };
  const manifest = buildRouteManifest([], []);
  for (const year of wrappedYears.filter((year) => year < 2025)) {
    const { render } = await import(`../routes/wrapped/${year}/index.server.ts`);
    const html = await render();
    assert.match(html, new RegExp(`<h1>${year}<span>Wrapped</span></h1>`));
    assert.ok(html.includes(`rel="canonical" href="https://richargh.de/wrapped/${year}/"`));
    const entries = collectWrappedEntries(year, sources, "2026-12-31");
    assert.ok(entries.every((entry) => entry.date.startsWith(`${year}-`)));
    assert.ok(manifest.some((entry) => entry.urlPath === `/wrapped/${year}/` && entry.outputKey === `wrapped/${year}/index.html`));
    if (!entries.length) assert.match(html, /Nothing published yet/);
  }
});

test("multiple recording tiles show Also at only once per talk", async () => {
  const talk = (await loadTalks()).find((item) => item.id === "drp4lc")!;
  const recording = talk.appearances.find((item) => item.date.startsWith("2026-") && item.thumbnail && item.videoUrl)!;
  const html = renderWrappedDocument(2026, { ...empty, talks: [{ ...talk, appearances: [
    recording,
    { ...recording, id: "second-recording", conference: "Another conference" },
    ...talk.appearances.filter((item) => !item.thumbnail && !item.videoUrl),
  ] }] }, "2026-12-31");
  assert.equal((html.match(/data-talk-id="drp4lc"/g) ?? []).length, 2);
  assert.equal((html.match(/class="wrapped-also-at"/g) ?? []).length, 1);
  assert.equal((html.match(/<a class="thumbnail-play"/g) ?? []).length, 2);
  const alsoAt = html.split('class="wrapped-also-at"')[1].split("</article>")[0];
  assert.doesNotMatch(alsoAt, /Another conference|TechCamp Hamburg/);
  assert.match(alsoAt, /OOP/);
});

test("real 2026 collection renders every entry and is included in the route manifest", async () => {
  const [talks, articles, posts, interviews] = await Promise.all([
    loadTalks(), loadArticles(), loadAllPosts({ buildDate: "2026-12-31", warn: () => {} }), loadInterviews(),
  ]);
  const sources = { talks, articles, posts, interviews };
  const entries = collectWrappedEntries(2026, sources, "2026-12-31");
  const html = renderWrappedDocument(2026, sources, "2026-12-31");
  assert.ok(entries.length > 0);
  const talkIds = [...new Set(entries.filter((entry) => entry.kind === "talks").map((entry) => entry.talkId))];
  const expectedTalkCells = talkIds.reduce((count, id) => count + Math.max(1, entries.filter((entry) => entry.talkId === id && entry.thumbnail).length), 0);
  assert.equal((html.match(/data-kind="talks"/g) ?? []).length, expectedTalkCells);
  assert.equal((html.match(/class="wrapped-series"/g) ?? []).length, 1);
  assert.equal((html.match(/class="wrapped-series-page"/g) ?? []).length, 5);
  const main = html.split('<main class="wrapped-page">')[1].split('</main>')[0];
  assert.doesNotMatch(main, /success stories|data-kind="stories"/i);
  assert.equal((main.match(/article-kvj\.avif/g) ?? []).length, 1);
  assert.equal(entries.filter((entry) => entry.kind === "talks").length, talks.flatMap((talk) => talk.appearances).filter((item) => item.date.startsWith("2026-") && !item.upcoming && !item.upcomingSince).length);
  assert.equal(entries.filter((entry) => entry.kind === "posts").length, posts.filter((post) => post.date.startsWith("2026-")).length);
  assert.ok(buildRouteManifest([], []).some((entry) => entry.urlPath === "/wrapped/2026/"));
});
