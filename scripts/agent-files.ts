// data.json and llms.txt: the directory's records for AI agents and scripts, which read
// the page's text but do not run its JavaScript. Both come from the same catalog, evidence
// scores and labels the page shows, so they cannot disagree with it. Add rules for what a
// record means to src/, not here.
import type { Catalog } from "../src/catalog.ts";
import {
  EVIDENCE_LEVELS,
  USE_STATUS,
  evaluateEvidence,
} from "../src/evidence.ts";
import {
  TYPE_LABEL,
  TYPE_PLURAL,
  accessFor,
  strip,
  titleOf,
} from "../src/presentation.ts";
import type { CitationId, Resource } from "../src/types.ts";

export const DATA_FILE = "data.json";
export const LLMS_FILE = "llms.txt";

// Curated text may carry display markup (italic gene names, superscript alleles). A
// superscript becomes a space-separated suffix: Gene<sup>tm1</sup> reads "Gene tm1".
const text = (s: string) => strip(s.replace(/<sup>/g, " "));
// A record's title as plain text. Model names carry markup that titleOf drops unspaced.
const titleText = (r: Resource) =>
  text(r.type === "model" ? r.name : titleOf(r));
function plain<T>(value: T): T;
function plain(value: unknown): unknown {
  if (typeof value === "string") return text(value);
  if (Array.isArray(value)) return (value as unknown[]).map(plain);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([key, v]) => [key, plain(v)]),
    );
  return value;
}

function publication(catalog: Catalog, id: CitationId) {
  const p = catalog.citation(id);
  return {
    pmid: p.pmid,
    doi: p.doi,
    citation: `${p.au} ${p.year}, ${p.jr}`,
    url: p.url,
    ...("title" in p && typeof p.title === "string" && { title: p.title }),
  };
}

// One record as the page presents it: the curated fields, plus labels for their ids and the
// evidence the page scores.
function exportRecord(r: Resource, catalog: Catalog) {
  const evidence = evaluateEvidence(r, catalog);
  const access = accessFor(r);
  const { id, type, ...fields } = r;
  return plain({
    id,
    type,
    typeLabel: TYPE_LABEL[type],
    title: titleText(r),
    ...fields,
    areas: r.areas.map((id) => catalog.area(id).name),
    refs: r.refs.map((id) => publication(catalog, id)),
    ...(r.type === "paper" && {
      paperGroup: catalog.taxonomy.paperGroups[r.group].name,
    }),
    ...(r.type === "reagent" && {
      reagentClass: catalog.taxonomy.reagentClasses[r.rclass],
    }),
    ...(access && { howToGet: access.name }),
    ...(evidence && {
      evidence: {
        level: evidence.score,
        label: evidence.label,
        explanation: evidence.explanation,
        verifiedUses: evidence.verifiedCount,
        reportedUses: evidence.eligibleCount,
        labs: evidence.labs,
        ...(r.type === "antibody" && {
          citeabCitations: evidence.cites,
          applications: evidence.applications.filter((a) => a.level !== "none"),
        }),
      },
      uses: evidence.uses.map((use) => ({
        ...use,
        statusLabel: USE_STATUS[use.status].label,
        countsAsEvidence: use.status !== "excluded",
      })),
    }),
  });
}

export function dataJson(catalog: Catalog) {
  const { site, asOf } = catalog;
  return {
    title: site.title,
    description: site.description,
    gene: site.gene,
    organization: site.organization,
    ...(site.condition && { condition: site.condition }),
    asOf,
    scope: text(site.scopeNote),
    howToUse:
      "Each record's `id` opens it on the directory page when added to the page's address after #. `refs` are the papers a record cites. Models, antibodies and reagents carry `evidence`, scored from their `uses`: published uses with a curation status. Uses with status `excluded` stay listed with the reason in `note` but do not count as evidence.",
    evidenceLevels: EVIDENCE_LEVELS,
    useStatuses: Object.fromEntries(
      Object.entries(USE_STATUS).map(([status, { label }]) => [status, label]),
    ),
    records: catalog.all.map((r) => exportRecord(r, catalog)),
  };
}

// Markdown link text and URLs, escaped so a title cannot break the list.
const md = (s: string) => text(s).replace(/([[\]\\*_`])/g, "\\$1");
const mdUrl = (url: string) =>
  url.replace(
    /[()\s]/g,
    (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0"),
  );

function llmsLine(r: Resource, catalog: Catalog) {
  const title = md(titleText(r));
  const evidence = evaluateEvidence(r, catalog);
  const access = accessFor(r);
  const facts = [
    r.type === "paper"
      ? `${md(r.au)} ${r.year}, ${md(r.jr)}; ${md(r.kind || catalog.taxonomy.paperGroups[r.group].name)}`
      : r.year
        ? String(r.year)
        : "",
    r.species.join(", "),
    evidence ? `Evidence: ${md(evidence.label)}` : "",
    access && r.type !== "paper"
      ? `${access.name}${"where" in r ? ` (${md(r.where)})` : ""}`
      : "",
  ].filter(Boolean);
  const name = r.url ? `[${title}](${mdUrl(r.url)})` : title;
  return `- ${name} \`${r.id}\`${facts.length ? ": " + facts.join(" · ") : ""}`;
}

export function llmsTxt(catalog: Catalog) {
  const { site, asOf } = catalog;
  const types = [...new Set(catalog.all.map((r) => r.type))];
  return (
    [
      `# ${site.title}`,
      `> ${site.description}`,
      `Compiled for the ${site.organization.name} (${site.organization.url}). Data as of ${asOf}.`,
      `Every record below, with its full details, cited papers and each published use behind its evidence, is in [${DATA_FILE}](${DATA_FILE}). Prefer it for anything beyond this summary. A record's \`id\` opens it on the directory page when added to the page's address after \`#\`.`,
      "## How evidence is graded",
      "Models, antibodies and reagents are scored from the published uses curators found:",
      EVIDENCE_LEVELS.map((l) => `- ${l.score}: ${l.name}`).join("\n"),
      "Each use has a curation status:",
      Object.entries(USE_STATUS)
        .map(([status, { label }]) => `- ${status}: ${label}`)
        .join("\n"),
      "## Scope",
      text(site.scopeNote),
      ...types.flatMap((type) => [
        `## ${TYPE_PLURAL[type]}`,
        catalog.all
          .filter((r) => r.type === type)
          .map((r) => llmsLine(r, catalog))
          .join("\n"),
      ]),
    ].join("\n\n") + "\n"
  );
}

// The files to publish beside index.html, by name.
export function agentFiles(catalog: Catalog) {
  return {
    [DATA_FILE]: JSON.stringify(dataJson(catalog)) + "\n",
    [LLMS_FILE]: llmsTxt(catalog),
  };
}
