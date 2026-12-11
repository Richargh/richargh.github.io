import { escapeHtml } from "../../../lib/html.ts";
import { renderAssetImage } from "../AssetImage/AssetImage.ts";

export interface ThumbnailOptions {
  src?: string;
  alt?: string;
  href?: string;
  label?: string;
  playable?: boolean;
  /** Keep the image static; only the play control is a link. */
  playButtonOnly?: boolean;
  playLabel?: string;
  tags?: string[];
}

export function renderThumbnail({ src, alt = "", href, label, playable = false, playButtonOnly = false, playLabel, tags = [] }: ThumbnailOptions): string {
  const playContent = `<span class="thumbnail-play-icon">▶</span>${playLabel ? `<span class="thumbnail-play-label">${escapeHtml(playLabel)}</span>` : ""}`;
  const play = href && playable ? (playButtonOnly
    ? `<a class="thumbnail-play" href="${escapeHtml(href)}" aria-label="${escapeHtml(label ?? "Play video")}">${playContent}</a>`
    : `<span class="thumbnail-play" aria-hidden="true">${playContent}</span>`) : "";
  const content = `${src ? renderAssetImage({ src, alt, className: "thumbnail-image", lazy: true }) : ""}
${play}
${tags.length ? `<div class="thumbnail-tags">${tags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join("")}</div>` : ""}`;
  if (href && !playButtonOnly) return `<a class="thumbnail${playable ? " thumbnail-playable" : ""}" href="${escapeHtml(href)}" aria-label="${escapeHtml(label ?? (alt || (playable ? "Play video" : "Open image")))}">${content}</a>`;
  return `<div class="thumbnail">${content}</div>`;
}
