/* SETD1B resource inventory — shared prototype dataset (as of 2026-10-30).
   Sources: PubMed search "SETD1B" (127 hits) + SET1B synonyms, MGI, IMPC, Thermo Fisher,
   Human Protein Atlas, Addgene, Cellosaurus, SFARI Gene, Simons Searchlight, setd1bresearch.org. */
const INV = (() => {
const AREAS = [
  {id:'clinical', name:'Clinical features & genetics', short:'Clinical'},
  {id:'neuro', name:'Brain & neurons', short:'Brain'},
  {id:'devrepro', name:'Development & reproduction', short:'Development'},
  {id:'bloodstress', name:'Blood, cancer & cell stress', short:'Blood & stress'},
  {id:'mechanism', name:'Complex & mechanism', short:'Mechanism'},
  {id:'tools', name:'Tools', short:'Tools'}
];
const pm = id => 'https://pubmed.ncbi.nlm.nih.gov/' + id + '/';
const P = (pmid, year, au, title, jr, group, areas, extra) =>
  Object.assign({type:'paper', id:'p' + pmid, pmid, year, au, title, jr, group, areas, url: pm(pmid)}, extra || {});

const papers = [
  // Human disorder
  P(42827664,2026,'Nakagawa T','Syndromic diabetes and hypergonadotropic hypogonadism in a boy with a 12q24.31-32 chromosomal deletion involving HNF1A, DHX37, and SETD1B.','Clin Pediatr Endocrinol','disorder',['clinical'],{kind:'Case report · deletion'}),
  P(42811910,2026,'Shankar R','Persistence of electroclinical findings in an adult patient with SETD1B-related epilepsy.','Epileptic Disord','disorder',['clinical'],{kind:'Case report'}),
  P(41714828,2026,'Tsang E','Ketogenic Diet as an Epigenetic Therapy in SETD1B-Related Epilepsy.','Ann Clin Transl Neurol','disorder',['clinical'],{kind:'Case report'}),
  P(40763969,2025,'Zhang X','SETD1B gene related epilepsy and language delay: A case report and literature review.','Zhonghua Yi Xue Yi Chuan Xue Za Zhi','disorder',['clinical'],{kind:'Case report',lang:'Chinese'}),
  P(40462431,2025,'Li Y','Clinical characteristics of epilepsy with intellectual disability associated with SETD1B gene in three pediatric cases and a literature review.','Zhongguo Dang Dai Er Ke Za Zhi','disorder',['clinical'],{kind:'Case series',lang:'Chinese'}),
  P(39765123,2025,'Zhang G','SETD1B variants associated with absence seizures.','Eur J Paediatr Neurol','disorder',['clinical'],{kind:'Case series'}),
  P(35977817,2025,'Correction','Correction: SETD1B-associated neurodevelopmental disorder.','J Med Genet','disorder',['clinical'],{kind:'Correction'}),
  P(39169470,2024,'Ünsel-Bolat G','Phenotypes of autism spectrum disorder and schizoaffective disorder associated with SETD1B gene but without intellectual disability and seizures.','Int J Dev Neurosci','disorder',['clinical'],{kind:'Case report'}),
  P(38313655,2024,'Ding L','Mental retardation, seizures and language delay caused by new SETD1B mutations: Three case reports.','World J Clin Cases','disorder',['clinical'],{kind:'Case series'}),
  P(38108116,2024,'Ng VHL','Epilepsy with eyelid myoclonia with atonic seizures and generalized paroxysmal fast activity: A novel electroclinical phenotype associated with SETD1B pathogenic variant.','Epileptic Disord','disorder',['clinical'],{kind:'Case report'}),
  P(38048716,2024,'Tiwari R','Phenotypic spectrum of SETD1B-related disorder: Myoclonic absence seizures and concurrent intellectual disability - Insights from two cases.','Seizure','disorder',['clinical'],{kind:'Case series'}),
  P(36173874,2022,'Roston A','SETD1B-Related Neurodevelopmental Disorder.','GeneReviews','disorder',['clinical'],{kind:'Clinical review',milestone:'GeneReviews chapter published'}),
  P(35385430,2022,'Weng R','Connectome Analysis in an Individual with SETD1B-Related Neurodevelopmental Disorder and Epilepsy.','J Dev Behav Pediatr','disorder',['clinical','neuro'],{kind:'Case report · imaging'}),
  P(34345025,2021,'Weerts MJA','Delineating the molecular and phenotypic spectrum of the SETD1B-related syndrome.','Genet Med','disorder',['clinical'],{kind:'Cohort',milestone:'Largest cohort defines the syndrome'}),
  P(32546566,2021,'Roston A','SETD1B-associated neurodevelopmental disorder.','J Med Genet','disorder',['clinical'],{kind:'Cohort'}),
  P(31685013,2019,'Krzyzewska IM','A genome-wide DNA methylation signature for SETD1B-related syndrome.','Clin Epigenetics','disorder',['clinical'],{kind:'Biomarker',milestone:'DNA methylation signature described'}),
  P(31440728,2019,'Hiraide T','De novo variants in SETD1B cause intellectual disability, autism spectrum disorder, and epilepsy with myoclonic absences.','Epilepsia Open','disorder',['clinical'],{kind:'Case series'}),
  P(31110234,2019,'Den K','A novel de novo frameshift variant in SETD1B causes epilepsy.','J Hum Genet','disorder',['clinical'],{kind:'Case report'}),
  P(29322246,2018,'Hiraide T','De novo variants in SETD1B are associated with intellectual disability, epilepsy and autism.','Hum Genet','disorder',['clinical'],{kind:'Case series',milestone:'First de novo SETD1B variants in patients'}),
  P(27106595,2016,'Labonne JD','An atypical 12q24.31 microdeletion implicates six genes including a histone demethylase KDM2B and a histone methyltransferase SETD1B in syndromic intellectual disability.','Hum Genet','disorder',['clinical'],{kind:'Case report · deletion'}),
  P(25428890,2015,'Palumbo O','Microdeletion of 12q24.31: report of a girl with intellectual disability, stereotypies, seizures and facial dysmorphisms.','Am J Med Genet A','disorder',['clinical'],{kind:'Case report · deletion',milestone:'First 12q24.31 microdeletion report'}),
  // Cohorts
  P(41386636,2026,'Sahu P','Uncovering common genetic risk factors in migraine and epilepsy through whole exome sequencing.','Epileptic Disord','cohort',['clinical'],{kind:'Sequencing cohort'}),
  P(39695270,2025,'Magee K','Ultra-rare monogenic disorders frequently detected among sex chromosome aneuploidy patients with atypical findings.','J Hum Genet','cohort',['clinical'],{kind:'Sequencing cohort'}),
  P(39632905,2024,'Gogate A','The genetic landscape of autism spectrum disorder in an ancestrally diverse cohort.','NPJ Genom Med','cohort',['clinical'],{kind:'Sequencing cohort'}),
  P(39096015,2024,'Viswanathan S','Solving the Etiology of Developmental and Epileptic Encephalopathy with Spike-Wave Activation in Sleep (D/EE-SWAS).','Ann Neurol','cohort',['clinical'],{kind:'Sequencing cohort'}),
  P(38125836,2023,'Witzel MGW','Prospective evaluation of NGS-based sequencing in epilepsy patients: results of seven NASGE-associated diagnostic laboratories.','Front Neurol','cohort',['clinical'],{kind:'Sequencing cohort'}),
  P(38114583,2023,'Pande S','De novo variants underlying monogenic syndromes with intellectual disability in a neurodevelopmental cohort from India.','Eur J Hum Genet','cohort',['clinical'],{kind:'Sequencing cohort'}),
  P(36919607,2023,'Yüksel Ülker A','An investigation of the etiology and follow-up findings in 35 children with overgrowth syndromes, including biallelic SUZ12 variant.','Am J Med Genet A','cohort',['clinical'],{kind:'Sequencing cohort'}),
  P(35183220,2022,'Álvarez-Mora MI','Diagnostic yield of next-generation sequencing in 87 families with neurodevelopmental disorders.','Orphanet J Rare Dis','cohort',['clinical'],{kind:'Sequencing cohort'}),
  // Biology papers list species studied in the methods or structure record. Reviews list organisms
  // covered in their own right. Xenograft hosts and cells used only for antibody validation are excluded.
  P(41933071,2026,'Ren X','Ythdf2/Setd1b regulatory axis is essential for cerebellar development through regulating epigenetic reprogramming.','Mol Psychiatry','biology',['neuro'],{species:['Mouse'], kind:'Mouse study'}),
  P(40033033,2025,'Lin Z','SETD1B-mediated broad H3K4me3 controls proper temporal patterns of gene expression critical for spermatid development.','Cell Res','biology',['germline'],{species:['Mouse'], kind:'Mouse study'}),
  P(41087863,2025,'Wit N','Mapping SET1B chromatin interactions with DamID using DamMapper, a comprehensive Snakemake workflow.','BMC Genomics','biology',['mechanism','tools'],{species:['Human'], kind:'Method',alias:'SET1B'}),
  P(37030068,2023,'Bao S','Molecular insight into the SETD1A/B N-terminal region and its interaction with WDR82.','Biochem Biophys Res Commun','biology',['mechanism'],{species:['Human'], kind:'Structural biology'}),
  P(37790395,2023,'Tsukahara T','Division of labor among H3K4 Methyltransferases Defines Distinct Facets of Homeostatic Plasticity.','bioRxiv (preprint)','biology',['neuro'],{species:['Mouse', 'Rat'], kind:'Neuron study',alias:'SET1B'}),
  P(34806773,2022,'Michurina A','Postnatal expression of the lysine methyltransferase SETD1B is essential for learning and the regulation of neuron-enriched genes.','EMBO J','biology',['neuro'],{species:['Mouse'], kind:'Mouse study',milestone:'Neuron knockout links SETD1B to learning'}),
  P(35137160,2022,'Hanna CW','Loss of histone methyltransferase SETD1B in oogenesis results in the redistribution of genomic histone 3 lysine 4 trimethylation.','Nucleic Acids Res','biology',['germline'],{species:['Mouse'], kind:'Mouse study'}),
  P(35196069,2022,'Nacarelli T','The methyltransferase enzymes KMT2D, SETD1B, and ASH1L are key mediators of both metabolic and epigenetic changes during cellular senescence.','Mol Biol Cell','biology',['stress'],{species:['Human'], kind:'Cell study'}),
  P(34155378,2021,'Ortmann BM','The HIF complex recruits the histone methyltransferase SET1B to activate specific hypoxia-inducible genes.','Nat Genet','biology',['stress','mechanism'],{species:['Human'], kind:'Cell study',alias:'SET1B'}),
  P(32389824,2020,'Kranz A','The role of SETD1A and SETD1B in development and disease.','Biochim Biophys Acta Gene Regul Mech','biology',['mechanism','embryo'],{species:['Human', 'Mouse', 'Drosophila', 'C. elegans', 'Yeast'], kind:'Review'}),
  P(33006969,2020,'Förster B','Mycolactone induces cell death by SETD1B-dependent degradation of glutathione.','PLoS Negl Trop Dis','biology',['stress'],{species:['Human'], kind:'Cell study'}),
  P(29916805,2018,'Schmidt K','The H3K4 methyltransferase Setd1b is essential for hematopoietic stem and progenitor cell homeostasis in mice.','eLife','biology',['blood'],{species:['Mouse'], kind:'Mouse study'}),
  P(28619824,2017,'Brici D','Setd1b, encoding a histone 3 lysine 4 methyltransferase, is a maternal effect gene required for the oogenic gene expression program.','Development','biology',['germline'],{species:['Mouse'], kind:'Mouse study'}),
  P(27519569,2016,'Lin H','The MLL/Setd1b methyltransferase is required for the Spemann’s organizer gene activation in Xenopus.','Mech Dev','biology',['embryo'],{species:['Xenopus'], kind:'Xenopus study'}),
  P(24550110,2014,'Bledau AS','The H3K4 methyltransferase Setd1a is first required at the epiblast stage, whereas Setd1b becomes essential after gastrulation.','Development','biology',['embryo'],{species:['Mouse'], kind:'Mouse study',milestone:'Mouse knockout: Setd1b essential after gastrulation'}),
  P(22927943,2012,'Lee JH','Rbm15-Mkl1 interacts with the Setd1b histone H3-Lys4 methyltransferase via a SPOC domain that is required for cytokine-independent proliferation.','PLoS One','biology',['blood','mechanism'],{species:['Human', 'Mouse'], kind:'Biochemistry'}),
  P(17355966,2007,'Lee JH','Identification and characterization of the human Set1B histone H3-Lys4 methyltransferase complex.','J Biol Chem','biology',['mechanism'],{species:['Human'], kind:'Biochemistry',alias:'SET1B',milestone:'Human SET1B complex identified'}),
  // SETD1B models built in tumor and leukemia cells, kept for their biology
  P(41941749,2026,'Ortmann BM','SET1B Drives Sustained HIF Activity and Disease Progression in Clear-Cell Renal Cell Carcinoma.','Cancer Res','biology',['stress'],{species:['Human'], kind:'Cell & tumor study',alias:'SET1B'}),
  P(40341256,2025,'Izumi S','Regulation of H3K4me3 breadth and MYC expression by the SETD1B catalytic domain in MLL-rearranged leukemia.','Leukemia','biology',['blood'],{species:['Human', 'Mouse'], kind:'Leukemia cell study'}),
];

const IMPC = 'https://www.mousephenotype.org/data/genes/MGI:2652820';
const models = [
  {type:'model', id:'m-impc', name:'<i>Setd1b</i><sup>tm1.2(IMPC)Wtsi</sup>', plain:'Setd1b tm1.2(IMPC)Wtsi', what:'Whole-body knockout mouse', organism:'Mouse', col:'mouse', access:'repository', where:'IMPC (Wellcome Sanger)', url:IMPC, areas:['tools','embryo'], note:'Phenotyped by IMPC: 4 of 15 tested body systems affected.'},
  {type:'model', id:'m-komp', name:'<i>Setd1b</i><sup>tm1(KOMP)Wtsi</sup>', plain:'Setd1b tm1(KOMP)Wtsi', what:'Knockout ES cells and targeting vector', organism:'Mouse', col:'mouse', access:'repository', where:'KOMP repository', url:IMPC, areas:['tools'], note:'For making new mouse lines.'},
  {type:'model', id:'m-flox', name:'Conditional (floxed) <i>Setd1b</i>', plain:'Conditional floxed Setd1b mouse', what:'Conditional mouse allele', organism:'Mouse', col:'mouse', access:'authors', where:'Ask the authors', year:2014, areas:['embryo','blood'], refs:[24550110,29916805]},
  {type:'model', id:'m-forebrain', name:'Forebrain neuron <i>Setd1b</i> knockout', plain:'Forebrain neuron Setd1b knockout mouse', what:'Tissue-specific knockout mouse', organism:'Mouse', col:'mouse', access:'authors', where:'Ask the authors', year:2022, areas:['neuro'], refs:[34806773]},
  {type:'model', id:'m-oocyte', name:'Oocyte <i>Setd1b</i> knockout', plain:'Oocyte Setd1b knockout mouse', what:'Tissue-specific knockout mouse', organism:'Mouse', col:'mouse', access:'authors', where:'Ask the authors', year:2017, areas:['germline'], refs:[28619824,35137160]},
  {type:'model', id:'m-germ', name:'Germ cell <i>Setd1b</i> model', plain:'Germ cell Setd1b mouse model', what:'Mouse model', organism:'Mouse', col:'mouse', access:'authors', where:'Ask the authors', year:2025, areas:['germline'], refs:[40033033], confirm:true},
  {type:'model', id:'m-cereb', name:'Cerebellar <i>Ythdf2/Setd1b</i> model', plain:'Cerebellar Ythdf2/Setd1b mouse model', what:'Mouse model', organism:'Mouse', col:'mouse', access:'authors', where:'Ask the authors', year:2026, areas:['neuro'], refs:[41933071], confirm:true},
  {type:'model', id:'m-xen', name:'<i>Xenopus</i> setd1b knockdown', plain:'Xenopus setd1b knockdown', what:'Embryo knockdown', organism:'Xenopus', col:'organisms', access:'authors', where:'Ask the authors', year:2016, areas:['embryo'], refs:[27519569]},
  {type:'model', id:'m-hif', name:'Human cells lacking SET1B (hypoxia)', plain:'Human SET1B-loss cell lines (hypoxia studies)', what:'Human cell lines', organism:'Human cells', col:'cells', access:'authors', where:'Ask the authors', year:2021, areas:['stress'], refs:[34155378,41941749]},
  {type:'model', id:'m-leuk', name:'Leukemia cells, SETD1B catalytic domain', plain:'MLL-rearranged leukemia cells, SETD1B catalytic domain', what:'Human cell lines', organism:'Human cells', col:'cells', access:'authors', where:'Ask the authors', year:2025, areas:['blood'], refs:[40341256]}
];

const TF = 'https://www.thermofisher.com/antibody/primary/target/setd1b';
const HPA = 'https://www.proteinatlas.org/ENSG00000139718-SETD1B';
const A = (cat, brand, apps, react, url) => ({type:'antibody', id:'a-' + cat.replace(/[^a-z0-9]/gi,''), name:cat, brand, apps, react, host:'Rabbit polyclonal', access:'vendor', where:brand, url, areas:['tools'], col:'reagents'});
const antibodies = [
  A('55005-1-AP','Proteintech','WB, IHC, IF, IP, ChIP','Human, mouse',TF),
  A('A302-280A','Bethyl','WB, IP','Human',TF),
  A('A302-281A','Bethyl','WB, IP','Human',TF),
  A('IHC-00641','Bethyl','IHC','Human',TF),
  A('PA5-116923','Invitrogen','WB, ELISA','Human, mouse, rat',TF),
  A('PA5-40072','Invitrogen','WB, ELISA','Mouse',TF),
  A('PA5-54491','Invitrogen','IHC, IF','Human',TF),
  A('PA5-66255','Invitrogen','IF','Human',TF),
  A('HPA021667','Atlas Antibodies (HPA)','IHC, IF','Human',HPA),
  A('HPA059412','Atlas Antibodies (HPA)','IHC, IF','Human',HPA)
];

// Species on references, tools, services and open needs describe the subject of each entry.
const references = [
  {type:'reference', id:'r-genereviews', species:['Human'], name:'GeneReviews: SETD1B-Related Neurodevelopmental Disorder', what:'Clinical summary of 38 reported individuals; revised February 2025', access:'open', where:'NCBI Bookshelf', url:pm(36173874), areas:['clinical'], col:'data', refs:[36173874]},
  {type:'reference', id:'r-sfari', species:['Human'], name:'SFARI Gene: SETD1B', what:'Score 2S, 29 reports, 69 rare variants', access:'open', where:'SFARI Gene', url:'https://gene.sfari.org/database/human-gene/SETD1B', areas:['clinical'], col:'data'},
  {type:'reference', id:'r-hpa', species:['Human'], name:'Human Protein Atlas: SETD1B', what:'Expression in all tissues and brain regions; nucleoplasm', access:'open', where:'Human Protein Atlas', url:HPA, areas:['tools','neuro'], col:'data'},
  {type:'reference', id:'r-mgi', species:['Mouse'], name:'MGI: Setd1b (MGI:2652820)', what:'24 mouse alleles, 51 repository entries', access:'open', where:'Mouse Genome Informatics', url:'https://www.informatics.jax.org/marker/MGI:2652820', areas:['tools'], col:'data'},
  {type:'reference', id:'r-impc', species:['Mouse'], name:'IMPC: Setd1b', what:'Knockout phenotyping across 15 body systems', access:'open', where:'International Mouse Phenotyping Consortium', url:IMPC, areas:['tools'], col:'data'},
  {type:'reference', id:'r-registry', species:['Human'], name:'SETD1B Contact Registry', what:'Caregiver input for treatment development', access:'open', where:'SETD1B Research Foundation', url:'https://setd1bresearch.org', areas:['clinical'], col:'data'},
  {type:'reference', id:'r-omim', species:['Human'], name:'OMIM 619000: intellectual developmental disorder with seizures and language delay (IDDSELD)', what:'Disorder entry; the gene entry is OMIM 611055', access:'open', where:'OMIM', url:'https://omim.org/entry/619000', areas:['clinical'], col:'data', refs:[36173874]},
  {type:'reference', id:'r-ids', species:['Human'], name:'SETD1B identifiers and transcript numbering', what:'UniProt Q9UPS6. Papers use two transcripts, NM_001353345 and the older NM_015048.1, so the same variant can carry different numbers.', access:'open', where:'UniProt', url:'https://www.uniprot.org/uniprotkb/Q9UPS6', areas:['tools','clinical'], col:'data', refs:[31440728,32546566], note:'Example: Hiraide 2018 p.(Arg1842Trp) and p.(Arg1859Cys) on NM_015048.1 are p.(Arg1885Trp) and p.(Arg1902Cys) on NM_001353345.1 (Hiraide 2019).'},
  {type:'reference', id:'r-genematcher', species:['Human'], name:'GeneMatcher', what:'Matchmaking used to recruit patients in Weerts 2021, Roston 2021 and Krzyzewska 2019', access:'open', where:'GeneMatcher', url:'https://genematcher.org', areas:['clinical'], col:'data', refs:[34345025,32546566,31685013]},
  {type:'reference', id:'r-clingen-dosage', species:['Human'], name:'ClinGen Dosage Sensitivity: SETD1B', what:'Expert curation of haploinsufficiency and triplosensitivity (whether losing or gaining one copy of SETD1B causes disease)', access:'open', where:'ClinGen', url:'https://search.clinicalgenome.org/kb/gene-dosage/SETD1B', areas:['clinical'], col:'data', note:'Scores not copied here yet: the ClinGen site blocks automated reading. Open the page for the current scores.'},
  {type:'service', id:'r-episign-test', species:['Human'], name:'EpiSign clinical methylation test (SETD1B)', what:'Clinical DNA-methylation episignature test; SETD1B is on the EpiSign v5 menu under “intellectual developmental disorder with seizures and language delay” (Conditions with Strong Signatures)', access:'clinician', where:'Greenwood Diagnostic Labs / London Health Sciences Centre', url:'https://ggc.org/wp-content/uploads/2025/10/EpiSign-v5-brochure_Final.pdf', areas:['clinical'], col:'data', refs:[31685013,40730689], note:'Orderable diagnostic test (CPT 0318U) built on the SETD1B episignature (Krzyzewska 2019). Confirmed on the public EpiSign v5 brochure, Nov 2026. In routine use: Smits 2025 (Erasmus MC, EpiSign v1–v4 run at Amsterdam UMC, 2019–2023) reports two targeted SETD1B tests. A de novo pathogenic p.(Arg1902Cys) returned the SETD1B signature (v3); a paternally inherited VUS, p.(Asn1909Thr), did not (v4) and stayed a VUS (Table S1).'},
  {type:'tool', rclass:'tool', id:'r-episignalr', species:['Human'], name:'EpiSignaLR — methylation classifier (incl. SETD1B)', what:'Open-source command-line pipeline that classifies methylation data (Oxford Nanopore, PacBio, or Illumina 5-base) for Mendelian conditions. Ships an LRS-derived ElasticNet+SVM classifier for SETD1B-related disorder (one of three, with Kleefstra and Kabuki) plus array-derived classifiers for 34 conditions (adapted from NSBEpi).', access:'open', where:'GitHub (Miller laboratory)', url:'https://github.com/millerlaboratory/EpiSignaLR', areas:['clinical','tools'], col:'data', refs:[31685013], note:'Software tool, research use only (not for diagnostics). Python ≥3.13 + Conda/Mamba on Linux/Unix; no license stated on the repo as of Nov 2026. Builds on the SETD1B episignature (Krzyzewska 2019).'}
];

const partners = [
  {type:'org', id:'o-odc', name:'Orphan Disease Center · Jumpstart program', what:'Partner listed on the Foundation site', url:'https://setd1bresearch.org', areas:[]},
  {type:'org', id:'o-ren', name:'Rare Epilepsy Network', what:'Partner listed on the Foundation site', url:'https://setd1bresearch.org', areas:[]},
  {type:'org', id:'o-agenda', name:'AGENDA', what:'Partner listed on the Foundation site', url:'https://setd1bresearch.org', areas:[]},
  {type:'org', id:'o-rv', name:'Rare Village', what:'Fiscal sponsor', url:'https://setd1bresearch.org', areas:[]}
];

const COLS = [
  {id:'reports', name:'Clinical reports'},
  {id:'studies', name:'Lab studies'},
  {id:'mouse', name:'Mouse models'},
  {id:'organisms', name:'Other organisms'},
  {id:'cells', name:'Human cell models'},
  {id:'patient', name:'Patient-derived models'},
  {id:'reagents', name:'Reagents'},
  {id:'data', name:'Data & references'}
];
const AUTHORS = {"42827664": ["Nakagawa T", "Shima H", "Kawashima S", "Suzuki D", "Togashi N", "Kikuchi A", "Kanno J"], "42811910": ["Shankar R", "Bukhari A", "Sheikh IS"], "41714828": ["Tsang E", "Gloss BS", "Hayes JP", "Holland AJA", "Menezes MP", "Branson JA", "Mohammad SS", "Yan JJ", "Patel S", "Han VX", "Dale RC"], "40763969": ["Zhang X", "Jin M", "Wang M", "Ma N", "Gao J", "Li J", "Ma Y"], "40462431": ["Li Y", "Pan Z", "Zheng Z", "Zhu SY", "Gong Q", "Yin F", "Peng J", "Chen C"], "39765123": ["Zhang G", "Niu Y", "Xu Z", "Qin J", "Yang Z"], "39169470": ["Ünsel-Bolat G", "Bolat H"], "38313655": ["Ding L", "Wei LW", "Li TS", "Chen J"], "38108116": ["Ng VHL", "Hart F", "Kothur K", "Buckley M", "Harb C", "Gill D"], "38048716": ["Tiwari R", "Viswanathan LG", "Chowdary RM", "Kenchaiah R", "Asranna A", "Sinha S"], "36173874": ["Roston A", "Gibson W"], "35385430": ["Weng R", "Nenning KH", "Schwarz M", "Riedhammer KM", "Brunet T", "Wagner M", "Kasprian G", "Lehrner J", "Zimprich F", "Bonelli SB", "Krenn M"], "34345025": ["Weerts MJA", "Lanko K", "Guzmán-Vega FJ", "Jackson A", "Ramakrishnan R", "Cardona-Londoño KJ", "Peña-Guerra KA", "van Bever Y", "van Paassen BW", "Kievit A", "van Slegtenhorst M", "Allen NM", "Kehoe CM", "Robinson HK", "Pang L", "Banu SH", "Zaman M", "Efthymiou S", "Houlden H", "Järvelä I", "Lauronen L", "Määttä T", "Schrauwen I", "Leal SM", "Ruivenkamp CAL", "Barge-Schaapveld DQCM", "Peeters-Scholte CMPCD", "Galehdari H", "Mazaheri N", "Sisodiya SM", "Harrison V", "Sun A", "Thies J", "Pedroza LA", "Lara-Taranchenko Y", "Chinn IK", "Lupski JR", "Garza-Flores A", "McGlothlin J", "Yang L", "Huang S", "Wang X", "Jewett T", "Rosso G", "Lin X", "Mohammed S", "Merritt JL 2nd", "Mirzaa GM", "Timms AE", "Scheck J", "Elting MW", "Polstra AM", "Schenck L", "Ruzhnikov MRZ", "Vetro A", "Montomoli M", "Guerrini R", "Koboldt DC", "Mosher TM", "Pastore MT", "McBride KL", "Peng J", "Pan Z", "Willemsen M", "Koning S", "Turnpenny PD", "de Vries BBA", "Gilissen C", "Pfundt R", "Lees M", "Braddock SR", "Klemp KC", "Vansenne F", "van Gijn ME", "Quindipan C", "Deardorff MA", "Hamm JA", "Putnam AM", "Baud R", "Walsh L", "Lynch SA", "Baptista J", "Person RE", "Monaghan KG", "Crunk A", "Keller-Ramey J", "Reich A", "Elloumi HZ", "Alders M", "Kerkhof J", "McConkey H", "Haghshenas S", "Maroofian R", "Sadikovic B", "Banka S", "Arold ST", "Barakat TS"], "32546566": ["Roston A", "Evans D", "Gill H", "McKinnon M", "Isidor B", "Cogné B", "Mwenifumbo J", "van Karnebeek C", "An J", "Jones SJM", "Farrer M", "Demos M", "Connolly M", "Gibson WT"], "31685013": ["Krzyzewska IM", "Maas SM", "Henneman P", "Lip KVD", "Venema A", "Baranano K", "Chassevent A", "Aref-Eshghi E", "van Essen AJ", "Fukuda T", "Ikeda H", "Jacquemont M", "Kim HG", "Labalme A", "Lewis SME", "Lesca G", "Madrigal I", "Mahida S", "Matsumoto N", "Rabionet R", "Rajcan-Separovic E", "Qiao Y", "Sadikovic B", "Saitsu H", "Sweetser DA", "Alders M", "Mannens MMAM"], "31440728": ["Hiraide T", "Hattori A", "Ieda D", "Hori I", "Saitoh S", "Nakashima M", "Saitsu H"], "31110234": ["Den K", "Kato M", "Yamaguchi T", "Miyatake S", "Takata A", "Mizuguchi T", "Miyake N", "Mitsuhashi S", "Matsumoto N"], "29322246": ["Hiraide T", "Nakashima M", "Yamoto K", "Fukuda T", "Kato M", "Ikeda H", "Sugie Y", "Aoto K", "Kaname T", "Nakabayashi K", "Ogata T", "Matsumoto N", "Saitsu H"], "27106595": ["Labonne JD", "Lee KH", "Iwase S", "Kong IK", "Diamond MP", "Layman LC", "Kim CH", "Kim HG"], "25428890": ["Palumbo O", "Palumbo P", "Delvecchio M", "Palladino T", "Stallone R", "Crisetti M", "Zelante L", "Carella M"], "41386636": ["Sahu P", "Kashyap S", "Kumar A", "Munshi A"], "39695270": ["Magee K", "McGonigle W", "Pressman R", "Thorson W", "Barbouth D", "Borja NA"], "39632905": ["Gogate A", "Kaur K", "Khalil R", "Bashtawi M", "Morris MA", "Goodspeed K", "Evans P", "Chahrour MH"], "39096015": ["Viswanathan S", "Oliver KL", "Regan BM", "Schneider AL", "Myers CT", "Mehaffey MG", "LaCroix AJ", "Antony J", "Webster R", "Cardamone M", "Subramanian GM", "Chiu ATG", "Roza E", "Teleanu RI", "Malone S", "Leventer RJ", "Gill D", "Berkovic SF", "Hildebrand MS", "Goad BS", "Howell KB", "Symonds JD", "Brunklaus A", "Sadleir LG", "Zuberi SM", "Mefford HC", "Scheffer IE"], "38125836": ["Witzel MGW", "Gebhard C", "Wenzel S", "Kleier S", "Eichhorn B", "Lorenz P", "von der Heyden L", "Kuhn M", "Luedeke M", "Döcker M", "Jüngling J", "Schulte B", "Hörtnagel K", "Glaubitz R", "Knippenberger S", "Teubert A", "Abicht A", "Neuhann TM"], "38114583": ["Pande S", "Majethia P", "Nair K", "Rao LP", "Mascarenhas S", "Kaur N", "do Rosario MC", "Neethukrishna K", "Chaurasia A", "Hunakunti B", "Jadhav N", "Xavier S", "Kumar J", "Bhat V", "Bhavani GS", "Narayanan DL", "Yatheesha BL", "Patil SJ", "Nampoothiri S", "Kamath N", "Aroor S", "Bhat Y R", "Lewis LE", "Sharma S", "Bajaj S", "Sankhyan N", "Siddiqui S", "Nayak SS", "Bielas S", "Girisha KM", "Shukla A"], "36919607": ["Yüksel Ülker A", "Uludağ Alkaya D", "Çağlayan AO", "Usluer E", "Aykut A", "Aslanger A", "Vural M", "Tüysüz B"], "35183220": ["Álvarez-Mora MI", "Sánchez A", "Rodríguez-Revenga L", "Corominas J", "Rabionet R", "Puig S", "Madrigal I"], "41933071": ["Ren X", "Jiang J", "Hu X", "Zhang M", "Li J", "Lu J", "Xia W", "Ding C", "Meng Q", "Huang B"], "40033033": ["Lin Z", "Rong B", "Lyu R", "Zheng Y", "Chen Y", "Yan J", "Wu M", "Gao X", "Tang F", "Lan F", "Tong MH"], "41087863": ["Wit N", "Bertlin J", "Hynes-Allen A", "van den Ameele J", "Nathan J"], "37030068": ["Bao S", "Xu C"], "37790395": ["Tsukahara T", "Kethireddy S", "Bonefas K", "Chen A", "Sutton BL", "Dou Y", "Iwase S", "Sutton MA"], "34806773": ["Michurina A", "Sakib MS", "Kerimoglu C", "Krüger DM", "Kaurani L", "Islam MR", "Joshi PD", "Schröder S", "Centeno TP", "Zhou J", "Pradhan R", "Cha J", "Xu X", "Eichele G", "Zeisberg EM", "Kranz A", "Stewart AF", "Fischer A"], "35137160": ["Hanna CW", "Huang J", "Belton C", "Reinhardt S", "Dahl A", "Andrews S", "Stewart AF", "Kranz A", "Kelsey G"], "35196069": ["Nacarelli T", "Azar A", "Potnis M", "Johannes G", "Mell J", "Johnson FB", "Brown-Borg H", "Noguchi E", "Sell C"], "34155378": ["Ortmann BM", "Burrows N", "Lobb IT", "Arnaiz E", "Wit N", "Bailey PSJ", "Jordon LH", "Lombardi O", "Peñalver A", "McCaffrey J", "Seear R", "Mole DR", "Ratcliffe PJ", "Maxwell PH", "Nathan JA"], "32389824": ["Kranz A", "Anastassiadis K"], "33006969": ["Förster B", "Demangel C", "Thye T"], "17355966": ["Lee JH", "Tate CM", "You JS", "Skalnik DG"], "22927943": ["Lee JH", "Skalnik DG"], "24550110": ["Bledau AS", "Schmidt K", "Neumann K", "Hill U", "Ciotta G", "Gupta A", "Torres DC", "Fu J", "Kranz A", "Stewart AF", "Anastassiadis K"], "27519569": ["Lin H", "Min Z", "Tao Q"], "28619824": ["Brici D", "Zhang Q", "Reinhardt S", "Dahl A", "Hartmann H", "Schmidt K", "Goveas N", "Huang J", "Gahurova L", "Kelsey G", "Anastassiadis K", "Stewart AF", "Kranz A"], "29916805": ["Schmidt K", "Zhang Q", "Tasdogan A", "Petzold A", "Dahl A", "Arneth BM", "Slany R", "Fehling HJ", "Kranz A", "Stewart AF", "Anastassiadis K"], "39235528": ["Portelinha A", "Wang S", "Parsa S", "Jiang M", "Gorelick AN", "Mohanty S", "Sharma S", "de Stanchina E", "Berishaj M", "Zhao C", "Heward J", "Aryal NK", "Tavana O", "Wen J", "Fitzgibbon J", "Dogan A", "Younes A", "Melnick AM", "Wendel HG"], "40341256": ["Izumi S", "Ohtani K", "Matsumoto M", "Shibata S", "Rahmutulla B", "Fukuyo M", "Nishimoto M", "Miyagawa H", "Sakaida E", "Yokote K", "Kitabayashi I", "Araki K", "Kaneda A", "Hoshii T"], "41941749": ["Ortmann BM", "Pauzaite T", "Bertlin JAC", "Seear RV", "Arnaiz E", "Marzec LW", "Handyside A", "Bowker LM", "Barnett SE", "Harcourt K", "Lin S", "Salman AM", "Wilson L", "Harris AL", "Stewart GD", "Hepburn A", "Clare S", "Robson CN", "Coulson JM", "Speak AO", "Nathan JA"]};
papers.forEach(p => { p.authors = AUTHORS[p.pmid] || []; });
/* ---------- Full-text curation from the Resource Hub project PDFs (Oct 2026) ---------- */
const byId = arr => id => arr.find(x => x.id === id);
const doiUrl = d => 'https://doi.org/' + d;
const pp = papers.find.bind(papers);
const enrich = (pmid, o) => { const p = pp(x => x.pmid === pmid); if (p) Object.assign(p, o); };

// Paper-level details (all as printed in each paper)
enrich(36173874, {nrep:'Summary of 38 reported individuals (no new cases)', inst:'University of British Columbia, Vancouver, Canada', contacts:[['Alexandra Roston','alexandra.roston@phsa.ca'],['William T. Gibson','wtgibson@bcchr.ca']], notes:'Revised 27 Feb 2025. Lists OMIM 619000 (IDDSELD) and 611055 (SETD1B). The 2025 revision adds that Dr Gibson reviews SETD1B variants of uncertain significance.', fulltext:true});
enrich(38048716, {nrep:'2 boys (8 and 7 years)', inst:'NIMHANS, Bangalore, India', contacts:[['Sanjib Sinha','sanjib_sinha2004@yahoo.co.in']], variants:['NM_001353345.2 c.553C>T p.(Arg185Ter), de novo, pathogenic','NM_001353345.2 c.1145dup p.(Pro383ThrfsTer59), likely pathogenic'], data:'No data deposited.', fulltext:true});
enrich(41714828, {nrep:'1 boy (4.5 years)', inst:'Children’s Hospital at Westmead, University of Sydney, Australia', contacts:[['Russell C. Dale','russell.dale@sydney.edu.au']], variants:['c.5686A>G p.(Lys1896Glu), de novo, likely pathogenic'], data:'Single-cell RNA-seq deposited in GEO (GSE319821).', fulltext:true});
enrich(42811910, {doi:'10.1002/epd2.70414', nrep:'1 woman (24 years)', inst:'University of Texas Southwestern Medical Center, Dallas, USA', contacts:[['Irfan S. Sheikh','irfan.sheikh@utsouthwestern.edu']], variants:['c.2241dup p.(Phe748Leufs*94), exon 6, pathogenic (whole exome); no transcript stated, but the name is the same on NM_001353345.1 and NM_015048.1 (the two coding sequences are identical up to codon 1043; checked 27 Nov 2026)','Not detected in the mother; inheritance not definitively established'], data:'From the corresponding author on reasonable request, de-identified and subject to ethical and institutional restrictions.', notes:'Diagnosed in adulthood. Seizures from age 9 (absence; EEG 3 Hz spike-and-wave). EMU at 21 captured 11 electroclinical seizures; interictal generalized spike/polyspike-and-wave with bifrontal predominance and intermittent left frontocentral predominance (Fig. 1). Seizure control achieved with valproate and zonisamide after VNS, lamotrigine, cenobamate, clobazam and others. MRI at 13 and 21 unremarkable.', fulltext:true});
enrich(39096015, {nrep:'1 individual with SETD1B among 101 with D/EE-SWAS', inst:'Epilepsy Research Centre, University of Melbourne, Australia', contacts:[['Ingrid E. Scheffer','scheffer@unimelb.edu.au']], variants:['Listed in Supplementary Table S1'], data:'Available on reasonable request to academic researchers with ethics approval.', notes:'Names SETD1B as a new gene for epilepsy with spike-wave activation in sleep.', fulltext:true});
enrich(35385430, {nrep:'1 man (24 years), followed into adulthood', inst:'Medical University of Vienna, Austria; Technical University of Munich, Germany', contacts:[['Martin Krenn','martin.krenn@meduniwien.ac.at']], variants:['NM_015048.1 c.5699A>G p.(Tyr1900Cys), de novo, likely pathogenic (SET domain)'], data:'No data deposited. Task and resting-state fMRI.', fulltext:true});
enrich(40763969, {nrep:'1 girl (6 years)', inst:'Third Affiliated Hospital of Zhengzhou University, China', variants:['c.5582G>A p.(Cys1961Tyr), de novo, likely pathogenic'], notes:'Only the English abstract was machine-readable in the project copy.', fulltext:true});
enrich(39765123, {nrep:'4 girls; review of 54 individuals', inst:'Peking University People’s Hospital, Beijing, China', contacts:[['Zhixian Yang','zhixian.yang@163.com'],['Jiong Qin','qinjiong@pkuph.edu.cn']], variants:['NM_001353345.2 c.4516dup p.(Ala1506Glyfs*61)','NM_001353345.2 c.1362_1369dup p.(Pro457Argfs*54)','NM_001353345.2 c.4781del p.(Pro1594Hisfs*6)','NM_001353345.2 c.3202dup p.(Glu1068Glyfs*37)'], data:'On request. Supplementary Table S1 compiles 54 individuals.', fulltext:true});
enrich(31110234, {nrep:'1 girl', inst:'Yokohama City University, Japan', contacts:[['Naomichi Matsumoto','naomat@yokohama-cu.ac.jp']], variants:['NM_015048.1 c.5644_5647del p.(Ile1882Serfs*118), de novo'], notes:'Only page 1 of 7 was machine-readable in the project copy; methods and funding not checked.', fulltext:'partial'});
enrich(31440728, {nrep:'1 boy (8 years)', inst:'Hamamatsu University School of Medicine, Japan', contacts:[['Mitsuko Nakashima','mnakashi@hama-med.ac.jp']], variants:['NM_001353345.1 c.386T>G p.(Val129Gly), de novo, likely pathogenic (RRM domain)'], notes:'Re-annotates the two Hiraide 2018 variants on NM_001353345.1 as p.(Arg1885Trp) and p.(Arg1902Cys). Funded in part by AMED IRUD Beyond.', fulltext:true});
enrich(29322246, {nrep:'2 (from 337 epilepsy trios)', inst:'Hamamatsu University School of Medicine; Yokohama City University, Japan', contacts:[['Naomichi Matsumoto','naomat@yokohama-cu.ac.jp'],['Hirotomo Saitsu','hsaitsu@yokohama-cu.ac.jp']], variants:['NM_015048.1 c.5524C>T p.(Arg1842Trp), de novo, likely pathogenic','NM_015048.1 c.5575C>T p.(Arg1859Cys), de novo, likely pathogenic'], fulltext:true});
enrich(38313655, {nrep:'3 children', inst:'Children’s Hospital of Nanjing Medical University, China', contacts:[['Jing Chen','dr.chenj@njmu.edu.cn']], variants:['c.5473C>T p.(Arg1825Trp)','c.4120C>T p.(Gln1374*)','c.14_15insC p.(His5Hisfs*33)','No transcript stated; all absent in parents'], fulltext:true});
enrich(34345025, {nrep:'36 new individuals (24 male, 12 female)', inst:'Erasmus MC, Rotterdam, Netherlands', contacts:[['Tahsin Stefan Barakat','t.barakat@erasmusmc.nl']], variants:['33 variants (8 truncating, 23 missense, 1 extension, 1 in-frame inversion) in Table 1 and Supplementary Table S1 (NM_001353345)','Includes 2 compound-heterozygous and 2 homozygous (sibling) cases'], data:'Data from the corresponding author, except raw exome/genome data, which consent does not allow sharing.', notes:'Recruited through GeneMatcher, the Dutch Datasharing Initiative and collaborators. Functional work: FLAG-SETD1B variants in HEK293 cells, nuclear localization, thermal shift, episignature in 9 individuals.', fulltext:true});
enrich(32546566, {nrep:'4 new individuals; replication in 207 epilepsy cases (EPGEN)', inst:'University of British Columbia, Vancouver, Canada', contacts:[['Alexandra Roston','alexandra.roston@phsa.ca']], variants:['NM_001353345.1 c.2932C>T p.(Gln978Ter)','NM_001353345.1 c.3964C>T p.(Gln1322Ter)','NM_001353345.1 c.5589+1G>A','NM_001353345.1 c.5833T>C p.(Phe1945Leu) (printed as T>P; fixed by the 2025 correction)'], data:'De-identified data from the CAUSES and EPGEN studies (UBC).', fulltext:true});
enrich(35977817, {notes:'Confirms c.5833T>C p.(Phe1945Leu) in Roston 2021.'});
enrich(31685013, {nrep:'13 analyzed (8 not previously reported) and 60 controls', inst:'Amsterdam UMC, Netherlands', contacts:[['M. Alders','m.alders@amsterdamumc.nl']], variants:['p.Arg1301*, p.Arg1902Cys (x2), p.Arg1885Trp (x2): signature-positive','p.Glu1692del, p.Glu1160Lys: VUS, signature-negative','Plus 12q24.31 deletions (Table 1)'], data:'Signature CpG list in Additional file 2, Table S2 (3,340 CpGs). Array data on request. Illumina MethylationEPIC.', fulltext:true});
enrich(27106595, {nrep:'1 boy (3 years)', inst:'Augusta University, Medical College of Georgia, USA', contacts:[['Hyung-Goo Kim','kimfarang@gmail.com']], variants:['360 kb de novo deletion chr12:121,908,905-122,269,437 (hg19) including KDM2B and SETD1B'], data:'Primers in Table S1. Compares DECIPHER 251274, 259210, 272960.', notes:'Made lymphoblastoid cell lines from the patient, brother and father. Zebrafish in situ expression of the candidate genes.', fulltext:true});
enrich(25428890, {nrep:'1 girl (11 years)', inst:'IRCCS Casa Sollievo della Sofferenza, San Giovanni Rotondo, Italy', contacts:[['Massimo Carella','m.carella@operapadrepio.it']], variants:['arr[hg19] 12q24.31(121,887,158-123,552,213)x1 dn, about 1.66 Mb, 31 genes'], data:'Affymetrix SNP 6.0. No deposit.', fulltext:true});
enrich(38108116, {nrep:'1 girl (9 years)', inst:'Children’s Hospital at Westmead, Sydney, Australia', contacts:[['Deepak Gill','deepak.gill@health.nsw.gov.au']], variants:['NM_001353345.2 c.5654G>A p.(Arg1885Gln), de novo, pathogenic'], notes:'Missed on genome sequencing in 2018; found on trio exome reanalysis in 2021.', fulltext:true});
enrich(40462431, {nrep:'3 children; review of 54 individuals', inst:'Xiangya Hospital, Central South University, China', contacts:[['Chen Chen','985882728@qq.com']], variants:['NM_001353345.2 c.5184_5185del p.(Ala1730*), de novo, pathogenic','NM_001353345.2 c.5502C>G p.(Ser1834Arg), inheritance unknown, VUS','NM_001353345.2 c.4393dup p.(Leu1465Profs*59), de novo, pathogenic'], fulltext:true});
enrich(34806773, {inst:'DZNE Göttingen, Germany', contacts:[['André Fischer','andre.fischer@dzne.de'],['Cemil Kerimoglu','cemil.kerimoglu@dzne.de']], data:'GEO GSE180326. The paper does not say which experiments are under this accession.', notes:'Floxed Setd1b mice supplied by A. Kranz and A.F. Stewart (TU Dresden). ChIP antibodies: Abcam ab8580, ab8895, ab4729; Millipore 07-352.', fulltext:true});
enrich(32389824, {inst:'TU Dresden, Germany', contacts:[['Konstantinos Anastassiadis','konstantinos.anastassiadis@tu-dresden.de']], notes:'Reviews every Setd1b mouse model from the Dresden group, including some unpublished data.', fulltext:true});

// Papers found in the full texts (cited, not in the PubMed SETD1B search)
const A2 = (p, a) => { p.authors = a; return p; };
papers.push(
  A2(P(10323735,1999,'Sathya P','De novo deletion 12q: report of a patient with 12q24.31q24.33 deletion.','Am J Med Genet','disorder',['clinical'],{kind:'Case report · deletion', citedBy:'Roston 2021'}), ['Sathya P','Tomkins DJ','Freeman V','Paes B','Nowaczyk MJ']),
  A2(P(20648245,2010,'Baple E','A microdeletion at 12q24.31 can mimic Beckwith-Wiedemann syndrome neonatally.','Mol Syndromol','disorder',['clinical'],{kind:'Case report · deletion', citedBy:'GeneReviews'}), ['Baple E','Palmer R','Hennekam RC']),
  A2(P(23653585,2013,'Chouery E','Report on a patient with a 12q24.31 microdeletion inherited from an insulin-dependent diabetes mellitus father.','Mol Syndromol','disorder',['clinical'],{kind:'Case report · deletion', citedBy:'GeneReviews'}), ['Chouery E','Choucair N','Abou Ghoch J','El Sabbagh S','Corbani S','Mégarbané A']),
  A2(P(22369279,2013,'Qiao Y','Clinical application of 2.7M Cytogenetics array for CNV detection in subjects with idiopathic autism and/or intellectual disability.','Clin Genet','cohort',['clinical'],{kind:'Array cohort · deletion', citedBy:'GeneReviews'}), ['Qiao Y','Tyson C','Hrynchak M','Lopez-Rangel E','Hildebrand J','Martell S','Fawcett C','Kasmara L','Calli K','Harvard C','Liu X','Holden JJ','Lewis SM','Rajcan-Separovic E']),
  A2(P(28823645,2018,'Ikeda H','Ictal single photon emission computed tomographic study of myoclonic absence seizures.','Brain Dev','disorder',['clinical','neuro'],{kind:'Case report · imaging', notes:'Same patient as Hiraide 2018, patient 1.', citedBy:'Hiraide 2019'}), ['Ikeda H','Imai K','Ikeda H','Matsuda K','Takahashi Y','Inoue Y']),
  A2(P(38088023,2024,'Coppola A','Dissecting genetics of spectrum of epilepsies with eyelid myoclonia by exome sequencing.','Epilepsia','cohort',['clinical'],{kind:'Sequencing cohort', citedBy:'Li 2025'}), ['Coppola A','Krithika S','Iacomino M','Bobbili D','Balestrini S','Bagnasco I','Bilo L','Buti D','Casellato S','Cuccurullo C','Ferlazzo E','Leu C','Giordano L','Gobbi G','Hernandez-Hernandez L','Lench N','Martins H','Meletti S','Messana T','Nigro V','Pinelli M','Pippucci T','Bellampalli R','Salis B','Sofia V','Striano P','Striano S','Tassi L','Vignoli A','Vaudano AE','Viri M','Scheffer IE','May P','Zara F','Sisodiya SM']),
  A2(P(10231032,1999,'Nagase T','Prediction of the coding sequences of unidentified human genes. XIII. The complete sequences of 100 new cDNA clones from brain which code for large proteins in vitro.','DNA Res','biology',['mechanism','tools'],{species:['Human'], kind:'cDNA cloning (KIAA1076)', citedBy:'GeneReviews'}), ['Nagase T','Ishikawa K','Suyama M','Kikuno R','Hirosawa M','Miyajima N','Tanaka A','Kotani H','Nomura N','Ohara O']),
  A2(P(22665483,2012,'Dharmarajan V','Structural basis for WDR5 interaction (Win) motif recognition in human SET1 family histone methyltransferases.','J Biol Chem','biology',['mechanism'],{species:['Human'], kind:'Structural biology', citedBy:'Weerts 2021'}), ['Dharmarajan V','Lee JH','Patel A','Skalnik DG','Cosgrove MS']),
  A2(P(25561738,2015,'Shinsky SA','Biochemical reconstitution and phylogenetic comparison of human SET1 family core complexes involved in histone methylation.','J Biol Chem','biology',['mechanism'],{species:['Human'], kind:'Biochemistry', citedBy:'Ding 2024, Michurina 2022'}), ['Shinsky SA','Monteith KE','Viggiano S','Cosgrove MS']),
  A2(P(29138278,2017,'Wang L','A cytoplasmic COMPASS is necessary for cell survival and triple-negative breast cancer pathogenesis by regulating metabolism.','Genes Dev','biology',['mechanism','stress'],{species:['Human'], kind:'Cell study', notes:'Describes a cytoplasmic SET1B-COMPASS with BOD1.', citedBy:'Cenik 2021'}), ['Wang L','Collings CK','Zhao Z','Cozzolino KA','Ma Q','Liang K','Marshall SA','Sze CC','Hashizume R','Savas JN','Shilatifard A']),
  A2(P(32637595,2020,'Sze CC','Coordinated regulation of cellular identity-associated H3K4me3 breadth by the COMPASS family.','Sci Adv','biology',['mechanism','embryo'],{species:['Mouse'], kind:'Stem cell study', citedBy:'Michurina 2022'}), ['Sze CC','Ozark PA','Cao K','Ugarenko M','Das S','Wang L','Marshall SA','Rendleman EJ','Ryan CA','Zha D','Douillet D','Chen FX','Shilatifard A']),
  A2(P(32958894,2021,'Cenik BK','COMPASS and SWI/SNF complexes in development and disease.','Nat Rev Genet','biology',['mechanism','embryo'],{species:['Human', 'Mouse', 'Drosophila', 'Yeast'], kind:'Review', inst:'Northwestern University, Chicago, USA', contacts:[['Ali Shilatifard','ASH@Northwestern.edu']], fulltext:true}), ['Cenik BK','Shilatifard A'])
);
papers.push(
  {type:'paper', id:'p-li2024', pmid:null, doi:'10.3760/cma.j.cn113694-20240207-00085', url:doiUrl('10.3760/cma.j.cn113694-20240207-00085'), year:2024, au:'Li Y', authors:[], title:'12q24.31 deletion case with intellectual disability, seizures and language delay (Chinese).', jr:'Chin J Neurol', group:'disorder', areas:['clinical'], kind:'Case report · deletion', lang:'Chinese', citedBy:'Li 2025'},
  {type:'paper', id:'p-zhuang2023', pmid:null, doi:'10.3969/j.issn.1002-2600.2023.01.070', url:doiUrl('10.3969/j.issn.1002-2600.2023.01.070'), year:2023, au:'Zhuang J', authors:[], title:'SETD1B-related syndrome presenting with perioral myoclonus (Chinese case report).', jr:'Fujian Med J', group:'disorder', areas:['clinical'], kind:'Case report', lang:'Chinese', citedBy:'Li 2025'}
);

// Models: details from the Dresden review and the primary papers
const M = byId(models);
Object.assign(M('m-flox'), {name:'Conditional <i>Setd1b</i> allele (loxP-flanked exon 5)', plain:'Setd1b floxed exon 5 conditional allele', what:'Floxed mouse line', areas:['embryo','tools'], refs:[24550110,32389824,34806773], holder:'TU Dresden (Anastassiadis, Kranz, Stewart)', note:'Cre deletes the frame-shifting exon 5 and creates a premature stop. Constitutive knockouts die at E10.5–E11.5. The Dresden group has supplied these mice to other labs.'});
Object.assign(M('m-forebrain'), {name:'Forebrain neuron <i>Setd1b</i> knockout (CamKII-Cre)', plain:'Setd1b cKO CamKII-Cre forebrain excitatory neurons', what:'Tissue-specific knockout mouse', note:'Floxed exon 5 crossed to CamKII-Cre (Minichiello 1999), C57BL/6J. Deletion starts at postnatal weeks 2–3. Severe learning impairment in the Morris water maze. Floxed mice from TU Dresden.', refs:[34806773]});
Object.assign(M('m-oocyte'), {name:'Oocyte <i>Setd1b</i> knockout (Gdf9-iCre)', plain:'Setd1b oocyte knockout Gdf9-iCre maternal effect', note:'Maternal-effect gene: embryos from mutant mothers arrest before the first cleavage.', refs:[28619824,35137160,32389824]});
models.push(
  {type:'model', id:'m-vav', name:'Blood-system <i>Setd1b</i> knockout (Vav-Cre)', plain:'Setd1b Vav-Cre hematopoietic knockout', what:'Tissue-specific knockout mouse', organism:'Mouse', col:'mouse', access:'authors', where:'Ask the authors', year:2018, areas:['blood'], refs:[29916805,32389824], note:'Adult lethality with low platelets and lymphocytes and multilineage dysplasia.'},
  {type:'model', id:'m-rosa', name:'Inducible <i>Setd1b</i> knockout (Rosa26-CreERT2)', plain:'Setd1b Rosa26-CreERT2 inducible knockout mice and ES cells', what:'Inducible knockout mice and ES cells', organism:'Mouse', col:'mouse', access:'authors', where:'Ask the authors', year:2014, areas:['embryo'], refs:[24550110,32389824], note:'Setd1b-deleted ES cells survive and reprogram. Per the 2020 review, adult deletion is fatal within 30 weeks, and some pregnancy data are unpublished.'},
  {type:'model', id:'m-lcl', name:'Patient lymphoblastoid cell lines (12q24.31 deletion)', plain:'Patient LCLs 12q24.31 deletion KDM2B SETD1B', what:'Patient-derived cell lines', organism:'Human cells', col:'patient', access:'authors', where:'Ask the authors', year:2016, areas:['clinical'], refs:[27106595], note:'From the patient, his brother and father. The 360 kb deletion removes SETD1B, KDM2B and 4 other genes. Sharing is not stated.'}
);

/* Human stem-cell models (28 Nov 2026). Source: ESHG 2025 abstract C11.02, "SETD1B variants drive neurodevelopmental
   disorders and epilepsy: insights from 2D and 3D human models" (Shi Y et al., Barakat lab, Erasmus MC), presented in
   Concurrent Session C11, Milan, 24 May 2025. Conference abstract only: no peer-reviewed paper, no repository deposit,
   no stated route to the lines. Three rows per the one-row-per-product rule: patient material, engineered lines, 3D. */
const ESHG_DOI = '10.1038/s41431-025-01936-4';
const ESHG_CAVEAT = 'Known only from a conference abstract: no peer-reviewed paper, no repository deposit, and no statement that the lines can be shared.';
const ESHG_USE = app => ({au:'Shi Y', year:2025, jr:'Eur J Hum Genet, ESHG 2025 abstract C11.02', doi:ESHG_DOI, url:doiUrl(ESHG_DOI), app, status:'abstract', sample:'Human stem cell\u2013derived neural cultures', lab:'Barakat lab, Erasmus MC', src:'Abstract text checked 28 Nov 2026; no full paper exists yet'});
models.push(
  {type:'model', id:'m-ipsc-patient', name:'Patient-derived iPSC lines (SETD1B variants)', plain:'SETD1B patient iPSC induced pluripotent stem cell lines Erasmus MC personalised medicine', what:'Patient iPSC lines, differentiated to neural stem cells and excitatory neurons', organism:'Human cells', col:'patient', access:'authors', where:'Ask the authors', year:2025, areas:['clinical','neuro'], refs:[ESHG_DOI], caveat:ESHG_CAVEAT, uses:[ESHG_USE('Differentiation to neurons; patient-specific antiepileptic drug response')], note:'iPSCs from individuals in the Erasmus MC cohort, used as a personalised-medicine readout: each patient\u2019s neurons showed their own electrophysiological features and their own response to antiepileptic drugs. How many lines there are, which variants they carry and whether they can be shared are not stated; not in Cellosaurus.'},
  {type:'model', id:'m-hesc-setd1b', name:'<i>SETD1B</i><sup>+/\u2212</sup> human ES cells, neural stem cells and neurons', plain:'SETD1B heterozygous human embryonic stem cell hESC lines neural stem cells excitatory neurons haploinsufficiency', what:'Human stem cell lines and the 2D neural cultures made from them', organism:'Human cells', col:'cells', access:'authors', where:'Ask the authors', year:2025, areas:['neuro','mechanism','tools'], refs:[ESHG_DOI], confirm:'The abstract reports human ES cells, patient iPSCs and SETD1B+/− neurons without saying which line the heterozygous cells were made in, or how.', caveat:ESHG_CAVEAT, uses:[ESHG_USE('RNA sequencing, morphology, electrophysiology, NMDA-receptor inhibition')], note:'Haploinsufficient neurons are electrophysiologically hyperactive, which the authors offer as an explanation for the epilepsy; inhibiting NMDA receptors rescued the hyperactivity. Gene expression in the neural stem cells was reported as unaffected.'},
  {type:'model', id:'m-organoid', name:'SETD1B-deficient cerebral organoids', plain:'SETD1B cerebral brain organoids 3D ventricular zone', what:'3D cerebral organoids grown from SETD1B-deficient stem cell lines', organism:'Human cells', col:'cells', access:'authors', where:'Ask the authors', year:2025, areas:['neuro','devrepro'], refs:[ESHG_DOI], caveat:ESHG_CAVEAT, uses:[ESHG_USE('3D differentiation; ventricular zone morphology')], note:'SETD1B-deficient lines differentiated into organoids with ventricular zone morphology reported as normal \u2014 a negative result, and so far the only 3D SETD1B model found.'}
);

// Reagents other than antibodies
const reagents = [
  {type:'reagent', id:'rg-flag', species:['Human'], name:'FLAG-SETD1B expression constructs (wild type and patient variants)', what:'Mammalian expression plasmids; used with HA-ASH2 in HEK293 cells', access:'authors', where:'Ask the authors', areas:['mechanism','clinical'], col:'reagents', refs:[34345025,17355966], note:'Wild-type construct from David Skalnik (Indiana University). Variant constructs made in Weerts 2021 (methods in its Supplementary Methods). Not deposited at Addgene.'},
  {type:'reagent', id:'rg-rnascope', species:['Mouse'], name:'RNAscope probe for mouse Setd1b', what:'In situ hybridization probe (ACD); catalog number not printed', access:'vendor', where:'ACD (Bio-Techne)', areas:['neuro','tools'], col:'reagents', refs:[34806773], url:pm(34806773)},
  {type:'reagent', id:'rg-zf', species:['Zebrafish'], name:'Zebrafish setd1ba in situ probe (primer sequences)', what:'383 bp probe on NM_001045134.2; primers printed in the paper', access:'open', where:'Primer sequences in the paper', areas:['embryo','neuro'], col:'reagents', refs:[27106595], url:pm(27106595), note:'F 5′-CCCTAGAACCCCTGGTCATGAAGGC-3′, R 5′-GAGGAATGCCAGCACTGAGCACAGG-3′'}
];
// Antibodies against histone marks used in SETD1B studies
const H = (cat, brand, target, apps) => ({type:'antibody', id:'a-' + cat.replace(/[^a-z0-9]/gi,''), name:cat, brand, target, apps, react:'Mouse (as used)', host:'As sold by vendor', access:'vendor', where:brand, url:pm(34806773), areas:['neuro','tools'], col:'reagents', refs:[34806773], usedIn:'Michurina 2022 (neuronal ChIP-seq)'});
antibodies.push(H('ab8580','Abcam','H3K4me3','ChIP'), H('ab8895','Abcam','H3K4me1','ChIP'), H('ab4729','Abcam','H3K27ac','ChIP'), H('07-352','Millipore','H3K9ac','ChIP'));

// Datasets
const GEO = a => 'https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=' + a;
const datasets = [
  {type:'dataset', id:'d-gse180326', species:['Mouse'], name:'GEO GSE180326: Setd1b knockout hippocampal neurons', what:'Mouse neuronal ChIP-seq (H3K4me3, H3K4me1, H3K27ac, H3K9ac), nuclear RNA-seq and single-nucleus RNA-seq', access:'open', where:'GEO', url:GEO('GSE180326'), year:2022, areas:['neuro'], col:'data', refs:[34806773], note:'The paper does not say which experiments sit under this accession.'},
  {type:'dataset', id:'d-gse319821', species:['Human'], name:'GEO GSE319821: blood single-cell RNA-seq before and after ketogenic diet', what:'25,159 blood cells from one child with SETD1B-related epilepsy (before and 3 months into a modified Atkins diet) and a matched control', access:'open', where:'GEO', url:GEO('GSE319821'), year:2026, areas:['clinical'], col:'data', refs:[41714828]},
  {type:'dataset', id:'d-episig', species:['Human'], name:'SETD1B DNA methylation signature (3,340 CpGs)', what:'Signature CpG list in Additional file 2, Table S2; built from 5 patients and 59 controls on the Illumina EPIC array', access:'open', where:'Clinical Epigenetics supplement', url:pm(31685013), year:2019, areas:['clinical'], col:'data', refs:[31685013], note:'Raw array data are on request. No trained classifier was released.'},
  {type:'dataset', id:'d-weerts', species:['Human'], name:'Weerts 2021 cohort tables (36 new + 30 published individuals)', what:'Variant and clinical data in Table 1 and Supplementary Table S1', access:'open', where:'Genetics in Medicine supplement', url:pm(34345025), year:2021, areas:['clinical'], col:'data', refs:[34345025], note:'Further data from the corresponding author; raw sequencing cannot be shared under the original consent.'},
  {type:'dataset', id:'d-zhang54', species:['Human'], name:'Case compilation of 54 individuals (Zhang 2025, Table S1)', what:'Variant and seizure type for 50 published and 4 new individuals', access:'open', where:'Eur J Paediatr Neurol supplement', url:pm(39765123), year:2025, areas:['clinical'], col:'data', refs:[39765123]},
  {type:'dataset', id:'d-causes', species:['Human'], name:'CAUSES and EPGEN study data (UBC)', what:'De-identified participant data, including a 207-case pediatric epilepsy replication set', access:'authors', where:'Ask the authors', url:pm(32546566), year:2021, areas:['clinical'], col:'data', refs:[32546566]},
  {type:'dataset', id:'d-decipher', species:['Human'], name:'DECIPHER 12q24.31 deletion cases 251274, 259210, 272960', what:'Deletion records used for comparison in Palumbo 2015 and Labonne 2016', access:'open', where:'DECIPHER', url:'https://www.deciphergenomics.org/patient/251274', year:2016, areas:['clinical'], col:'data', refs:[25428890,27106595]}
];

const services = [
  {type:'service', id:'s-gibson', species:['Human'], name:'Inquiries about SETD1B variants of uncertain significance', what:'GeneReviews author note (added Feb 2025): “Contact Dr William T Gibson (wtgibson@bcchr.ca) to inquire about review of EED, EZH2, and SETD1B variants of uncertain significance.” His team (BC Children’s Hospital Research Institute) may be contacted at epigeneticregistry@bcchr.ca. No formal review service is described.', access:'authors', where:'wtgibson@bcchr.ca', url:pm(36173874), areas:['clinical'], col:'data', refs:[36173874], contacts:[['William T. Gibson','wtgibson@bcchr.ca'],['Epigenetic disorders team','epigeneticregistry@bcchr.ca']]}
];

/* 28 Nov 2026: the ESHG 2025 abstract reports patient iPSCs, SETD1B+/− human neurons and cerebral organoids, so the
   three “does not exist” needs — no patient iPSCs, no human neuron models, no model carrying a patient variant — are
   retired. What is left is an access problem rather than an absence, so one need replaces them. */
const gaps = [
  {type:'gap', id:'g-plasmid', species:['Human'], name:'No plasmids deposited', what:'Addgene has no SETD1B constructs. A FLAG-SETD1B construct (Skalnik lab) and patient-variant versions (Weerts 2021) exist but are only available from the labs.', areas:['tools'], col:'reagents', url:'https://www.addgene.org/search/catalog/plasmids/?q=SETD1B'},
  {type:'gap', id:'g-searchlight', species:['Human'], name:'Not in Simons Searchlight', what:'The Foundation’s Contact Registry is the only SETD1B-specific family registry found.', areas:['clinical'], col:'data', url:'https://www.simonssearchlight.org/research/what-we-study/'},
  {type:'gap', id:'g-onelab', species:['Human'], name:'Human models exist, but only one lab is known to have them', what:'Patient iPSCs, SETD1B+/− neurons and cerebral organoids are reported by one group (Barakat lab, Erasmus MC) in a 2025 conference abstract. There is no paper, no repository deposit and no stated route to request them.', areas:['clinical','neuro'], col:'patient', url:doiUrl(ESHG_DOI), urlLabel:'Read the abstract'},
  {type:'gap', id:'g-rawdata', species:['Human'], name:'Little shareable patient-level data', what:'Most case reports deposit nothing. The largest cohort (Weerts 2021) cannot share raw sequencing data under its consent, and the methylation signature has no released classifier.', areas:['clinical'], col:'data'}
];

/* ---------- Evidence of use (30 Oct 2026) ----------
   Sources: CiteAb search "SETD1B" (citation counts and cited applications), Proteintech 55005-1-AP citation list,
   CST 44922 and Fortis A302-281A product pages, and the 21 full-text papers in the Resource Hub project. */
const PT = 'Proteintech citation list';
papers.push(Object.assign(P(39639179,2025,'Zhang J','Histone methyltransferases MLL2 and SETD1A/B play distinct roles in H3K4me3 deposition during the transition from totipotency to pluripotency.','EMBO J','biology',['embryo','mechanism'],{species:['Mouse'], kind:'Mouse embryo study', notes:'Last author: Liu X. Found through the Proteintech 55005-1-AP citation list.'}), {authors:[]}));

const AB = byId(antibodies);
const setAb = (id, o) => Object.assign(AB(id), o);
setAb('a-550051AP', {
  citeab:9, citedApps:'WB, IHC and 4 more', vendorCites:11,
  vendorVal:'Vendor marks it “KD/KO validated” and lists 11 publications. Observed bands at 250–260 kDa and 450 kDa (calculated 209 kDa), plus an unidentified band near 70 kDa.',
  uses:[
    {pmid:39639179, year:2025, au:'Zhang J', jr:'EMBO J', app:'IF', sample:'Mouse embryos', ko:true, setd1b:true, note:'Vendor flags this citation as knockdown/knockout validated.', src:PT},
    {pmid:40228655, year:2025, au:'Wang L', jr:'Life Sci', app:'WB', sample:'Mouse brain (stroke model)', setd1b:true, src:PT},
    {pmid:36961398, year:2023, au:'Liao X', jr:'Mol Cancer Res', app:'ChIP', sample:'Human glioma cells', src:PT},
    {pmid:36729835, year:2023, au:'Asami M', jr:'Cell Rep', app:'WB', sample:'Mouse one-cell embryos', src:PT},
    {pmid:36580757, year:2023, au:'Chen L', jr:'Int Immunopharmacol', app:'WB, IHC, ChIP', sample:'Mouse', flag:'This paper studies SETDB1, a different protein. Check which antibody was actually used before relying on it.', src:PT},
    {pmid:34884975, year:2021, au:'Chen C', jr:'Int J Mol Sci', app:'WB', sample:'Human liver cancer cells', src:PT}
  ], usesNote:'6 of the 11 vendor-listed publications were visible.'});
setAb('a-A302281A', {brand:'Bethyl (Fortis Life Sciences)', where:'Fortis Life Sciences', citeab:10, citedApps:'WB, IHC and 4 more', vendorCites:7, vendorVal:'Validated by the vendor for immunoprecipitation only (one IP-western image). Epitope listed as residues 1400–1450, immunogen as 1425–1475.'});
setAb('a-A302280A', {brand:'Bethyl (Fortis Life Sciences)', where:'Fortis Life Sciences', citeab:1, citedApps:'IHC, IP'});
setAb('a-IHC00641', {brand:'Bethyl (Fortis Life Sciences)', where:'Fortis Life Sciences', citeab:0});
['a-PA5116923','a-PA540072','a-PA554491','a-PA566255','a-HPA059412'].forEach(id => setAb(id, {citeab:0}));
setAb('a-HPA021667', {citeab:1, citedApps:'WB, IHC, ICC'});
const NA = (cat, brand, host, apps, react, url, extra) => Object.assign({type:'antibody', id:'a-' + cat.replace(/[^a-z0-9]/gi,''), name:cat, brand, apps, react, host, access:'vendor', where:brand, url, areas:['tools'], col:'reagents'}, extra);
antibodies.push(
  NA('44922','Cell Signaling Technology','Rabbit monoclonal (recombinant, clone D1U5D)','WB, IP','Human, mouse, monkey','https://www.cellsignal.com/products/primary-antibodies/set1b-d1u5d-rabbit-monoclonal-antibody/44922', {citeab:10, citedApps:'WB, IP', vendorVal:'Detects endogenous SET1B; predicted 320 kDa. No knockout or knockdown data shown. Listed reactivity is based on sequence homology, not CST testing.'}),
  NA('ab113984','Abcam','Rabbit polyclonal','','Human and others','https://www.citeab.com/antibodies/736659-ab113984-anti-setd1b-antibody', {citeab:4, citedApps:'WB, IHC and 3 more'}),
  NA('CS-118-100','Diagenode','Rabbit polyclonal','','Mouse','https://www.citeab.com/antibodies/2109481-cs-118-100-setd1b-polyclonal-antibody-pioneer-new', {citeab:2, citedApps:'WB, ELISA'}),
  NA('A20155','ABclonal','Rabbit polyclonal','','Mouse, rat','https://www.citeab.com/antibodies/13075581-a20155-setd1b-rabbit-pab', {citeab:2, citedApps:'WB'}),
  NA('ab300479','Abcam','Rabbit monoclonal (recombinant, clone EPR25142-11)','','Mouse','https://www.citeab.com/antibodies/15837724-ab300479-anti-setd1b-antibody-epr25142-11', {citeab:1, citedApps:'WB', vendorVal:'Also sold carrier-free as ab300480 (1 citation on CiteAb).'}),
  NA('NBP1-28684','Novus Biologicals','Rabbit polyclonal','','Human','https://www.citeab.com/antibodies/459789-nbp1-28684-set1b-antibody', {citeab:1, citedApps:'IHC, IP'})
);
['a-ab8580','a-ab8895','a-ab4729','a-07352'].forEach(id => setAb(id, {uses:[{pmid:34806773, year:2022, au:'Michurina A', jr:'EMBO J', app:'ChIP-seq', sample:'FACS-sorted mouse hippocampal neurons, Setd1b knockout vs control', setd1b:true, src:'Full text (project PDF)'}]}));

// Models and other reagents: papers that actually used them
const MU = (id, uses) => { const m = models.find(x => x.id === id) || reagents.find(x => x.id === id); m.uses = uses; };
MU('m-flox', [
  {pmid:24550110, year:2014, au:'Bledau AS', jr:'Development', app:'Made the allele; whole-body and ES-cell deletion', lab:'TU Dresden', src:'Kranz 2020 review (full text)'},
  {pmid:28619824, year:2017, au:'Brici D', jr:'Development', app:'Oocyte deletion (Gdf9-iCre)', lab:'TU Dresden', src:'Kranz 2020 review (full text)'},
  {pmid:29916805, year:2018, au:'Schmidt K', jr:'eLife', app:'Blood-system deletion (Vav-Cre)', lab:'TU Dresden', src:'Kranz 2020 review (full text)'},
  {pmid:35137160, year:2022, au:'Hanna CW', jr:'Nucleic Acids Res', app:'Oocyte deletion', lab:'Kelsey lab', note:'Dresden authors are co-authors; allele source not checked in the full text.', src:'Author list'},
  {pmid:34806773, year:2022, au:'Michurina A', jr:'EMBO J', app:'Forebrain neuron deletion (CamKII-Cre)', lab:'Fischer lab, DZNE Göttingen', note:'States the mice were provided by Kranz and Stewart (TU Dresden).', src:'Full text (project PDF)'}
]);
MU('m-forebrain', [{pmid:34806773, year:2022, au:'Michurina A', jr:'EMBO J', app:'Behavior, neuronal ChIP-seq and RNA-seq', lab:'Fischer lab, DZNE Göttingen', src:'Full text (project PDF)'}]);
MU('m-oocyte', [
  {pmid:28619824, year:2017, au:'Brici D', jr:'Development', app:'Oocyte and early embryo phenotyping', lab:'TU Dresden', src:'Kranz 2020 review (full text)'},
  {pmid:35137160, year:2022, au:'Hanna CW', jr:'Nucleic Acids Res', app:'Oocyte H3K4me3 profiling', lab:'Kelsey lab', src:'Title and abstract'}
]);
MU('m-vav', [{pmid:29916805, year:2018, au:'Schmidt K', jr:'eLife', app:'Blood stem cell phenotyping, transplants', lab:'TU Dresden', src:'Kranz 2020 review (full text)'}]);
MU('m-rosa', [{pmid:24550110, year:2014, au:'Bledau AS', jr:'Development', app:'ES-cell deletion and reprogramming', lab:'TU Dresden', src:'Kranz 2020 review (full text)'}]);
MU('m-impc', [{pmid:null, year:null, au:'IMPC', jr:'IMPC portal', app:'Phenotyped across 15 body systems', lab:'Wellcome Sanger Institute', url:'https://www.mousephenotype.org/data/genes/MGI:2652820', src:'IMPC portal'}]);
MU('m-komp', []);
MU('m-lcl', [{pmid:27106595, year:2016, au:'Labonne JD', jr:'Hum Genet', app:'RT-qPCR of deleted genes', lab:'Kim lab, Augusta University', src:'Full text (project PDF)'}]);
MU('m-xen', [{pmid:27519569, year:2016, au:'Lin H', jr:'Mech Dev', app:'Organizer gene activation', lab:'Tao lab', src:'Title and abstract'}]);
MU('m-germ', [{pmid:40033033, year:2025, au:'Lin Z', jr:'Cell Res', app:'Spermatid development', lab:'Tong lab', src:'Title and abstract'}]);
MU('m-cereb', [{pmid:41933071, year:2026, au:'Ren X', jr:'Mol Psychiatry', app:'Cerebellar development', lab:'Huang lab', src:'Title and abstract'}]);
MU('m-hif', [{pmid:34155378, year:2021, au:'Ortmann BM', jr:'Nat Genet', app:'Hypoxia gene activation', lab:'Nathan lab', src:'Title and abstract'}, {pmid:41941749, year:2026, au:'Ortmann BM', jr:'Cancer Res', app:'Kidney cancer HIF activity', lab:'Nathan lab', src:'Title and abstract'}]);
MU('m-leuk', [{pmid:40341256, year:2025, au:'Izumi S', jr:'Leukemia', app:'Catalytic domain function', lab:'Hoshii lab', src:'Title and abstract'}]);
MU('rg-flag', [{pmid:34345025, year:2021, au:'Weerts MJA', jr:'Genet Med', app:'Overexpression in HEK293: western blot, nuclear localization, ASH2 colocalization', lab:'Barakat lab, Erasmus MC', note:'Wild-type construct received from the Skalnik lab.', src:'Full text (project PDF)'}]);
MU('rg-rnascope', [{pmid:34806773, year:2022, au:'Michurina A', jr:'EMBO J', app:'RNAscope on mouse brain sections', lab:'Fischer lab, DZNE Göttingen', src:'Full text (project PDF)'}]);
MU('rg-zf', [{pmid:27106595, year:2016, au:'Labonne JD', jr:'Hum Genet', app:'Whole-mount in situ at 48 hpf and 5 dpf', lab:'Kim lab, Augusta University', src:'Full text (project PDF)'}]);


// CST 44922: its 10 vendor-listed citations, followed into each paper (30 Oct 2026)
setAb('a-44922', {vendorCites:10, usesNote:'All 10 papers on CST’s citation list were followed. Full text was reachable for 4; the rest were paywalled or blocked before their methods.', uses:[
  {pmid:33482393, year:2021, au:'Deng Y', jr:'Cell Mol Gastroenterol Hepatol', app:'WB', sample:'Mouse colonic epithelial cells (YAMC)', ko:true, setd1b:true, status:'verified', lab:'Yan lab, Vanderbilt University Medical Center', note:'Listed as “anti-Setd1β (44922; Cell Signaling Technology)”. Confirmed Setd1b knockdown with 3 lentiviral shRNAs at the protein level (Fig. 6B).', src:'Full text (PMC), checked'},
  {pmid:36635503, year:2023, au:'Sparbier CE', jr:'Nat Cell Biol', app:'WB', sample:'Human K-562 cells', status:'verified', lab:'Dawson lab, Peter MacCallum Cancer Centre', note:'Listed as “Cat# 44922; Clone D1U5D; RRID:AB_2799275”. SETD1A and SETD1B were knocked out together, and the methods state that \u201cgene disruption of target genes were confirmed by immunoblot\u201d. This is the only anti-SET1B antibody listed, but the SET1B blot itself (likely Extended Data Fig. 10) could not be read.', src:'Full text (author manuscript), checked'},
  {pmid:37821650, year:2023, au:'Bhattacharya A', jr:'Commun Biol', app:'WB (1:1000)', sample:'Human breast cancer cells (BT-549, MDA-MB-468, SUM149)', status:'verified', lab:'Kufe lab, Dana-Farber Cancer Institute', note:'Used to show SET1B protein does not change when MUC1-C is silenced. No SETD1B depletion.', src:'Full text (open access), checked'},
  {pmid:41397959, year:2025, au:'Joun GL', jr:'Nat Commun', app:'WB', sample:'Human glioblastoma cells (RKI1)', status:'partial', lab:'Munoz lab, University of Sydney', note:'SETD1B was knocked out with CRISPR and checked by immunoblot (Fig. 4i), but the methods naming the antibody could not be read.', src:'Full text, methods unreachable'},
  {pmid:36759609, year:2023, au:'Hughes AL', jr:'Nat Commun', app:'WB', sample:'Mouse ES cells', status:'partial', lab:'Klose lab, University of Oxford', note:'SET1B depleted with a dTAG degron and checked by western (Fig. 1e). Unclear whether the blot used this antibody or an anti-tag antibody.', src:'Full text, methods unreachable'},
  {pmid:39806204, year:2025, au:'Wang N', jr:'Nat Genet', app:'WB (per CST)', sample:'Mouse urothelium', status:'unchecked', lab:'Chen lab, Memorial Sloan Kettering', note:'No SETD1B use found in the readable text.', src:'Full text, methods unreachable'},
  {pmid:38889007, year:2024, au:'Kim J', jr:'Cell Rep', app:'Not stated', sample:'Mouse erythroid cells', status:'unchecked', lab:'Dean lab, NIDDK', src:'Full text blocked'},
  {pmid:36922644, year:2023, au:'Hu S', jr:'Cell Res', app:'WB (per CST)', sample:'Mouse ES cells', status:'unchecked', lab:'Chen lab, Fudan University', note:'Probably a COMPASS-subunit panel blot; antibody list is in an unreachable supplement.', src:'Supplement unreachable'},
  {pmid:34520565, year:2022, au:'Katakia YT', jr:'J Cell Physiol', app:'WB (per CST)', sample:'Endothelial cells (per abstract)', status:'unchecked', lab:'Majumder lab, BITS Pilani', note:'Abstract reports SET1B expression rises with endothelial inflammation.', src:'Full text blocked'},
  {pmid:null, doi:'10.1038/s41556-022-00968-y', url:'https://doi.org/10.1038/s41556-022-00968-y', year:2022, au:'Wei X', jr:'Nat Cell Biol', app:'Not stated', sample:'Not stated', status:'unchecked', lab:'Yu lab, CAMS/PUMC Beijing', src:'Full text paywalled'}
]});
// Proteintech uses came from the vendor's list, not from reading the papers
AB('a-550051AP').uses.forEach(u => u.status = 'listed');
AB('a-550051AP').vendorVal = 'Vendor marks it “KD/KO validated” (citing Zhang 2025, EMBO J) and lists 11 publications. Observed bands at 250–260 kDa and 450 kDa (calculated 209 kDa), plus an unidentified band near 70 kDa.';
AB('a-550051AP').usesNote = '6 of the 11 vendor-listed publications were visible. Applications come from the vendor’s list; the papers themselves have not been checked yet.';
// Status for every other recorded use
[...antibodies, ...models, ...reagents].forEach(x => (x.uses || []).forEach(u => {
  if (u.status) return;
  u.status = /full text|IMPC/i.test(u.src) ? 'verified' : 'listed';
}));

// Second pass with web search + CiteAb citation lists (4 Nov 2026)
const CA = 'CiteAb citation list';
const PTU = AB('a-550051AP').uses;
const findU = pmid => PTU.find(u => u.pmid === pmid);
Object.assign(findU(39639179), {status:'partial', ko:false, note:'Setd1a/b siRNA knockdown in mouse embryos. The text says SETD1B protein was checked to confirm the knockdown (Appendix Figs S1F–H, S6C, S10C), but the readable text names no antibody and the appendix could not be opened. Proteintech flags this citation as KD/KO validated.', src:'Full text (Springer), appendix unreachable'});
Object.assign(findU(34884975), {status:'unchecked', src:'Proteintech/CiteAb list; mdpi.com refuses automated reading'});
PTU.push(
  {pmid:38058815, year:2023, au:'Wang X', jr:'Am J Cancer Res', app:'WB (1:1000)', sample:'Human head and neck cancer cell lines', status:'verified', note:'Listed as “SETD1B (1:1000, Proteintech, 55005-1-AP)”. Also IHC on laryngeal cancer tissue (1:100, catalog number not given). No SETD1B knockdown.', src:'Full text (PMC), checked'},
  {pmid:39832035, year:2025, au:'Bilmez Y', jr:'Biogerontology', app:'IHC', sample:'Mouse testes', status:'listed', src:CA},
  {pmid:38447691, year:2024, au:'Wang Z', jr:'Neuroscience', app:'ChIP, WB', sample:'Mouse (neonatal anesthesia model)', setd1b:true, status:'listed', src:CA},
  {pmid:35445296, year:2022, au:'Bilmez Y', jr:'Histochem Cell Biol', app:'IHC', sample:'Mouse oocytes and granulosa cells', setd1b:true, status:'listed', src:CA}
);
PTU.forEach(u => { if (u.src === 'Proteintech citation list') u.src = 'Proteintech and CiteAb lists'; });
AB('a-550051AP').usesNote = '10 publications found on Proteintech’s and CiteAb’s lists; 2 opened in full text so far.';

setAb('a-A302281A', {usesNote:'All 10 CiteAb citations listed; 5 opened in full text.', uses:[
  {pmid:24550110, year:2014, au:'Bledau AS', jr:'Development', app:'WB (1:500); whole-mount IHC (1:50)', sample:'Mouse ES cells and embryos', ko:true, setd1b:true, status:'verified', lab:'TU Dresden', note:'Methods: “Setd1b (1:500; A302-281A, Bethyl)”. Fig. 4B: Setd1b protein “not detectable 96 hours after 4OHT” in conditional knockout ES cells. The legend says “Setd1b antibodies”; A302-281A is the only Setd1b western antibody in the methods.', src:'Full text (PDF), checked'},
  {pmid:39235528, year:2024, au:'Portelinha A', jr:'J Exp Med', app:'WB (1:1000)', sample:'Human lymphoma cells (OCI-LY19)', ko:true, setd1b:true, status:'verified', lab:'Wendel lab, Memorial Sloan Kettering', note:'Methods: “SETD1B (#A302-281A; Bethyl Laboratories)”. CRISPR knockout clones described as “without detectable SETD1B protein” (Fig. 1), blot in Fig. S1C.', src:'Full text (rupress.org), checked'},
  {pmid:32365172, year:2020, au:'Kwon M', jr:'Nucleic Acids Res', app:'Immunoblot of purified complexes (inferred)', sample:'Recombinant complexes from insect and HEK293E cells', status:'verified', note:'Named in the methods (“anti-SET1B (A302-281A)”) without an application. No SETD1B depletion.', src:'Full text (OUP), checked'},
  {pmid:29916805, year:2018, au:'Schmidt K', jr:'eLife', app:'WB (1:500 per CiteAb)', sample:'Mouse liver, Setd1b conditional knockout', status:'partial', lab:'TU Dresden', note:'Fig. 1D: “loss of Setd1b protein (215 kDa) was validated by western blot”. The methods naming the antibody were past the readable text.', src:'Full text, methods unreachable'},
  {pmid:37379335, year:2023, au:'Malik KK', jr:'PLoS Biol', app:'ICC-IF', sample:'Human cells', status:'listed', src:CA},
  {pmid:null, year:2023, au:'Ciotta G', jr:'bioRxiv (preprint)', app:'FACS, WB', sample:'Mouse', status:'listed', src:CA},
  {pmid:31529049, year:2019, au:'Karakkat JV', jr:'Nucleic Acids Res', app:'WB', sample:'Human cells', status:'listed', src:CA},
  {pmid:30008322, year:2018, au:'Fang L', jr:'Cancer Cell', app:'Not stated', sample:'Not stated', status:'listed', src:CA},
  {pmid:29937342, year:2018, au:'Higgs MR', jr:'Mol Cell', app:'WB', sample:'HeLa cells, SETD1B siRNA knockdown', ko:true, setd1b:true, status:'verified', lab:'Stewart lab, University of Birmingham', note:'Key Resources Table: “SETD1B | Bethyl Labs | Cat# A302-281A; RRID: AB_1850180” — the only anti-SETD1B antibody in the paper. Fig. 1B blots whole-cell extracts of HeLa cells transfected with SETD1B siRNA for 72 h, cited in the text as the evidence that the cells were depleted; Fig. 5A repeats it. No dilution is printed.', src:'Full text (project PDF), checked'},
  {pmid:24925220, year:2014, au:'Choi YJ', jr:'Hum Pathol', app:'IHC', sample:'Human gastric and colorectal cancers', status:'listed', src:CA}
]});
setAb('a-A302280A', {uses:[{pmid:24925220, year:2014, au:'Choi YJ', jr:'Hum Pathol', app:'IHC', sample:'Human gastric and colorectal cancers', status:'listed', src:CA}]});
setAb('a-ab113984', {usesNote:'All 4 CiteAb citations listed; 2 opened in full text.', uses:[
  {pmid:32094334, year:2020, au:'Lindner P', jr:'Cell Death Dis', app:'Co-IP (10 µg); PLA (1:1000)', sample:'Human colorectal cancer cells (HCT116 p21−/−)', setd1b:true, status:'verified', lab:'FAU Erlangen-Nürnberg', note:'Methods: “SETD1B (Abcam ... #ab113984)”. SETD1B siRNA knockdown reduced the protein on western blot (Fig. 5f), but the western antibody is only named in the supplement. The authors note no SETD1B antibody worked for immunostaining.', src:'Full text (nature.com), checked'},
  {pmid:32215184, year:2020, au:'Dafflon C', jr:'Oncotarget', app:'WB', sample:'Human myeloma cells (RPMI8226)', status:'partial', note:'Fig. 4C confirms SETD1B knockout by western blot; the antibody is only in the supplement, which was not read.', src:'Full text (PMC), supplement unread'},
  {pmid:30628696, year:2019, au:'Chen D', jr:'Mol Med Rep', app:'IHC (1:500), WB (1:500) per CiteAb', sample:'Human liver cancer', status:'unchecked', src:'Full text blocked'},
  {pmid:30977120, year:2019, au:'Yang P', jr:'Int J Cancer', app:'IHC', sample:'Human liver tumors', status:'listed', src:CA}
]});
const joun = AB('a-44922').uses.find(u => u.pmid === 41397959);
joun.note = 'The bioRxiv preprint validated the SETD1B knockout by genomic PCR and sequencing and lists no SETD1B antibody. The published version adds an immunoblot (Fig. 4i), but its methods could not be read.';

const cstU = AB('a-44922').uses, cu = pmid => cstU.find(u => u.pmid === pmid);
Object.assign(cu(36759609), {note:'SET1B was depleted with a dTAG degron and the loss shown by western blot (Fig. 1e/f). The SET1B antibody is listed only in Supplementary Table 2, which could not be read; no anti-tag antibody is named.', src:'Full text (nature.com PDF), supplement unreachable'});
Object.assign(cu(38889007), {status:'partial', app:'WB of RNA pull-down', note:'Preprint Fig. 5E: SET1B blotted after an RNA pull-down (not pulled down). The antibody is not named in the preprint; the published key resources table was not reachable.', src:'bioRxiv preprint; published methods unreachable'});
cu(36635503).src = 'Full text (Peter Mac author manuscript), checked';

/* ---------- Reagents and cell lines mined from cancer-biology papers (4 Nov 2026) ----------
   SETD1B cancer papers were set aside from the directory, but their methods describe SETD1B
   tools useful to SETD1B-NDD work. Added only where the full text was read and the item quoted. */

reagents.push(
  {type:'reagent', id:'rg-shsetd1b', species:['Human'], name:'MISSION shRNA against SETD1B (Sigma)', what:'Lentiviral shRNA; clones TRCN0000237963 (#1) and TRCN0000237965 (#2); control SHC002', access:'vendor', where:'Sigma-Aldrich (commercial)', areas:['tools','mechanism'], col:'reagents', refs:[29138278], url:'https://www.sigmaaldrich.com/US/en/search/TRCN0000237963',
    note:'Off-the-shelf commercial clones — the most readily obtainable SETD1B knockdown reagent found. Clone IDs printed in the methods of Wang 2017.',
    uses:[{pmid:29138278, year:2017, au:'Wang L', jr:'Genes Dev', app:'Lentiviral knockdown; validated by western blot and qPCR', sample:'Human breast cancer lines (LM2, Hs578t, MDA-MB-468, BT549, MDA-MB-231)', setd1b:true, status:'verified', lab:'Shilatifard lab, Northwestern', note:'Methods: “The clone IDs for SET1B are TRCN0000237963 (shSET1B-#1) and TRCN0000237965 (shSET1B-#2).” Knockdown shown by western blot (Fig. 2A, 3G); specificity checked by qPCR.', src:'Full text (PMC), checked'}]},
  {type:'reagent', id:'rg-px458', species:['Human'], name:'SETD1B CRISPR knockout guides (px458)', what:'sgRNAs cloned into px458 (Addgene 48138); target sequences in the paper’s Table S7', access:'open', where:'Guides in the paper; vector at Addgene', areas:['tools'], col:'reagents', refs:[33006969], url:pm(33006969),
    note:'Förster 2020 made single-knockout clones with px458 (Addgene plasmid 48138, Zhang lab). sgRNA target sequences are in its Supplementary Table S7.',
    uses:[{pmid:33006969, year:2020, au:'Förster B', jr:'PLoS Negl Trop Dis', app:'CRISPR knockout; validated by sequencing', sample:'Human KBM-7 near-haploid cells', setd1b:true, status:'verified', lab:'Bernhard Nocht Institute, Hamburg', note:'Methods: KO clones “generated with the CRISPR/Cas vector px458 … (Addgene plasmid 48138)”; 10 clones screened by sequencing for frameshifts. No protein blot shown.', src:'Full text (PLoS), checked'}]},
  {type:'reagent', id:'rg-dtag', species:['Human'], name:'dTAG-SETD1B degron construct', what:'SETD1B cDNA in pLEX_305-N-dTAG for rapid, inducible SETD1B degradation', access:'authors', where:'Ask the authors', areas:['tools','mechanism','blood'], col:'reagents', refs:[40341256], url:pm(40341256),
    note:'A degron lets SETD1B be removed on demand rather than stably knocked out — useful for separating direct from indirect effects. Backbone named, no Addgene ID.',
    uses:[{pmid:40341256, year:2025, au:'Izumi S', jr:'Leukemia', app:'dTAG degron expression', sample:'MOLM-13 (MLL-rearranged leukemia)', setd1b:true, status:'verified', lab:'Hoshii lab, Chiba University', note:'Methods: “SETD1B cDNA was cloned into the pLEX_305-N-dTAG vector”, packaged with psPAX2/pMD2.G. The paper also used HA-tagged SETD1B for ChIP-seq.', src:'Full text (PMC/Nature), checked'}]},
  {type:'reagent', id:'rg-qpcr-labonne', species:['Human'], name:'SETD1B RT-qPCR primers (Labonne 2016)', what:'Custom SYBR-Green qPCR / RT-qPCR primers for SETD1B (3′UTR); β-2-microglobulin as endogenous control', access:'open', where:'Primer sequences in the paper (Table S1)', areas:['tools','clinical'], col:'reagents', refs:[27106595], url:pm(27106595),
    note:'Primer “SETD1B 3UTR F2-R2” — forward 5′-CACTCTCTTCTGCCCTTGCCTTC-3′, reverse 5′-GTATAAGCCAAAAAATGCCACACGC-3′ (targets the 3′UTR). SYBR-Green ΔΔCt with β-2-microglobulin as control; used on patient lymphoblastoid lines and 11 human brain regions. From Supplementary Table S1 (Labonne 2016).',
    uses:[{pmid:27106595, year:2016, au:'Labonne JD', jr:'Hum Genet', app:'RT-qPCR of SETD1B transcript (ΔΔCt, B2M control)', sample:'Patient LCLs; human brain-region RNA panel', setd1b:true, status:'verified', lab:'Kim lab, Augusta University', note:'Methods: “We also designed RT-qPCR primers against exonic sequences of genes including KDM2B and SETD1B (Table S1).”', src:'Full text (project PDF), checked'}]},
  {type:'reagent', id:'rg-qpcr-biorad-probe', species:['Human'], name:'PrimePCR Probe Assay: SETD1B, human (Bio-Rad)', what:'Ready-made hydrolysis-probe qPCR assay, catalog qHsaCIP0030349', access:'vendor', where:'Bio-Rad (commercial)', areas:['tools'], col:'reagents', url:'https://commerce.bio-rad.com/en-us/prime-pcr-assays/assay/qhsacip0030349-primepcr-probe-assay-setd1b-human',
    note:'Probe chemistry, so it multiplexes with other targets. An off-the-shelf alternative to designing primers; no published SETD1B use checked. Thermo also sells predesigned TaqMan assays for SETD1B, but no catalog number has been captured for them yet.'},
  {type:'reagent', id:'rg-qpcr-biorad-sybr', species:['Human'], name:'PrimePCR SYBR Green Assay: SETD1B, human (Bio-Rad)', what:'Ready-made SYBR Green qPCR assay, catalog qHsaCID0016064', access:'vendor', where:'Bio-Rad (commercial)', areas:['tools'], col:'reagents', url:'https://commerce.bio-rad.com/en-us/prime-pcr-assays/assay/qhsacid0016064-primepcr-sybr-green-assay-setd1b-human',
    note:'SYBR chemistry: cheaper per reaction than the probe assay but single-target and needs a melt curve. Bio-Rad lists a mouse equivalent (qMmuCID0008708) if a Setd1b assay is wanted. No published SETD1B use checked.'}
);


models.push(
  {type:'model', id:'m-kbm7', name:'SETD1B-knockout KBM-7 cells', plain:'SETD1B-knockout KBM-7 near-haploid cells', what:'Human near-haploid line, CRISPR knockout', organism:'Human cells', col:'cells', access:'authors', where:'Ask the authors', year:2020, areas:['stress','tools'], refs:[33006969],
    uses:[{pmid:33006969, year:2020, au:'Förster B', jr:'PLoS Negl Trop Dis', app:'RNA-seq of WT vs SETD1B KO; mycolactone response', sample:'KBM-7 near-haploid cells', setd1b:true, status:'verified', lab:'Bernhard Nocht Institute, Hamburg', note:'KO clones made with px458, screened by sequencing. RNA-seq of WT vs KO under BioProject PRJNA639501.', src:'Full text (PLoS), checked'}]},
  {type:'model', id:'m-mb231set', name:'MDA-MB-231 with SET1B SET-domain deletion', plain:'MDA-MB-231 SET1B SET-domain knockout', what:'Human breast cancer line; CRISPR deletion of the catalytic SET domain', organism:'Human cells', col:'cells', access:'authors', where:'Ask the authors', year:2017, areas:['mechanism'], refs:[29138278],
    uses:[{pmid:29138278, year:2017, au:'Wang L', jr:'Genes Dev', app:'CRISPR SET-domain deletion; confirmed by PCR, RNA-seq and Sanger', sample:'MDA-MB-231', setd1b:true, status:'verified', lab:'Shilatifard lab, Northwestern', note:'Catalytic SET domain deleted while SET1B protein stayed stable (Fig. 2G) — a catalytic-dead model. Growth unaffected (Fig. 2H).', src:'Full text (PMC), checked'}]},
  {type:'model', id:'m-myeloma', name:'Inducible SETD1B-knockout myeloma cells', plain:'Inducible SETD1B knockout myeloma (RPMI8226, KMS-27)', what:'Human myeloma lines with a doxycycline-inducible anti-SETD1B sgRNA (Cas9)', organism:'Human cells', col:'cells', access:'authors', where:'Ask the authors', year:2020, areas:['blood'], refs:[32215184],
    uses:[{pmid:32215184, year:2020, au:'Dafflon C', jr:'Oncotarget', app:'Inducible CRISPR knockout; efficiency shown by western blot', sample:'RPMI8226 Cas9, KMS-27 Cas9', setd1b:true, status:'verified', lab:'Novartis Institutes for BioMedical Research', note:'Methods/Fig. 4C: dox-inducible sgRNA “led to SETD1B protein loss upon induction.” Vector and sgRNA in the supplement.', src:'Full text (oncotarget.com), checked'}]}
);

datasets.push(
  {type:'dataset', id:'d-prjna639501', species:['Human'], name:'BioProject PRJNA639501: RNA-seq of WT vs SETD1B-KO KBM-7', what:'RNA-seq comparing wild-type and SETD1B-knockout KBM-7 cells (± mycolactone)', access:'open', where:'NCBI BioProject', url:'https://www.ncbi.nlm.nih.gov/bioproject/PRJNA639501', year:2020, areas:['stress','tools'], col:'data', refs:[33006969], note:'A clean SETD1B loss-of-function transcriptome in a human line. From Förster 2020 (Data availability).'}
);

/* Upgrade the two existing human cancer cell-line entries with full-text-checked use detail */
MU('m-hif', [
  {pmid:34155378, year:2021, au:'Ortmann BM', jr:'Nat Genet', app:'SET1B loss in hypoxia-response studies', lab:'Nathan lab, Cambridge', status:'listed', src:'Abstract only; full text not reached'},
  {pmid:41941749, year:2026, au:'Ortmann BM', jr:'Cancer Res', app:'siSET1B (3′-UTR) knockdown and CRISPR SET1B-KO 786-O cells; FLAG-tagged constructs; nude-mouse xenografts', sample:'ccRCC lines (786-O, RCC4, 769-P, RCC10) and A549', setd1b:true, status:'verified', lab:'Nathan lab, Cambridge', note:'Figure legends: siSET1B targeting the 3′-UTR (Fig. 1A/C, 2A), SET1B-KO 786-O cells (Fig. 2D, 3B), FLAG-tagged full-length and truncation constructs, tail-vein xenografts in nude mice (Fig. 3H, 5H). Sequences/catalog are in the supplement, which was not read.', src:'Full-text figure legends, checked'}
]);
MU('m-leuk', [
  {pmid:40341256, year:2025, au:'Izumi S', jr:'Leukemia', app:'Setd1b SET-domain mutant clones (D7, D8) by CRISPR; confirmed by PCR and Sanger', sample:'Mouse MLL-AF9/FLT3-ITD leukemia; human MOLM-13, U937, K562', setd1b:true, status:'verified', lab:'Hoshii lab, Chiba University', note:'SET domain mutated while SETD1B protein was retained (Fig. 2B/C) — a catalytic-separation model. CRISPR tiling library synthesized by TwistBioscience in pLKO5.sgRNA.EFS.GFP; sgRNA sequences in Supplementary Table 1.', src:'Full text (PMC/Nature), checked'}
]);

/* ---------- Further reagent classes (4 Nov 2026): siRNA, commercial CRISPR/KO, commercial cKO mice, EpiSign ---------- */
reagents.push(
  {type:'reagent', id:'rg-si-dharmacon', species:['Human'], name:'ON-TARGETplus siRNA against SETD1B (Dharmacon)', what:'Off-the-shelf siRNA duplex. Published: J-027025-09-0005. Also sold as the set of 4 duplexes (J-027025-09, -10, -11 and -12-0005) and as an all-four SMARTpool under an L-027025 number.', access:'vendor', where:'Dharmacon / Horizon (Revvity)', areas:['tools','mechanism'], col:'reagents', refs:[29937342], url:'https://horizondiscovery.com/en/rna-interference/sirna/products/on-targetplus-sirna-reagents?nodeid=entrezgene-23067&catalognumber=J-027025-09-0005',
    note:'The only off-the-shelf SETD1B siRNA with a published, knockdown-validated use \u2014 so the practical first choice if you do not want to design your own. Catalog caveat: Higgs 2018 labels its row \u201c(SP)\u201d and its methods say \u201cpurchased from Dharmacon as SMARTpool\u201d, yet prints a single J- duplex number. J- numbers are individual duplexes; a genuine SMARTpool carries an L- number. The same J-/\u201c(SP)\u201d mismatch appears on that table\u2019s FANCD2, FBH1, BLM and CHD1 rows, while its real pools (SETD1A L-022793-01, BOD1L L-017033-02, BOD1 L-015526-02) all carry L- numbers. So the paper does not settle whether the pool or duplex #9 alone was used; only -09-0005 is printed.',
    uses:[{pmid:29937342, year:2018, au:'Higgs MR', jr:'Mol Cell', app:'siRNA knockdown (100 nM, 72 h); depletion shown by immunoblot', sample:'HeLa cells; U-2-OS for SETD1A/SETD1B co-depletion', setd1b:true, ko:true, status:'verified', lab:'Stewart lab, University of Birmingham', note:'Key Resources Table: \u201cSETD1B siRNA (SP) | Dharmacon | Cat# J-027025-09-0005\u201d. Methods: \u201csiRNAs were purchased from Dharmacon as SMARTpool, and all siRNA transfections were performed with 100 nM of siRNA duplexes using Oligofectamine (Life Technologies) or Lipofectamine2000 (Life Technologies).\u201d Depletion shown by immunoblot in Fig. 1B and Fig. 5A. Used as the specificity control for SETD1A: SETD1B knockdown lowered global H3K4me1 but did not sensitize cells to replication stress.', src:'Full text (project PDF), checked'}]},
  {type:'reagent', id:'rg-si-lindner', species:['Human'], name:'Custom siRNA against SETD1B (Lindner 2020)', what:'Lab-designed siRNA duplex; sequence in the paper\u2019s supplement', access:'open', where:'Sequence in the Cell Death & Disease supplement', areas:['tools','mechanism'], col:'reagents', refs:[32094334], url:'https://pubmed.ncbi.nlm.nih.gov/32094334/',
    note:'A separate sequence from the Dharmacon catalog duplex and from Ortmann\u2019s 3\u2032UTR siRNA. The same paper notes that no SETD1B antibody worked for immunostaining in their hands.',
    uses:[{pmid:32094334, year:2020, au:'Lindner P', jr:'Cell Death Dis', app:'siRNA knockdown; validated by western blot', sample:'Human colorectal cancer cells (HCT116 p21\u2212/\u2212)', setd1b:true, ko:true, status:'verified', lab:'FAU Erlangen-N\u00fcrnberg', note:'Effective SETD1B protein downregulation at 24 h (Fig. 5f). Sequence in the paper\u2019s supplement.', src:'Full text (nature.com), checked'}]},
  {type:'reagent', id:'rg-si-ortmann', species:['Human'], name:'siSET1B targeting the 3\u2032UTR (Ortmann 2026)', what:'Lab-designed siRNA against the SETD1B 3\u2032UTR, so it spares 3\u2032UTR-less rescue constructs; sequence in the paper\u2019s supplement', access:'open', where:'Sequence in the Cancer Research supplement', areas:['tools','stress'], col:'reagents', refs:[41941749], url:'https://pubmed.ncbi.nlm.nih.gov/41941749/',
    note:'The only published SETD1B siRNA designed for rescue experiments: because it targets the 3\u2032UTR, a co-expressed SETD1B cDNA is not knocked down, which is how you show an effect is on-target. Worth preferring over a coding-region siRNA when specificity is the question.',
    uses:[{pmid:41941749, year:2026, au:'Ortmann BM', jr:'Cancer Res', app:'siSET1B targeting the 3\u2032UTR; knockdown shown by qPCR', sample:'ccRCC and A549 cells', setd1b:true, status:'verified', lab:'Nathan lab, Cambridge', note:'Used with 3\u2032UTR-less rescue constructs (Fig. 1, 2). Sequence in the supplement.', src:'Full-text figure legends, checked'}]},
  {type:'reagent', id:'rg-si-ss', species:['Human'], name:'Silencer Select siRNA against SETD1B (Thermo)', what:'Ready-made siRNA duplex, catalog s22961', access:'vendor', where:'Thermo Fisher (commercial)', areas:['tools'], col:'reagents', url:'https://www.thermofisher.com/order/genome-database/details/sirna/s22961',
    note:'Catalog option. Not used in any SETD1B paper checked here, so unlike the Dharmacon duplex it carries no published validation \u2014 budget for confirming the knockdown yourself.'},
  {type:'reagent', id:'rg-si-stealth', species:['Human'], name:'Stealth RNAi siRNA against SETD1B (Thermo)', what:'Ready-made siRNA duplex, catalog MSS238011; chemically modified to lower off-target and interferon responses', access:'vendor', where:'Thermo Fisher (commercial)', areas:['tools'], col:'reagents', url:'https://www.thermofisher.com/order/genome-database/details/sirna/MSS238011',
    note:'Catalog option, a different chemistry from Silencer Select rather than a different target site. No published SETD1B use found.'},
  {type:'reagent', id:'rg-crispra-origene', species:['Human'], name:'SETD1B CRISPRa activation kit (OriGene)', what:'CRISPR activation (CRISPRa) kit that switches ON endogenous SETD1B transcription \u2014 a gain-of-function tool, not a knockout', access:'vendor', where:'OriGene (commercial)', areas:['tools'], col:'reagents', url:'https://www.origene.com/catalog/gene-expression/crispra-kits/ga108013-human-setd1b-activation-kit-by-crispra',
    note:'Catalog GA108013. Raises expression of the gene in its native locus, so it is the opposite manoeuvre to every knockout and knockdown reagent listed here \u2014 useful for dosage questions (SETD1B-related disorder is a haploinsufficiency syndrome), not for loss-of-function work. No published SETD1B use found.'},
  {type:'reagent', id:'rg-lysate-accegen', species:['Human'], name:'SETD1B-knockout cell lysate (AcceGen)', what:'Ready-made whole-cell lysate from a SETD1B-knockout line, sold as a negative control for western blots', access:'vendor', where:'AcceGen (commercial)', areas:['tools'], col:'reagents', url:'https://www.accegen.com/product/setd1b-knockout-cell-lysate-abc-kc1800',
    note:'Catalog ABC-KC1800. Not a working reagent but a validation control: running it beside wild-type lysate is the standard way to show an anti-SETD1B antibody\u2019s band really is SETD1B. Relevant because most antibodies here lack knockout-validated evidence. No published SETD1B use found.'}

);

models.push(
  {type:'model', id:'m-hek293-abm', name:'SETD1B-knockout HEK293 line (abm)', plain:'Commercial SETD1B CRISPR knockout 293 cell line', what:'Human knockout cell line, CRISPR', organism:'Human cells', col:'cells', access:'vendor', where:'abm (commercial)', year:null, areas:['tools'], url:'https://www.abmgood.com/CRISPR-KO-cell-lines.html',
    note:'Listed as \u201cHuman SETD1B CRISPR Knock Out 293 Cell Line\u201d in abm\u2019s CRISPR knockout cell-line library (also carried by resellers); the library index is linked here because abm has no stable public product URL for it. The only off-the-shelf SETD1B knockout line found \u2014 every other human knockout line in this directory (KBM-7, myeloma, 786-O) has to be requested from the lab that made it. No published use, and no validation data seen, so confirm the knockout yourself.'},
  {type:'model', id:'m-cko-cyagen', name:'Made-to-order conditional <i>Setd1b</i> mouse (Cyagen)', plain:'Cyagen Setd1b conditional knockout mouse S-CKO-05285', what:'Vendor-generated conditional (floxed) knockout strain', organism:'Mouse', col:'mouse', access:'vendor', where:'Cyagen (commercial)', year:2024, areas:['tools'], url:'https://www.cyagen.com/mouseatlas/S-CKO-05285',
    note:'Strategy S-CKO-05285. A genuinely conditional (floxed) design, so it is the off-the-shelf counterpart to the TU Dresden floxed exon-5 allele \u2014 relevant because constitutive Setd1b knockouts die at E10.5\u2013E11.5, so tissue-specific deletion is the only way to study the adult animal. Made to order; no published use.'},
  {type:'model', id:'m-ko-gempharmatech', name:'Made-to-order <i>Setd1b</i> knockout mouse (GemPharmatech)', plain:'GemPharmatech Setd1b Cas9 knockout strain T031025', what:'Vendor-generated straight (non-conditional) knockout strain', organism:'Mouse', col:'mouse', access:'vendor', where:'GemPharmatech (commercial)', year:2024, areas:['tools'], url:'https://oss.gempharmatech.com/upload/file/20240324/T031025.Setd1b%20Cas9-KO%20%20Strategy-EN.pdf',
    note:'Strain T031025. Note this is a Cas9-<strong>KO</strong>, not a conditional allele \u2014 their conditional strains are labelled Cas9-CKO. Since constitutive Setd1b loss is embryonic lethal (E10.5\u2013E11.5), a straight knockout is useful for embryonic work or for breeding heterozygotes, not for adult tissue studies. The link is the public strategy sheet; no stable product page was found. No published use.'}
);

const RCLASS = {'rg-flag':'expr','rg-dtag':'expr','rg-shsetd1b':'rnai','rg-si-dharmacon':'rnai','rg-si-lindner':'rnai','rg-si-ortmann':'rnai','rg-si-ss':'rnai','rg-si-stealth':'rnai','rg-px458':'crispr','rg-crispra-origene':'crispr','rg-lysate-accegen':'other','rg-qpcr-labonne':'qpcr','rg-qpcr-biorad-probe':'qpcr','rg-qpcr-biorad-sybr':'qpcr','rg-rnascope':'insitu','rg-zf':'insitu'};
reagents.forEach(r => r.rclass = RCLASS[r.id] || 'other');

/* ---------- Deeper dive on limited-evidence antibodies (6 Nov 2026): CiteAb citation lists + full-text checks ---------- */
setAb('a-ab300479', {uses:[
  {pmid:41510154, year:2026, au:'Gu J', jr:'Theranostics', app:'WB', sample:'Mouse hippocampus (kainate epilepsy model)', status:'listed', note:'SETD1B upregulation shown by western blot (Fig. 2B) and in a WDR5 co-IP (Fig. 3C) in a mouse epileptogenesis model. CiteAb attributes ab300479; the antibody catalog sits in Table S1, which was not reachable. No SETD1B knockdown/knockout.', src:'CiteAb; full text read, antibody table (S1) unreachable'}
], usesNote:'1 CiteAb citation (Gu 2026, an epilepsy model). Named antibody is in its Table S1, which was not reachable.'});

setAb('a-HPA021667', {uses:[
  {pmid:41941749, year:2026, au:'Ortmann BM', jr:'Cancer Res', app:'IHC, WB', sample:'Human clear-cell renal cell carcinoma', status:'listed', lab:'Nathan lab, Cambridge', note:'CiteAb attributes HPA021667 (IHC + WB). Consistent with the paper’s Fig. 3E SET1B IHC on a ccRCC tissue microarray (seen in the figure legends); the methods naming the antibody were not reachable.', src:'CiteAb; figure legends checked, methods unreachable'}
], usesNote:'1 CiteAb citation (Ortmann 2026, IHC + WB).'});

setAb('a-A20155', {rrid:'AB_2862942', uses:[
  {pmid:39109172, year:2024, au:'Cheng X', jr:'iScience', app:'WB', sample:'Human breast cancer cells', status:'verified', note:'Named in the Key Resources Table: “Rabbit polyclonal anti-SETD1B, ABclonal, Cat# A20155; RRID: AB_2862942.” The paper’s shown data focus on SETD1A, so no SETD1B figure uses it; no dilution stated.', src:'Full text (PMC), Key Resources Table'},
  {pmid:35237692, year:2022, au:'Zhang W', jr:'BioMed Res Int', app:'WB', sample:'Mouse sperm / early embryo', status:'listed', note:'H3K4me3-in-sperm study (Wenshen Shengjing Decoction). Antibody per CiteAb; full text behind a bot check.', src:'CiteAb'}
], usesNote:'2 CiteAb citations; 1 confirmed in a Key Resources Table (A20155, RRID AB_2862942).'});

setAb('a-CS118100', {uses:[
  {pmid:null, year:2026, au:'Kubra S', jr:'PLoS Biol', app:'WB', sample:'Mouse', status:'listed', url:'https://doi.org/10.1371/journal.pbio.3004048', note:'RBBP5 proteostasis study (and its 2024 bioRxiv preprint — the two CiteAb citations are one study). Vendor reactivity: mouse. Full text was rate-limited, not read.', src:'CiteAb'}
], usesNote:'2 CiteAb citations = one RBBP5 study (PLoS Biology 2026) plus its 2024 preprint.'});

setAb('a-NBP128684', {uses:[
  {pmid:null, year:2021, au:'Zhang Y', jr:'J Clin Invest', app:'Not stated', sample:'Human (colorectal cancer)', status:'listed', url:'https://www.jci.org/articles/view/146187', note:'PHGDH monoubiquitination / colorectal metastasis study. CiteAb lists no application for this citation.', src:'CiteAb'}
], usesNote:'1 CiteAb citation (application not stated).'});

// Higgs 2018: a DNA-repair paper, but its SETD1A/SETD1B divergence and the SETD1B–BOD1 pairing are core mechanism findings (Derek, 12 Nov 2026)
papers.push(Object.assign(
  P(29937342,2018,'Higgs MR','Histone Methylation by SETD1A Protects Nascent DNA through the Nucleosome Chaperone Activity of FANCD2.','Mol Cell','biology',['mechanism'],{
    species:['Human'], kind:'Cell study',
    inst:'Institute of Cancer and Genomic Sciences, University of Birmingham, UK',
    contacts:[['Martin R. Higgs','m.r.higgs@bham.ac.uk'],['Grant S. Stewart (lead contact)','g.s.stewart@bham.ac.uk']],
    data:'No new data deposited. The iPOND mass-spectrometry data it reanalyses were pre-deposited by Dungrawala 2015.',
    notes:'SETD1B is the specificity control here, not the subject: “depletion of SETD1B had no effect on cellular sensitivity to replication stress” and “loss of SETD1A, but not SETD1B, increased the degradation of HU-stalled forks.” SETD1B knockdown did reduce global H3K4me1, comparably to loss of BOD1 (Fig. 5A). Concludes that “SETD1A and SETD1B are functionally distinct”, with SETD1A binding BOD1L and SETD1B binding BOD1. Source of two SETD1B reagents listed here: Dharmacon siRNA J-027025-09-0005 and Bethyl A302-281A. David G. Skalnik, whose lab supplied the FLAG-SETD1B construct used in Weerts 2021, is a co-author.',
    fulltext:true}),
  {authors:['Higgs MR','Sato K','Reynolds JJ','Begum S','Bayley R','Goula A','Vernet A','Paquin KL','Skalnik DG','Kobayashi W','Takata M','Howlett NG','Kurumizaka H','Kimura H','Stewart GS']}));

// Smits 2025: Erasmus MC review of routine EpiSign testing; SETD1B named twice in the Results (Derek supplied the PDF, 29 Nov 2026)
papers.push(Object.assign(
  P(40730689,2025,'Smits DJ','Clinical utility of DNA-methylation signatures in routine diagnostics for neurodevelopmental disorders.','Eur J Hum Genet','cohort',['clinical'],{
    kind:'Methylation testing cohort',
    doi:'10.1038/s41431-025-01919-5',
    nrep:'298 tested (75 targeted, 223 comprehensive); SETD1B in 2 targeted analyses',
    inst:'Department of Clinical Genetics, Erasmus MC, Rotterdam, Netherlands',
    contacts:[['Daphne J. Smits','d.smits@erasmusmc.nl'],['Tahsin Stefan Barakat','t.barakat@erasmusmc.nl']],
    variants:['NM_001353345.1 c.5704C>T p.(Arg1902Cys), heterozygous, de novo, pathogenic before and after testing. SETD1B signature present (EpiSign v3): “Confirms SETD1B syndrome, matching clinical phenotype”. Prior test: complete trio exome','NM_001353345.1 c.5726A>C p.(Asn1909Thr), heterozygous, paternally inherited, uncertain significance before and after testing (PM2, PP2, PP3, BS2). No SETD1B signature (EpiSign v4); “interpreted as non-explanatory”. Prior test: epilepsy exome panel. CADD 26.2; AlphaMissense likely pathogenic; SIFT tolerated','Both from Supplementary Table S1 (pathogenic and VUS tabs). No SETD1B result in the 223 comprehensive analyses'],
    data:'Per the paper, all relevant data are in the paper and its supplement. Raw genetic and methylation data cannot be shared under the consent given.',
    notes:'Retrospective review of 298 consecutive EpiSign tests ordered at Erasmus MC between February 2019 and June 2023 (EpiSign v1–v4, run at Amsterdam UMC). Targeted testing was positive in 18% of VUS (10/55), 91% of likely pathogenic (10/11) and 89% of pathogenic variants (8/9); comprehensive testing found a signature in 9.0% (20/223) and a molecularly confirmed diagnosis in 4.0% (9/223). SETD1B appears only in the targeted arm: one pathogenic variant with the SETD1B signature and one VUS without it (Table S1). The main text names SETD1B in two gene lists, the (likely) pathogenic variants with concordant signatures and the 40 VUS analyses without a positive signature, which the authors describe as mainly missense variants that might not affect critical protein domains. p.(Arg1902Cys) on NM_001353345.1 is the variant Hiraide 2018 printed as c.5575C>T p.(Arg1859Cys) on NM_015048.1 (re-annotated by Hiraide 2019); Krzyzewska 2019 also lists p.Arg1902Cys. Equal first authors: Smits DJ and Debuy C.',
    fulltext:true}),
  {authors:['Smits DJ','Debuy C','Brooks AS','Schot R','Ferraro F','Rots D','Bouman A','Verhoeven VJM','Donker Kaat L','Kant SG','van Bever Y','Demirdas S','Zeidler S','van Dooren MF','Donze SH','Hoefsloot LH','van Slegtenhorst MA','Wilke M','Sleutels F','Drost M','Brüggenwirth HT','van Minkelen R','Goverde A','Hol JA','van de Laar IMBH','van Ierland Y','Kievit A','van der Schoot V','Stuurman KE','Mancini GMS','Wessels MW','van Ham TJ','Kleefstra T','Barakat TS']}));

papers.forEach(p => p.col = (p.group === 'disorder' || p.group === 'cohort') ? 'reports' : 'studies');

// Consolidated research areas (11 Nov 2026): eggs & sperm + embryo -> Development & reproduction; blood & stem cells + hypoxia/metabolism/cell stress -> Blood, cancer & cell stress
const AREA_MERGE = {germline:'devrepro', embryo:'devrepro', blood:'bloodstress', stress:'bloodstress'};
[papers, models, datasets, antibodies, reagents, references, services, partners, gaps].forEach(arr => arr.forEach(r => { if (r.areas) r.areas = [...new Set(r.areas.map(a => AREA_MERGE[a] || a))]; }));

const GROUPS = {disorder:'SETD1B patients', cohort:'Multi-gene studies', biology:'Core biology'};
const all = [...papers, ...models, ...datasets, ...antibodies, ...reagents, ...references, ...services, ...gaps];
const SPECIES_ORDER = ['Human', 'Mouse', 'Rat', 'Monkey', 'Zebrafish', 'Xenopus', 'Drosophila', 'C. elegans', 'Yeast'];
const speciesByName = new Map(SPECIES_ORDER.map(name => [name.toLowerCase(), name]));
function deriveSpecies(resource) {
  if (resource.type === 'paper' && resource.group !== 'biology') return ['Human'];
  if (resource.type === 'model' && resource.organism) {
    const firstWord = resource.organism.split(' ')[0].toLowerCase();
    return [speciesByName.get(firstWord) || resource.organism];
  }
  if (resource.type === 'antibody') {
    const words = (resource.react || '').toLowerCase().split(/[^a-z]+/);
    return [...new Set(words.map(word => speciesByName.get(word)).filter(Boolean))];
  }
  return [];
}
for (const resource of all) {
  resource.refs ??= [];
  resource.species ??= deriveSpecies(resource);
}
const byPmid = Object.fromEntries(papers.map(p => [p.pmid, p]));
// Reference-only stubs: cancer papers cited by reagents but deliberately kept out of the Papers tab
[{pmid:32215184, au:'Dafflon C', year:2020, jr:'Oncotarget', url:pm(32215184), authors:['Dafflon C','Tiedt R']},
 {pmid:32094334, au:'Lindner P', year:2020, jr:'Cell Death Dis', url:pm(32094334), authors:['Lindner P','Schneider-Stock R']},
 {pmid:ESHG_DOI, doi:ESHG_DOI, au:'Shi Y', year:2025, jr:'Eur J Hum Genet, ESHG 2025 abstract C11.02', url:doiUrl(ESHG_DOI), authors:['Shi Y','Deng R','Chopra V','Cornelissen I','International SETD1B study group','Lanko K','Barakat TS']}].forEach(x => { if (!byPmid[x.pmid]) byPmid[x.pmid] = x; });
return {AREAS, COLS, GROUPS, SPECIES_ORDER, papers, models, datasets, antibodies, reagents, references, services, partners, gaps, all, byPmid,
  asOf:'2026-11-29T22:08Z',  // UTC time of the last change to entry data; keep JSON-LD dateModified in step
  uncurated:{cancer:32, other:50, totalPubmed:127}};
})();
