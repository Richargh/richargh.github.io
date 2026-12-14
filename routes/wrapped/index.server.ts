import { wrappedYears } from "../../lib/wrapped.ts";
import { renderWrappedYear } from "./render.ts";

export function render(): Promise<string> {
  return renderWrappedYear(Math.max(...wrappedYears));
}
