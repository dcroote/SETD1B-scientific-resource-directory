/* The example directory's records: one or two of each kind, as a starting point for a
   directory about another gene. Copy the records you need into content/data/ and replace
   every value. All names, identifiers and links are placeholders.
   CI builds and tests this folder as a second directory (pnpm verify:example). */
import type { DirectoryData } from "../../../src/types.ts";

const asOf = '2026-01-01T00:00Z';

export function createDirectoryData(): DirectoryData {
  return {
    papers: [
      {type:'paper', id:'p99000101', pmid:99000101, doi:'10.5555/example-case', year:2024, au:'Doe J', title:'Example case report of an EXMPL1 variant.', jr:'Example J', url:'https://pubmed.ncbi.nlm.nih.gov/99000101/', group:'patients', kind:'Case report', areas:['clinical'], authors:['Doe J', 'Roe R'], nrep:'1 child', inst:'Example University', contacts:[['Jane Doe', 'jane.doe@example.org']], variants:['NM_000000.1 c.100C>T p.(Arg34Ter), de novo'], fulltext:true},
      {type:'paper', id:'p-example-doi', pmid:null, doi:'10.5555/example-study', year:2025, au:'Roe R', title:'Example lab study of Exmpl1 in mice.', jr:'Example Lab J', url:'https://doi.org/10.5555/example-study', group:'lab', kind:'Mouse study', areas:['models'], species:['Mouse'], authors:['Roe R'], fulltext:true},
    ],
    models: [
      {type:'model', id:'m-example', name:'<i>Exmpl1</i> knockout mouse', plain:'Exmpl1 knockout mouse', what:'Whole-body knockout mouse', organism:'Mouse', col:'mouse', access:'authors', where:'Ask the authors', year:2025, areas:['models'], refs:['10.5555/example-study'], uses:[
        {status:'verified', doi:'10.5555/example-study', year:2025, au:'Roe R', jr:'Example Lab J', app:'Behavior and RNA-seq', lab:'Roe lab', src:'Full text'}
      ]},
    ],
    antibodies: [
      {type:'antibody', id:'a-EX001', name:'EX-001', brand:'Example Antibodies', host:'Rabbit polyclonal', apps:'WB, IHC', react:'Human, mouse', access:'vendor', where:'Example Antibodies', url:'https://example.org/antibodies/ex-001', areas:['models'], col:'reagents', citeab:1, uses:[
        {status:'verified', doi:'10.5555/example-study', year:2025, au:'Roe R', jr:'Example Lab J', app:'WB', sample:'Mouse brain, knockout vs control', ko:true, aboutGene:true, src:'Full text'}
      ]},
      {type:'antibody', id:'a-EX002', name:'EX-002', brand:'Example Antibodies', target:'H3K4me3', host:'As sold by vendor', apps:'ChIP', react:'Mouse (as used)', access:'vendor', where:'Example Antibodies', url:'https://example.org/antibodies/ex-002', areas:['models'], col:'reagents'},
    ],
    reagents: [
      {type:'reagent', id:'rg-example', rclass:'crispr', species:['Human'], name:'Example EXMPL1 guide RNA', what:'What the reagent is and what it was used for', access:'vendor', where:'Example Reagents', url:'https://example.org/reagents/1', areas:['models'], col:'reagents', refs:[99000102]},
    ],
    datasets: [
      {type:'dataset', id:'d-example', species:['Mouse'], name:'GEO GSE000000: Exmpl1 knockout RNA-seq', what:'Bulk RNA-seq of knockout and control brain', access:'open', where:'GEO', url:'https://example.org/geo/GSE000000', areas:['models'], col:'data', refs:['10.5555/example-study']},
    ],
    references: [
      {type:'reference', id:'r-example', species:['Human'], name:'Gene database entry: EXMPL1', what:'Gene summary and identifiers', access:'open', where:'Example database', url:'https://example.org/gene/EXMPL1', areas:['clinical'], col:'data'},
      {type:'tool', rclass:'tool', id:'r-example-tool', species:['Human'], name:'Example analysis tool', what:'Open-source pipeline that handles EXMPL1 data', access:'open', where:'GitHub', url:'https://example.org/tool', areas:['clinical'], col:'data'},
    ],
    services: [
      {type:'service', id:'s-example', species:['Human'], name:'Example clinical test', what:'Clinical test that includes EXMPL1', access:'clinician', where:'Example Lab', url:'https://example.org/test', areas:['clinical'], col:'data', contacts:[['Example Lab', 'lab@example.org']]},
    ],
    partners: [
      {type:'org', id:'o-example', name:'Example Foundation', what:'Patient organization', url:'https://example.org', areas:[]},
    ],
    gaps: [
      {type:'gap', id:'g-example', species:['Human'], name:'No patient cell lines deposited', what:'Why this resource is missing and who could help', areas:['models'], col:'patient'},
    ],
    citationStubs: [
      {pmid:99000102, au:'Poe P', year:2023, jr:'Example Cancer J', url:'https://pubmed.ncbi.nlm.nih.gov/99000102/', authors:['Poe P']},
    ],
    asOf,
  };
}
