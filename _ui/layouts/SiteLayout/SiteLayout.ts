import { renderFooter } from "../../blocks/Footer/Footer.ts";
import { renderHeader } from "../../blocks/Header/Header.ts";
import { renderScrollToTop } from "../../blocks/ScrollToTop/ScrollToTop.ts";
import { absoluteUrl, site } from "../../../lib/config.ts";
import { escapeHtml } from "../../../lib/html.ts";
import { renderJavaScriptImportMap } from "../../../lib/javascript-import-map.ts";
import { renderStructuredData } from "../../../lib/structured-data.ts";
import { pageTitle as formatPageTitle } from "../../../lib/page-title.ts";

export interface LayoutOptions {
  title?: string;
  urlPath: string;
  description?: string;
  type?: "website" | "article";
  structuredData?: object;
  image?: { url: string; alt: string };
  showBackToHome?: boolean;
  backLink?: { href: string; label: string };
  headerToolsHtml?: string;
  sideNavigation?: string;
  content: string;
}

export function renderLayout(options: LayoutOptions): string {
  const pageTitle = formatPageTitle(options.title, options.urlPath);
  const description = options.description ?? site.tagLine;
  const canonical = absoluteUrl(options.urlPath);

  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta content="width=device-width, initial-scale=1" name="viewport" />
    <meta charset="utf-8">
    <link href="/assets/css/style.css" rel="stylesheet" fetchpriority="high" media="all" class="default"/>
    <meta name="color-scheme" content="light dark">
    <meta property="og:site_name" content="${escapeHtml(site.title)}"/>
    <meta property="og:description" content="${escapeHtml(description)}">
    <meta property="article:author" content="${site.url}/">
    <meta property="og:title" content="${escapeHtml(pageTitle)}">
    <meta property="og:type" content="${options.type ?? "website"}">
    <meta property="og:url" content="${canonical}">
    ${options.image ? `<meta property="og:image" content="${escapeHtml(absoluteUrl(options.image.url))}">
    <meta property="og:image:alt" content="${escapeHtml(options.image.alt)}">` : ""}

    <title>${escapeHtml(pageTitle)}</title>

    <link rel="canonical" href="${canonical}"/>
    <link rel="apple-touch-icon" href="${site.profilePic}">
    <link rel="icon" href="${site.favicon}" type="image/png" sizes="16x16"/>
    <link href="/assets/css/microlighter.css" rel="stylesheet" media="all"/>
    ${options.structuredData ? renderStructuredData(options.structuredData) : ""}
    ${renderJavaScriptImportMap()}
    <script type="module">
      import "microlighter";
      import "scroll-to-top-element";
      import "randomizer-element";
      import "#secret-email-button-element";
      import "dialog-element";
      import "list-sorter-element";
      import "federated-post-picker-element";
    </script>
    <link rel="alternate" type="application/rss+xml" href="${site.feedUrl}">
</head>

<body data-syntax-theme="github">
    ${options.sideNavigation ?? ""}
    <div class="container">
        <div class="box">
            ${renderHeader({ showBackToHome: options.showBackToHome, backLink: options.backLink, toolsHtml: options.headerToolsHtml })}
            ${options.content}
            ${renderFooter()}
        </div>
        ${renderScrollToTop()}
    </div>
</body>
</html>`;
}
