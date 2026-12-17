import { person } from "./identity.ts";

export const site = {
  title: person.name,
  homepageTitle: `${person.name} — Software Archeologist & Coding Architect`,
  name: person.name,
  tagLine: person.description,
  url: person.url.replace(/\/$/, ""),
  profilePic: new URL(person.image).pathname,
  favicon: "/assets/img/favicon.ico",
  feedUrl: "/feed.xml",
  noObligationCoffeeUrl: "https://bookings.cloud.microsoft/bookwithme/user/a517f5573623407f884f655d3eeebc8d@maibornwolff.de?anonymous&ismsaljsauthenabled&ep=plink",
} as const;

export function absoluteUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  return `${site.url}${path.startsWith("/") ? path : `/${path}`}`;
}
