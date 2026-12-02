/* A minimal dataset with one record of each kind, for starting a directory about another gene.
   Copy the records you need into the files in content/data/ and replace every value.
   The integrity checks in scripts/check-data.test.ts run on this dataset too, so it stays valid.

   Real data writes research area, paper group and reagent class ids directly, such as
   areas:['clinical']. This example looks them up from content/taxonomy.ts instead, so it keeps
   working when the taxonomy changes. All names, identifiers and links below are placeholders. */
import { AREAS, PAPER_GROUPS, REAGENT_CLASSES } from "../content/taxonomy.ts";
import type { DirectoryData, PaperGroup, ReagentClass } from "../src/types.ts";

const area = AREAS[0].id;
const group = Object.keys(PAPER_GROUPS)[0] as PaperGroup;
const rclass = Object.keys(REAGENT_CLASSES)[0] as ReagentClass;

export function createExampleData(): DirectoryData {
  return {
    papers: [
      {type:'paper', id:'p99000101', pmid:99000101, year:2024, au:'Doe J', title:'Example case report of a GENE1 variant.', jr:'Example J', url:'https://pubmed.ncbi.nlm.nih.gov/99000101/', group, kind:'Case report', areas:[area], authors:['Doe J', 'Roe R'], nrep:'1 child', inst:'Example University', contacts:[['Jane Doe', 'jane.doe@example.org']], variants:['NM_000000.1 c.100C>T p.(Arg34Ter), de novo'], fulltext:true},
      {type:'paper', id:'p-example-doi', pmid:null, doi:'10.5555/example-study', year:2025, au:'Roe R', title:'Example lab study of Gene1 in mice.', jr:'Example Lab J', url:'https://doi.org/10.5555/example-study', group, kind:'Mouse study', areas:[area], species:['Mouse'], authors:['Roe R']},
    ],
    models: [
      {type:'model', id:'m-example', name:'<i>Gene1</i> knockout mouse', plain:'Gene1 knockout mouse', what:'Whole-body knockout mouse', organism:'Mouse', col:'mouse', access:'authors', where:'Ask the authors', year:2025, areas:[area], refs:['10.5555/example-study'], uses:[
        {status:'verified', doi:'10.5555/example-study', year:2025, au:'Roe R', jr:'Example Lab J', app:'Behavior and RNA-seq', lab:'Roe lab', src:'Full text'}
      ]},
    ],
    antibodies: [
      {type:'antibody', id:'a-EX001', name:'EX-001', brand:'Example Antibodies', host:'Rabbit polyclonal', apps:'WB, IHC', react:'Human, mouse', access:'vendor', where:'Example Antibodies', url:'https://example.org/antibodies/ex-001', areas:[area], col:'reagents', citeab:1, uses:[
        {status:'verified', doi:'10.5555/example-study', year:2025, au:'Roe R', jr:'Example Lab J', app:'WB', sample:'Mouse brain, knockout vs control', ko:true, aboutGene:true, src:'Full text'}
      ]},
    ],
    reagents: [
      {type:'reagent', id:'rg-example', rclass, species:['Human'], name:'Example GENE1 reagent', what:'What the reagent is and what it was used for', access:'vendor', where:'Example Reagents', url:'https://example.org/reagents/1', areas:[area], col:'reagents', refs:[99000102]},
    ],
    datasets: [
      {type:'dataset', id:'d-example', species:['Mouse'], name:'GEO GSE000000: Gene1 knockout RNA-seq', what:'Bulk RNA-seq of knockout and control brain', access:'open', where:'GEO', url:'https://example.org/geo/GSE000000', areas:[area], col:'data', refs:['10.5555/example-study']},
    ],
    references: [
      {type:'reference', id:'r-example', species:['Human'], name:'Gene database entry: GENE1', what:'Gene summary and identifiers', access:'open', where:'Example database', url:'https://example.org/gene/GENE1', areas:[area], col:'data'},
      {type:'tool', rclass:'tool', id:'r-example-tool', species:['Human'], name:'Example analysis tool', what:'Open-source pipeline that handles GENE1 data', access:'open', where:'GitHub', url:'https://example.org/tool', areas:[area], col:'data'},
    ],
    services: [
      {type:'service', id:'s-example', species:['Human'], name:'Example clinical test', what:'Clinical test that includes GENE1', access:'clinician', where:'Example Lab', url:'https://example.org/test', areas:[area], col:'data', contacts:[['Example Lab', 'lab@example.org']]},
    ],
    partners: [
      {type:'org', id:'o-example', name:'Example Foundation', what:'Patient organization', url:'https://example.org', areas:[]},
    ],
    gaps: [
      {type:'gap', id:'g-example', species:['Human'], name:'No patient cell lines deposited', what:'Why this resource is missing and who could help', areas:[area], col:'patient'},
    ],
    citationStubs: [
      {pmid:99000102, au:'Poe P', year:2023, jr:'Example Cancer J', url:'https://pubmed.ncbi.nlm.nih.gov/99000102/', authors:['Poe P']},
    ],
    asOf: '2026-01-01T00:00Z',
  };
}
