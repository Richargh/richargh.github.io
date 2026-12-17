import { readFileSync } from "node:fs";

export interface PersonIdentity {
  "@context": "https://schema.org";
  "@type": "Person";
  "@id": string;
  name: string;
  alternateName: string;
  url: string;
  description: string;
  image: string;
  jobTitle: string;
  worksFor: { "@type": "Organization"; name: string; url: string };
  knowsAbout: string[];
}

// One maintained identity document for site configuration, embedded metadata,
// and the public /person.jsonld resource. Resolve independently of the cwd.
export const person: PersonIdentity = JSON.parse(
  readFileSync(new URL("../_data/person.jsonld", import.meta.url), "utf8"),
);
