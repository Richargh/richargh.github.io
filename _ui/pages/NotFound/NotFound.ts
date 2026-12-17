import { renderLayout } from "../../layouts/SiteLayout/SiteLayout.ts";

export function renderNotFoundPageDocument(): string {
  return renderLayout({
    title: "404",
    urlPath: "/404.html",
    type: "website",
    showBackToHome: true,
    content: `<main>
  <article>
    <h1>Not Found</h1>
    <div class="content">
      <p>The requested page could not be found.</p>
    </div>
  </article>
</main>`,
  });
}
