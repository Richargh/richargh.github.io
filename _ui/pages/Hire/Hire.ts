import { renderCalloutLink } from "../../blocks/CalloutLink/CalloutLink.ts";
import { renderLookingBack } from "../../blocks/LookingBack/LookingBack.ts";
import { renderLayout } from "../../layouts/SiteLayout/SiteLayout.ts";
import { site } from "../../../lib/config.ts";
import type { Page } from "../../../lib/content.ts";
import { escapeHtml, unsafeAsciiDocHtml } from "../../../lib/html.ts";

export function renderHirePageDocument(page: Page): string {
  const contentHtml = unsafeAsciiDocHtml(page.html)
    .replace(
      "book a slot",
      `<a href="${escapeHtml(site.noObligationCoffeeUrl)}">book a slot</a>`,
    );

  return renderLayout({
    title: page.title,
    urlPath: page.urlPath,
    description: page.excerpt,
    type: "website",
    image: { url: site.profilePic, alt: site.name },
    showBackToHome: true,
    content: `<main>
                <article class="hire-page" data-source="${escapeHtml(page.sourcePath)}">
                  <h1>${escapeHtml(page.title)}</h1>
                  <div class="content">
                    ${contentHtml}
                    ${renderTrackRecordLinks()}
                  </div>
                </article>
            </main>`,
  });
}

function renderTrackRecordLinks(): string {
  return `<section class="hire-track-record" aria-labelledby="hire-track-record-title">
<h2 id="hire-track-record-title">Track record</h2>
<p>Browse examples and public material from past architecture, modernisation and delivery work.</p>
<div class="hire-track-record-actions">
${renderCalloutLink({ href: "/success-stories/", label: "Read customer success stories", utilities: ["button-compact", "button-muted"] })}
${renderCalloutLink({ href: "/talks/", label: "Watch talks", utilities: ["button-compact", "button-muted"] })}
${renderCalloutLink({ href: "/articles/", label: "Read articles", utilities: ["button-compact", "button-muted"] })}
${renderCalloutLink({ href: "/interviews/", label: "Hear interviews", utilities: ["button-compact", "button-muted"] })}
</div>
${renderLookingBack()}
</section>`;
}
