import { renderPostMeta } from "../../blocks/ContentMeta/ContentMeta.ts";
import { renderLayout } from "../../layouts/SiteLayout/SiteLayout.ts";
import type { Post } from "../../../lib/content.ts";
import { escapeHtml, unsafeAsciiDocHtml } from "../../../lib/html.ts";
import { blogPostingStructuredData } from "../../../lib/structured-data.ts";

export function renderPostDocument(post: Post): string {
  return renderLayout({
    title: post.title,
    urlPath: post.urlPath,
    description: post.excerpt,
    type: "article",
    structuredData: blogPostingStructuredData(post),
    showBackToHome: true,
    content: `<main>
                <article data-source="${escapeHtml(post.sourcePath)}">
                  <h1>${escapeHtml(post.title)}</h1>
                  ${renderPostMeta(post)}
                  <div class="content">
                    ${unsafeAsciiDocHtml(post.html)}
                  </div>
                </article>
            </main>`,
  });
}
