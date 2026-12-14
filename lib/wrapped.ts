import { articlePartAnchor, type Article } from "./articles.ts";
import type { Post } from "./content.ts";
import type { InterviewAppearance } from "./interviews.ts";
import { talkAppearanceUrl, type Talk } from "./talks.ts";

export const wrappedYears = [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026] as const;

export interface WrappedSources {
  talks: Talk[];
  articles: Article[];
  posts: Post[];
  interviews: InterviewAppearance[];
}

export type WrappedKind = "talks" | "articles" | "posts" | "interviews";

export interface WrappedEntry {
  kind: WrappedKind;
  title: string;
  tags: string[];
  date: string;
  href: string;
  context: string;
  thumbnail?: string;
  logoUrl?: string;
  videoUrl?: string;
  conference?: string;
  meetup?: boolean;
  city?: string;
  talkId?: string;
  interviewId?: string;
  articleId?: string;
  part?: string;
  subtitle?: string;
  language?: string;
  upcoming: boolean;
}

/** One entry per source item, using its latest appearance, series part, or edition. */
export function collectWrappedItems(entries: WrappedEntry[]): WrappedEntry[] {
  return [...new Map(entries.toSorted((a, b) => a.date.localeCompare(b.date)).map((entry) => [
    JSON.stringify([entry.kind, entry.talkId ?? entry.articleId ?? entry.interviewId ?? entry.href]), entry,
  ])).values()].toSorted((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
}

/** Count each source item once, regardless of appearances, series parts, or language editions. */
export function collectWrappedTags(entries: WrappedEntry[]): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const entry of collectWrappedItems(entries)) {
    for (const tag of new Set(entry.tags)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts].map(([tag, count]) => ({ tag, count }))
    .toSorted((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export function collectWrappedEntries(year: number, sources: WrappedSources, asOf = new Date().toISOString().slice(0, 10)): WrappedEntry[] {
  const entries: WrappedEntry[] = [];
  const inYear = (date: string) => date.slice(0, 4) === String(year);
  for (const talk of sources.talks) {
    for (const appearance of talk.appearances.filter((item) => inYear(item.date))) {
      entries.push({
        kind: "talks", talkId: talk.id, title: appearance.title, tags: talk.tags, date: appearance.date,
        href: talkAppearanceUrl(appearance), context: [appearance.conference, appearance.city].filter(Boolean).join(" · "),
        thumbnail: appearance.thumbnail, logoUrl: appearance.logoUrl, videoUrl: appearance.videoUrl,
        conference: appearance.conference, meetup: appearance.meetup, city: appearance.city,
        upcoming: appearance.upcoming === true || appearance.upcomingSince !== undefined,
      });
    }
  }
  for (const article of sources.articles) {
    for (const part of article.articles) {
      for (const publication of part.publications.filter((item) => inYear(item.date))) {
        entries.push({
          articleId: article.id, part: part.part, subtitle: part.subtitle, language: publication.language,
          kind: "articles", title: [article.title, part.part ? `Part ${part.part}` : undefined, part.subtitle].filter(Boolean).join(" — "),
          tags: article.tags, date: publication.date, href: publication.url ?? `/articles/#${articlePartAnchor(part)}`,
          context: [publication.publisher, publication.issue, publication.language?.toUpperCase()].filter(Boolean).join(" · "),
          thumbnail: article.thumbnail, upcoming: publication.upcoming === true || part.upcoming === true,
        });
      }
    }
  }
  for (const post of sources.posts.filter((item) => inYear(item.date))) {
    entries.push({ kind: "posts", title: post.title, tags: post.tags, date: post.date, href: post.urlPath, context: "Blog post", upcoming: false });
  }
  for (const interview of sources.interviews.filter((item) => inYear(item.date))) {
    entries.push({ kind: "interviews", interviewId: interview.id, title: interview.title, tags: interview.tags, date: interview.date, href: interview.url,
      context: interview.show, thumbnail: interview.thumbnail, upcoming: false,
      videoUrl: interview.links.find((link) => link.label.toLowerCase() === "video")?.url
        ?? (interview.type === "video" || interview.type === "stream" ? interview.url : undefined),
    });
  }
  return entries.filter((entry) => !entry.upcoming && entry.date <= asOf)
    .toSorted((a, b) => Number(Boolean(b.videoUrl)) - Number(Boolean(a.videoUrl))
      || b.date.localeCompare(a.date) || a.title.localeCompare(b.title) || a.context.localeCompare(b.context));
}
