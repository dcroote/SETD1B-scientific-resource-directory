# SETD1B perturbation screen review

Reviewed 6 December 2026. Three datasets contain a measured SETD1B perturbation. The directory also lists the CRISPRbrain gene browser and a pair of published T-cell CRISPRi guides. None of these experiments tested a patient variant.

## Primary CD4+ T cells

The [Virtual Cells release](https://virtualcellmodels.cziscience.com/dataset/genome-scale-tcell-perturb-seq), [authors’ analysis repository](https://github.com/emdann/GWT_perturbseq_analysis_2025) and [GSE314342](https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE314342) are access points for the same study. To recover the signature, select `target_contrast_gene_name = SETD1B` in the observation metadata of `GWCD4i.DE_stats.h5ad`. The measured genes are on the other axis. The release also provides guide-assigned single-cell and pseudobulk counts.

[Supplementary Table 7](https://raw.githubusercontent.com/emdann/GWT_perturbseq_analysis_2025/aa5c84a973c0e1a090b0072dc5b080bf7fbbed38/metadata/suppl_tables/DE_stats.suppl_table.csv) reports the following results at 10% FDR (false discovery rate). I cross-checked the three SETD1B rows in the deposited `GWCD4i.DE_stats.h5ad`. The counts match, and the release marks on-target knockdown significant in every condition.

| T-cell condition        | Cells with targeting guides | Differentially expressed genes, including SETD1B | Downstream genes, excluding SETD1B |
| ----------------------- | --------------------------: | -----------------------------------------------: | ---------------------------------: |
| Resting                 |                         160 |                                              109 |                                108 |
| Stimulated for 8 hours  |                         182 |                                              219 |                                218 |
| Stimulated for 48 hours |                         182 |                                               85 |                                 84 |

The `seq` column of [Supplementary Table 3](https://raw.githubusercontent.com/emdann/GWT_perturbseq_analysis_2025/aa5c84a973c0e1a090b0072dc5b080bf7fbbed38/metadata/suppl_tables/sgrna_library_metadata.suppl_table.csv) gives the 20-nt guide spacers in DNA notation. The PAM is excluded. The authors’ [read-2 guide capture reference](https://github.com/emdann/GWT_perturbseq_analysis_2025/blob/aa5c84a973c0e1a090b0072dc5b080bf7fbbed38/metadata/LRZ002RHSgRNA.csv) lists their reverse complements.

| Guide    | Spacer (5′ to 3′)      |
| -------- | ---------------------- |
| SETD1B-1 | `GCTGCCCGGGAGGCGGCTGG` |
| SETD1B-2 | `TTGTGGGATGTGCGGCTACT` |

Table 3 flags a putative bidirectional promoter near RHOF for both guides. [Table 5](https://raw.githubusercontent.com/emdann/GWT_perturbseq_analysis_2025/aa5c84a973c0e1a090b0072dc5b080bf7fbbed38/metadata/suppl_tables/guide_kd_efficiency.suppl_table.csv) reports significant RNA knockdown for each guide in each condition. These data establish performance in T cells. Protein depletion and performance in neurons remain unverified.

## TREND-seq in neuroblastoma

[GSM2495442](https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSM2495442) is the named SETD1B siRNA sample in human BE(2)-C cells. [Supplementary Table 2](https://media.springernature.com/full/springer-static/esm/art%3A10.1038%2Fs41467-018-07580-5/MediaObjects/41467_2018_7580_MOESM2_ESM.pdf) reports 34 genes with altered 3′-end usage. The [GSE95057 count matrix](https://ftp.ncbi.nlm.nih.gov/geo/series/GSE95nnn/GSE95057/suppl/GSE95057_1_198_siRNAs.txt.gz) includes the SETD1B column and the control samples. The [hg38 configuration](https://github.com/federicomarini/trend-db/blob/2ed4e0fd5ff4b7797a6043e43ae1ce57a62fe3a7/hubConfig/hg38/trackDb.txt#L2545-L2561) names positive- and negative-strand tracks for that perturbation. Counting them as biological replicates would double-count the sample.

For a processed example, the SETD1B column of `data/KDmat.csv` in the [TREND-DB archive](https://doi.org/10.5281/zenodo.5122865) gives a shortening index of +3.02 for CASK and −1.91 for COMT. In the [study’s definition](https://doi.org/10.1038/s41467-018-07580-5), these signs favor the shorter and longer transcript isoforms, respectively. They describe RNA 3′-end usage in this cell line.

## CRISPRbrain and Halo-TDP-43

The [SETD1B gene view](https://crisprbrain.org/gene/?gene=SETD1B) links to 15 screens as of the review date. In the underlying exports, 13 SETD1B rows carry the portal’s non-hit classification. The two positive calls come from the same Ryan et al. study. The endpoint was Halo-tagged TDP-43 protein abundance.

| Screen                                                                                                            | CRISPRbrain gene score and call | Published increased-signal table                                                                                 |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| [Glutamatergic neurons](https://crisprbrain.org/simple-screen/?screen=Glutamatergic%20Neuron-Halo-TDP-43-CRISPRi) | 1,202.43, positive hit          | [Supplementary file 1](https://pmc.ncbi.nlm.nih.gov/articles/PMC12448747/#supp1), nominal P = 0.0027, FDR = 0.86 |
| [iPSCs](https://crisprbrain.org/simple-screen/?screen=iPSC-Halo-TDP-43-CRISPRi)                                   | 37.09, positive hit             | [Supplementary file 3](https://pmc.ncbi.nlm.nih.gov/articles/PMC12448747/#supp3), nominal P = 0.01, FDR = 0.94   |

The portal applies a gene-score cutoff at an empirical 5% FDR. The paper reports per-gene FDRs from its robust rank aggregation analysis. [Supplementary file 5](https://pmc.ncbi.nlm.nih.gov/articles/PMC12448747/#supp5) lists the individual validation experiments and omits SETD1B. Retain both cell types in one dataset entry and label the association as unconfirmed. The [study’s GSE299976 RNA-seq](https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE299976) concerns BORCS6 knockdown.

## Candidates left out

- **Boggess et al. neuronal depolarization screen and GSE289235.** In the [published supplementary files](https://www.ebi.ac.uk/europepmc/webservices/rest/PMC13526836/supplementaryFiles), the primary, secondary and CROP-seq guide lists (Supplementary Data 3, 4 and 7) contain no SETD1B, SET1B, KMT2G, IDDSELD or ENSG00000139718 entry. In the source workbook, SETD1B is the measured transcript after TRIP12 knockdown in Figure 6c (adjusted P = 0.971) and PTEN knockdown in Figure 6f (nominal P = 0.747, adjusted P unavailable). The [deposited CROP-seq sample](https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSM8787485) confirms the distinction. In `GSM8787485_EXP224.h5ad`, SETD1B is on the measured-gene axis and is absent from all 90 categories in `obs.guide`. Neither the paper nor that deposit supplies a SETD1B knockdown phenotype.
- **Related ASD-risk microglia screen.** The [Teter et al. guide library](https://media.springernature.com/full/springer-static/esm/art%3A10.1038%2Fs41380-025-02997-z/MediaObjects/41380_2025_2997_MOESM9_ESM.xlsx) includes SETD5, KMT2C and KMT2E. It does not list SETD1B.
