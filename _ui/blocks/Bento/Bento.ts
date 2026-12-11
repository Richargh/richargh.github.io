interface BentoCell {
  html: string;
  prominent?: boolean;
  wide?: boolean;
}

export interface BentoOptions {
  /** Trusted HTML rendered by child blocks, not raw metadata. */
  media?: string[];
  supporting?: string[];
  /** A single mixed grid; prominent cells reserve more space for playable media. */
  cells?: BentoCell[];
}

function renderSupporting(items: string[], maxColumns: number): string {
  const rowCount = Math.ceil(items.length / maxColumns);
  const rows: string[][] = [];
  let offset = 0;
  for (let row = 0; row < rowCount; row++) {
    const count = Math.ceil((items.length - offset) / (rowCount - row));
    rows.push(items.slice(offset, offset + count));
    offset += count;
  }
  // Proportional row heights give every supporting item the same area.
  return `<div class="bento-supporting" style="--bento-rows: ${rowCount}; grid-template-rows: ${rows.map((row) => `minmax(0, ${row.length}fr)`).join(" ")};">${rows.map((row) => `<div class="bento-row" style="grid-template-columns: repeat(${row.length}, minmax(0, 1fr));">${row.map((html) => `<div class="bento-supporting-item">${html}</div>`).join("\n")}</div>`).join("\n")}</div>`;
}

// Mirror dense grid placement so the final cell can absorb unused columns to its right.
function finalCellColumns(cells: BentoCell[], columns: number): number {
  const occupied = new Set<string>();
  for (const [index, cell] of cells.entries()) {
    const width = cell.prominent || cell.wide ? 2 : 1;
    const height = cell.prominent ? 2 : 1;
    let position = 0;
    const fits = (x: number, y: number, span: number) => x + span <= columns
      && Array.from({ length: height }, (_, row) => Array.from({ length: span }, (_, col) => !occupied.has(`${x + col},${y + row}`)).every(Boolean)).every(Boolean);
    while (!fits(position % columns, Math.floor(position / columns), width)) position++;
    const x = position % columns;
    const y = Math.floor(position / columns);
    if (index === cells.length - 1) {
      let span = width;
      while (fits(x, y, span + 1)) span++;
      return span;
    }
    for (let row = 0; row < height; row++) {
      for (let col = 0; col < width; col++) occupied.add(`${x + col},${y + row}`);
    }
  }
  return 1;
}

export function renderBento({ media = [], supporting = [], cells }: BentoOptions): string {
  if (cells) return cells.length ? `<div class="bento bento-grid" style="--bento-tail-columns: ${finalCellColumns(cells, 4)}; --bento-tail-columns-tablet: ${finalCellColumns(cells, 2)};">${cells.map(({ html, prominent, wide }) => `<div class="bento-cell${prominent ? " bento-cell-prominent" : wide ? " bento-cell-wide" : ""}">${html}</div>`).join("\n")}</div>` : "";
  if (media.length === 0 && supporting.length === 0) return "";
  const mixed = media.length > 0 && supporting.length > 0;
  const layout = media.length > 1 ? " bento-multiple-media" : mixed ? " bento-one-media" : "";
  const quadrant = media.length === 3 && supporting.length > 0;
  return `<div class="bento${layout}${quadrant ? " bento-three-media" : ""}">
${media.map((html) => `<div class="bento-media">${html}</div>`).join("\n")}
${supporting.length ? renderSupporting(supporting, quadrant ? 3 : mixed && media.length === 1 ? 2 : 4) : ""}
</div>`;
}
