import { site } from "./config.ts";

// Keep the full content title in headings and structured data. Only metadata
// needs to fit the project's 70-character HTML-validation budget.
export function pageTitle(title: string | undefined, urlPath: string): string {
  if (urlPath === "/") return site.homepageTitle;
  if (!title || title === site.title) return site.title;

  const suffix = ` — ${site.title}`;
  const budget = 70 - suffix.length;
  if (title.length <= budget) return `${title}${suffix}`;

  // Do not split a Unicode code point; prefer ending at a word boundary.
  let shortened = "";
  for (const character of title) {
    if (shortened.length + character.length > budget - 1) break;
    shortened += character;
  }
  const boundary = shortened.lastIndexOf(" ");
  if (boundary > 0) shortened = shortened.slice(0, boundary);
  return `${shortened.trimEnd()}…${suffix}`;
}
