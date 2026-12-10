// data.json and llms.txt: the directory's records for AI agents and scripts, which read
// the page's text but do not run its JavaScript. Records are exported from the same catalog,
// evidence scores and labels the page shows, and llms.txt is rendered from those exported
// records, so neither file can disagree with the page or with the other. Add rules for what
// a record means to src/, not here.
import type { Catalog } from "../src/catalog.ts";
import { EVIDENCE_LEVELS, USE_STATUS, isEligibleUse } from "../src/evidence.ts";
import {
  TYPE_LABEL,
  TYPE_PLURAL,
  accessDescription,
  accessFor,
  formatFullCitation,
  isExperimentalModel,
  kindLabel,
  strip,
  studyType,
  titleOf,
} from "../src/presentation.ts";
import type {
  CitationId,
  Publication,
  Resource,
  ResourceOf,
} from "../src/types.ts";

export const DATA_FILE = "data.json";
export const LLMS_FILE = "llms.txt";

const HOW_TO_OPEN =
  "A record's `id` opens it on the directory page when added to the page's address after `#`.";

function isPaper(pub: Publication): pub is ResourceOf<"paper"> {
  return "type" in pub && pub.type === "paper";
}

function publication(catalog: Catalog, id: CitationId) {
  const p = catalog.citation(id);
  return {
    ...(isPaper(p) && { id: p.id, title: p.title }),
    pmid: p.pmid,
    doi: p.doi,
    citation: formatFullCitation(p),
    authors: p.authors,
    url: p.url,
  };
}

// One record as the page presents it: the curated fields, plus labels for their ids and the
// evidence the page scores.
function exportRecord(r: Resource, catalog: Catalog) {
  const { evidence } = r;
  return {
    ...r,
    typeLabel: TYPE_LABEL[r.type],
    title: titleOf(r),
    // The one HTML field in a record, as plain text like every other field.
    ...(isExperimentalModel(r) && { name: strip(r.name) }),
    areas: r.areas.map((id) => catalog.area(id).name),
    refs: r.refs.map((id) => publication(catalog, id)),
    howToGet: accessFor(r)?.name,
    ...(r.type === "paper" && {
      paperGroup: catalog.taxonomy.paperGroups[r.group].name,
      studyType: studyType(r, catalog.taxonomy),
    }),
    ...(r.type === "reagent" && {
      reagentClass: catalog.taxonomy.reagentClasses[r.rclass],
    }),
    ...(r.type === "tool" && { kindLabel: kindLabel(r) }),
    evidence: evidence
      ? {
          level: evidence.score,
          label: evidence.label,
          explanation: evidence.explanation,
          verifiedUses: evidence.verifiedCount,
          reportedUses: evidence.eligibleCount,
          labs: evidence.labs,
          ...(r.type === "antibody" && {
            applications: evidence.applications.filter(
              (a) => a.level !== "none",
            ),
          }),
        }
      : undefined,
    uses: evidence
      ? evidence.uses.map((use) => ({
          ...use,
          statusLabel: USE_STATUS[use.status].label,
          countsAsEvidence: isEligibleUse(use),
        }))
      : undefined,
  };
}
type ExportedRecord = ReturnType<typeof exportRecord>;

export function dataJson(catalog: Catalog) {
  const { site, asOf } = catalog;
  return {
    title: site.title,
    description: site.description,
    gene: site.gene,
    organization: site.organization,
    ...(site.condition && { condition: site.condition }),
    asOf,
    scope: strip(site.scopeNote),
    howToUse: `${HOW_TO_OPEN} \`refs\` are the papers a record cites. An antibody's \`rrid\` is its ID in the Antibody Registry (antibodyregistry.org). A tool's \`kind\` is \`database\` or \`software\`. Cell lines, organisms, antibodies and reagents carry \`evidence\`, scored from their \`uses\`: published uses with a curation status. Uses with status \`excluded\` stay listed with the reason in \`note\` but do not count as evidence.`,
    evidenceLevels: EVIDENCE_LEVELS,
    useStatuses: Object.fromEntries(
      Object.entries(USE_STATUS).map(([status, { label }]) => [status, label]),
    ),
    records: catalog.all.map((r) => exportRecord(r, catalog)),
  };
}

// Markdown text and link targets, collapsed to one line and escaped so curated text cannot
// break the list.
const md = (s: string) =>
  s
    .replace(/\s+/g, " ")
    .trim()
    .replace(/([[\]\\*_`<])/g, "\\$1");
const mdUrl = (url: string) =>
  url.replace(
    /[()\s]/g,
    (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0"),
  );

function llmsLine(r: ExportedRecord) {
  const facts = [
    r.type === "paper"
      ? `${formatFullCitation(r)}; ${r.studyType}`
      : [r.kindLabel, r.year].filter(Boolean).join(", "),
    r.species.join(", "),
    r.evidence && `Evidence: ${r.evidence.label}`,
    accessDescription(r, "parens"),
  ]
    .filter((f): f is string => Boolean(f))
    .map(md);
  // A code span, so the identifier reads verbatim, with no Markdown escapes.
  if (r.type === "antibody" && r.rrid) facts.push(`\`RRID:${r.rrid}\``);
  const title = md(r.title);
  const name = r.url ? `[${title}](${mdUrl(r.url)})` : title;
  return `- ${name} \`${r.id}\`${facts.length ? ": " + facts.join(" · ") : ""}`;
}

export function llmsTxt(data: ReturnType<typeof dataJson>) {
  const types = [...new Set(data.records.map((r) => r.type))];
  return (
    [
      `# ${md(data.title)}`,
      `> ${md(data.description)}`,
      `Compiled for the ${md(data.organization.name)} (${data.organization.url}). Data as of ${data.asOf}.`,
      `Every record below, with its full details, cited papers and each published use behind its evidence, is in [${DATA_FILE}](${DATA_FILE}). Prefer it for anything beyond this summary. ${HOW_TO_OPEN}`,
      "## How evidence is graded",
      "Cell lines, organisms, antibodies and reagents are scored from the published uses curators found:",
      data.evidenceLevels.map((l) => `- ${l.score}: ${l.name}`).join("\n"),
      "Each use has a curation status:",
      Object.entries(data.useStatuses)
        .map(([status, label]) => `- ${status}: ${label}`)
        .join("\n"),
      "## Scope",
      md(data.scope),
      ...types.flatMap((type) => [
        `## ${TYPE_PLURAL[type]}`,
        data.records
          .filter((r) => r.type === type)
          .map(llmsLine)
          .join("\n"),
      ]),
    ].join("\n\n") + "\n"
  );
}

// The files to publish beside index.html, by name.
export function agentFiles(catalog: Catalog) {
  const data = dataJson(catalog);
  return {
    [DATA_FILE]: JSON.stringify(data) + "\n",
    [LLMS_FILE]: llmsTxt(data),
  };
}
