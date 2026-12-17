import { absoluteUrl } from "./config.ts";
import type { Post } from "./content.ts";
import { person } from "./identity.ts";

export function blogPostingStructuredData(post: Post): object {
  const url = absoluteUrl(post.urlPath);
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": `${url}#article`,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    headline: post.title,
    description: post.excerpt,
    datePublished: post.date,
    author: { "@type": "Person", "@id": person["@id"], name: person.name, url: person.url },
    ...(post.tags.length ? { keywords: post.tags } : {}),
  };
}

export function renderStructuredData(data: object): string {
  // JSON is raw script text, not HTML-escaped. Escape '<' so untrusted post
  // metadata cannot terminate the script element with a closing script tag.
  const json = JSON.stringify(data).replaceAll("<", "\\u003c");
  return `<script type="application/ld+json">${json}</script>`;
}
