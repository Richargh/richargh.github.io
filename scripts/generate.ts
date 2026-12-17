import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { renderPageDocument } from "../routes/pages/[slug].server.ts";
import { renderPostDocument } from "../routes/posts/AI-Waste.server.ts";
import { render as render404 } from "../routes/404.html.server.ts";
import { render as renderFeed } from "../routes/feed.xml.server.ts";
import { render as renderRobots } from "../routes/robots.txt.server.ts";
import { render as renderSitemap } from "../routes/sitemap.xml.server.ts";
import { isStandalonePage, loadAllPages, loadAllPosts } from "../lib/content.ts";
import { render as renderIndex } from "../routes/index.server.ts";
import { render as renderBlog } from "../routes/posts/index.server.ts";
import { render as renderDatesIndex } from "../routes/dates/index.server.ts";
import { render as renderTagsIndex } from "../routes/tags/index.server.ts";
import { render as renderSchedule } from "../routes/schedule/index.server.ts";
import { render as renderTalks } from "../routes/talks/index.server.ts";
import { renderTalkDocument } from "../_ui/pages/Talk/Talk.ts";
import { loadTalks, talkAppearanceUrl } from "../lib/talks.ts";
import { loadRelatedGroups } from "../lib/cross-links.ts";
import { render as renderArticles } from "../routes/articles/index.server.ts";
import { render as renderInterviews } from "../routes/interviews/index.server.ts";
import { render as renderModernWebFeatures } from "../routes/modern-web-features/index.server.ts";
import { render as renderSuccessStories } from "../routes/success-stories/index.server.ts";
import { render as renderStyles } from "../routes/styles/index.server.ts";
import { wrappedYears } from "../lib/wrapped.ts";
import { render as renderWrapped } from "../routes/wrapped/index.server.ts";
import { renderAutocompleteText, renderSearchJson } from "../lib/search.ts";
import { outputPathForUrlPath } from "../lib/output-compat.ts";
import { assertGeneratedLinksResolve } from "../lib/generated-link-check.ts";
import { writeCssBundle } from "./build-css.ts";
import { copyElementModules } from "./copy-elements.ts";

const outputDir = "generated";

await rm(outputDir, { recursive: true, force: true });
await mkdir(join(outputDir, "posts"), { recursive: true });
await cp("assets", join(outputDir, "assets"), { recursive: true, force: true });
await copyElementModules(join(outputDir, "assets", "elements"));
await mkdir(join(outputDir, "assets", "css"), { recursive: true });
await writeCssBundle(join(outputDir, "assets", "css", "style.css"));
await cp("node_modules/microlighter/dist", join(outputDir, "assets", "vendor", "microlighter"), { recursive: true, force: true });
await writeFile(join(outputDir, "index.html"), `${await renderIndex()}\n`, "utf8");
await writeFile(join(outputDir, "posts", "index.html"), `${await renderBlog()}\n`, "utf8");
await mkdir(join(outputDir, "tags"), { recursive: true });
await writeFile(join(outputDir, "tags", "index.html"), `${await renderTagsIndex()}\n`, "utf8");
await mkdir(join(outputDir, "dates"), { recursive: true });
await writeFile(join(outputDir, "dates", "index.html"), `${await renderDatesIndex()}\n`, "utf8");
await mkdir(join(outputDir, "schedule"), { recursive: true });
await writeFile(join(outputDir, "schedule", "index.html"), `${await renderSchedule()}\n`, "utf8");

const posts = await loadAllPosts({ buildDate: process.env.MASTRO_BUILD_DATE });
const pages = (await loadAllPages()).filter(isStandalonePage);
await writeFile(join(outputDir, "search.json"), await renderSearchJson(posts), "utf8");
await writeFile(join(outputDir, "autocomplete.txt"), renderAutocompleteText(posts), "utf8");
await writeFile(join(outputDir, "feed.xml"), await renderFeed(), "utf8");
await writeFile(join(outputDir, "sitemap.xml"), await renderSitemap(), "utf8");
await writeFile(join(outputDir, "robots.txt"), renderRobots(), "utf8");
await writeFile(join(outputDir, "404.html"), `${render404()}\n`, "utf8");
await writeFile(join(outputDir, "CNAME"), await readFile(join("routes", "CNAME"), "utf8"), "utf8");
await cp("_data/person.jsonld", join(outputDir, "person.jsonld"));
for (const post of posts) {
  const outputPath = outputPathForUrlPath(post.urlPath);
  await mkdir(join(outputDir, ...outputPath.slice(0, -1)), { recursive: true });
  await writeFile(join(outputDir, ...outputPath), `${renderPostDocument(post)}\n`, "utf8");
}
for (const page of pages) {
  const outputPath = outputPathForUrlPath(page.urlPath);
  await mkdir(join(outputDir, ...outputPath.slice(0, -1)), { recursive: true });
  await writeFile(join(outputDir, ...outputPath), `${renderPageDocument(page)}\n`, "utf8");
}
const [talks, relatedGroups] = await Promise.all([loadTalks(), loadRelatedGroups()]);
for (const talk of talks) {
  for (const appearance of talk.appearances) {
    const outputPath = outputPathForUrlPath(talkAppearanceUrl(appearance));
    await mkdir(join(outputDir, ...outputPath.slice(0, -1)), { recursive: true });
    await writeFile(join(outputDir, ...outputPath), `${renderTalkDocument(talk, appearance, relatedGroups)}\n`, "utf8");
  }
}
await mkdir(join(outputDir, "talks"), { recursive: true });
await writeFile(join(outputDir, "talks", "index.html"), `${await renderTalks()}\n`, "utf8");
await mkdir(join(outputDir, "articles"), { recursive: true });
await writeFile(join(outputDir, "articles", "index.html"), `${await renderArticles()}\n`, "utf8");
await mkdir(join(outputDir, "interviews"), { recursive: true });
await writeFile(join(outputDir, "interviews", "index.html"), `${await renderInterviews()}\n`, "utf8");
await mkdir(join(outputDir, "modern-web-features"), { recursive: true });
await writeFile(join(outputDir, "modern-web-features", "index.html"), `${renderModernWebFeatures()}\n`, "utf8");
await mkdir(join(outputDir, "success-stories"), { recursive: true });
await writeFile(join(outputDir, "success-stories", "index.html"), `${await renderSuccessStories()}\n`, "utf8");
await mkdir(join(outputDir, "styles"), { recursive: true });
await writeFile(join(outputDir, "styles", "index.html"), `${renderStyles()}\n`, "utf8");

await mkdir(join(outputDir, "wrapped"), { recursive: true });
await writeFile(join(outputDir, "wrapped", "index.html"), `${await renderWrapped()}\n`, "utf8");
for (const year of wrappedYears) {
  const { render } = await import(`../routes/wrapped/${year}/index.server.ts`);
  await mkdir(join(outputDir, "wrapped", String(year)), { recursive: true });
  await writeFile(join(outputDir, "wrapped", String(year), "index.html"), `${await render()}\n`, "utf8");
}

await assertGeneratedLinksResolve(outputDir);

console.log(`Generated ${join(outputDir, "index.html")}`);
console.log(`Generated ${join(outputDir, "posts", "index.html")}`);
console.log(`Generated ${posts.length} posts in ${join(outputDir, "posts")}`);
console.log(`Generated ${pages.length} pages`);
console.log(`Generated generated talks page from _data/talks.yaml`);
console.log(`Generated generated articles page from _data/articles.yaml`);
console.log(`Generated generated interviews page from _data/interviews.yaml`);
console.log(`Generated generated modern web features page from _data/modern-web-features.yaml`);
console.log(`Generated generated success stories page from _data/success-stories.yaml`);
console.log(`Generated ${join(outputDir, "styles", "index.html")}`);
console.log(`Generated ${join(outputDir, "tags", "index.html")}`);
console.log(`Generated ${join(outputDir, "dates", "index.html")}`);
console.log(`Generated ${join(outputDir, "schedule", "index.html")}`);
console.log(`Generated ${join(outputDir, "search.json")}`);
console.log(`Generated ${join(outputDir, "autocomplete.txt")}`);
console.log(`Generated ${join(outputDir, "feed.xml")}`);
console.log(`Generated ${join(outputDir, "sitemap.xml")}`);
console.log(`Generated ${join(outputDir, "robots.txt")}`);
console.log(`Generated ${join(outputDir, "404.html")}`);
console.log(`Generated ${join(outputDir, "CNAME")}`);
console.log(`Generated ${join(outputDir, "assets")}`);

