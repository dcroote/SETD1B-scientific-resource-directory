import { pluralize } from "./presentation.ts";
import type {
  Antibody,
  RawResource,
  Resource,
  Use,
  UseStatus,
} from "./types.ts";

export const APPLICATIONS = ["WB", "IHC", "IF", "IP", "ChIP", "ELISA"] as const;
type Application = (typeof APPLICATIONS)[number];
export type ApplicationEvidence =
  | { app: Application; level: "published"; count: number }
  | { app: Application; level: "reported" | "vendor" | "none" };

export const USE_STATUS = {
  verified: { rank: 0, label: "Verified in full text" },
  partial: { rank: 1, label: "Source checked; exact use not confirmed" },
  listed: { rank: 2, label: "Reported; use not confirmed" },
  abstract: { rank: 2, label: "Conference abstract; no paper" },
  unchecked: { rank: 3, label: "Not checked: full text unreachable" },
  excluded: { rank: 4, label: "Excluded from evidence" },
} satisfies Record<UseStatus, { rank: number; label: string }>;

// The evidence levels `evaluateEvidence` scores, strongest first, as the filter names them.
export const EVIDENCE_LEVELS = [
  { score: 3, name: "Strong: verified knockout/knockdown or 2+ labs" },
  { score: 2, name: "Verified use in a paper" },
  { score: 1, name: "Reported, not verified" },
  { score: 0, name: "No published use found" },
] as const;

type EvidenceScore = (typeof EVIDENCE_LEVELS)[number]["score"];

function includesApp(text: string, app: Application): boolean {
  return text.split(/[^A-Za-z]+/).includes(app);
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
    if (includesApp(antibody.apps, app)) return { app, level: "vendor" };
    return { app, level: "none" };
  });
}

interface Findings {
  eligible: Use[];
  verified: Use[];
  labs: string[];
}

function strength(
  { eligible, verified, labs }: Findings,
  gene: string,
  fullTextPapers: number,
): { score: EvidenceScore; label: string; explanation: string } {
  if (verified.some((use) => use.ko))
    return {
      score: 3,
      label: "Strongly validated",
      explanation: `A paper’s full text confirms this item was used to show loss of ${gene} in knockdown or knockout material.`,
    };
  if (labs.length >= 2)
    return {
      score: 3,
      label: `Verified use by ${pluralize(labs.length, "lab")}`,
      explanation: `Full texts confirm use by ${labs.length} separate labs: ${labs.join("; ")}.`,
    };
  if (verified.length)
    return {
      score: 2,
      label: pluralize(verified.length, "verified use"),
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
  return {
    score: 0,
    label: "No published use",
    explanation: `No published use in the ${fullTextPapers} full-text ${gene} papers is listed yet.`,
  };
}

export function isEligibleUse(use: Use): boolean {
  return use.status !== "excluded";
}

export function eligibleUses(r: Resource): Use[] {
  return r.evidence ? r.evidence.uses.filter(isEligibleUse) : [];
}

export function evaluateEvidence(
  r: RawResource,
  gene: string,
  fullTextPapers: number,
) {
  if (
    r.type !== "cell-line" &&
    r.type !== "organism" &&
    r.type !== "antibody" &&
    r.type !== "reagent"
  )
    return null;
  const uses = [...(r.uses ?? [])].sort(
    (a, b) => USE_STATUS[a.status].rank - USE_STATUS[b.status].rank,
  );
  const eligible = uses.filter(isEligibleUse);
  const verified = eligible.filter((use) => use.status === "verified");
  const labs = [
    ...new Set(verified.flatMap((use) => (use.lab ? [use.lab] : []))),
  ];
  return {
    ...strength({ eligible, verified, labs }, gene, fullTextPapers),
    uses,
    eligibleCount: eligible.length,
    verifiedCount: verified.length,
    labs,
    applications:
      r.type === "antibody" ? applicationEvidence(r, eligible, verified) : [],
  };
}

export type Evidence = NonNullable<ReturnType<typeof evaluateEvidence>>;
