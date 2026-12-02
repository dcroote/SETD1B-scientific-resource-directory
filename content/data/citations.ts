/* Reference-only publications: cancer papers cited by reagents but deliberately kept out of the
   Papers tab, and a conference abstract cited by the human stem-cell models. Entries cite these by
   PMID or DOI in `refs`, like any paper. */
import type { DirectoryData } from "../../src/types.ts";

export const citationStubs: DirectoryData['citationStubs'] = [
  {pmid:32215184, au:'Dafflon C', year:2020, jr:'Oncotarget', url:'https://pubmed.ncbi.nlm.nih.gov/32215184/', authors:['Dafflon C', 'Tiedt R']},
  {pmid:32094334, au:'Lindner P', year:2020, jr:'Cell Death Dis', url:'https://pubmed.ncbi.nlm.nih.gov/32094334/', authors:['Lindner P', 'Schneider-Stock R']},
  {pmid:null, doi:'10.1038/s41431-025-01936-4', au:'Shi Y', year:2025, jr:'Eur J Hum Genet, ESHG 2025 abstract C11.02', url:'https://doi.org/10.1038/s41431-025-01936-4', authors:['Shi Y', 'Deng R', 'Chopra V', 'Cornelissen I', 'International SETD1B study group', 'Lanko K', 'Barakat TS']}
];
