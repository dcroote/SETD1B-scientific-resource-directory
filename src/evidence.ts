import type { Antibody, Resource, Use, UseStatus } from "./types.ts";

export const APPLICATIONS = ["WB", "IHC", "IF", "IP", "ChIP", "ELISA"] as const;
type Application = (typeof APPLICATIONS)[number];
export type ApplicationEvidence =
  | { app: Application; level: "published"; count: number }
  | { app: Application; level: "reported" | "cited" | "vendor" | "none" };

export const USE_STATUS = {
  verified: { rank: 0, label: "Verified in full text", cls: "st-ok" },
  partial: {
    rank: 1,
    label: "Source checked; exact use not confirmed",
    cls: "st-mid",
  },
  listed: {
    rank: 2,
    label: "Reported; use not confirmed",
    cls: "st-mid",
  },
  unchecked: {
    rank: 3,
    label: "Not checked: full text unreachable",
    cls: "st-no",
  },
  abstract: { rank: 2, label: "Conference abstract; no paper", cls: "st-mid" },
  excluded: { rank: 4, label: "Excluded from evidence", cls: "st-no" },
} satisfies Record<UseStatus, { rank: number; label: string; cls: string }>;

// The evidence levels `evaluateEvidence` scores, strongest first, as the filter names them.
export const EVIDENCE_LEVELS = [
  { score: 3, name: "Strong: verified knockout/knockdown or 2+ labs" },
  { score: 2, name: "Verified use in a paper" },
  { score: 1, name: "Reported or cited, not verified" },
  { score: 0, name: "No published use found" },
] as const;

function includesApp(text: string | undefined, app: Application) {
  return (text ?? "")
    .replace(/-seq/g, "")
    .split(/[^A-Za-z]+/)
    .includes(app);
}
function applicationEvidence(
  antibody: Antibody,
  eligible: Use[],
  verified: Use[],
): ApplicationEvidence[] {
  return APPLICATIONS.map((app) => {
    const matches = (use: Use) => includesApp(use.app, app);
    const count = verified.filter(matches).length;
    if (count) return { app, level: "published", count };
    if (eligible.some(matches)) return { app, level: "reported" };
    if (includesApp(antibody.citedApps, app)) return { app, level: "cited" };
    if (includesApp(antibody.apps, app)) return { app, level: "vendor" };
    return { app, level: "none" };
  });
}

// What the explanations say about the directory as a whole.
export interface EvidenceContext {
  site: { gene: string };
  /** How many papers in the directory were reviewed in full text. */
  fullTextPapers: number;
}
interface Findings {
  eligible: Use[];
  verified: Use[];
  labs: string[];
  citations: number;
}

function strength(
  { eligible, verified, labs, citations }: Findings,
  { site, fullTextPapers }: EvidenceContext,
) {
  if (verified.some((use) => use.ko))
    return {
      score: 3,
      label: "Strongly validated",
      explanation: `A paper’s full text confirms this item was used to show loss of ${site.gene} in knockdown or knockout material.`,
    };
  if (labs.length >= 2)
    return {
      score: 3,
      label: `Verified use by ${labs.length} labs`,
      explanation: `Full texts confirm use by ${labs.length} separate labs: ${labs.join("; ")}.`,
    };
  if (verified.length)
    return {
      score: 2,
      label:
        verified.length === 1
          ? "1 verified use"
          : `${verified.length} verified uses`,
      explanation:
        "A paper’s full text confirms it was used. No knockdown/knockout validation or second lab confirmed yet.",
    };
  if (eligible.length) {
    if (eligible.every((use) => use.status === "abstract"))
      return {
        score: 1,
        label: "Abstract only",
        explanation:
          "Described in a conference abstract only. No peer-reviewed paper has been published, so nothing here has been checked against a full text.",
      };
    return {
      score: 1,
      label: "Reported only",
      explanation:
        "Publications are listed for it, but none has been confirmed in a paper’s full text yet.",
    };
  }
  if (citations)
    return {
      score: 1,
      label: "Cited, unchecked",
      explanation:
        "Citation databases count publications naming this product, but how it was used has not been checked.",
    };
  return {
    score: 0,
    label: "No published use",
    explanation: `No publication using this item was found in the ${fullTextPapers} full-text ${site.gene} papers, the vendor’s citation list or CiteAb.`,
  };
}

export function evaluateEvidence(r: Resource, context: EvidenceContext) {
  if (r.type !== "antibody" && r.type !== "model" && r.type !== "reagent")
    return null;
  const uses = [...(r.uses ?? [])].sort(
    (a, b) => USE_STATUS[a.status].rank - USE_STATUS[b.status].rank,
  );
  const eligible = uses.filter((use) => use.status !== "excluded");
  const verified = eligible.filter((use) => use.status === "verified");
  const labs = [
    ...new Set(verified.flatMap((use) => (use.lab ? [use.lab] : []))),
  ];
  const cites = r.type === "antibody" ? (r.citeab ?? 0) : 0;
  return {
    ...strength({ eligible, verified, labs, citations: cites }, context),
    uses,
    eligibleCount: eligible.length,
    verifiedCount: verified.length,
    labs,
    cites,
    applications:
      r.type === "antibody" ? applicationEvidence(r, eligible, verified) : [],
  };
}
export type Evidence = NonNullable<ReturnType<typeof evaluateEvidence>>;
