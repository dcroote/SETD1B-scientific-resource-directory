/* Open needs. */
// Species on tools, patient resources and open needs describe the subject of each entry.
import type { DirectoryData } from "../../src/types.ts";

export const gaps: DirectoryData['gaps'] = [
  {type:'gap', id:'g-plasmid', species:['Human'], name:'No plasmids deposited', what:'Addgene has no SETD1B constructs. A FLAG-SETD1B construct (Skalnik lab) and patient-variant versions (Weerts 2021) exist but are only available from the labs.', areas:['tools'], url:'https://www.addgene.org/search/catalog/plasmids/?q=SETD1B'},
  {type:'gap', id:'g-searchlight', species:['Human'], name:'Not in Simons Searchlight', what:'The Foundation’s Contact Registry is the only SETD1B-specific family registry found.', areas:['clinical'], url:'https://www.simonssearchlight.org/research/what-we-study/'},
  /* 28 Nov 2026: the ESHG 2025 abstract reports patient iPSCs, SETD1B+/− human neurons and cerebral organoids, so the
     three “does not exist” needs — no patient iPSCs, no human neuron models, no model carrying a patient variant — are
     retired. What is left is an access problem rather than an absence, so this one need replaces them. */
  {type:'gap', id:'g-onelab', species:['Human'], name:'Human models exist, but only one lab is known to have them', what:'Patient iPSCs, SETD1B+/− neurons and cerebral organoids are reported by one group (Barakat lab, Erasmus MC) in a 2025 conference abstract. There is no paper, no repository deposit and no stated route to request them.', areas:['clinical', 'neuro'], url:'https://doi.org/10.1038/s41431-025-01936-4', urlLabel:'Read the abstract'},
  /* 16 Dec 2026: searched for SETD1B and KMT2G, with control searches (Kabuki, EZH2) confirming each search ran.
     ClinicalTrials.gov (also "SET1B" and "SETD1B-related"; full text): three unrelated records, NCT07069842 (gastric cancer
     tissue marker), NCT06779435 (qualifying DLBCL tumor mutation) and NCT06934681 (one gene on an obesity panel).
     WHO ICTRP (title/condition/intervention fields only; pools ChiCTR, jRCT, DRKS, CTRI, IRCT and others), EU CTIS,
     EU CTR, ISRCTN, ANZCTR: none. ChiCTR could not be searched directly (blocks automated requests). */
  {type:'gap', id:'g-trials', species:['Human'], name:'No dedicated SETD1B clinical trial or natural history study found', what:'Searches of ClinicalTrials.gov, the EU registers and the WHO trial portal found no dedicated SETD1B study. The three ClinicalTrials.gov records that mention SETD1B are cancer and obesity studies, where it is a tumor marker, a qualifying tumor mutation or one gene on a panel. Germany’s MySyndrome is a longitudinal, non-interventional registry that lists SETD1B among many conditions. The registry record does not report SETD1B enrollment or repeat visits. A treatment trial needs a drug candidate first, so what can be built now is the groundwork for one: a dedicated natural history study and agreed outcome measures. See also the Child Brain Lab assessments and the Foundation’s Contact Registry under Patients.', areas:['clinical'], url:'https://drks.de/search/en/trial/DRKS00033193', urlLabel:'View the MySyndrome registry record'},
  {type:'gap', id:'g-rawdata', species:['Human'], name:'Little shareable patient-level data', what:'Most case reports deposit nothing. The largest cohort (Weerts 2021) cannot share raw sequencing data under its consent, and the array-based EpiSign classifier is proprietary, available only as a clinical test (the open EpiSignaLR classifier covers long-read and 5-base data, for research use only).', areas:['clinical']}
];
