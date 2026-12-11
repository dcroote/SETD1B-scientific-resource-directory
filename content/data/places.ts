/* Places for the map above the search box: institutions with records in the directory that
   clearly come from there. Papers are placed by the institution in their `inst` (or, for
   lab papers, the lab that holds the model or reagent); experimental models and reagents by
   the lab named in their `uses` or `holder`; patient resources by the clinic or lab that runs
   them. Reagents bought from vendors, antibodies, datasets, tools, online-only resources and
   papers without a curated institution are not placed.
   Coordinates are the institution's main campus, to about 0.01°.
   Collaborations join two places whose authors appear together on a paper in the directory,
   checked against the PubMed author affiliations (Dec 2026). Only places on this map count:
   a cohort paper with dozens of sites draws arcs only between the sites listed here. */
import type { DirectoryData } from "../../src/types.ts";

export const places: NonNullable<DirectoryData['places']> = [
  // Europe
  {id:'erasmus', name:'Erasmus MC', city:'Rotterdam, Netherlands', at:[51.91, 4.47], records:['p34345025', 'p40730689', 'c-ipsc-patient', 'c-hesc-setd1b', 'c-organoid', 'rg-flag', 'pt-encore', 'pt-child-brain-lab']},
  {id:'amsterdam-umc', name:'Amsterdam UMC', city:'Amsterdam, Netherlands', at:[52.29, 4.96], records:['p31685013']},
  {id:'tu-dresden', name:'TU Dresden, Biotechnology Center', city:'Dresden, Germany', at:[51.06, 13.78], records:['p32389824', 'p24550110', 'p28619824', 'p29916805', 'o-flox', 'o-oocyte', 'o-vav', 'o-rosa']},
  {id:'dzne-goettingen', name:'German Center for Neurodegenerative Diseases (DZNE)', city:'Göttingen, Germany', at:[51.55, 9.94], records:['p34806773', 'o-forebrain', 'rg-rnascope']},
  {id:'bni-hamburg', name:'Bernhard Nocht Institute for Tropical Medicine', city:'Hamburg, Germany', at:[53.55, 9.97], records:['p33006969', 'c-kbm7', 'rg-px458']},
  {id:'tum', name:'Technical University of Munich', city:'Munich, Germany', at:[48.14, 11.60], records:['p35385430']},
  {id:'meduni-vienna', name:'Medical University of Vienna', city:'Vienna, Austria', at:[48.22, 16.35], records:['p35385430']},
  {id:'babraham', name:'Babraham Institute', city:'Cambridge, UK', at:[52.13, 0.21], records:['p35137160']},
  {id:'cambridge-citiid', name:'University of Cambridge, Nathan lab', city:'Cambridge, UK', at:[52.18, 0.14], records:['p34155378', 'p41941749', 'p41087863', 'c-hif', 'rg-si-ortmann']},
  {id:'sanger', name:'Wellcome Sanger Institute', city:'Hinxton, UK', at:[52.08, 0.19], records:['o-impc']},
  {id:'birmingham', name:'University of Birmingham', city:'Birmingham, UK', at:[52.45, -1.93], records:['p29937342']},
  {id:'san-giovanni-rotondo', name:'IRCCS Casa Sollievo della Sofferenza', city:'San Giovanni Rotondo, Italy', at:[41.71, 15.71], records:['p25428890']},
  // North America
  {id:'bc-childrens', name:'University of British Columbia, BC Children’s Hospital', city:'Vancouver, Canada', at:[49.24, -123.13], records:['p36173874', 'p32546566', 'pt-gibson']},
  {id:'lhsc-london', name:'London Health Sciences Centre and Western University', city:'London, Ontario, Canada', at:[42.96, -81.23], records:['pt-episign-test']},
  {id:'greenwood', name:'Greenwood Genetic Center', city:'Greenwood, South Carolina, USA', at:[34.20, -82.16], records:['pt-episign-test']},
  {id:'augusta', name:'Augusta University, Medical College of Georgia', city:'Augusta, Georgia, USA', at:[33.47, -81.99], records:['p27106595', 'c-lcl', 'rg-zf', 'rg-qpcr-labonne']},
  {id:'northwestern', name:'Northwestern University', city:'Chicago, USA', at:[41.90, -87.62], records:['p32958894', 'p29138278', 'p32637595', 'c-mb231set']},
  {id:'utsw', name:'UT Southwestern Medical Center', city:'Dallas, USA', at:[32.81, -96.84], records:['p42811910']},
  // Asia
  {id:'hamamatsu', name:'Hamamatsu University School of Medicine', city:'Hamamatsu, Japan', at:[34.77, 137.69], records:['p31440728', 'p29322246']},
  {id:'yokohama', name:'Yokohama City University', city:'Yokohama, Japan', at:[35.34, 139.62], records:['p31110234', 'p29322246']},
  {id:'chiba', name:'Chiba University', city:'Chiba, Japan', at:[35.61, 140.13], records:['p40341256', 'c-leuk', 'rg-dtag']},
  {id:'pkuph', name:'Peking University People’s Hospital', city:'Beijing, China', at:[39.94, 116.35], records:['p39765123']},
  {id:'tsinghua', name:'Tsinghua University', city:'Beijing, China', at:[40.00, 116.33], records:['p27519569', 'o-xen']},
  {id:'zhengzhou', name:'Third Affiliated Hospital of Zhengzhou University', city:'Zhengzhou, China', at:[34.75, 113.66], records:['p40763969']},
  {id:'xiangya', name:'Xiangya Hospital, Central South University', city:'Changsha, China', at:[28.20, 112.97], records:['p40462431']},
  {id:'nanjing-childrens', name:'Children’s Hospital of Nanjing Medical University', city:'Nanjing, China', at:[32.03, 118.77], records:['p38313655']},
  {id:'njmu-suzhou', name:'Nanjing Medical University, Suzhou', city:'Suzhou, China', at:[31.30, 120.62], records:['p41933071', 'o-cereb']},
  {id:'cemcs', name:'CAS Center for Excellence in Molecular Cell Science', city:'Shanghai, China', at:[31.20, 121.45], records:['p40033033', 'o-germ']},
  {id:'nimhans', name:'NIMHANS', city:'Bengaluru, India', at:[12.94, 77.60], records:['p38048716']},
  // Oceania
  {id:'westmead', name:'Children’s Hospital at Westmead, University of Sydney', city:'Sydney, Australia', at:[-33.80, 150.99], records:['p41714828', 'p38108116']},
  {id:'melbourne', name:'Epilepsy Research Centre, University of Melbourne', city:'Melbourne, Australia', at:[-37.76, 145.06], records:['p39096015']},
];

export const collaborations: NonNullable<DirectoryData['collaborations']> = [
  {between:['erasmus', 'amsterdam-umc'], papers:['p34345025']},
  {between:['erasmus', 'lhsc-london'], papers:['p34345025']},
  {between:['erasmus', 'xiangya'], papers:['p34345025']},
  {between:['amsterdam-umc', 'lhsc-london'], papers:['p31685013', 'p34345025']},
  {between:['amsterdam-umc', 'bc-childrens'], papers:['p31685013']},
  {between:['amsterdam-umc', 'hamamatsu'], papers:['p31685013']},
  {between:['amsterdam-umc', 'yokohama'], papers:['p31685013']},
  {between:['hamamatsu', 'yokohama'], papers:['p29322246', 'p31685013']},
  {between:['meduni-vienna', 'tum'], papers:['p35385430']},
  {between:['tu-dresden', 'babraham'], papers:['p28619824', 'p35137160']},
  {between:['tu-dresden', 'dzne-goettingen'], papers:['p34806773']},
  {between:['westmead', 'melbourne'], papers:['p39096015']},
];
