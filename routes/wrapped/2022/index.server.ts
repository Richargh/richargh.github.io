import { renderWrappedYear } from "../render.ts";

export function render(): Promise<string> {
  return renderWrappedYear(2022);
}
