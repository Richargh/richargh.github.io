import { isStandalonePage, type Page, type Post } from "./content.ts";
import {outputKeyForUrlPath} from "./output-compat.ts";
import { talkAppearanceUrl, type Talk } from "./talks.ts";

export interface RouteManifestEntry {
    urlPath: string;
    outputKey: string;
    kind: "home" | "post" | "page" | "index" | "resource" | "error";
    title?: string;
    updated?: string;
}

export function buildRouteManifest(posts: Post[], pages: Page[], talks: Talk[] = []): RouteManifestEntry[] {
    const entries: RouteManifestEntry[] = [
        {
            urlPath: "/",
            outputKey: outputKeyForUrlPath("/"),
            kind: "home" as const,
            title: "About"
        },
        {
            urlPath: "/posts/",
            outputKey: outputKeyForUrlPath("/posts/"),
            kind: "index" as const,
            title: "Blog",
            updated: newestDate(posts)
        },
        ...posts.map((post) => ({
            urlPath: post.urlPath,
            outputKey: outputKeyForUrlPath(post.urlPath),
            kind: "post" as const,
            title: post.title,
            updated: post.date
        })),
        ...pages.filter(isStandalonePage).map((page) => ({
            urlPath: page.urlPath,
            outputKey: outputKeyForUrlPath(page.urlPath),
            kind: "page" as const,
            title: page.title
        })),
        {
            urlPath: "/tags/",
            outputKey: outputKeyForUrlPath("/tags/"),
            kind: "index" as const,
            title: "By Tags",
            updated: newestDate(posts)
        },
        {
            urlPath: "/dates/",
            outputKey: outputKeyForUrlPath("/dates/"),
            kind: "index" as const,
            title: "By Date",
            updated: newestDate(posts)
        },
        {
            urlPath: "/schedule/",
            outputKey: outputKeyForUrlPath("/schedule/"),
            kind: "index" as const,
            title: "Schedule"
        },
        {
            urlPath: "/talks/",
            outputKey: outputKeyForUrlPath("/talks/"),
            kind: "index" as const,
            title: "Talks"
        },
        ...talks.flatMap((talk) => talk.appearances.map((appearance) => ({
            urlPath: talkAppearanceUrl(appearance),
            outputKey: outputKeyForUrlPath(talkAppearanceUrl(appearance)),
            kind: "page" as const,
            title: appearance.title
        }))),
        {
            urlPath: "/articles/",
            outputKey: outputKeyForUrlPath("/articles/"),
            kind: "index" as const,
            title: "Articles"
        },
        {
            urlPath: "/interviews/",
            outputKey: outputKeyForUrlPath("/interviews/"),
            kind: "index" as const,
            title: "Interviews"
        },
        {
            urlPath: "/modern-web-features/",
            outputKey: outputKeyForUrlPath("/modern-web-features/"),
            kind: "page" as const,
            title: "Made with modern web features"
        },
        {
            urlPath: "/success-stories/",
            outputKey: outputKeyForUrlPath("/success-stories/"),
            kind: "page" as const,
            title: "Success stories"
        },
        {
            urlPath: "/wrapped/2025/",
            outputKey: outputKeyForUrlPath("/wrapped/2025/"),
            kind: "page" as const,
            title: "2025 Wrapped"
        },
        {
            urlPath: "/wrapped/2026/",
            outputKey: outputKeyForUrlPath("/wrapped/2026/"),
            kind: "page" as const,
            title: "2026 Wrapped"
        },
        {
            urlPath: "/styles/",
            outputKey: outputKeyForUrlPath("/styles/"),
            kind: "page" as const,
            title: "Styles"
        },
        {
            urlPath: "/feed.xml",
            outputKey: outputKeyForUrlPath("/feed.xml"),
            kind: "resource" as const,
            title: "Atom Feed",
            updated: newestDate(posts)
        },
        {
            urlPath: "/sitemap.xml",
            outputKey: outputKeyForUrlPath("/sitemap.xml"),
            kind: "resource" as const,
            title: "Sitemap",
            updated: newestDate(posts)
        },
        {
            urlPath: "/robots.txt",
            outputKey: outputKeyForUrlPath("/robots.txt"),
            kind: "resource" as const,
            title: "Robots"
        },
        {
            urlPath: "/404.html",
            outputKey: outputKeyForUrlPath("/404.html"),
            kind: "error" as const,
            title: "404"
        },
    ];

    assertUnique(entries, (entry) => entry.urlPath, "duplicate route URL");
    assertUnique(entries, (entry) => entry.urlPath.toLocaleLowerCase("en-US"), "case-folded duplicate route URL");
    assertUnique(entries, (entry) => entry.outputKey, "duplicate route output path");
    assertUnique(entries, (entry) => entry.outputKey.toLocaleLowerCase("en-US"), "case-folded duplicate route output path");
    return entries;
}

export function sitemapRoutes(entries: RouteManifestEntry[]): RouteManifestEntry[] {
    return entries.filter((entry) => entry.kind === "home" || entry.kind === "post" || entry.kind === "page" || entry.kind === "index");
}

function newestDate(posts: Post[]): string | undefined {
    return posts[0]?.date;
}

function assertUnique<T>(items: T[], keyFor: (item: T) => string, label: string): void {
    const seen = new Map<string, T>();
    for (const item of items) {
        const key = keyFor(item);
        const previous = seen.get(key);
        if (previous) throw new Error(`${label}: ${key}`);
        seen.set(key, item);
    }
}
