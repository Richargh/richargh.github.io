import { wrappedYears } from "../../../lib/wrapped.ts";
import { renderCalloutLink } from "../CalloutLink/CalloutLink.ts";

export function renderLookingBack(): string {
  const years = [...wrappedYears].reverse().slice(0, 3);
  return `<section class="looking-back" aria-labelledby="looking-back-heading">
    <div class="looking-back-heading">
      <h3 id="looking-back-heading">Looking back</h3>
      <p>Talks, articles, and highlights from previous years.</p>
    </div>
    <div class="looking-back-years">
      ${years.map((year) => `<a href="/wrapped/${year}/">${year}</a>`).join("\n")}
      ${renderCalloutLink({ href: "/wrapped/", label: "All years →" })}
    </div>
  </section>`;
}
