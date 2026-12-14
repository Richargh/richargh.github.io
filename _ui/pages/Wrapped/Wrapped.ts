import { escapeHtml } from "../../../lib/html.ts";
import { collectWrappedEntries, collectWrappedItems, collectWrappedTags, wrappedYears, type WrappedEntry, type WrappedKind, type WrappedSources } from "../../../lib/wrapped.ts";
import { renderAssetImage } from "../../blocks/AssetImage/AssetImage.ts";
import { renderBento } from "../../blocks/Bento/Bento.ts";
import { renderStatsPopover } from "../../blocks/CollectionStats/CollectionStats.ts";
import { blogIcon } from "../../blocks/Header/Header.ts";
import { renderThumbnail } from "../../blocks/Thumbnail/Thumbnail.ts";
import { renderLayout } from "../../layouts/SiteLayout/SiteLayout.ts";

const labels: Record<WrappedKind, string> = {
  talks: "talks held", articles: "articles published", posts: "blog posts", interviews: "interviews",
};

export function renderWrappedDocument(year: number, sources: WrappedSources, asOf?: string): string {
  const entries = collectWrappedEntries(year, sources, asOf);
  const tags = collectWrappedTags(entries);
  const groups = new Map<string, WrappedEntry[]>();
  for (const entry of entries) {
    const key = `${entry.kind}:${entry.talkId ?? entry.articleId ?? entry.href}`;
    groups.set(key, [...(groups.get(key) ?? []), entry]);
  }
  const sortedGroups = [...groups.values()].toSorted((a, b) => priority(b) - priority(a)
    || newestDate(b).localeCompare(newestDate(a)));
  const cells = sortedGroups.flatMap((group) => {
    const entry = group[0];
    if (entry.talkId) {
      const talk = sources.talks.find((item) => item.id === entry.talkId)!;
      return renderTalkCells(talk.title, group);
    }
    if (entry.articleId) {
      const article = sources.articles.find((item) => item.id === entry.articleId)!;
      const parts = [...new Map(group.map((item) => [JSON.stringify([item.part, item.subtitle]), item])).values()]
        .sort((a, b) => (a.part ?? "").localeCompare(b.part ?? "", undefined, { numeric: true }));
      return [{ html: parts.length > 1 ? renderSeries(article.title, article.thumbnail, parts, publicationContext(group), article.id) : renderEntry({ ...entry, context: publicationContext(group) }), prominent: Boolean(article.thumbnail) || parts.length > 1 }];
    }
    return [{ html: renderEntry(entry), prominent: priority(group) > 0 }];
  });
  const counts = (Object.keys(labels) as WrappedKind[]).map((kind) => {
    const counted = entries.filter((entry) => entry.kind === kind);
    return { id: kind, label: labels[kind], count: counted.length,
      entries: counted.toSorted((a, b) => kind === "talks" || kind === "articles" || kind === "posts"
        ? b.date.localeCompare(a.date) || a.title.localeCompare(b.title)
        : a.title.localeCompare(b.title) || a.date.localeCompare(b.date))
        .map((entry) => `${entry.title} — ${entry.context}, ${entry.date}`) };
  }).filter(({ count }) => count > 0);
  const talks = entries.filter((entry) => entry.kind === "talks");
  const reach = [
    groupedStat("conferences", talks.filter((entry) => !entry.meetup)
      .toSorted((a, b) => b.date.localeCompare(a.date)).map((entry) => entry.conference), true),
    groupedStat("cities", talks.map((entry) => entry.city)),
  ].filter(({ count }) => count > 0);
  return renderLayout({
    title: `${year} Wrapped`, urlPath: `/wrapped/${year}/`,
    description: `Richard Groß's ${year} in talks, articles, blog posts, and interviews.`,
    showBackToHome: true,
    content: `<main class="wrapped-page">
      <nav class="wrapped-years" aria-label="Wrapped years">
        <ol>${wrappedYears.map((item) => `<li><a href="/wrapped/${item}/"${item === year ? ' aria-current="page"' : ""}>${item}</a></li>`).join("")}</ol>
      </nav>
      ${renderBento({ cells: [
        { html: `<div class="wrapped-year"><h1>${year}<span>Wrapped</span></h1><p>Richard Groß</p></div>` },
        ...(counts.length ? [{ html: renderStats(counts, "The year in numbers", year) }] : []),
        ...renderTagMedals(tags, entries, year),
        ...cells.filter((cell) => cell.prominent),
        ...(reach.length ? [{ html: renderStats(reach, "On the road", year) }] : []),
        ...cells.filter((cell) => !cell.prominent),
      ] })}
      ${entries.length ? "" : '<p class="wrapped-empty">Nothing published yet. Check back for talks, articles, and more.</p>'}
    </main>`,
  });
}

function priority(entries: WrappedEntry[]): number {
  return entries.some((entry) => entry.videoUrl) ? 2 : entries.some((entry) => entry.thumbnail) ? 1 : 0;
}

function newestDate(entries: WrappedEntry[]): string {
  return entries.map((entry) => entry.date).sort().at(-1)!;
}

interface WrappedStat {
  id: string;
  label: string;
  count: number;
  entries: string[];
}

function groupedStat(label: string, values: (string | undefined)[], preserveOrder = false): WrappedStat {
  const counts = new Map<string, number>();
  for (const value of values) {
    if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return { id: label, label, count: counts.size,
    entries: (preserveOrder ? [...counts] : [...counts].toSorted((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])))
      .map(([name, count]) => `${name} — ${count}×`) };
}

function renderStats(stats: WrappedStat[], label: string, year: number): string {
  const popoverId = (stat: WrappedStat) => `wrapped-${year}-${stat.id}`;
  return `<div class="wrapped-stats" role="group" aria-label="${label}"><dl>${stats.map((stat) => `<div><dt>${stat.label}</dt><dd><button class="wrapped-stat" type="button" command="toggle-popover" commandfor="${popoverId(stat)}" aria-label="Show counted ${stat.label}">${stat.count}</button></dd></div>`).join("")}</dl>
    ${stats.map((stat) => renderStatsPopover(popoverId(stat), { ...stat, value: stat.count })).join("")}
  </div>`;
}

function renderTagMedals(tags: { tag: string; count: number }[], entries: WrappedEntry[], year: number): { html: string }[] {
  const items = collectWrappedItems(entries);
  const popoverId = (tag: string) => `wrapped-${year}-topic-${tags.findIndex((item) => item.tag === tag)}`;
  const counts = [...new Set(tags.map(({ count }) => count))].slice(0, 3);
  const medals = [
    { name: "Gold", icon: "🥇" }, { name: "Silver", icon: "🥈" }, { name: "Bronze", icon: "🥉" },
  ];
  return counts.map((count, index) => {
    const medal = medals[index];
    const winners = tags.filter((tag) => tag.count === count);
    const visibleWinners = winners.slice(0, 3);
    const label = `${medal.name} topic${winners.length > 1 ? "s" : ""}`;
    return { html: `<section class="wrapped-tags wrapped-tags-${medal.name.toLowerCase()}" aria-label="${label}">
      <h2><span aria-hidden="true">${medal.icon}</span> ${label}</h2>
      <ul class="wrapped-tag-list">${visibleWinners.map(({ tag }) => `<li><button class="wrapped-tag" type="button" command="toggle-popover" commandfor="${popoverId(tag)}" aria-label="Show content tagged #${escapeHtml(tag)}">#${escapeHtml(tag)}</button></li>`).join("")}${winners.length > 3 ? '<li class="wrapped-tags-more" aria-label="More topics">…</li>' : ""}</ul>
      ${visibleWinners.map(({ tag, count }) => renderStatsPopover(popoverId(tag), {
        value: count, label: `items tagged #${tag}`,
        entries: items.filter((entry) => entry.tags.includes(tag)).map((entry) => `${entry.title} — ${entry.context}, ${entry.date}`),
      })).join("")}
    </section>` };
  });
}

function renderTalkCells(title: string, entries: WrappedEntry[]): { html: string; prominent: boolean; wide?: boolean }[] {
  const thumbnails = entries.filter((entry) => entry.thumbnail);
  const attributes = `data-kind="talks" data-talk-id="${escapeHtml(entries[0].talkId!)}"`;
  if (thumbnails.length) return thumbnails.map((entry, index) => {
    const others = [...new Map(entries.filter((other) => !other.thumbnail && !thumbnails.some((thumbnail) => thumbnail.conference === other.conference)).map((other) => [other.conference, other])).values()];
    return {
      prominent: true,
      html: `<article class="wrapped-topic" ${attributes}>
        <div class="wrapped-topic-recording">${renderThumbnail({ src: entry.thumbnail, href: entry.videoUrl, label: `Watch ${title} — ${entry.context}`, playable: Boolean(entry.videoUrl), playButtonOnly: true })}
          <div class="wrapped-tile-caption"><h2>${renderTitleLink(escapeHtml(title), `/talks/#${entry.talkId}`)}<span class="wrapped-caption-context"> · ${escapeHtml(entry.conference ?? entry.context)}</span></h2></div>
        </div>
        ${index === 0 && others.length ? `<div class="wrapped-also-at"><span>Also at</span><div class="wrapped-conference-icons">${others.map((other) => renderConference(other, true)).join("")}</div></div>` : ""}
      </article>`,
    };
  });
  const conferences = [...new Map(entries.map((entry) => [entry.conference, entry])).values()];
  return [{ prominent: false, wide: title.length > 50, html: `<article class="wrapped-topic wrapped-topic-text" ${attributes}>
    <div class="wrapped-conferences">${conferences.map((entry) => `<div class="wrapped-conference-row">${renderConference(entry, true)}${entry.videoUrl ? renderThumbnail({ href: entry.videoUrl, label: `Watch ${title} — ${entry.context}`, playable: true, playButtonOnly: true }) : ""}</div>`).join("")}</div>
    <div class="wrapped-tile-caption"><h2>${renderTitleLink(escapeHtml(title), `/talks/#${entries[0].talkId}`)}<span class="wrapped-caption-context"> · ${escapeHtml(conferences.map((entry) => entry.conference ?? entry.context).join(" / "))}</span></h2></div>
  </article>` }];
}

function renderConference(entry: WrappedEntry, iconOnly = false): string {
  const name = entry.conference ?? entry.context;
  return `<span class="wrapped-conference${iconOnly ? " wrapped-conference-icon" : ""}" title="${escapeHtml(name)}">
    ${entry.logoUrl ? renderAssetImage({ src: entry.logoUrl, alt: iconOnly ? name : "", className: "wrapped-conference-logo", lazy: true }) : ""}
    ${!iconOnly || !entry.logoUrl ? `<span>${escapeHtml(name)}</span>` : ""}
  </span>`;
}

function publicationContext(publications: WrappedEntry[]): string {
  const publishers = [...new Set(publications.map((entry) => {
    const suffix = entry.language ? ` · ${entry.language.toUpperCase()}` : "";
    return suffix && entry.context.endsWith(suffix) ? entry.context.slice(0, -suffix.length) : entry.context;
  }))];
  const languages = [...new Set(publications.flatMap((entry) => entry.language ? [entry.language.toUpperCase()] : []))]
    .sort((a, b) => a === b ? 0 : a === "EN" ? -1 : b === "EN" ? 1 : a.localeCompare(b));
  return [...publishers, ...(languages.length ? [languages.join(" / ")] : [])].join(" · ");
}

function renderSeries(title: string, thumbnail: string | undefined, parts: WrappedEntry[], context: string, articleId: string): string {
  const first = (parts[0].part?.split("/")[0] ?? "1").padStart(2, "0");
  const last = (parts.at(-1)!.part?.split("/")[0] ?? String(parts.length)).padStart(2, "0");
  return `<article class="wrapped-series" data-kind="articles">
    <div class="wrapped-series-stack" style="--page-count: ${parts.length};" role="group" aria-label="${escapeHtml(`${title}, ${parts.length}-part series: ${parts.map((part) => part.subtitle ?? part.title).join(", ")}`)}">
      ${parts.map((part, index) => `<div class="wrapped-series-page" style="--page-index: ${index};"${index === 0 ? "" : ' aria-hidden="true"'}>${index === 0 ? `${thumbnail ? renderAssetImage({ src: thumbnail, alt: "", className: "wrapped-series-image", lazy: true }) : ""}<div class="wrapped-tile-caption"><h2>${renderTitleLink(`${escapeHtml(title)} <span class="wrapped-series-range">${first}–${last}</span>`, `/articles/#${articleId}`)}<span class="wrapped-caption-context"> · ${escapeHtml(context)}</span></h2></div>` : ""}</div>`).join("")}
    </div>
  </article>`;
}

function renderTitleLink(titleHtml: string, href: string): string {
  return `<a class="wrapped-title-link" href="${escapeHtml(href)}">${titleHtml}</a>`;
}

function renderEntry(entry: WrappedEntry): string {
  const href = entry.kind === "articles" ? `/articles/#${entry.articleId}`
    : entry.kind === "interviews" ? `/interviews/#${entry.interviewId}` : entry.href;
  const title = renderTitleLink(escapeHtml(entry.title), href);
  const thumbnail = entry.videoUrl || entry.thumbnail ? renderThumbnail({ src: entry.thumbnail, href: entry.videoUrl,
    label: `Watch ${entry.title} — ${entry.context}`, playable: Boolean(entry.videoUrl), playButtonOnly: true }) : "";
  return `<article class="wrapped-tile${thumbnail ? " wrapped-tile-media" : " wrapped-tile-text"}" data-kind="${entry.kind}">
    ${thumbnail || (entry.kind === "posts" ? `<div class="wrapped-post-icon" aria-hidden="true">${blogIcon()}</div>` : "")}<div class="wrapped-tile-caption"><h2>${title}<span class="wrapped-caption-context"> · ${escapeHtml(entry.context)}</span></h2></div>
  </article>`;
}
