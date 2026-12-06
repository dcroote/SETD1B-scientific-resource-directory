import type { Antibody, Resource, Use, UseStatus } from "./types.ts";

export const APPLICATIONS = ["WB", "IHC", "IF", "IP", "ChIP", "ELISA"] as const;
type Application = (typeof APPLICATIONS)[number];
export type ApplicationEvidence =
  | { app: Application; level: "published"; count: number }
  | { app: Application; level: "reported" | "cited" | "vendor" | "none" };

// The evaluated rows distinguish an excluded citation from an unconfirmed use.
export type EvidenceUse = Omit<Use, "status"> & {
  status: UseStatus | "excluded";
};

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
} satisfies Record<
  EvidenceUse["status"],
  { rank: number; label: string; cls: string }
>;

function includesApp(text: string | undefined, app: Application) {
  return (text ?? "")
    .replace(/-seq/g, "")
    .split(/[^A-Za-z]+/)
    .includes(app);
}
function applicationEvidence(
  antibody: Antibody,
  eligible: EvidenceUse[],
  verified: EvidenceUse[],
): ApplicationEvidence[] {
  return APPLICATIONS.map((app) => {
    const matches = (use: EvidenceUse) => includesApp(use.app, app);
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
  uses: EvidenceUse[];
  verified: EvidenceUse[];
  labs: string[];
  citations: number;
}

function strength(
  { uses, verified, labs, citations }: Findings,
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
  if (uses.length) {
    if (uses.every((use) => use.status === "abstract"))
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
  const uses = (r.uses ?? [])
    .map<EvidenceUse>((use) =>
      use.flag ? { ...use, status: "excluded", ko: false } : use,
    )
    .sort((a, b) => USE_STATUS[a.status].rank - USE_STATUS[b.status].rank);
  const eligible = uses.filter((use) => use.status !== "excluded");
  const verified = eligible.filter((use) => use.status === "verified");
  const labs = [
    ...new Set(verified.flatMap((use) => (use.lab ? [use.lab] : []))),
  ];
  const cites = r.type === "antibody" ? (r.citeab ?? 0) : 0;
  return {
    ...strength({ uses: eligible, verified, labs, citations: cites }, context),
    uses,
    verifiedCount: verified.length,
    labs,
    cites,
    applications:
      r.type === "antibody" ? applicationEvidence(r, eligible, verified) : [],
  };
}
export type Evidence = NonNullable<ReturnType<typeof evaluateEvidence>>;
