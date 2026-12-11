import { renderWrappedDocument } from "../../../_ui/pages/Wrapped/Wrapped.ts";
import { loadArticles } from "../../../lib/articles.ts";
import { loadAllPosts } from "../../../lib/content.ts";
import { loadInterviews } from "../../../lib/interviews.ts";
import { loadTalks } from "../../../lib/talks.ts";

export async function render(): Promise<string> {
  const [talks, articles, posts, interviews] = await Promise.all([
    loadTalks(), loadArticles(), loadAllPosts({ buildDate: process.env.MASTRO_BUILD_DATE }), loadInterviews(),
  ]);
  return renderWrappedDocument(2026, { talks, articles, posts, interviews }, process.env.MASTRO_BUILD_DATE);
}
