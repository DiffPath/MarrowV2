/* ============================================================================
   MarrowFindings.js — one normalised, three-valued view of the whole case

   `marrowFindings()` reads every tab through its own public seam and returns a
   single object. The diagnosis engine scores against THAT and never touches the
   DOM, which is the whole reason this file exists: a rule that reached into
   #aspPanel would tie a classification table to one tab's id scheme, and the
   rules are the part most likely to be rewritten.

   So this is deliberately the ONE file that knows other tabs' group names
   ('aspErythDesc', 'coreCellularity', 'aspStain'). Group names are the sanctioned
   public vocabulary — CLAUDE.md says read a toggle group by its group, never by
   guessing member ids — so the coupling is to the stable half.

   ---------------------------------------------------------------------------
   EVERY FIELD IS THREE-VALUED: true / false / null, where **null means nobody
   has said**. Not "no", not "zero". This is the single property the engine's
   correctness rests on — a criterion nobody answered must not quietly satisfy or
   quietly fail a gate — and it is the same distinction the counter already draws
   between `[0, 0]` ("normal is none") and `null` ("no reference known").

   Numbers follow the same rule: `null` for absent, never NaN and never 0. The
   tabs are not consistent about this at their own boundaries — `stainPercent()`
   returns null where `coreNum()` returns NaN — and normalising that is part of
   this file's job.
   ========================================================================= */


/* ----------------------------------------------------------------------------
   Small helpers
-------------------------------------------------------------------------- */

/* A toggle group as a three-valued answer: null when untouched, otherwise
   whether the value is in `yes`. `no` is listed explicitly rather than inferred
   as "anything else", so a value nobody thought about reads as unknown instead
   of as a negative. */
function findingFromToggle(group, yes, no) {
    const value = toggleGroupValue(group);
    if (!value) return null;
    if (yes.indexOf(value) !== -1) return true;
    if (no.indexOf(value) !== -1) return false;
    return null;
}

function findingNumber(value) {
    const n = parseFloat(value);
    return isNaN(n) ? null : n;
}

function findingChecked(id) {
    const el = document.getElementById(id);
    return el ? el.checked === true : false;
}

/* first non-null. For findings a later specimen can supply when an earlier one
   could not — the core rescuing a dry aspirate. */
function findingFirst() {
    for (let i = 0; i < arguments.length; i++) {
        if (arguments[i] !== null && arguments[i] !== undefined) return arguments[i];
    }
    return null;
}


/* ----------------------------------------------------------------------------
   Dysplasia

   WHICH DESCRIPTORS ARE DYSPLASIA is a clinical judgement and is written out
   here rather than inferred, because the descriptor vocabulary mixes dysplastic
   features with reactive and architectural ones. `shiftToImmaturity` is a left
   shift, not dysplasia; `toxicChanges` is explicitly reactive (see the note in
   MarrowDescriptors.js); `coreErythroidIslands` is architecture. Naming one of
   those must not make a lineage count toward a classification that requires
   dysplasia.
-------------------------------------------------------------------------- */

const dysplasticDescriptors = {
    /* WHO-HAEM5 Table 2.10's lists (docs/who/mds-dysplasia-table-2.10.md), key
       for key: the erythroid vacuolization is the shared `blastVacuolated`,
       Auer rods the shared `blastAuerRods` - the table itself puts Auer rods
       under dysgranulopoiesis, which is why the blast finding also counts a
       myeloid lineage as dysplastic when named there. */
    erythroid: ['nuclearBudding', 'internuclearBridging', 'nuclearContourIrregularity',
                'multinucleation', 'megaloblastoid', 'karyorrhexis', 'blastVacuolated'],
    myeloid: ['hypogranularForms', 'monolobatedForms', 'hyposegmentedForms', 'pseudoPelgerHuet',
              'hypersegmentedForms', 'pseudoChediakHigashi', 'smallSize', 'blastAuerRods'],
    /* HYPERSEGMENTED MEGAKARYOCYTES ARE NOT ON THE TABLE, which has hypolobation, multiple
       separate nuclei and micromegakaryocytes. "Deeply lobed and hypersegmented
       (staghorn-like) nuclei" are essential thrombocythemia's (docs/who/mpn-et.md), whose
       chapter goes on "dysplastic changes should not be present in any lineage". Both keys
       came from the original app's list and gave that marrow a dysplastic lineage. */
    megakaryocytic: ['widelySeparatedNuclearLobes', 'separationNuclearLobes', 'multinucleation',
                     'hypolobatedForms', 'smallHypolobated', 'micromegakaryocytes']
};

/* WHICH DESCRIPTORS MEAN AUER RODS — the same kind of clinical judgement as
   dysplasticDescriptors above, and written out here for the same reason: a
   bundle of Auer rods is Auer rods, so naming one names the other, and a rule
   that read only `blastAuerRods` would miss the case where the pathologist
   described the bundles instead.

   Both blast groups are read, blood and aspirate. A rod seen on either slide is a
   rod: WHO-HAEM5's MDS-IB2 criterion says only "with the presence of Auer rods"
   and names no specimen. */
const AUER_ROD_DESCRIPTORS = ['blastAuerRods', 'blastAuerBundles'];

/* MYELODYSPLASIA-RELATED (MR) GENE MUTATIONS — a DRAFT, verify against WHO-HAEM5
   (Khoury 2022) and ICC 2022 (Arber 2022) before trusting it, like everything
   else classification-shaped in this app.

   A mutation in one of these defines the "myelodysplasia-related" qualifier, and
   at >=10% blasts drives ICC's *MDS/AML with myelodysplasia-related gene
   mutations* (10-19%) and *AML with myelodysplasia-related gene mutations*
   (>=20%), and WHO's *AML, myelodysplasia-related* (>=20%).

   The two classifications DIVERGE by one gene, which is the whole reason the list
   is split: the eight-gene core is shared, and ICC additionally counts RUNX1
   where WHO-HAEM5 dropped RUNX1-mutated as a defining lesion. A RUNX1 mutation
   alone is therefore MR by ICC and not by WHO — kept apart so a comment names the
   right classification. All nine are on the assay panel. */
const MR_GENES_CORE = ['ASXL1', 'BCOR', 'EZH2', 'SF3B1', 'SRSF2', 'STAG2', 'U2AF1', 'ZRSR2'];
const MR_GENES_WHO = MR_GENES_CORE;
const MR_GENES_ICC = MR_GENES_CORE.concat(['RUNX1']);

/* THE CORE SPLICEOSOME, MINUS SF3B1 — and the omission is the point, not an
   oversight. "The presence of a mutation in a spliceosome component in a case
   with wildtype SF3B1 excludes MDS-SF3B1" (MDS with low blasts and SF3B1
   mutation), so what this list has to answer is "some OTHER splicing gene", and
   including SF3B1 would make the clause exclude the entity it defines.

   Three genes, because those are the ones the chapter's own reasoning is about
   and the ones a myeloid panel reports: cases with ring sideroblasts and
   wildtype SF3B1 "usually have mutations in other genes that control RNA
   splicing", whose optimal classification the chapter says is unclear. Note all
   three are ALSO myelodysplasia-related genes; that overlap is a fact about the
   genes and not a shared meaning, which is why this is its own list rather than
   a filter over MR_GENES_CORE. */
const SPLICEOSOME_GENES_NON_SF3B1 = ['SRSF2', 'U2AF1', 'ZRSR2'];

/* Co-mutations that worsen the outcome of an otherwise favorable MDS-SF3B1.
   PROGNOSTIC ONLY — none of these classifies anything, and none is scored; they
   exist so a comment can say the good prognosis this entity is known for may not
   apply to this case.

   Two generations of evidence, merged: the initial data implicating TP53, RUNX1,
   EZH2 and FLT3, and the IPSS-M analysis (Bernard, NEJM Evid 2022) adding BCOR,
   BCORL1, NRAS, SRSF2 and STAG2. RUNX1 appears in both. */
const SF3B1_ADVERSE_CO_GENES = ['TP53', 'RUNX1', 'EZH2', 'FLT3', 'BCOR', 'BCORL1',
    'NRAS', 'SRSF2', 'STAG2'];

/* THE CLONAL HEMATOPOIESIS DRIVER GENES — WHO-HAEM5 Table 2.02, transcribed
   whole. This is the criterion CHIP is predicated on, so a partial copy would be
   worse than none: a real driver left off would silently read as a passenger.
   Either all of it or nothing, and it is all of it.

   `tier` is the table's own split: 'common' for the twenty-one genes it heads
   "Common and/or clinically significant", 'other' for the rest. Recorded because
   it is free and it is the table's judgement, not the app's.

   THE OTHER FIELDS ARE THE "criteria for classification as a driver mutation"
   COLUMN, in the four shapes it actually takes:

       truncating  frameshift / nonsense / splice-site anywhere in the gene
       ranges      missense within these amino-acid ranges, inclusive
       positions   missense at these specific residues
       changes     these named protein changes and no others

   A gene may carry several — TP53 takes truncating changes anywhere AND missense
   at p.72, p.95-288 and p.337.

   `exon` IS A CRITERION THIS APP CANNOT CHECK and is recorded to say so rather
   than to enforce it. Where the table restricts truncating changes to named exons
   (ASXL1 11-12, PPM1D 5/6, CALR 9, NOTCH1 26-34), a variant string carries no exon
   number, so the class match is accepted and the limitation is stated at the point
   of use. It is the same honesty cebpaBzip already practises: guessing is the one
   thing that is not allowed. */
const CH_DRIVER_TABLE = {
    /* ---- Common and/or clinically significant ---------------------------- */
    DNMT3A:  { tier: 'common', truncating: true, ranges: [[292, 350], [482, 614], [634, 912]] },
    TET2:    { tier: 'common', truncating: true, ranges: [[1104, 1481], [1843, 2002]] },
    ASXL1:   { tier: 'common', truncating: true, exon: 'exons 11–12' },
    JAK2:    { tier: 'common', changes: ['V617F'], ranges: [[536, 547]] },
    TP53:    { tier: 'common', truncating: true, positions: [72, 337], ranges: [[95, 288]] },
    SF3B1:   { tier: 'common', ranges: [[529, 1201]] },
    PPM1D:   { tier: 'common', truncating: true, exon: 'exon 5/6' },
    SRSF2:   { tier: 'common', positions: [95] },
    IDH1:    { tier: 'common', positions: [132] },
    IDH2:    { tier: 'common', positions: [140, 172] },
    U2AF1:   { tier: 'common', positions: [34, 156, 157] },
    KRAS:    { tier: 'common', positions: [12, 13, 61, 146] },
    NRAS:    { tier: 'common', positions: [12, 13, 61] },
    CTCF:    { tier: 'common', truncating: true, changes: ['R377C', 'R377H', 'P378A', 'P378L'] },
    CBL:     { tier: 'common', ranges: [[345, 434]] },
    GNB1:    { tier: 'common', positions: [53, 57, 81] },
    BRCC3:   { tier: 'common', truncating: true },
    PTPN11:  { tier: 'common', ranges: [[58, 76], [491, 510]] },
    GNAS:    { tier: 'common', positions: [201] },
    BCOR:    { tier: 'common', truncating: true },
    BCORL1:  { tier: 'common', truncating: true },

    /* ---- Other ----------------------------------------------------------- */
    BRAF:    { tier: 'other', ranges: [[590, 615]], positions: [469] },
    CALR:    { tier: 'other', truncating: true, exon: 'exon 9' },
    CEBPA:   { tier: 'other', truncating: true },
    CREBBP:  { tier: 'other', truncating: true },
    CSF1R:   { tier: 'other', positions: [301, 969] },
    CSF3R:   { tier: 'other', truncating: true, changes: ['T615A', 'T618I'], exon: 'c.741-791' },
    CUX1:    { tier: 'other', truncating: true },
    ETV6:    { tier: 'other', truncating: true },
    EZH2:    { tier: 'other', truncating: true, ranges: [[617, 732]] },
    GATA2:   { tier: 'other', truncating: true,
               changes: ['R293Q', 'N317H', 'A318T', 'A318V', 'A318G', 'G320D', 'L321P', 'L321F',
                         'L321V', 'Q328P', 'R330Q', 'R361L', 'L359V', 'A372T', 'R384G', 'R384K'] },
    JAK3:    { tier: 'other',
               changes: ['M511T', 'M511I', 'A572V', 'A572T', 'A573V', 'R657Q', 'V715I', 'V715A'] },
    KDM6A:   { tier: 'other', truncating: true },
    /* KIT's row also lists insertions and deletions (ins503, del560, del579,
       del551-559) that a change string does not express as a substitution; they
       fall through to "could not be matched", which is the honest answer. */
    KIT:     { tier: 'other',
               changes: ['V559A', 'V559D', 'V559G', 'V559I', 'V560D', 'V560A', 'V560G', 'V560E',
                         'E561K', 'P627L', 'P627T', 'R634W', 'K642E', 'K642Q', 'V654A', 'V654E',
                         'H697Y', 'H697D', 'E761D', 'K807R', 'D816H', 'D816Y', 'D816F', 'D816I',
                         'D816V'] },
    KMT2A:   { tier: 'other', truncating: true },
    MPL:     { tier: 'other',
               changes: ['S505G', 'S505N', 'S505C', 'L510P', 'W515A', 'W515R', 'W515K', 'W515S',
                         'W515L', 'A519T', 'A519V', 'Y591D'] },
    MYD88:   { tier: 'other', changes: ['L265P'] },
    NOTCH1:  { tier: 'other', truncating: true, exon: 'exons 26–34' },
    PHF6:    { tier: 'other', truncating: true },
    PIGA:    { tier: 'other', truncating: true },
    PRPF40B: { tier: 'other', truncating: true },
    PTEN:    { tier: 'other', truncating: true },
    RAD21:   { tier: 'other', truncating: true },
    RUNX1:   { tier: 'other', truncating: true,
               changes: ['S73F', 'H78Q', 'H78L', 'R80C', 'R80P', 'R80H', 'L85Q', 'P86L', 'P86H',
                         'S114L', 'D133Y', 'L134P', 'R135G', 'R135K', 'R135S', 'R139Q', 'R142S',
                         'A165V', 'R174Q', 'R177L', 'R177Q', 'A224T', 'D171G', 'D171V', 'D171N',
                         'R205W', 'R223C'] },
    SETBP1:  { tier: 'other',
               changes: ['D868N', 'D868T', 'S869N', 'G870S', 'I871T', 'D880N', 'D880Q'] },
    SF1:     { tier: 'other', truncating: true },
    SF3A1:   { tier: 'other', truncating: true },
    SMC1A:   { tier: 'other', positions: [96, 586] },
    SMC3:    { tier: 'other', truncating: true },
    STAG2:   { tier: 'other', truncating: true },
    STAT3:   { tier: 'other', ranges: [[580, 670]] },
    U2AF2:   { tier: 'other', ranges: [[149, 231], [259, 337], [381, 462]] },
    WT1:     { tier: 'other', truncating: true },
    ZRSR2:   { tier: 'other', truncating: true }
};

/* THE GENES THE CHAPTERS NAME IN PROSE as carrying a greater risk of progression
   to a myeloid malignancy. They are prognostic, not diagnostic: they belong in
   the comment and must not score, because a high-risk gene does not make clonal
   hematopoiesis a likelier answer than any other clone would.

   TWO LISTS, BECAUSE THE TWO CHAPTERS PUBLISH TWO LISTS. This was one list — the
   CHIP chapter's — printed by dxChRiskText() on the CHIP comment AND the CCUS
   comment, so a CCUS case named the wrong genes. The CCUS chapter's own sentence
   adds PPM1D, JAK2 and RUNX1 and drops ASXL1:

     CHIP  "greater for CHIP driven by mutations in TP53, U2AF1, SRSF2, IDH2,
            IDH1, SF3B1, and ASXL1"
     CCUS  "the presence of specific gene mutations such as those in TP53, PPM1D,
            JAK2, RUNX1, SF3B1, SRSF2, U2AF1, IDH2, and IDH1"

   Different entities, different cohorts, different follow-up — so the overlap is
   a fact about the biology and not a reason to merge them. Each is printed by the
   comment of the entity whose chapter published it. */
const CH_HIGH_RISK_GENES = ['TP53', 'U2AF1', 'SRSF2', 'IDH2', 'IDH1', 'SF3B1', 'ASXL1'];
const CCUS_HIGH_RISK_GENES = ['TP53', 'PPM1D', 'JAK2', 'RUNX1', 'SF3B1', 'SRSF2', 'U2AF1', 'IDH2', 'IDH1'];

/* THE X-LINKED HALF OF THE CLONE-SIZE CRITERION, which is a correction and not a
   stricter bar. CHIP asks for a variant allele fraction >=2%, and >=4% for an
   X-linked gene in a male patient: a hemizygous X reads at twice the allele
   fraction an autosomal mutation in the same clone would, so 4% there and 2% here
   are the same number of cells.

   These are the X-linked genes a myeloid panel actually reports. Three of them
   (BCOR, STAG2, ZRSR2) are already myelodysplasia-related genes and UBA1 is the
   VEXAS gene, so this is not an exotic corner of the panel. */
const CH_X_LINKED_GENES = ['ATRX', 'BCOR', 'BCORL1', 'KDM6A', 'PHF6', 'STAG2', 'UBA1', 'ZRSR2'];

/* THE MYELODYSPLASIA-RELATED CYTOGENETIC ABNORMALITIES, and the same divergence
   arriving through the karyotype instead of the panel — VERIFIED against both
   primary papers (WHO-HAEM5: Khoury, Leukemia 2022, Table 8; ICC 2022: Arber,
   Blood 2022;140:1200), and since re-verified against WHO's own Box 2.25
   (docs/who/aml-mr.md), which matches MR_CYTO_WHO entry for entry and carries
   the ISCN counting rules for what "complex" means.

   THE TWO LISTS DIFFER IN BOTH DIRECTIONS, which is why neither can be a flag on
   the other:

       WHO only   del(11q), −13/del(13q)
       ICC only   +8, del(20q)
       shared     complex, del(5q), −7/del(7q), del(12p), del(17p), i(17q), idic(X)(q13)

   A case whose sole abnormality is del(11q) is therefore AML-MR by WHO-HAEM5 and
   not by ICC, and one with isolated +8 is the reverse. That is the same shape as
   the RUNX1 split above and is handled the same way: two lists, and the comment
   names whichever classification actually applies.

   WHO'S LIST IS SHORTER THAN WHO-HAEM4R'S AND AN OLD ONE MUST NOT BE CARRIED
   FORWARD. The balanced translocations that used to qualify — t(11;16), t(3;21),
   t(1;3), t(2;11), t(5;12), t(5;7), t(5;17), t(5;10), t(3;5) — and −Y are gone
   from both. del(9q) appears in neither primary paper and was a spurious entry in
   at least one secondary summary; it is deliberately absent here. */
const MR_CYTO_SHARED = ['complex', 'del5q', 'minus7', 'del12p', 'del17p', 'i17q', 'idicX'];
const MR_CYTO_WHO = MR_CYTO_SHARED.concat(['del11q', 'minus13']);
const MR_CYTO_ICC = MR_CYTO_SHARED.concat(['trisomy8', 'del20q']);

/* THE CMML MUTATION LANDSCAPE — WHO-HAEM5 Table 2.13, the chapter's recommended
   minimal gene set for mutation profiling in the workup for CMML, in the table's
   own four pathway groups and its own order.

   IT IS A LIKELIHOOD LIST AND NEVER A GATE. "Mutations impacting one or more of
   these cellular processes have been reported in as many as 91.8% of patients
   with CMML" is a frequency, not a criterion, and every gene here is also mutated
   in MDS — so a hit says "myeloid neoplasm of this family", not "CMML". The one
   place a gene list IS a criterion is the oligomonocytic band; that is the
   starred subset below, and it is deliberately a second list rather than a flag
   on this one.

   PTPN11 is the chapter's prose ("signal transduction: NRAS, KRAS, CBL, PTPN11")
   and is not in the table; it is kept, because a likelihood list is allowed to be
   the whole of what the chapter says. NPM1 is in the table and is kept for the
   same reason, even though an NPM1-mutated case is excluded from this rule
   outright (WHO-HAEM5 classifies it as AML with mutated NPM1) — the exclusion is
   the rule's job, and a landscape list that quietly dropped a gene the table
   prints would be the harder thing to check. */
const CMML_GENES = [
    'TET2', 'ASXL1', 'DNMT3A', 'EZH2', 'IDH1', 'IDH2', 'BCOR',      // epigenetic regulation
    'SRSF2', 'U2AF1', 'SF3B1', 'ZRSR2',                             // spliceosome
    'CBL', 'KRAS', 'NRAS', 'NF1', 'JAK2', 'PTPN11',                 // cellular signalling
    'RUNX1', 'SETBP1', 'NPM1', 'FLT3'                               // other
];

/* THE STARRED GENES OF TABLE 2.13, and the one place in this entity where a gene
   list is a criterion rather than a frequency. Footnote a: "Mutations involving
   one or more of these genes are required to meet desirable criterion 2 if
   absolute monocyte count is ≥ 0.5 × 10⁹/L but < 1 × 10⁹/L."

   So in the oligomonocytic band the clonality criterion HARDENS TWICE OVER: it is
   mandatory there (rather than one of three), and it stops accepting clonality of
   any kind. An abnormal karyotype alone does not meet it, and neither does a
   mutation in TET2 or DNMT3A — the two commonest genes in the disease, and the
   two most often found in age-related clonal hematopoiesis, which is exactly
   what the footnote is guarding the low band against. */
const CMML_DESIRABLE_GENES = ['ASXL1', 'EZH2', 'BCOR', 'SRSF2', 'U2AF1', 'SF3B1',
    'ZRSR2', 'CBL', 'KRAS', 'NRAS', 'RUNX1', 'SETBP1'];

/* The abnormalities that DEFINE an acute myeloid leukemia type, from WHO-HAEM5's
   Table 7. Naming one of these is the finding that takes a case out of the
   myelodysplastic categories outright — in WHO-HAEM5 at ANY blast count, which is
   the single most consequential thing about this list and the reason it exists as
   a set rather than as eight separate gate clauses. See dxGate.noAmlDefining. */
const AML_DEFINING_ABN = ['pmlRara', 'runx1Runx1t1', 'cbfbMyh11', 'dekNup214',
    'rbm15Mrtfa', 'kmt2a', 'mecom', 'nup98'];

/* One lineage, from one descriptor group.

   The three-way answer is already guaranteed by the form layer: the Unremarkable
   stop chip and a named descriptor clear each other (MarrowForm.js's stopgroup
   handler and MarrowDescriptors.js's select bridge), so "assessed and normal" and
   "assessed with findings" cannot both be true, and neither means untouched.

   `pct` is the optional per-lineage percentage. Given, it decides the >=10%
   question properly; blank, we fall back to "a dysplastic feature was named",
   which is the weaker claim actually in hand — and `atLeast10` records which of
   the two answered, so a comment can avoid implying a count nobody made.

   `specimen` is a SEPARATE field from `basis` and must stay one. Both look like
   "where did this answer come from" and they are different questions: basis says
   HOW it was answered (counted / named / assessed), specimen says WHICH SLIDE it
   was seen on. Megakaryocytes can be answered from the core, and folding that into
   `basis` overwrote the one thing basis exists to carry — on the exact path an MPN
   case takes, since the core is where megakaryocyte morphology is read. */
function findingLineage(group, stopId, pctId, lineage, specimen) {
    const named = descriptorSelected(group);
    const wanted = dysplasticDescriptors[lineage] || [];
    const features = named.filter(function (key) { return wanted.indexOf(key) !== -1; });

    let state = null;
    if (findingChecked(stopId)) state = 'none';
    else if (named.length) state = features.length ? 'present' : 'other';

    const pct = pctId ? findingNumber(document.getElementById(pctId)?.value) : null;

    let atLeast10 = null;
    let basis = null;
    if (pct !== null) { atLeast10 = pct >= 10; basis = 'counted'; }
    else if (state === 'present') { atLeast10 = true; basis = 'named'; }
    else if (state === 'none' || state === 'other') { atLeast10 = false; basis = 'assessed'; }

    return { state: state, features: features, pct: pct, atLeast10: atLeast10,
             basis: basis, specimen: specimen };
}

/* TWO CORRECTIONS TO THE ERYTHROID ROW, both from the classification's own text.

   MEGALOBLASTOID CHANGE ALONE IS NOT DYSERYTHROPOIESIS. Table 2.10 lists it, and the MDS-LB
   chapter qualifies it: "Megaloblastic changes are common but by themselves are insufficient
   to establish dyserythropoiesis" (docs/who/mds-lb.md). Read as dysplasia, it made a B12
   deficiency MDS and removed "idiopathic" and "no neoplasm" from the list outright. The
   question stays OPEN, not answered no: the precursors are abnormal and MDS is not shown.
   Hypersegmented neutrophils are the other half of the same picture, so on their own beside
   it they stay open too. A typed percentage is the reader's count of dysplastic cells and
   decides it.

   RING SIDEROBLASTS ARE DYSERYTHROPOIESIS (Table 2.10), and they are counted on the iron
   stain, where the erythroid row cannot see them. At 15%, the figure accepted in place of an
   SF3B1 result, they answer the question even beside an "unremarkable" chip, which is about
   the Wright-Giemsa morphology. `basis` says so, so a comment can name the sideroblasts and
   not claim a dysplasia the aspirate section says is absent. */
function findingSoleFeature(lineage, key) {
    return lineage.pct === null && lineage.features.length === 1 && lineage.features[0] === key;
}

function findingReopen(lineage) { lineage.atLeast10 = null; lineage.basis = null; }

function findingDysplasia() {
    const eryth = findingLineage('aspErythDesc', 'aspErythDescUnremarkable', 'aspErythDysPct', 'erythroid', 'aspirate');
    const myeloid = findingLineage('aspMyeloidDesc', 'aspMyeloidDescUnremarkable', 'aspMyeloidDysPct', 'myeloid', 'aspirate');
    const mega = findingLineage('aspMegDesc', 'aspMegDescUnremarkable', 'aspMegaDysPct', 'megakaryocytic', 'aspirate');

    const rings = findingRingSideroblastPct();
    const megaloblastoid = findingSoleFeature(eryth, 'megaloblastoid');
    if (megaloblastoid) {
        findingReopen(eryth);
        if (findingSoleFeature(myeloid, 'hypersegmentedForms')) findingReopen(myeloid);
    }
    if (rings !== null && rings >= 15 && eryth.atLeast10 !== true) {
        eryth.atLeast10 = true;
        eryth.basis = 'ring sideroblasts';
    }

    /* THE CORE ANSWERS FOR MEGAKARYOCYTES where the aspirate said nothing, and where it shows
       a dysplasia the aspirate did not. "Megakaryocytic dysplasia is readily apparent in bone
       marrow sections, and both biopsy (or clot) and aspirate specimens should be evaluated"
       (docs/who/mds-lb.md), and a smear may carry only a handful of them, so its
       "unremarkable" does not take back what the section shows. A typed percentage is a
       count and stands. */
    const core = findingLineage('coreMegDesc', 'coreMegDescUnremarkable', null, 'megakaryocytic', 'core');
    const fromCore = mega.atLeast10 === null ? core.atLeast10 !== null
        : mega.basis === 'assessed' && core.atLeast10 === true;
    return summariseDysplasia(eryth, myeloid, fromCore ? core : mega);
}

function summariseDysplasia(erythroid, myeloid, megakaryocytic) {
    const lineages = [erythroid, myeloid, megakaryocytic];
    const known = lineages.filter(function (l) { return l.atLeast10 !== null; });
    const positive = lineages.filter(function (l) { return l.atLeast10 === true; });

    return {
        erythroid: erythroid,
        myeloid: myeloid,
        megakaryocytic: megakaryocytic,
        /* How many lineages are dysplastic. `null` only when NOTHING was assessed
           — once any lineage has an answer the count is a real floor, and a floor
           is what the criteria actually need ("dysplasia in >=1 lineage"). */
        count: known.length ? positive.length : null,
        assessed: known.length,
        /* Is there dysplasia anywhere? true as soon as one lineage says so; false
           only when every lineage was assessed and none did; null while any
           lineage is still unassessed and none is positive. */
        any: positive.length ? true : (known.length === 3 ? false : null),
        /* The deficiency picture: megaloblastoid change, and no dysplasia established in any
           lineage. False once the erythroid line was read and shows something else. */
        megaloblastoidOnly: positive.length ? false
            : (erythroid.state === null ? null : findingSoleFeature(erythroid, 'megaloblastoid'))
    };
}


/* ----------------------------------------------------------------------------
   Blasts

   The counted differential is the source of truth. CD34 is a fallback for the
   case the fallback exists for — a dry tap, where there is no aspirate to count
   and the section is all there is. It is recorded as a separate basis so a
   comment can say which one it is; an immunohistochemical estimate and a 500-cell
   count are not the same claim.

   WHAT IS COUNTED HERE IS BLASTS AND BLAST EQUIVALENTS, not blasts. Every myeloid
   criterion this file feeds — the 20% acute-leukemia boundary, MDS-IB1/IB2, the
   CMML-1/CMML-2 split — is written on "blasts and blast equivalents (myeloblasts,
   monoblasts, promonocytes)", so the promonocyte keys are added in, not left for
   a rule to remember. Whichever counting convention the differential used, the
   sum is the same number: the two conventions are mutually exclusive on the pad
   (see MarrowCounter.js), and a case that counted neither promonocyte key reads
   exactly as it did before they existed.
-------------------------------------------------------------------------- */

/* Blasts + promonocytes, from whichever keys the differential used. `null` only
   when there is no denominator at all — a counted specimen with no blasts in it
   is 0%, which is an answer. */
function findingBlastPct(s) {
    if (s.percents.blast === null) return null;
    return (s.percents.blast || 0) + (s.percents.promono || 0) + (s.percents.proBlast || 0);
}

/* PLASMA CELLS — the marrow's two questions: how many, and are they clonal.

   "How many" is the higher of the counted aspirate percentage and CD138 on
   sections (low end of a range, like CD34), unlike the blasts, where the count
   comes first. "Increased" is a separate, semiquantitative fact — the
   core's chip and the CD138 select both state it outright — and is NOT derived
   from the percentage: the classifications put no number on "increased", and
   MGUS sits below 10% while still being an increase over the 0-1% of a normal
   marrow. Clonality is the kappa/lambda ISH result and nothing else; `clonal`
   is false only when the ISH was read as polytypic, never merely because no
   restriction was recorded. */
function findingPlasma() {
    const asp = aspCounter.readStats();
    let pct = asp.percents.plasma === undefined ? null : asp.percents.plasma;
    let basis = pct === null ? null : 'counted';

    /* THE HIGHER OF THE TWO. "Bone marrow plasma cell percentage should preferably be estimated
       from a core biopsy specimen; in case of a disparity between the aspirate and core biopsy,
       the highest value should be used" (IMWG criteria, Rajkumar, Lancet Oncol 2014;15:e538).
       The count used to answer alone, so 6% on a patchy aspirate beside 25% by CD138 came out as
       MGUS. */
    const cd138 = findingFirst(stainPercent('coreIhc', 'cd138'), stainPercent('clotIhc', 'cd138'));
    const cd138Pct = cd138 ? findingNumber(String(cd138.value).split('-')[0]) : null;
    if (cd138Pct !== null && (pct === null || cd138Pct > pct)) {
        pct = cd138Pct;
        basis = cd138.range ? 'cd138Range' : 'cd138';
    }

    const core = findingFromToggle('corePlasma', ['increased'], ['adequate']);
    const cd138Call = (function () {
        const chosen = findingFirst(
            stainValue('coreIhc', 'cd138', 'result') || null,
            stainValue('clotIhc', 'cd138', 'result') || null);
        if (!chosen) return null;
        // Every reading but "Not increased" is an increase - the graded
        // options (mildly, diffusely) grade it without changing the answer.
        return chosen !== 'Not increased';
    })();
    const increased = core === true || cd138Call === true ? true
        : core === false || cd138Call === false ? false
        : null;

    const ish = findingFirst(
        stainValue('coreIhc', 'kappaLambdaISH', 'result') || null,
        stainValue('clotIhc', 'kappaLambdaISH', 'result') || null);
    const restriction = ish === 'Kappa restriction' ? 'kappa'
        : ish === 'Lambda restriction' ? 'lambda'
        : null;
    const predominance = ish === 'Kappa predominance' ? 'kappa'
        : ish === 'Lambda predominance' ? 'lambda'
        : null;

    return {
        marrowPct: pct,
        pctBasis: basis,
        increased: increased,
        restriction: restriction,
        /* A predominance is the reading SHORT of restriction: suggestive, not
           establishing. It may not answer the clonality question either way -
           clonal true would assert what the stain did not, false would let
           "no light-chain restriction" gates pass on a skewed marrow. */
        predominance: predominance,
        clonal: ish === null ? null
            : restriction !== null ? true
            : predominance !== null ? null
            : false
    };
}

/* TRUE OR NULL, NEVER FALSE, and that asymmetry is the whole design.

   There is no "no Auer rods" control to leave un-ticked — one would have to be a
   stop chip, and a stop chip clears its group, which would make "no Auer rods"
   contradict "agranular cytoplasm". They are not alternatives, so the absence of
   a finding here is silence and not a negative.

   What that buys is that this field can only ever PROMOTE. WHO-HAEM5 makes a case
   MDS-IB2 on the presence of Auer rods at any blast count in the MDS-IB range, and
   nothing in either classification turns on their absence — so a rule may read
   `=== true` and nothing may read `=== false`. The MDS-IB caution states the
   limitation on every case that did not name them. */
function findingAuerRods() {
    /* The myeloid group is read too: Table 2.10 lists Auer rods under
       dysgranulopoiesis, so the aspirate's myeloid dropdown offers the shared
       blastAuerRods key - a rod named there is a rod. */
    const named = descriptorSelected('aspBlastDesc').concat(
        descriptorSelected('pbBlastDesc'), descriptorSelected('aspMyeloidDesc'));
    const found = AUER_ROD_DESCRIPTORS.some(function (key) { return named.indexOf(key) !== -1; });
    return found ? true : null;
}

/* A blast descriptor named on either smear. TRUE OR NULL, NEVER FALSE, for the reason
   Auer rods are: the list offers no negative, so an unnamed feature is silence.
   `share` marks the ones that only mean something in more than a stray cell, where a
   "Rare" chip says it was not. */
function findingBlastFeature(key, share) {
    const groups = ['aspBlastDesc', 'pbBlastDesc'].filter(function (group) {
        return descriptorSelected(group).indexOf(key) !== -1;
    });
    if (!share) return groups.length ? true : null;
    return groups.some(function (group) {
        return toggleGroupValue(descriptorQualGroup(group, key)) !== 'rare';
    }) ? true : null;
}

/* WHAT HAS BEEN SAID OF THE MARROW'S BLASTS, as the [low, high] band the gates read. A
   count is a band of itself. Where nobody counted, the aspirate chip, a CD34 or CD117
   result and the core's "increased blasts" answer the question most of the rule table
   asks, whether they are under 5%, and leave 10% and 20% open. None of the four reached a
   rule: a dry tap whose CD34 "highlights increased blasts" was led by MDS with LOW blasts.

   AN INCREASE OUTRANKS A "NOT INCREASED". The smear and the stain see different cells:
   "about 80%" of NPM1-mutated leukemias have "an absence of CD34 expression"
   (docs/who/aml-npm1.md) and so do hypergranular promyelocytes, so a bland section does
   not take back what the smear shows. */
function findingBlastBand(pct) {
    if (pct !== null) return [pct, pct];
    const said = [
        findingFromToggle('aspBlast', ['increased'], ['adequate']),
        findingStainSays('cd34', ['Increased'], ['Not increased']),
        findingStainSays('cd117', ['Increased blasts'], []),
        descriptorChecked('coreMEDesc', 'coreIncreasedBlasts') ? true : null
    ];
    if (said.indexOf(true) !== -1) return [5, 100];
    return said.indexOf(false) !== -1 ? [0, 4.9] : null;
}

/* BLASTS IN THE BLOOD ON ONE SCALE: 0 none, 1 rare or under 2%, 2 occasional or 2-4%, 3
   frequent or 5% and over. The cuts are the percentages both classifications use for the
   blood. The chip's words are placed beside them and never turned into a number, so a gate
   that asks for a percentage is not answered by one. "Present" does not say how many. */
const CIRCULATING_BLAST_CHIP = { No: 0, Present: 1, Rare: 1, Occasional: 2, Frequent: 3 };

function findingCirculatingBlasts(pct) {
    if (pct !== null) return pct >= 5 ? 3 : (pct >= 2 ? 2 : (pct > 0 ? 1 : 0));
    const level = CIRCULATING_BLAST_CHIP[toggleGroupValue('pbBlast')];
    return level === undefined ? null : level;
}

function findingBlasts() {
    const asp = aspCounter.readStats();
    const pb = bloodCounter.readStats();

    /* Raw tallies, not the allocated percentages: this asks whether the
       promonocyte keys were USED, and four promonocytes in a 500-cell count are a
       convention chosen even where they round to 0.8%. counts() is read after
       readStats(), which is what re-scans the tape. */
    const aspTally = aspCounter.counts();
    const pbTally = bloodCounter.counts();
    const equivalentsCounted = (aspTally.promono || 0) + (aspTally.proBlast || 0) +
        (pbTally.promono || 0) + (pbTally.proBlast || 0) > 0;

    let marrow = findingBlastPct(asp);
    let basis = marrow === null ? null : 'counted';

    if (marrow === null) {
        const cd34 = findingFirst(stainPercent('coreIhc', 'cd34'), stainPercent('clotIhc', 'cd34'));
        // A range ("20-30") is not a number to gate on; take the low end and say so.
        if (cd34) {
            marrow = findingNumber(String(cd34.value).split('-')[0]);
            basis = cd34.range ? 'cd34Range' : 'cd34';
        }
    }

    /* The laboratory's own manual differential where the blood was not counted here. */
    const counted = findingBlastPct(pb);
    const blood = findingFirst(counted, findingCbcNumber('Blasts'));

    return {
        marrow: marrow,
        marrowBasis: basis,
        marrowBand: findingBlastBand(marrow),
        blood: blood,
        bloodBasis: blood === null ? null : (counted === null ? 'laboratory' : 'counted'),
        circulating: findingCirculatingBlasts(blood),
        /* Whether the percentages above are known to include the promonocytes.
           Not a criterion — a fact about the count, which is why it is reported
           rather than gated: a comment that quotes a blast percentage in a
           monocytic case has to be able to say which of the two it is quoting. */
        equivalentsCounted: equivalentsCounted,
        /* The one blast morphology with a classification consequence of its own.
           See findingAuerRods(): true or null, never false. */
        auerRods: findingAuerRods(),
        /* The blast morphology that points at one AML type. Each is a correlate and
           never a criterion; the weights and their sources are at the rules. */
        auerBundles: findingBlastFeature('blastAuerBundles'),
        hypergranular: findingBlastFeature('blastHypergranular'),
        bilobed: findingBlastFeature('blastBilobedNuclei'),
        cupLike: findingBlastFeature('blastCupLike', true),
        monocytoid: findingBlastFeature('blastMonocytoid'),
        /* PROMYELOCYTES ARE NOT ADDED TO THE BLASTS, though in APL they count as them
           ("considered equivalent to blasts in terms of blast enumeration"): that is
           true of the abnormal promyelocyte only, and the counter has one key. The APL
           rule adds them for itself. */
        promyelocytes: asp.percents.promyelo === undefined ? null : asp.percents.promyelo,
        counted: asp.denominator > 0,
        countedCells: asp.denominator,
        target: asp.target
    };
}

/* ----------------------------------------------------------------------------
   THE BLOOD SMEAR, where it says something about a line the marrow has not answered

   Both are TRUE OR NULL: a dropdown has no "none of these". A "rare" cell is not the
   finding, since a normal smear has the odd one of either.

   HYPERSEGMENTED NEUTROPHILS ARE LEFT OUT of the dysplastic four. Table 2.10 lists them, and
   in blood they are vitamin B12 deficiency's first. */
const BLOOD_DYSGRANULOPOIESIS = ['pseudoPelgerHuet', 'hyposegmentedForms', 'hypogranularForms',
    'pseudoChediakHigashi'];
const BLOOD_TEARDROPS = ['teardropCells', 'teardropForms'];

function findingOnSmear(group, keys) {
    return keys.some(function (key) {
        return descriptorChecked(group, key) &&
            toggleGroupValue(descriptorQualGroup(group, key)) !== 'rare';
    }) ? true : null;
}

function findingBloodSmear() {
    return {
        dysgranulopoiesis: findingOnSmear('pbNeutDesc', BLOOD_DYSGRANULOPOIESIS),
        teardrops: findingOnSmear('pbAnisoDesc', BLOOD_TEARDROPS)
    };
}


/* ----------------------------------------------------------------------------
   Cytopenias

   THE ORDER HERE IS NOT "CHIP FIRST", AND THE REASON IS bloodApplyCBC().

   The Blood tab autofills pbHgb / pbNeut / pbPlt from the analyser's own flag
   the moment a CBC is pasted, so on the common path the chip is not a
   pathologist's judgement at all — it is the flag wearing a chip's clothes.
   Taking it at face value would let the reporting laboratory's reference range
   decide a WHO criterion, which is the one thing MDS_CYTOPENIA exists to
   prevent: a laboratory flagging a man's hemoglobin of 12.6 as low would
   otherwise satisfy a criterion the classification does not.

   So the chip is compared against what the autofill would have written.
   Agreeing with the flag means nobody has weighed in and the NUMBER decides;
   DISAGREEING with it means a human moved that chip deliberately, and a
   deliberate override still wins — which is the half of "chip first" that was
   ever load-bearing. With no number at all the chip is the only answer there is,
   and the raw flag is the last resort for a value that would not parse.

   NOTE THE BLOOD REPORT IS A DIFFERENT QUESTION and still says what the
   laboratory said. "The blood shows anemia" describes a count against the range
   it was measured in; "at least one cytopenia" is a classification criterion
   with published numbers. The two may legitimately disagree at the boundary.
-------------------------------------------------------------------------- */

/* WHO-HAEM5's UNIFIED CYTOPENIA DEFINITIONS. This edition adopts one set of
   numbers across clonal cytopenia of undetermined significance, MDS and the
   myelodysplastic/myeloproliferative neoplasms "in view of their biological and
   clinical overlap" (Myelodysplastic neoplasms: Introduction) — which is why
   they live here, once, rather than inside any one rule:

       hemoglobin   < 13 g/dL (male) / < 12 g/dL (female)
       neutrophils   < 1.8 x10^9/L
       platelets     < 150 x10^9/L

   THESE ARE NOT THE ANALYSER'S REFERENCE RANGES, and that is the whole point of
   preferring them to the flag: a laboratory whose lower limit for a man is 13.5
   flags an anemia the classification does not recognise, and one whose limit is
   12.0 misses one it does. The same chapter says to stay cognizant of the local
   lower reference limit and of conditional variation by ethnicity and sex — the
   reason the pathologist's chip still outranks any number here. */
const MDS_CYTOPENIA = { hgbMale: 13, hgbFemale: 12, anc: 1.8, plt: 150 };

/* The hemoglobin criterion is the only one of the three that needs the sex, and
   so the only one that can straddle. With no sex recorded, below 12 is anemia
   whoever the patient is and 13 or above is not; the band between them is
   exactly where the two definitions disagree, and it stays null rather than
   picking a side — the convention findingErythrocytosis uses at the other end of
   the same measurement. */
function findingAnemiaValue(hgb, sex) {
    if (hgb === null) return null;
    if (sex === 'male') return hgb < MDS_CYTOPENIA.hgbMale;
    if (sex === 'female') return hgb < MDS_CYTOPENIA.hgbFemale;
    if (hgb < MDS_CYTOPENIA.hgbFemale) return true;
    return hgb >= MDS_CYTOPENIA.hgbMale ? false : null;
}

function findingCytopenia(group, yes, no, component, threshold) {
    const chip = findingFromToggle(group, yes, no);
    const value = findingCbcNumber(component);

    if (value !== null) {
        const flag = cbcFlagged(component, 'low');
        return (chip === null || chip === flag) ? threshold(value) : chip;
    }
    if (chip !== null) return chip;
    if (!cbcResult(component)) return null;          // not pasted / not in the paste
    return cbcFlagged(component, 'low');             // present but unparseable
}

/* The three groups do NOT share a value vocabulary, and the differences are
   invisible from the labels: the platelet row reads Low/Normal/High on screen but
   stores decreased/adequate/increased, while the lineage matrix stores
   low/normal/high. Spelled out per group rather than assumed, because a wrong
   guess here fails silently — it reads as "assessed, not cytopenic" and quietly
   removes a criterion from every case. (This is the mistake the vignette harness
   caught; keep the harness pointed at it.) */
function findingCytopenias(sex) {
    const anemia = findingCytopenia('pbHgb', ['anemia'], ['adequate', 'erythrocytosis'], 'HGB',
        function (hgb) { return findingAnemiaValue(hgb, sex); });
    const thrombocytopenia = findingCytopenia('pbPlt', ['decreased'], ['adequate', 'increased'], 'PLT',
        function (plt) { return plt < MDS_CYTOPENIA.plt; });
    const neutropenia = findingCytopenia('pbNeut', ['low'], ['normal', 'high'], 'Absolute Neutrophils',
        function (anc) { return anc < MDS_CYTOPENIA.anc; });

    const all = [anemia, thrombocytopenia, neutropenia];
    const known = all.filter(function (v) { return v !== null; });
    const positive = all.filter(function (v) { return v === true; });

    return {
        anemia: anemia,
        thrombocytopenia: thrombocytopenia,
        neutropenia: neutropenia,
        count: known.length ? positive.length : null,
        any: positive.length ? true : (known.length === 3 ? false : null)
    };
}


/* ----------------------------------------------------------------------------
   Fibrosis

   The MF grade as [low, high] off the reticulin option's own `grade` field. A
   straddling option ("MF-1 to MF-2") stays a range all the way to the criterion,
   where ">= 2" comes out UNKNOWN rather than being rounded into a yes or a no.
-------------------------------------------------------------------------- */

function findingFibrosisIn(group) {
    if (stainNamed(group).indexOf('reticulin') === -1) return null;
    const chosen = stainValue(group, 'reticulin', 'result');
    if (!chosen) return null;                        // performed, not yet read
    const option = stainVocabulary.reticulin.options.filter(function (o) { return o.label === chosen; })[0];
    return option && option.grade ? option.grade : null;
}

function findingFibrosis() {
    return { grade: findingFirst(findingFibrosisIn('coreStain'), findingFibrosisIn('clotStain')) };
}


/* ----------------------------------------------------------------------------
   Genetics

   `status` is the load-bearing field. "Resulted with nothing found" is a
   negative that can close a criterion; "pending" is an unknown that must not,
   AND is what makes a comment say the classification awaits those studies.
   `ngsVariants()` alone cannot tell them apart — an empty list looks identical.
-------------------------------------------------------------------------- */

function findingGeneVariants(gene) {
    return ngsVariants().filter(function (v) { return v.gene === gene; });
}

/* A GENE, AND THE ASYMMETRY THAT GOVERNS ALL OF THIS.

   A recorded finding is a finding, whatever the study status says: typing SF3B1
   into the variant list IS the assertion that it was found, and making that wait
   on a second toggle meant ticking an abnormality changed nothing and said
   nothing about why.

   What the status licenses is the ABSENCE. "No SF3B1 in the list" is a real
   negative only once the study has resulted; before that it is an empty list,
   which is not evidence. So:

       recorded            -> true   (regardless of status)
       absent + resulted   -> false  (a real negative)
       absent + otherwise  -> null   (nobody has said) */
function findingGene(gene, ngsStatus) {
    if (findingGeneVariants(gene).length > 0) return true;
    return ngsStatus === 'resulted' ? false : null;
}

/* A myelodysplasia-related mutation from one gene list, tri-valued by the same
   asymmetry as findingGene: a recorded MR gene IS present whatever the status
   says; its absence is a real negative only once NGS has resulted. `genes` names
   which ones for the comment. */
function findingMR(variants, list, ngsStatus) {
    const genes = variants
        .map(function (v) { return v.gene; })
        .filter(function (g) { return list.indexOf(g) !== -1; })
        .filter(function (g, i, a) { return a.indexOf(g) === i; });
    if (genes.length) return { present: true, genes: genes };
    return { present: ngsStatus === 'resulted' ? false : null, genes: [] };
}

/* A set of cytogenetic abnormalities, tri-valued by the SAME asymmetry as
   findingMR and findingGene: a named abnormality is present whatever the study
   status says, and its absence is a real negative only once the karyotype has
   resulted. `keys` names which ones, so a comment can print them. */
function findingAbnSet(named, list, karyotypeStatus) {
    const keys = named.filter(function (k) { return list.indexOf(k) !== -1; });
    if (keys.length) return { present: true, keys: keys };
    return { present: karyotypeStatus === 'resulted' ? false : null, keys: [] };
}

/* ----------------------------------------------------------------------------
   Reading a variant against Table 2.02

   THE CRITERION IS THE GENE; THE REGION IS A REFINEMENT THAT MAY BE WAIVED. This
   is the chapter's own position and it is what shapes everything below: "cases
   with mutations in CH driver genes OUTSIDE the regions specified in the table may
   qualify for a diagnosis of CHIP if the mutations are predicted to be deleterious
   and not rare, non-pathogenic variants."

   So a change that falls outside its gene's ranges is NOT a negative. It is a
   question for the person reading the molecular report, and the comment asks it
   out loud rather than resolving it. Only "no reported mutation is in a listed
   driver gene at all" closes the criterion.
-------------------------------------------------------------------------- */

const CH_AA3 = { Ala: 'A', Arg: 'R', Asn: 'N', Asp: 'D', Cys: 'C', Gln: 'Q', Glu: 'E',
                 Gly: 'G', His: 'H', Ile: 'I', Leu: 'L', Lys: 'K', Met: 'M', Phe: 'F',
                 Pro: 'P', Ser: 'S', Thr: 'T', Trp: 'W', Tyr: 'Y', Val: 'V', Ter: '*' };

/* A change string as the laboratory wrote it, in the two parts the table asks
   about: is it truncating, and what residue does it hit.

   EVERYTHING HERE IS BEST-EFFORT AND SAYS SO BY RETURNING null. Labs write
   `p.(Arg882His)`, `p.R882H`, `R882H`, `c.2645G>A (p.Arg882His)` and `NM_022552.5:
   c.2645G>A` for the same variant, and the last of those cannot be placed at all.
   A parser that guessed would be worse than one that shrugs — see cebpaBzip. */
function chParseChange(text) {
    const raw = String(text || '');
    if (!raw.trim()) return { truncating: false, pos: null, change: null };

    /* Truncating, in every notation seen in practice: an explicit word, a stop
       (`p.R213*`, `p.Arg213Ter`), a frameshift (`fs`, `fs*12`), or an intronic
       coding position, which is how a splice-site change is written. */
    const truncating = /frameshift|nonsense|splice|\bfs\b|fs\*?\d*|\*\d*\s*$|Ter\d*|c\.\s*\d+\s*[+-]\s*\d+/i
        .test(raw);

    /* The protein half only. `c.` coordinates are numbers too, and reading one as
       a residue is exactly the mistake that would put a variant in a range it has
       nothing to do with. */
    const protein = raw.indexOf('p.') !== -1 ? raw.slice(raw.indexOf('p.')) : raw;
    if (/c\.\s*\d/.test(protein)) return { truncating: truncating, pos: null, change: null };

    const m = protein.match(/p?\.?\(?\s*([A-Z][a-z]{2}|[A-Z])\s*(\d+)\s*([A-Z][a-z]{2}|[A-Z*])?/);
    if (!m) return { truncating: truncating, pos: null, change: null };

    const one = function (aa) { return aa && aa.length === 3 ? (CH_AA3[aa] || null) : aa || null; };
    const ref = one(m[1]);
    const alt = one(m[3]);
    /* `*` is a stop and `X` is whatever the reporting convention meant by it —
       neither names a substituted residue, so the change is left unread and only
       the position stands. */
    const readable = alt && alt !== '*' && alt !== 'X';
    return {
        truncating: truncating,
        pos: parseInt(m[2], 10),
        change: ref && readable ? ref + m[2] + alt : null
    };
}

/* One variant against its gene's row. Three answers, and the middle one is the
   whole point:

       true   the change meets the criteria the table specifies for that gene
       false  the change was read and falls outside them — NOT a disqualification,
              the "may still qualify if predicted deleterious" case
       null   the gene is listed but the change could not be read against the row

   A gene that is not in the table at all is not this function's question; callers
   test membership first. */
function chVariantQualifies(gene, text) {
    const entry = CH_DRIVER_TABLE[gene];
    if (!entry) return false;
    const parsed = chParseChange(text);

    if (parsed.truncating) return entry.truncating === true ? true : false;
    if (parsed.pos === null) return null;

    if (entry.changes && parsed.change && entry.changes.indexOf(parsed.change) !== -1) return true;
    if (entry.positions && entry.positions.indexOf(parsed.pos) !== -1) return true;
    if (entry.ranges && entry.ranges.some(function (r) {
        return parsed.pos >= r[0] && parsed.pos <= r[1];
    })) return true;

    /* THE RESIDUE READ AND THE SUBSTITUTION NOT — `p.W515X`, or a report that
       stops at the codon. A named-change row usually lists several alternatives at
       one residue (MPL W515A/R/K/S/L), so which of them this is decides the
       answer, and nobody has said. Unknown, not outside. */
    if (!parsed.change && entry.changes && entry.changes.some(function (c) {
        return parseInt(c.slice(1), 10) === parsed.pos;
    })) return null;

    /* Named-change rows are exhaustive lists, so a substitution that is not on one
       is outside the criteria. Ranges and positions say the same thing by
       arithmetic. Either way this is `false` — "outside", not "not a driver". */
    return false;
}

/* The whole variant list read against the table, in the four groups a comment
   needs to be able to speak about separately. */
function findingChDrivers(variants, ngsStatus) {
    const listed = variants.filter(function (v) { return !!CH_DRIVER_TABLE[v.gene]; });
    const unlisted = variants
        .filter(function (v) { return v.gene && !CH_DRIVER_TABLE[v.gene]; })
        .map(function (v) { return v.gene; })
        .filter(function (g, i, a) { return a.indexOf(g) === i; });

    const named = function (list) {
        return list.map(function (v) { return v.gene; })
            .filter(function (g, i, a) { return a.indexOf(g) === i; });
    };
    const verdicts = listed.map(function (v) {
        return { gene: v.gene, variant: v.variant, verdict: chVariantQualifies(v.gene, v.variant) };
    });

    return {
        /* THE GATE. Gene membership is the hard half of the criterion and it is
           always answerable — the gene symbol is typed, and nothing has to be
           parsed to know whether the table holds it. So this is three-valued only
           because of the study status, on the same asymmetry as findingGene: a
           listed gene IS a finding, and its absence is a negative only once the
           panel has resulted. */
        present: listed.length ? true : (ngsStatus === 'resulted' ? false : null),
        genes: named(listed),
        /* Which of them actually met the row's criteria, and which were read and
           fell outside it — the sentence the chapter's waiver clause needs. */
        qualifying: named(verdicts.filter(function (v) { return v.verdict === true; })),
        outside: named(verdicts.filter(function (v) { return v.verdict === false; })),
        /* Read against the row and could not be placed: a bare `c.` coordinate, a
           deletion the table names as an indel, "type 1". Named so the audit view
           can say the engine did not silently decide. */
        unreadable: named(verdicts.filter(function (v) { return v.verdict === null; })),
        /* Mutated genes the table does not list at all. On their own they do not
           support a diagnosis of CHIP. */
        unlisted: unlisted,
        /* Criteria this app cannot check even when everything parsed: the rows
           that restrict a class to named exons. Carried so the comment can say
           which gene it is being permissive about. */
        exonUnverified: named(listed.filter(function (v) {
            const entry = CH_DRIVER_TABLE[v.gene];
            return entry.exon && chParseChange(v.variant).truncating;
        })).map(function (g) { return g + ' (' + CH_DRIVER_TABLE[g].exon + ')'; })
    };
}

/* Does any recorded clone meet CHIP's size criterion? Kleene's OR over the
   variants, and the middle case is the one that matters: ONE qualifying clone
   answers yes whatever the others read, every reported fraction below the bar is a
   real no, and a blank VAF column is silence.

   Silence is the common case — the fraction is a number the report may carry and
   the row may not — which is why the diagnosis engine treats this as evidence and
   never as a gate that has to be satisfied before a comment can be written.

   AN X-LINKED GENE WITH NO SEX RECORDED STRADDLES, exactly as findingErythrocytosis
   does with a hemoglobin between the two thresholds: between 2% and 4% the answer
   genuinely depends on the question nobody answered, and picking either bar would
   invent the patient's sex. Outside that band the two readings agree and the answer
   is given. */
function findingChClone(variants, sex) {
    if (!variants.length) return null;
    const values = variants.map(function (v) {
        const vaf = findingNumber(v.vaf);
        if (vaf === null) return null;
        if (CH_X_LINKED_GENES.indexOf(v.gene) === -1 || sex === 'female') return vaf >= 2;
        if (sex === 'male') return vaf >= 4;
        return vaf >= 4 ? true : (vaf < 2 ? false : null);
    });
    if (values.some(function (v) { return v === true; })) return true;
    if (values.every(function (v) { return v === false; })) return false;
    return null;
}

/* The largest clone in the case, for the comment. Clone size is one of the two
   things the chapter says moves the risk of progression (the other being how many
   genes are mutated), so a comment that names the risk should be able to name the
   number it read. */
function findingMaxVaf(variants) {
    const values = variants
        .map(function (v) { return findingNumber(v.vaf); })
        .filter(function (n) { return n !== null; });
    return values.length ? Math.max.apply(null, values) : null;
}

/* `sex` is needed for ONE question only — the X-linked half of the clone-size
   threshold above — and is passed in rather than read here, so this file keeps its
   one reader per fact. Defaulted so a caller that has no sex still works. */
/* Where a heterozygous TP53 mutation's fraction stops being explicable without loss of
   the other allele: "A TP53 VAF of > 49% may be regarded as presumptive (not definitive)"
   (docs/who/mds-bitp53.md). A presumption, so nothing gates on it. */
const TP53_PRESUMPTIVE_VAF = 49;

function findingGenetics(sex) {
    const karyotype = ancStudyStatus('ancKaryotypeStatus');
    const ngs = ancStudyStatus('ancNgsStatus');
    const variants = ngsVariants();
    const abnormalities = ancAbnNamed();

    /* Same asymmetry for the cytogenetic abnormalities. Takes a VOCABULARY KEY
       now that they are a growing list rather than four checkboxes — see
       ancCytoFinding() in MarrowAncillary.js. */
    const cyto = function (key) {
        if (ancCytoFinding(key)) return true;
        return karyotype === 'resulted' ? false : null;
    };

    const tp53Variants = findingGeneVariants('TP53');
    const del17p = cyto('del17p');

    /* ONE TP53 MUTATION THAT IS PROBABLY BIALLELIC. The second hit may be copy-neutral
       LOH, which a karyotype cannot show and nothing here records, so an intact 17p does
       not make a single mutation monoallelic. Two findings say the other allele has
       probably gone: a VAF above 49%, "presumptive (not definitive) of copy loss on the
       trans allele or copy-neutral LOH", and a complex karyotype, which more than 90% of
       biallelic cases have (both docs/who/mds-bitp53.md) and whose association with TP53
       is "specific to multi-hit patients only" (Bernard, Nat Med 2020;26:1549). */
    const tp53Vaf = findingGeneVaf('TP53');
    const tp53Presumptive = tp53Variants.length === 1 && del17p !== true
        ? findingEither(cyto('complex'), tp53Vaf === null ? null : tp53Vaf > TP53_PRESUMPTIVE_VAF)
        : (tp53Variants.length || ngs === 'resulted' ? false : null);

    /* Multi-hit / biallelic TP53: two or more mutations, or one plus 17p loss.
       One mutation with 17p unknown is exactly the case that must not be called
       either way, so it stays null rather than collapsing to false — and so does one
       with 17p intact where the other allele has probably gone (above). */
    let tp53MultiHit;
    if (tp53Variants.length >= 2) tp53MultiHit = true;
    else if (tp53Variants.length === 1 && del17p === true) tp53MultiHit = true;
    else if (tp53Variants.length === 1) {
        tp53MultiHit = del17p === false && tp53Presumptive !== true ? false : null;
    } else tp53MultiHit = ngs === 'resulted' ? false : null;

    /* WHICH STUDIES ARE ACTUALLY OUTSTANDING — and entering a result counts as
       one arriving. Without this, ticking del(5q) on a case whose status nobody
       set produced a comment that used del(5q) AND said the cytogenetics were
       awaited, which contradicts itself in consecutive sentences. */
    const karyotypeOutstanding = karyotype === 'pending' ||
        (!karyotype && !ancAbnAny() && !ancKaryotypeText());
    const ngsOutstanding = ngs === 'pending' || (!ngs && !variants.length);

    return {
        karyotypeStatus: karyotype,
        ngsStatus: ngs,
        karyotypeText: ancKaryotypeText(),
        variants: variants,
        del5q: cyto('del5q'),
        minus7: cyto('minus7'),
        complex: cyto('complex'),
        del17p: del17p,
        sf3b1: findingGene('SF3B1', ngs),
        /* THE ONE PLACE A VARIANT ALLELE FRACTION IS A CRITERION RATHER THAN A
           COMMENT. "The presence of a SF3B1 variant at a VAF of < 5% does not
           qualify for MDS-SF3B1" (MDS with low blasts and SF3B1 mutation) — a
           floor, and a low one, aimed at the incidental subclone rather than at
           the disease. Read the same way as tp53Vaf: the highest reported
           fraction if the laboratory printed one, and null if it did not, which
           is NOT the same as a low one. */
        sf3b1Vaf: findingGeneVaf('SF3B1'),
        /* The OTHER core spliceosome components, deliberately without SF3B1 in
           the list. "The presence of a mutation in a spliceosome component in a
           case with wildtype SF3B1 excludes MDS-SF3B1" — so this only ever has
           anything to say once SF3B1 has resulted wildtype, and what it says
           then is which gene took the case out. Named because the chapter also
           says the optimal classification of those cases is unresolved, and a
           comment that cannot name the gene cannot say why. */
        otherSpliceosome: findingMR(variants, SPLICEOSOME_GENES_NON_SF3B1, ngs),
        /* Adverse co-mutations in an SF3B1-mutated marrow — prognostic, never
           classifying, and kept separate from the MR lists because the overlap
           is a coincidence of gene membership rather than a shared meaning. */
        sf3b1AdverseCo: findingMR(variants, SF3B1_ADVERSE_CO_GENES, ngs),
        tp53MultiHit: tp53MultiHit,
        /* HOW the multi-hit answer was reached, which the answer alone cannot say.
           Two mutations are multi-hit on the sequencing alone; ONE mutation plus a
           17p deletion reaches the same `true` through the karyotype, and WHO-HAEM5
           says a banding-level 17p13.1 deletion is "not usually sufficient" to
           establish TP53 copy-number loss. The MDS-biTP53 caution has to tell those
           two apart to know whether to ask for FISH, and `tp53MultiHit` is the same
           value either way. Count only, not the variants — nothing needs those. */
        tp53VariantCount: tp53Variants.length,
        tp53Presumptive: tp53Presumptive,

        /* ---- The acute leukemia mutations ------------------------------- */

        npm1: findingGene('NPM1', ngs),
        /* Read the same way as tp53Vaf and sf3b1Vaf. Its consumer is the NPM1
           chapter's own caution: a variant at VAF < 10% with no increase in
           blasts "may not be definitively classifiable as AML" — the one place
           the AML-defining-at-any-count rule asks for restraint. */
        npm1Vaf: findingGeneVaf('NPM1'),

        /* CEBPA, WHOSE CRITERION IS A POSITION AND NOT A GENE. Both
           classifications ask a POSITIONAL question — WHO-HAEM5
           accepts biallelic mutation at any site OR a single mutation in the
           basic leucine zipper (bZIP) region; ICC 2022 accepts ONLY in-frame bZIP
           mutations, and drops the biallelic route. Neither can be answered from
           a gene symbol.

           So both are read from the words the laboratory used, exactly as the CALR
           type-1/type-2 test does, and failing those from the protein notation,
           with the parser the driver table uses (findingCebpaChange). A change that
           neither names nor places the region is left UNKNOWN rather than assumed
           negative. `cebpaBiallelic` is the count of distinct reported CEBPA
           changes, which is the best available proxy and is not the same claim as
           demonstrated biallelism.

           cebpaBzip      ICC's criterion, an in-frame bZIP mutation
           cebpaDefining  the wider one, WHO's: biallelic, or single in the bZIP region.
                          False means neither classification accepts the mutation */
        cebpa: findingGene('CEBPA', ngs),
        cebpaBzip: findingCebpa(ngs).inFrameBzip,
        cebpaDefining: findingCebpa(ngs).defining,
        cebpaBiallelic: (function () {
            const hits = findingGeneVariants('CEBPA');
            if (hits.length >= 2) return true;
            return hits.length === 1 ? null : (ngs === 'resulted' ? false : null);
        })(),

        /* FLT3-ITD is not a classifying lesion in either classification — it is a
           risk stratifier (ELN 2022) and it changes therapy, which is why a
           comment on an NPM1 case names its status either way. Read at variant
           level: the internal tandem duplication is what matters, and a report
           naming a FLT3 TKD mutation is a different fact. */
        flt3: findingGene('FLT3', ngs),
        flt3Itd: findingVariantMatch('FLT3', /ITD|internal tandem/i, ngs),

        runx1: findingGene('RUNX1', ngs),

        /* GATA2 is the flagship CEBPA co-mutation and discriminates WITHIN the
           gene: ~35% of biallelic and single-bZIP cases carry it against ~7% of
           TAD-only ones (Taube, Blood 2022;139:87, n=4708). So a GATA2 variant
           beside a CEBPA one is real evidence the CEBPA is the kind that defines
           the entity — which is worth having wherever the report does not say
           where the mutation is. */
        gata2: findingGene('GATA2', ngs),
        /* Germline predisposition is a qualifier in both classifications. DDX41 is
           the one most often met in an adult marrow and the one an NGS panel
           actually reports; a somatic DDX41 finding is a prompt to ask about the
           germline, never a germline diagnosis on its own. */
        ddx41: findingGene('DDX41', ngs),

        /* ICC's TP53 entity turns on the allele fraction and NOT on multi-hit
           status: "any somatic TP53 mutation at a VAF >10%", strictly greater, as
           ICC Table 21 prints it. WHO-HAEM5 has no TP53-defined AML at all. */
        tp53Vaf: tp53Vaf,
        tp53: findingGene('TP53', ngs),
        /* Myelodysplasia-related mutations, split by classification. `mrICC`
           is the broader (adds RUNX1); an ICC-only MR gene leaves `mrWHO` false
           with `mrICC` true, which is the divergence the naming keys on. */
        mrWHO: findingMR(variants, MR_GENES_WHO, ngs),
        mrICC: findingMR(variants, MR_GENES_ICC, ngs),
        /* The CMML landscape — scored, never gated. See CMML_GENES. */
        cmmlGenes: findingMR(variants, CMML_GENES, ngs),
        /* Table 2.13's starred subset, which IS gated — but only in the
           oligomonocytic band, and only by the CMML rule. Same shape as the line
           above and a different question: that one asks how the case looks, this
           one answers a criterion. */
        cmmlDesirableGenes: findingMR(variants, CMML_DESIRABLE_GENES, ngs),

        /* Every abnormality named, and the three questions asked of that list.
           Kept SEPARATE from the mrWHO/mrICC gene answers above rather than
           folded in with them, because the two are reported by different studies
           and a comment must be able to say which one spoke: "a
           myelodysplasia-related gene mutation is present" and "a
           myelodysplasia-related cytogenetic abnormality is present" are
           different sentences, and a case may have either without the other. */
        abnormalities: abnormalities,
        amlDefining: findingAbnSet(abnormalities, AML_DEFINING_ABN, karyotype),
        mrCytoWHO: findingAbnSet(abnormalities, MR_CYTO_WHO, karyotype),
        mrCytoICC: findingAbnSet(abnormalities, MR_CYTO_ICC, karyotype),
        anySomatic: variants.length ? true : (ngs === 'resulted' ? false : null),
        /* The largest clone in the case. Read by the clonal-hematopoiesis
           comment, where it is the clone size the risk of progression turns on,
           and by ICC's CMML clonality criterion, which asks for "at least one
           myeloid neoplasm associated mutation of at least 10% allele frequency"
           — one number, two questions, and null where no laboratory printed a
           fraction (which is NOT the same as a low one). */
        maxVaf: findingMaxVaf(variants),

        /* ---- Clonal hematopoiesis ---------------------------------------- */

        /* The genes mutated, deduplicated, in the order the list was typed — what a
           comment names when it says a clone is present. Distinct from
           `variants.length`, and the difference is the one the chapter scores on:
           two variants in one gene are one mutated gene, and "more than one mutated
           gene" is the risk factor. */
        somaticGenes: variants
            .map(function (v) { return v.gene; })
            .filter(function (g, i, a) { return g && a.indexOf(g) === i; }),
        chClone: findingChClone(variants, sex),
        /* The variant list read against WHO-HAEM5's Table 2.02 — the criterion
           CHIP is actually predicated on. See findingChDrivers(). */
        chDrivers: findingChDrivers(variants, ngs),
        /* Prognostic, never scored — see CH_HIGH_RISK_GENES. findingMR() is reused
           for the shape (present/genes), not because these are MR genes; three of
           them happen to be both.

           TWO READOUTS BECAUSE THE TWO CHAPTERS PUBLISH TWO LISTS. Read the one
           belonging to the entity whose comment is being written; dxChRiskText()
           takes the choice as an argument rather than guessing. */
        chHighRisk: findingMR(variants, CH_HIGH_RISK_GENES, ngs),
        ccusHighRisk: findingMR(variants, CCUS_HIGH_RISK_GENES, ngs),
        /* VEXAS. The only CH-related disorder with clinicopathological findings of
           its own, and the one place a single gene symbol changes what the comment
           has to say — so it is read out by name rather than left inside
           `somaticGenes`. */
        uba1: findingGene('UBA1', ngs),

        karyotypeOutstanding: karyotypeOutstanding,
        ngsOutstanding: ngsOutstanding,
        /* Outstanding, and therefore worth SAYING is outstanding. */
        pending: karyotypeOutstanding || ngsOutstanding,
        explicitlyPending: karyotype === 'pending' || ngs === 'pending'
    };
}


/* ----------------------------------------------------------------------------
   Driver mutations

   The myeloproliferative drivers, read out of the same variant list as everything
   else but AT VARIANT LEVEL, because for these the change matters as much as the
   gene: JAK2 V617F and JAK2 exon 12 are different diseases' worth of phenotype,
   and CALR type 1 versus type 2 is a prognostic split inside one gene.

   Matching is on the change string as the lab wrote it, which is why each test is
   a loose regex over the whole record rather than an equality. `p.(V617F)` parses
   to `V617F` here, but a lab that writes `V617F (exon 14)` or `NM_004972.4:p.V617F`
   must match too, and a lab that writes `Type 1` instead of `L367fs*46` is naming
   the same thing a different way.

   ALL OF IT INHERITS findingGene's ASYMMETRY: a recorded variant is present
   whatever the study status says, and its absence is a real negative only once NGS
   has resulted. That is what makes "triple negative" sayable at all — before the
   study returns, an empty list is not three negatives, it is silence.
-------------------------------------------------------------------------- */

/* Does any variant of this gene match? Tri-state, on the same rule as findingGene:
   a match is a finding; "no match" is a negative only once NGS has resulted; but
   note the middle case — if the GENE is mutated and the change does not match, the
   answer is a real `false` regardless of status, because the study did report on
   this gene and said something else. */
function findingVariantMatch(gene, pattern, ngsStatus) {
    const hits = findingGeneVariants(gene);
    if (hits.some(function (v) { return pattern.test(v.variant); })) return true;
    if (hits.length) return false;                 // gene reported, different change
    return ngsStatus === 'resulted' ? false : null;
}

/* WHERE A CEBPA CHANGE FALLS, from the protein notation. "p.K313dup" is an in-frame bZIP
   mutation and "p.H24fs" is an N-terminal one whether or not the laboratory says so.

   The region is residues 272-358 in one large series and starts at 278 in another (Georgi,
   Leukemia 2024;38:281; De la Torre, Haematologica 2024;109:2682), so a change between the two
   is left unplaced. A missense change in the region is in it, which is WHO's question; whether
   it is ICC's "in-frame" mutation is read both ways by those same papers and is left open. */
function findingCebpaChange(text) {
    if (/bzip|basic leucine/i.test(text)) return { inRegion: true, inFrame: true };
    const parsed = chParseChange(text);
    if (parsed.pos === null) return { inRegion: null, inFrame: parsed.truncating ? false : null };
    const inRegion = parsed.pos >= 278 ? true : (parsed.pos < 272 ? false : null);
    return { inRegion: inRegion,
             inFrame: parsed.truncating || inRegion === false ? false
                 : (inRegion === true && /del|dup|ins/i.test(text) ? true : null) };
}

function findingCebpa(ngsStatus) {
    const changes = findingGeneVariants('CEBPA').map(function (v) { return findingCebpaChange(v.variant); });
    if (!changes.length) {
        const none = ngsStatus === 'resulted' ? false : null;
        return { inFrameBzip: none, defining: none };
    }
    const all = function (key, value) { return changes.every(function (c) { return c[key] === value; }); };
    return {
        inFrameBzip: changes.some(function (c) { return c.inFrame === true; }) ? true
            : (all('inFrame', false) ? false : null),
        defining: changes.length > 1 ? true : changes[0].inRegion
    };
}

/* The highest VAF among a gene's variants, as a number, or null.

   ONE NUMBER TO TREAT GENTLY. A JAK2 allele burden over ~50% is one of the few
   quantitative things that separates prefibrotic PMF from ET (ET median ~24% and
   not one case above 40% in Hussein/Kvasnicka, Exp Hematol 2009;37:1186, n=490;
   prefibrotic PMF median ~38% with a quarter above 50%). But VAF depends on the
   assay and on whether the specimen was blood, marrow or sorted granulocytes, so
   the effect is far more robust than any single cutoff. It is scored as a support
   point and never as a gate. */
function findingGeneVaf(gene) {
    const values = findingGeneVariants(gene)
        .map(function (v) { return findingNumber(v.vaf); })
        .filter(function (n) { return n !== null; });
    return values.length ? Math.max.apply(null, values) : null;
}

function findingDrivers() {
    const ngs = ancStudyStatus('ancNgsStatus');

    const jak2 = findingGene('JAK2', ngs);
    const calr = findingGene('CALR', ngs);
    const mpl = findingGene('MPL', ngs);

    /* Triple negative: all three genuinely negative. Any one present makes it
       false; any one unknown makes it unknown, because two negatives and a silence
       is not three negatives. It is worth computing because its meaning is
       OPPOSITE in the two diseases it bears on — triple-negative ET is indolent,
       triple-negative PMF is aggressive — so the engine must not treat it as one
       fact with one sign. */
    const drivers = [jak2, calr, mpl];
    const tripleNegative = drivers.some(function (d) { return d === true; })
        ? false
        : (drivers.every(function (d) { return d === false; }) ? true : null);

    return {
        jak2: jak2,
        /* V617F specifically, and "a JAK2 change that is not V617F" — NOT called
           exon 12, because this cannot tell exon 12 from a non-canonical JAK2
           variant (V625F, F556V) without the coordinates, and both exist. For every
           criterion that matters the distinction is moot: PV's major criterion is
           "JAK2 V617F or JAK2 exon 12 mutation", which `jak2` already answers. The
           split is here for the phenotype note — an exon-12 case is the one PV
           whose marrow shows isolated erythroid hyperplasia rather than
           panmyelosis, so a bland-megakaryocyte marrow must not score against it. */
        jak2V617F: findingVariantMatch('JAK2', /V617F/i, ngs),
        jak2NonV617F: (function () {
            const hits = findingGeneVariants('JAK2');
            if (!hits.length) return ngs === 'resulted' ? false : null;
            return hits.some(function (v) { return !/V617F/i.test(v.variant); });
        })(),
        jak2Vaf: findingGeneVaf('JAK2'),

        calr: calr,
        /* Type 1 is the 52-bp deletion (L367fs*46), type 2 the 5-bp insertion
           (K385fs*47); together >80% of CALR-mutant cases, the rest classed
           "type 1-like"/"type 2-like" by predicted C-terminal charge. Type 1 is
           enriched in PMF and favorable there (it is MIPSS70's "absence of CALR
           type 1-like" variable); type 2 is enriched in ET and carries higher
           platelet counts. Matched on either the fs notation or the words, since
           labs report it both ways. */
        calrType1: findingVariantMatch('CALR', /L367|type\s*1/i, ngs),
        calrType2: findingVariantMatch('CALR', /K385|type\s*2/i, ngs),

        mpl: mpl,
        mplW515: findingVariantMatch('MPL', /W515/i, ngs),

        /* CSF3R T618I is close to pathognomonic for chronic neutrophilic leukemia
           in the right morphologic context (Pardanani, Leukemia 2013 — exclusively
           in WHO-defined CNL, 83% of cases) AND is what lowers ICC's white count
           threshold from 25 to 13. It also occurs in proliferative CMML and in
           atypical CML, which is why the CNL rule keeps dysgranulopoiesis and
           monocytosis as exclusions rather than letting this carry the diagnosis. */
        csf3r: findingGene('CSF3R', ngs),
        csf3rT618I: findingVariantMatch('CSF3R', /T618I/i, ngs),

        /* Not from the panel — its own control. See ancBcrAbl(). */
        bcrAbl: ancBcrAbl(),
        bcrAblStatus: toggleGroupValue('ancBcrAbl'),

        tripleNegative: tripleNegative,
        /* Is there ANY myeloproliferative driver? The question PV/ET/PMF's fourth
           criterion asks, and the one MPN-NOS/MPN-U leans on. */
        anyDriver: drivers.some(function (d) { return d === true; })
            ? true
            : (drivers.every(function (d) { return d === false; }) ? false : null)
    };
}


/* ----------------------------------------------------------------------------
   Blood counts as criteria

   The CBC's own numbers, turned into the questions the classifications ask. These
   are the only place in this file that reads raw analyser values rather than the
   pathologist's chips, and the reason is that the criteria are numeric: "platelets
   >=450 x 10^9/L" is not a judgement the Blood tab's Low/Normal/High chip can
   stand in for.

   `cbcValue()` returns NaN for a component that was not in the paste; normalised to
   null here, per this file's rule.
-------------------------------------------------------------------------- */

function findingCbcNumber(name) {
    return findingNumber(cbcValue(name));
}

/* The analyser's own flag, tri-valued — null when the component was not in the
   paste at all, rather than the plain `false` cbcFlagged() returns for both
   "not flagged" and "not there". For anything the classifications put a number
   on, use the number; this is for the cases where they do not. */
function findingCbcFlag(name, flag) {
    return cbcResult(name) ? cbcFlagged(name, flag) : null;
}

/* Erythrocytosis at PV's thresholds, which are SEX-SPECIFIC and IDENTICAL in
   WHO-HAEM5 and ICC 2022: Hb >16.5 g/dL or Hct >49% in men, >16.0 or >48% in women.

   With no sex recorded, both thresholds are tested and the answer is given only
   when they AGREE — a hemoglobin of 18 is erythrocytosis whoever the patient is,
   and one of 16.2 genuinely depends on the answer nobody gave. Straddling stays
   null, which is exactly the move dxBandAtLeast() makes on an "MF-1 to MF-2"
   reticulin, for the same reason: rounding it either way invents a fact. */
function findingErythrocytosis(sex) {
    const hgb = findingCbcNumber('HGB');
    const hct = findingCbcNumber('HCT');
    if (hgb === null && hct === null) return null;

    const meets = function (hgbLimit, hctLimit) {
        return (hgb !== null && hgb > hgbLimit) || (hct !== null && hct > hctLimit);
    };
    const asMale = meets(16.5, 49);
    const asFemale = meets(16.0, 48);

    if (sex === 'male') return asMale;
    if (sex === 'female') return asFemale;
    return asMale === asFemale ? asMale : null;
}

/* THE COUNTED DIFFERENTIAL FIRST, THE ANALYSER SECOND — the order blasts and
   immature granulocytes already use, and the one these four percentages did not.
   They read the CBC paste alone, so a pathologist's own 100-cell count showing 6%
   monocytes left CMML's ">= 10% of leukocytes" unanswered, and CMML stayed live
   (and once headlined) on a film that had already refuted it.

   The ABSOLUTE count stays the analyser's where it reported one. Where it did not,
   it is the WBC times the counted percentage — the same arithmetic the
   laboratory's own absolute is, applied to the better differential. */
function findingBloodPct(counterId, cbcName, pb) {
    if (pb.denominator > 0) return pb.percents[counterId] || 0;
    return findingCbcNumber(cbcName);
}

function findingBloodAbs(cbcName, pct, wbc) {
    const abs = findingCbcNumber(cbcName);
    if (abs !== null) return abs;
    return pct === null || wbc === null ? null : Math.round(wbc * pct) / 100;
}

/* The red cell count, or where the paste carried no RBC line, the one its hematocrit and
   MCV imply: MCV (fL) is hematocrit (%) × 10 / red cells (×10¹²/L) by definition. */
function findingRedCells() {
    const rbc = findingCbcNumber('RBC');
    if (rbc !== null) return rbc;
    const hct = findingCbcNumber('HCT'), mcv = findingCbcNumber('MCV');
    return hct === null || !mcv ? null : Math.round(hct * 1000 / mcv) / 100;
}

/* THE WHITE COUNT LESS A LYMPHOCYTOSIS, which is what the magnitude rungs are about: a
   leukocytosis "due primarily to neutrophils in various stages of maturation"
   (docs/who/mpn-cml.md). A chronic lymphocytic leukemia with a count of 150 was paid as
   chronic myeloid leukemia. Subtracted only where the lymphocytes are raised, because 13, 25
   and the rest are published for the whole count. */
function findingMyeloidWbc(wbc) {
    const lymphs = findingCbcNumber('Absolute Lymphocytes');
    return wbc !== null && lymphs !== null && findingCbcFlag('Absolute Lymphocytes', 'high') === true
        ? Math.max(0, Math.round((wbc - lymphs) * 10) / 10) : wbc;
}

function findingCounts(sex) {
    const pb = bloodCounter.readStats();
    const wbc = findingCbcNumber('WBC');
    const plt = findingCbcNumber('PLT');
    /* Bands are neutrophils in the criterion this is read for (CNL's "segmented neutrophils
       plus banded neutrophils"). The counter has one key for both; a laboratory's manual
       differential has two rows. */
    const segs = findingBloodPct('neut', 'Neutrophils', pb);
    const bands = pb.denominator > 0 ? null : findingCbcNumber('Bands');
    const neutPct = segs === null || bands === null ? segs : segs + bands;
    const basoPct = findingBloodPct('baso', 'Basophils', pb);
    const eosPct = findingBloodPct('eos', 'Eosinophils', pb);
    const eosAbs = findingBloodAbs('Absolute Eosinophils', eosPct, wbc);
    const monoPct = findingBloodPct('mono', 'Monocytes', pb);
    const monoAbs = findingBloodAbs('Absolute Monocytes', monoPct, wbc);

    /* CMML's monocyte rule, and BOTH CONDITIONS, because the absolute count alone
       over-calls it: "persistent absolute (>= 0.5 x 10^9/L) and relative (>= 10%)
       peripheral blood monocytosis" (Box 2.19, essential criterion 1). Both
       WHO-HAEM5 and ICC 2022 lowered the absolute threshold to 0.5 (this was NOT a
       WHO-only change) while keeping the >=10% relative figure — and in the 0.5 to
       <1.0 band, demonstrated clonality is mandatory, which is what formally
       brought "oligomonocytic CMML" in from MDS. `needsClonality` is that band,
       reported rather than resolved: whether the clonality is there is a question
       about the genetics, not about the count.

       THE TWO HALVES ARE AND-ED THREE-VALUED, not collapsed to false the moment
       one is missing — which is what this did before, and it was the file's own
       rule broken in the one place it decides a diagnosis. A differential
       reporting only the absolute count made "the percentage is >=10%" read as a
       no, and the CMML gate failed silently on a case nobody had answered. A
       KNOWN half that fails still decides it: a monocyte count of 0.2 is not
       CMML whatever the percentage turns out to be. */
    const monoTests = [
        monoAbs === null ? null : monoAbs >= 0.5,
        monoPct === null ? null : monoPct >= 10
    ];
    const monocytosis = monoTests.some(function (t) { return t === false; }) ? false
        : (monoTests.every(function (t) { return t === true; }) ? true : null);

    return {
        wbc: wbc,
        wbcMyeloid: findingMyeloidWbc(wbc),
        hgb: findingCbcNumber('HGB'),
        hct: findingCbcNumber('HCT'),
        rbc: findingRedCells(),
        plt: plt,
        erythrocytosis: findingErythrocytosis(sex),
        /* ET's major criterion #1 and MDS/MPN-SF3B1-T's platelet criterion, which
           are the same number. */
        thrombocytosis: plt === null ? null : plt >= 450,
        /* PMF's minor criterion. */
        leukocytosis: wbc === null ? null : wbc >= 11,
        neutrophilPct: neutPct,
        /* NEUTROPHILIA HAS NO THRESHOLD IN EITHER CLASSIFICATION. The MDS
           introduction names it among the proliferative features that redirect a
           cytopenic, dysplastic case to the myelodysplastic/myeloproliferative
           family, and gives no count; CNL's >=25 x10^9/L is a criterion for a
           different disease and would be the wrong bar entirely. So this defers
           to the reporting laboratory's own upper reference limit — the only
           authority that has published one for this patient — rather than to a
           number invented here. */
        neutrophilia: findingCbcFlag('Absolute Neutrophils', 'high'),
        /* The absolute neutrophil count itself, which findingCytopenias reads
           against MDS_CYTOPENIA's 1.8 and the bone marrow failure family reads
           against a much lower pair of numbers: severe aplastic anemia is
           defined at < 0.5 and very severe at < 0.2 (MarrowDxBmf.js). Two
           different questions of one measurement, so the number is published
           here rather than either threshold. */
        anc: findingCbcNumber('Absolute Neutrophils'),
        /* The absolute lymphocyte count, and the laboratory's own flag on it.
           NO THRESHOLD IS INVENTED HERE: the 5 ×10⁹/L that matters is chronic
           lymphocytic leukemia's, an ENTITY criterion, and this family
           classifies no entity — so the count is published and the flag defers
           to the reporting laboratory, which is `neutrophilia`'s precedent for
           the same situation one lineage over. */
        lymphocyteAbs: findingCbcNumber('Absolute Lymphocytes'),
        lymphocytosis: findingCbcFlag('Absolute Lymphocytes', 'high'),
        /* The red cell size, which MDS-5q's anemia "is often" — a likelihood, so
           it is only ever scored. The chip is the whole answer here: the Blood tab
           autofills it from the MCV against the laboratory's range, and unlike the
           cytopenia thresholds no classification publishes a competing number. */
        macrocytic: findingFromToggle('pbMcv', ['macrocytic'], ['normocytic', 'microcytic']),
        /* NOT the negation of macrocytic — normocytic is false for both, and the
           two are asked by different rules for different reasons. MDS-SF3B1
           allows a macrocytic OR a normocytic anemia, so neither of those
           discriminates; what discriminates is microcytosis, which alongside
           ring sideroblasts points away from a neoplasm and towards congenital
           sideroblastic anemia or one of the acquired mimics. */
        microcytic: findingFromToggle('pbMcv', ['microcytic'], ['normocytic', 'macrocytic']),
        /* Basophilia >=20% is an ICC accelerated-phase criterion for CML, and one
           of the findings WHO-HAEM5 kept as a high-risk feature of chronic phase
           when it abolished the phase itself. */
        basophilPct: basoPct,
        basophilAbs: findingBloodAbs('Absolute Basophils', basoPct, wbc),
        monocytosis: monocytosis,
        monocytosisNeedsClonality: monoAbs === null ? null : (monoAbs >= 0.5 && monoAbs < 1.0),
        /* The two numbers themselves, because the CMML comment quotes them. The
           criterion is met or not by the pair above; a comment that says "an
           absolute monocytosis" without saying how large is a weaker sentence than
           the count it was read from. */
        monocyteAbs: monoAbs,
        monocytePct: monoPct,
        /* CEL / hypereosinophilia: >=1.5 x 10^9/L, and ICC additionally >=10%. */
        eosinophilia: eosAbs === null ? null : eosAbs >= 1.5,
        eosinophilPct: eosPct
    };
}

/* Leukoerythroblastosis — nucleated red cells AND immature granulocytes together
   in the blood.

   A MINOR CRITERION FOR OVERT PMF ONLY, in both classifications: the prefibrotic box has
   four minor criteria and this is not one of them (docs/who/mpn-pmf.md; dxPmfMinors).

   IT IS NOT SPECIFIC AND MUST NOT BE SCORED AS THOUGH IT WERE. Dacrocytes form as
   red cells are deformed squeezing past a disrupted marrow architecture, so this
   is a marker of marrow architecture, not of PMF — metastatic carcinoma, marrow
   infiltration, granulomatous disease and late MDS all produce it. It should widen
   a differential, not narrow one.

   The counted differential first, the laboratory's manual one second and the analyser
   last — the app's usual order, and here it also matters that a pathologist scanning the
   film is the one who decides an "immature granulocyte" flag was real. AN ANALYSER'S FRACTION
   COUNTS ONLY ABOVE THE UPPER LIMIT the Blood tab already uses for a left shift: a few
   tenths of a percent is a normal count, and beside 0.1 nucleated red cells it was being
   read as this. */
function findingLeukoerythroblastosis() {
    const nrbc = findingCirculatingNrbc();
    const stages = findingGranulocyteStages();
    const ig = stages ? null : findingCbcNumber('Immature Granulocytes');
    const immature = stages ? stages.promyelo + stages.myelo + stages.meta > 0
        : (ig === null ? null : ig > BLOOD_SHIFT_PERCENT);
    if (nrbc === false || immature === false) return false;
    return nrbc === null || immature === null ? null : true;
}

/* NUCLEATED RED CELLS IN THE BLOOD, FROM WHICHEVER SOURCE SAW THEM. They are tallied outside
   the differential's denominator, so 100 white cells counted without one says nothing about
   them, and it was being read as "none": a manual differential on a leukoerythroblastic
   blood smear withdrew the analyzer's own nucleated red cell count. */
function findingCirculatingNrbc() {
    const pb = bloodCounter.readStats();
    const lab = [findingCbcNumber('NRBCs'), findingCbcNumber('Absolute NRBCs')];
    if (pb.percents.nrbc > 0 || findingChecked('pbNrbc') ||
        lab.some(function (v) { return v > 0; })) return true;
    return pb.denominator > 0 || lab.some(function (v) { return v === 0; }) ? false : null;
}

/* The immature granulocytes stage by stage, from the counted differential or else from the
   laboratory's manual one. null where neither names a stage; a stage a manual differential
   does not list is one it did not see. */
function findingGranulocyteStages() {
    const pb = bloodCounter.readStats();
    if (pb.denominator > 0) {
        return { promyelo: pb.percents.promyelo || 0, myelo: pb.percents.myelo || 0,
            meta: pb.percents.meta || 0, basis: 'differential' };
    }
    const promyelo = findingCbcNumber('Promyelocytes');
    const myelo = findingCbcNumber('Myelocytes');
    const meta = findingCbcNumber('Metamyelocytes');
    if (promyelo === null && myelo === null && meta === null) return null;
    return { promyelo: promyelo || 0, myelo: myelo || 0, meta: meta || 0, basis: 'laboratory' };
}


/* THE MARROW MONOCYTES, which are a CMML finding and nobody else's.

   "Monocytes in the bone marrow are usually increased and show left-shifted
   maturation. Such an increase is helpful in cases where the absolute monocytosis
   count in the peripheral blood is >= 0.5 x 10^9/L but < 1.0 x 10^9/L" (Chronic
   myelomonocytic leukemia) — so this is read for the oligomonocytic band above
   all, where the blood count alone does not settle the diagnosis.

   The threshold comes from the aspirate counter's own published reference range
   rather than from a number typed here: the row already carries [0, 2], and a
   second copy would be a second answer to one question. LEFT-SHIFTED MATURATION IS
   NOT READ — the differential has no promonocyte key and the monocyte descriptor
   list has only "mature-appearing", so the app cannot see it. The CMML caution
   says so rather than letting its absence read as a negative. */
function findingMarrowMonocytes() {
    const pct = aspCounter.readStats().percents.mono;
    const row = aspCells.filter(function (c) { return c.id === 'mono'; })[0];
    const upper = row && row.range ? row.range[1] : null;
    return {
        pct: pct,
        upper: upper,
        increased: (pct === null || upper === null) ? null : pct > upper
    };
}

/* Circulating immature granulocytes — promyelocytes, myelocytes and
   metamyelocytes. The counted differential first and the analyser's IG% second,
   the app's usual order; and NOT the same question as
   findingLeukoerythroblastosis(), which needs nucleated red cells alongside them
   and means a disrupted marrow architecture.

   *** A PERCENTAGE, NOT "ANY PRESENT". *** This was a boolean at > 0, so one
   metamyelocyte on a 100-cell count scored exactly like a CML film, and CML led
   the differential on a reactive marrow with 1% immature forms. A trace is what
   an infection, pregnancy or G-CSF does, and it is evidence AGAINST chronic
   myeloid leukemia rather than for it.

   The line is the classifications' own. WHO-HAEM5's CNL box requires neutrophil
   precursors "< 10% of the WBCs" and its text says they "usually account for
   < 5%"; ICC's aCML requires them at ">= 10% of the leukocytes"; CMML's chapter
   calls them "significantly increased" in MP-CMML. So 10% is where both
   classifications draw a significant immature granulocyte population, and below
   5% is what they describe for a neutrophilic proliferation that is not one.

   THE MYELOCYTE PEAK is the CML chapter's own description ("peaks in the
   proportions of myelocytes and segmented neutrophils"): myelocytes outnumbering
   metamyelocytes, where a reactive left shift tapers. It is a comparison, not a
   threshold, and it is only asked of a counted differential with an increased
   immature fraction — a 1-to-0 count on a trace is noise, not a peak. The
   analyser does not separate the stages, so on its IG% alone this is null. */
const IMMATURE_GRAN_FEW_PCT = 5;
const IMMATURE_GRAN_INCREASED_PCT = 10;

function findingImmatureGranulocytes() {
    const stages = findingGranulocyteStages();
    let pct = null, promyelo = null, myelo = null, meta = null, basis = null;
    if (stages) {
        promyelo = stages.promyelo;
        myelo = stages.myelo;
        meta = stages.meta;
        pct = promyelo + myelo + meta;
        basis = stages.basis;
    } else {
        pct = findingCbcNumber('Immature Granulocytes');
        if (pct !== null) basis = 'analyzer';
    }
    const increased = pct === null ? null : pct >= IMMATURE_GRAN_INCREASED_PCT;
    return {
        pct: pct,
        promyelocytePct: promyelo,
        myelocytePct: myelo,
        metamyelocytePct: meta,
        basis: basis,
        few: pct === null ? null : pct < IMMATURE_GRAN_FEW_PCT,
        increased: increased,
        myelocytePeak: increased === true && myelo !== null ? myelo > meta : null
    };
}


/* ----------------------------------------------------------------------------
   LINEAGE QUANTITY — is the line THERE, which is not the question dysplasia asks

   Every lineage field above this one asks how a line LOOKS. The bone marrow
   failure family (MarrowDxBmf.js) asks whether it is present at all: pure red
   cell aplasia is a marrow with no erythroid precursors and two untouched
   lineages beside them, and neither `dysplasia` nor `cellularity` can say that
   — one is about morphology and the other is about the marrow as a whole.

   THE COUNT FIRST AND THE CHIP SECOND, which is the blast row's order and
   deliberately NOT the cellularity row's. Both orders exist in this file and the
   difference is what the number actually is. `cellularity.hypoForAge` prefers
   the chip because the arithmetic there is a published band applied to one typed
   percentage, where the chip is the pathologist at the scope. Here the number IS
   the pathologist's own 500-cell differential, and the chip is a summary of it.

   THE FLOORS ARE THE ROWS' OWN PUBLISHED RANGES (aspCells and aspNeutPool in
   MarrowAsp.js), read rather than copied — findingMarrowMonocytes' idiom, and
   for its reason: a second copy of a reference range here would be a second
   answer to one question.
-------------------------------------------------------------------------- */

/* NEAR-ABSENT, and the one number in this block that no row publishes. Now
   sourced: Means RT, Pure red cell aplasia, Blood 2016;128:2504 — "the absence or
   near absence of erythroblasts from an otherwise normal marrow (< 1% erythroblasts
   on the marrow differential count)". The same paragraph allows "a few
   proerythroblasts and/or basophilic erythroblasts … not exceeding 5%", which the
   counter cannot separate from later erythroid forms, so 1% is the line for
   ABSENT. It used to be the line for pure red cell aplasia's gate as well, and that
   excluded the entity whenever a few erythroblasts were counted - which the same
   paragraph says is expected. The gate now reads `markedlyReduced` below. */
const LINEAGE_ABSENT_PCT = 1;

/* MARKEDLY REDUCED, the erythroid line's other threshold: the 5% the same source
   allows for the early forms a pure red cell aplasia may still show, and a raised
   M:E ratio as the deciding reading above it, up to half the row's floor of 15%.
   10:1 is about where a 5-7% erythroid share sits beside a normal myeloid one, so
   it carries the same meaning by the other arithmetic route rather than adding a
   second finding. Half the floor is this file's and no source's, there and in
   findingLineageQuantity. */
const ERYTHROID_MARKED_PCT = 5;
const ERYTHROID_REDUCED_PCT = 10;
const ERYTHROID_MARKED_ME = 10;

/* HOW FULL THE MARROW IS, AGAINST THE USUAL FOR THE AGE. A share falls when its neighbor
   grows: in a marrow overrun by granulocytes the erythroid percentage drops and the M:E ratio
   climbs with the erythroid line all there. CNL's may "exceed 20:1" (docs/who/mpn-cnl.md), and
   read as a missing lineage that charged a septic marrow and a CNL for an aplasia neither has.
   What is left of a line is its share times this. Under 1% is gone at any cellularity.

   AGAINST THE PUBLISHED RANGE AND NOT THE CHIP (coreCellBand): 1 anywhere inside it, and the
   multiple of its mean above it. The chip is "100 minus age" unless someone changed it, which
   calls a 35% marrow hypercellular at 85, and there an erythroid line down to 2% was explained
   away. With no cellularity entered, a hypercellular chip, a leukocytosis or increased
   granulocytes stand for twice the usual. */
function findingMarrowCrowding(cellularity, leukocytosis, granulocytesIncreased) {
    if (cellularity.ends !== null) {
        const band = cellularity.band || [35, 65];
        const entered = (cellularity.ends[0] + cellularity.ends[1]) / 2;
        return entered <= band[1] ? 1 : entered / ((band[0] + band[1]) / 2);
    }
    const crowded = cellularity.hyperForAge !== null ? cellularity.hyperForAge
        : leukocytosis === true || granulocytesIncreased === true;
    return crowded ? 2 : 1;
}

/* WHICH SPECIMEN ANSWERS FOR MEGAKARYOCYTE NUMBER: the core's chip, and the aspirate's
   where the core said nothing. It is a biopsy criterion in both chapters that turn on it
   ("Bone marrow biopsy showing proliferation mainly of the megakaryocytic lineage, with
   increased numbers of enlarged, mature megakaryocytes", docs/who/mpn-et.md; PV's second
   major criterion opens the same way), and a dilute aspirate or a dry tap has few of them
   whatever the marrow holds. The aspirate used to answer first, so essential
   thrombocythemia was charged for megakaryocytes the core had just called increased. */
function findingMegakaryocyteGroup() {
    return toggleGroupValue('coreMeg') ? 'coreMeg' : 'aspMega';
}

/* The low end of a counter row's own reference range, or null where the row
   publishes none. */
function aspCellFloor(id) {
    const row = aspCells.filter(function (c) { return c.id === id; })[0];
    return row && row.range ? row.range[0] : null;
}

/* "Markedly" on a lineage's severity sub-chip. The severity groups are named
   `<countKey>Sev` (aspLineageRow in MarrowAsp.js); a group that does not exist
   reads as no opinion, which is what the core's megakaryocyte row wants. */
function findingMarkedly(group) {
    return toggleGroupValue(group + 'Sev') === 'markedly';
}

/* ABSENT, from a chip alone: only "markedly decreased" can answer it. A bare
   "decreased" leaves it UNKNOWN rather than false — mildly decreased is not
   absent, and it is not "not absent" either — while a lineage called adequate
   or increased is a real negative. */
function findingLineageAbsentByChip(decreased, marked) {
    if (decreased === true) return marked ? true : null;
    return decreased;                                   // false, or null
}

/* One lineage: its count chip, its severity, and its share of the differential.
   `pct` is null on an uncounted aspirate, which is silence and not zero. */
function findingLineageQuantity(group, pct, floor, crowding, bloodCountLow) {
    const decreased = findingFromToggle(group, ['decreased'], ['adequate', 'increased']);
    const increased = findingFromToggle(group, ['increased'], ['adequate', 'decreased']);
    const marked = findingMarkedly(group);

    return {
        pct: pct,
        chip: toggleGroupValue(group) || null,
        decreased: decreased,
        increased: increased,
        /* The count, where it is under half the row's floor: a granulocytic line at 5% of the
           marrow left this open, and with neutrophils of 0.1 ICUS led. Then the chip, and a
           count at or above the floor where no chip was set: a normal counted share left it
           open too, and agranulocytosis was offered on every isolated neutropenia. */
        markedlyDecreased: pct !== null && floor !== null && pct * crowding < floor / 2 ? true
            : decreased === true ? marked
            : decreased === null && pct !== null && floor !== null && pct >= floor ? false : decreased,
        /* Below the row's published floor where there is a count; the chip where there is not.
           A share short of the floor by less than half is still a working line where the blood
           count it feeds is normal and nobody called it decreased: on 200 cells 14.7% and 15%
           are one reading, and the difference took acquired amegakaryocytic thrombocytopenia
           from first place to nowhere in a patient with a normal hemoglobin. */
        reduced: pct === null || floor === null ? decreased
            : pct < floor && (decreased === true || bloodCountLow !== false || pct * crowding < floor / 2),
        absent: pct !== null ? pct < LINEAGE_ABSENT_PCT
            : findingLineageAbsentByChip(decreased, marked)
    };
}

function findingLineages(cellularity, leukocytosis, cytopenia) {
    const crowding = findingMarrowCrowding(cellularity, leukocytosis,
        findingFromToggle('aspMyeloid', ['increased'], ['adequate', 'decreased']));
    const asp = aspCounter.readStats();
    /* A HEMODILUTE ASPIRATE IS NOT COUNTED HERE. Its differential is part blood, which has no
       erythroid precursors and adds its neutrophils to the M:E ratio, so its shares cannot show
       that a line is missing. The chips answer. */
    const counted = asp.denominator > 0 &&
        descriptorSelected('aspAdequacyDesc').indexOf('hemodilute') === -1;
    const pctOf = function (ids) {
        if (!counted) return null;
        return ids.reduce(function (n, id) { return n + (asp.percents[id] || 0); }, 0);
    };

    /* THE GRANULOCYTIC SHARE IS THE NEUTROPHIL POOL AND NOT THE MYELOID LINEAGE,
       and the difference decides whether agranulocytosis can be seen at all: the
       counter's `myeloid` lineage tag also carries eosinophils, basophils,
       monocytes and (conditionally) the blasts, all of which are preserved in
       the entity whose whole finding is that the neutrophil series is gone. */
    const gran = findingLineageQuantity('aspMyeloid', pctOf(aspNeutPool.cells),
        aspNeutPool.range ? aspNeutPool.range[0] : null, crowding, cytopenia.neutropenia);

    /* MATURATION ARREST, as close as this app can see it: the myeloid left
       shift, named on the aspirate or on the core. `shiftToImmaturity` is a left
       shift and explicitly not dysplasia (see dysplasticDescriptors above), so
       it is read here rather than there.

       THREE-VALUED, AND IT HAD TO BE. findingAuerRods() is true-or-null because
       nothing on that row asserts the negative; this row does — the myeloid
       morphology group has an Unremarkable stop chip, so a marrow whose
       granulocytes were looked at and called unremarkable is a real `false`.
       Without that limb the agranulocytosis gate could never come out false
       (Kleene's OR keeps a null alive), and the entity would have been offered
       on every isolated neutropenia in the world. */
    const myeloidNamed = descriptorSelected('aspMyeloidDesc');
    const myeloidAssessed = myeloidNamed.length > 0 ||
        findingChecked('aspMyeloidDescUnremarkable') ||
        descriptorSelected('coreMEDesc').length > 0 ||
        findingChecked('coreMEDescUnremarkable');
    /* ONLY A MARKED SHIFT READS AS ARREST. This was `leftShift`, true for any
       shift to immaturity — so a SLIGHT left shift, one of the commonest things a
       reactive marrow shows, met agranulocytosis's marrow gate on any neutropenic
       patient, and the comment then printed "Granulocytic maturation is arrested,
       with preserved early forms and few or no maturing neutrophils". The
       descriptor carries a degree: marked is the arrest picture, slight or mild is
       a real negative (a shift, not an arrest), and an unqualified shift — or the
       core's "left-shifted myeloid", which has no degree at all — says too little
       to answer either way. */
    const shiftDegree = myeloidNamed.indexOf('shiftToImmaturity') !== -1
        ? (toggleGroupValue(descriptorQualGroup('aspMyeloidDesc', 'shiftToImmaturity')) || '')
        : null;
    const coreShift = descriptorSelected('coreMEDesc').indexOf('coreLeftShiftMyeloid') !== -1;
    gran.maturationArrest = shiftDegree === 'marked' ? true
        : (shiftDegree === 'slight' || shiftDegree === 'mild') ? false
            : (shiftDegree === '' || coreShift) ? null
                : (myeloidAssessed ? false : null);

    /* Megakaryocytes have no percentage — they are not in the differential — so
       this one is chips alone. Same specimen findingMegakaryocytes reads for the
       other end of the same question. */
    const megGroup = findingMegakaryocyteGroup();
    const megDecreased = findingFromToggle(megGroup, ['decreased'], ['adequate', 'increased']);
    const megMarked = findingMarkedly(megGroup);

    const lymphFloor = aspCells.filter(function (c) { return c.id === 'lymph'; })[0];
    const lymphPct = pctOf(['lymph']);

    const erythroid = findingLineageQuantity('aspEryth', pctOf(['nrbc']), aspCellFloor('nrbc'), crowding,
        cytopenia.anemia);
    const me = asp.me ? asp.me.value : null;
    /* THE LINE ITSELF IS SMALL, and not only its share: an M:E of 10 or more with under half the
       row's floor left once the marrow's fullness is allowed for. The M:E keeps out a marrow
       crowded by lymphocytes or plasma cells, where the granulocytes are down with it. */
    const shrunk = erythroid.pct === null ? null
        : me !== null && me >= ERYTHROID_MARKED_ME && erythroid.pct * crowding < aspCellFloor('nrbc') / 2;
    /* Counted: below 5% yes, 10% or more of a marrow no fuller than usual no, between them the
       line above. Not counted: the chip, exactly as `absent` reads it ("markedly decreased" yes,
       adequate or increased no, a bare "decreased" unknown). */
    erythroid.markedlyReduced = erythroid.pct !== null
        ? (erythroid.pct < ERYTHROID_MARKED_PCT || shrunk ? true
            : erythroid.pct * crowding >= ERYTHROID_REDUCED_PCT ? false : null)
        : findingLineageAbsentByChip(erythroid.decreased, findingMarkedly('aspEryth'));
    /* Gone, or nearly, and so an explanation of an anemia. A share under 5% in a crowded marrow
       meets the reading above and not this one. */
    erythroid.nearAbsent = erythroid.pct !== null
        ? erythroid.pct < LINEAGE_ABSENT_PCT || shrunk
        : erythroid.markedlyReduced;

    return {
        erythroid: erythroid,
        granulocytic: gran,
        megakaryocytic: {
            chip: toggleGroupValue(megGroup) || null,
            /* An aspirate undercounts them, so which section said so is part of the answer. */
            onCore: megGroup === 'coreMeg',
            decreased: megDecreased,
            markedlyDecreased: megDecreased === true ? megMarked : megDecreased,
            absent: findingLineageAbsentByChip(megDecreased, megMarked)
        },
        /* A relative marrow lymphocytosis is what a marrow emptied of
           hematopoiesis looks like, and a persistent one is the finding that
           sends a pure red cell aplasia for T-cell studies. Scored, never gated:
           the aspirate of a hypocellular marrow over-represents whatever is left. */
        lymphocytes: {
            pct: lymphPct,
            increased: (lymphPct === null || !lymphFloor || !lymphFloor.range) ? null
                : lymphPct > lymphFloor.range[1]
        },
        /* The counter's own ratio, which is the erythroid line's absence stated
           the other way round and is what a reader will quote. null when nothing
           has been counted, and null when there are no erythroid precursors at
           all — meSums() refuses to divide by them (MarrowCounter.js). */
        meRatio: asp.me ? asp.me.value : null
    };
}


/* ----------------------------------------------------------------------------
   LYMPHOID INFILTRATES — the marrow's other axis

   Every field above this point serves a myeloid question. The lymphoid rules
   (MarrowDxLymphoid.js) ask three things nothing here answered: is there a
   lymphoid infiltrate, what ARCHITECTURE does it have, and what does the
   cytology suggest.

   THE ARCHITECTURE IS THE FINDING, and it was already being recorded — the
   core's lymphocyte row has offered focal / focal loose / non-paratrabecular /
   PARATRABECULAR / multifocal / diffuse since the tab was built. That list is
   the axis marrow involvement is actually read on, and no rule had ever looked
   at it.

   NOTHING HERE IS AN IMMUNOPHENOTYPE, and that governs what the rules may say.
   This app records no flow cytometry at all, and its immunohistochemistry is a
   dozen stains with fixed option lists — so every field below is morphology,
   plus whatever the pathologist chose in a stain select. It is enough to say
   whether a marrow is involved and by what pattern; it is not enough to say by
   what entity, which is why MarrowDxLymphoid.js classifies nothing.

   THE STOP CHIP IS WHAT MAKES A NEGATIVE POSSIBLE. The core's lymphocyte row
   has no Unremarkable chip, so "no aggregates" can only be established by
   naming `coreLymphScattered` — whose own text is "lymphocytes are scattered
   singly within the interstitium, without lymphoid aggregate formation". An
   unmentioned lymphocyte row stays null, which is the honest reading: most
   reports do not comment on lymphocytes at all.
-------------------------------------------------------------------------- */

/* THE AGGREGATE KEYS, and the two that are deliberately NOT in the list.
   `coreLymphScattered` is the negative and `coreLymphDiffuse` is a different
   architecture with a different meaning — a diffuse infiltrate is not a large
   aggregate, and folding the two together would let the commonest benign
   finding and one of the least benign ones answer the same question. */
const LYMPHOID_AGGREGATE_KEYS = ['coreLymphFocal', 'coreLymphLooseAgg',
    'coreLymphNonparatrabecular', 'coreLymphParatrabecular', 'coreLymphMultifocal'];

/* Cytology that names a SUSPECTED population. These are the pathologist's own
   morphologic impression off the smear and nothing more — the list is offered
   on the blood and aspirate lymphocyte rows alike (pbLymphDesc / aspLymphDesc) —
   so they are read as "this is atypical and worth phenotyping", never as the
   entity their labels name. */
const LYMPHOID_ATYPICAL_KEYS = ['predominantlyCllLike', 'subsetCllLike', 'marginalZoneLike',
    'hairyCellLike', 'predominantlyLargeGranular'];

/* The other end of the same row: a population described as polymorphous or
   reactive is the morphology of a benign aggregate. `smallMature` is
   deliberately absent — small mature lymphocytes are what chronic lymphocytic
   leukemia is made of as well, so the descriptor discriminates nothing. */
const LYMPHOID_REACTIVE_KEYS = ['polymorphous', 'reactive'];

/* What the suspected population would be called in a sentence, for the comment.
   Written here rather than taken from the descriptor's own `text`, which is a
   morphologic description ("small lymphocytes abundant pale cytoplasm and
   polarized cytoplasmic projections") where the comment needs a name. */
const LYMPHOID_SUGGESTS = {
    predominantlyCllLike: 'a chronic lymphocytic leukemia-like population',
    subsetCllLike: 'a chronic lymphocytic leukemia-like subset',
    marginalZoneLike: 'a marginal zone-like population',
    hairyCellLike: 'a hairy cell-like population',
    predominantlyLargeGranular: 'a large granular lymphocyte population'
};

/* Three-valued OR, local to this file. The engine's dxAnyOf is in the kernel,
   which loads after this one — and findings must not depend on the rules. */
function findingEither(a, b) {
    if (a === true || b === true) return true;
    if (a === false && b === false) return false;
    return null;
}

/* A stain's chosen option label, core first and the clot where the core said
   nothing — the order findingBlasts and findingPlasma already use for CD34 and
   CD138. `stainValue` returns '' for a stain that was never named. */
function findingStainOption(key) {
    return findingFirst(stainValue('coreIhc', key, 'result') || null,
        stainValue('clotIhc', key, 'result') || null);
}

/* An option list turned into a three-valued answer. Anything the caller did not
   classify stays null, so adding an option to a stain's vocabulary cannot
   silently start answering a criterion. */
function findingStainSays(key, positives, negatives) {
    const chosen = findingStainOption(key);
    if (!chosen) return null;
    if (positives.indexOf(chosen) !== -1) return true;
    if (negatives.indexOf(chosen) !== -1) return false;
    return null;
}

function findingLymphoid() {
    /* The core and the particle clot are one specimen for this purpose: the clot
       carries its own copy of the same vocabulary (coreClotLymphDesc), and an
       aggregate seen in either is an aggregate. */
    const named = descriptorSelected('coreLymphDesc').concat(descriptorSelected('coreClotLymphDesc'));
    const has = function (key) { return named.indexOf(key) !== -1; };
    const assessed = named.length > 0;

    const aggregateKeys = LYMPHOID_AGGREGATE_KEYS.filter(has);
    const aggregates = aggregateKeys.length ? true : (assessed ? false : null);
    const diffuse = has('coreLymphDiffuse') ? true : (assessed ? false : null);

    /* PARATRABECULAR IS TRI-STATE AND THE MIDDLE VALUE IS THE COMMON ONE. The
       vocabulary offers "Focal aggregates" unqualified precisely so a reader can
       record an aggregate without claiming to have judged its relation to the
       trabeculae — the descriptor's own comment says so. So an unqualified
       aggregate answers this UNKNOWN, and only the two explicit options answer
       it either way. Rounding that to "not paratrabecular" would manufacture the
       single most load-bearing negative in this family. */
    const paratrabecular = has('coreLymphParatrabecular') ? true
        : (has('coreLymphNonparatrabecular') ? false : null);

    /* The smear's cytology, from both films that offer the list. */
    const cytoNamed = descriptorSelected('aspLymphDesc').concat(descriptorSelected('pbLymphDesc'));
    const cytoHas = function (key) { return cytoNamed.indexOf(key) !== -1; };
    /* The stop chip is a real negative and the only one on this row: "No
       discrete atypical lymphocyte population is identified". */
    const noAtypical = findingChecked('aspLymphDescUnremarkable') ||
        findingChecked('pbLymphDescUnremarkable') || cytoHas('lymphNoAtypical');
    const suggested = LYMPHOID_ATYPICAL_KEYS.filter(cytoHas);

    return {
        assessed: assessed,
        aggregates: aggregates,
        paratrabecular: paratrabecular,
        multifocal: has('coreLymphMultifocal') ? true : (assessed ? false : null),
        diffuse: diffuse,
        /* An infiltrate of either architecture — what every rule in the family
           gates on before it asks anything else. */
        infiltrate: findingEither(aggregates, diffuse),
        pattern: aggregateKeys.concat(has('coreLymphDiffuse') ? ['coreLymphDiffuse'] : []),

        cytology: {
            atypical: suggested.length ? true : (noAtypical ? false : null),
            reactive: LYMPHOID_REACTIVE_KEYS.some(cytoHas) ? true : (noAtypical ? false : null),
            suggested: suggested,
            phrases: suggested.map(function (k) { return LYMPHOID_SUGGESTS[k]; })
        },

        /* THE IMMUNOHISTOCHEMISTRY, read for what it can answer and no further.
           CD20's "Diffuse infiltrate" option is the one that says something
           architectural the H&E row may not have; the rest are single markers. */
        cd20Diffuse: findingStainSays('cd20', ['Diffuse infiltrate'],
            ['Interstitially scattered']),
        /* A RANGE IS AN ANSWER, as for ring sideroblasts: it used to be dropped,
           so "10 to 15%" read as no percentage at all. The one rule question is
           "below 20%", which a range answers wherever both ends fall on the same
           side of it (the low end then decides as any value in it would); one
           that straddles 20 stays unknown. The text is kept separately so the
           comment quotes the range as entered rather than its low end. */
        cd20Pct: (function () {
            const p = findingFirst(stainPercent('coreIhc', 'cd20'), stainPercent('clotIhc', 'cd20'));
            if (!p) return null;
            if (!p.range) return findingNumber(p.value);
            const ends = String(p.value).split('-').map(findingNumber);
            if (ends[0] === null || ends[1] === null) return null;
            return ends[0] < 20 && ends[1] >= 20 ? null : ends[0];
        })(),
        cd20PctText: (function () {
            const p = findingFirst(stainPercent('coreIhc', 'cd20'), stainPercent('clotIhc', 'cd20'));
            return p ? String(p.value) : null;
        })(),
        /* B cells coexpressing CD5 — the finding that takes a small B-cell
           infiltrate out of the reactive column, whatever it turns out to be. */
        cd5Coexpression: findingStainSays('cd5', ['Positive in neoplastic B cells'],
            ['Negative in neoplastic B cells', 'Negative in B cells',
                'T cells, no B-cell coexpression']),
        cyclinD1: findingStainSays('cyclinD1', ['Positive in neoplastic B cells'], ['Negative']),
        tdt: findingStainSays('tdt', ['Positive in lymphoblasts'], ['Negative']),
        cd30: findingStainSays('cd30', ['Positive in large atypical cells'], ['Negative']),
        ki67High: findingStainSays('ki67', ['High proliferation index'],
            ['Low proliferation index', 'Intermediate proliferation index']),

        /* *** THE READER HAS ALREADY CALLED IT. *** Two of CD5's four options and
           one of cyclin D1's two are worded "…in neoplastic B cells" — including
           the NEGATIVE ones. Choosing either says the pathologist has decided a
           neoplastic B-cell population is present and is now characterising it,
           which is a stronger statement than anything the architecture can make
           and is free to read. It is deliberately true-or-null: no option here
           asserts the absence of a neoplasm. */
        neoplasticAsserted: (function () {
            const cd5 = findingStainOption('cd5');
            const ccnd1 = findingStainOption('cyclinD1');
            const asserts = cd5 === 'Positive in neoplastic B cells' ||
                cd5 === 'Negative in neoplastic B cells' ||
                ccnd1 === 'Positive in neoplastic B cells';
            return asserts ? true : null;
        })()
    };
}


/* ----------------------------------------------------------------------------
   ANOTHER PROCESS IN THE MARROW

   Cytokeratin, Congo red, GMS and AFB are each ordered to find one thing, and finding it
   accounts for the blood count. CD117's spindled aggregates are kept beside them because
   they answer the same question for the reader, and apart because the answer is a myeloid
   neoplasm.
-------------------------------------------------------------------------- */

/* A positive/negative stain on whichever section carries it. A positive on either is a
   positive; a negative needs one section read and neither positive. */
function findingDualStain(groups, key) {
    const read = groups.map(function (g) { return toggleGroupValue(stainId(g, key, 'dual')); });
    if (read.indexOf('positive') !== -1) return true;
    return read.indexOf('negative') !== -1 ? false : null;
}

function findingOtherProcess() {
    const special = ['coreStain', 'clotStain'];
    return {
        metastasis: findingDualStain(['coreIhc', 'clotIhc'], 'ckAE1AE3'),
        amyloid: findingDualStain(special, 'congoRed'),
        organisms: findingEither(findingDualStain(special, 'gms'), findingDualStain(special, 'afb')),
        mastCellAggregates: findingStainSays('cd117', ['Aggregates of spindled mast cells'],
            ['Scattered mast cells', 'Negative'])
    };
}


/* ----------------------------------------------------------------------------
   Megakaryocyte morphology

   Which of the core's megakaryocyte descriptors were named, split into the two
   patterns the classifications actually contrast. Written out here for the same
   reason `dysplasticDescriptors` is: the vocabulary mixes them, and only a
   clinical judgement says which word belongs to which pattern.

   THE ENGINE MAY SCORE THESE AND MUST NEVER GATE ON THEM. Six hematopathologists
   re-reading 102 non-fibrotic trephines reached full consensus on 13% of them, at
   an average kappa of 0.41 (Haematologica 2012;97:360). The reference standard for
   this call agrees with itself about two-thirds of the time, so a rule that
   EXCLUDED essential thrombocythemia on a megakaryocyte gestalt would be
   asserting more than the literature supports. Fibrosis grade, by contrast,
   reproduces at kappa >=0.8 — which is why that one IS a gate.
-------------------------------------------------------------------------- */

/* The prefibrotic-PMF pattern: pleomorphic, hypolobulated, densely clustered,
   displaced to the trabeculae, with abnormal chromatin and bare nuclei. */
const MEG_PMF_PATTERN = ['megCloudLike', 'megDenseClusters', 'megPleomorphic',
    'megHyperchromatic', 'megBareNuclei', 'megParatrabecular'];

/* The ET pattern: large, mature, hyperlobulated staghorn nuclei, at most loosely
   clustered. "Large hypersegmented" is the same nucleus in the aspirate's words. */
const MEG_ET_PATTERN = ['megStaghorn', 'megLargeMature', 'megLooseClusters', 'largeHypersegmented'];

/* THE MDS-5q PATTERN: megakaryocytes "normal to decreased in size, with
   conspicuously non-lobated and hypolobated nuclei". Two keys, and the
   restraint is the point — `micromegakaryocytes` and the widely-separated-lobe
   descriptors are the general MDS megakaryocyte vocabulary rather than this
   entity's, and folding them in would score every dysplastic marrow as
   5q-like. What discriminates here is the LOBATION, not the dysplasia. */
const MEG_5Q_PATTERN = ['hypolobatedForms', 'smallHypolobated'];

function findingMegakaryocytes() {
    const named = descriptorSelected('coreMegDesc');
    const assessed = named.length > 0 || findingChecked('coreMegDescUnremarkable');
    const has = function (list) {
        return named.filter(function (k) { return list.indexOf(k) !== -1; });
    };
    const pmf = has(MEG_PMF_PATTERN);

    /* The 5q pattern reads BOTH specimens, where the two MPN patterns read the
       core alone. Those are architectural — clustering and paratrabecular
       displacement exist only in a section — but lobation is a feature of a
       single cell, and a smear shows it at least as well as a section does. The one
       lobation word in the ET pattern is read from both for the same reason. */
    const aspNamed = descriptorSelected('aspMegDesc');
    const et = has(MEG_ET_PATTERN);
    if (et.indexOf('largeHypersegmented') === -1 && aspNamed.indexOf('largeHypersegmented') !== -1) {
        et.push('largeHypersegmented');
    }
    const fiveQ = named.concat(aspNamed).filter(function (k, i, a) {
        return MEG_5Q_PATTERN.indexOf(k) !== -1 && a.indexOf(k) === i;
    });
    const megAssessed = assessed || aspNamed.length > 0 ||
        findingChecked('aspMegDescUnremarkable');

    return {
        named: named,
        assessed: assessed,
        pmfPattern: pmf,
        etPattern: et,
        /* Tri-state per pattern: named features are a finding; nothing named on an
           ASSESSED core is a real negative; an unassessed core is silence. */
        pmfLike: pmf.length ? true : (assessed ? false : null),
        etLike: et.length ? true : (assessed ? false : null),
        /* Either MPN pattern on more than lobation alone. A megaloblastic marrow has large
           hypersegmented megakaryocytes too, so that word by itself does not say an MPN is
           there; the rules that need the marrow to be unremarkable read this one. */
        atypia: pmf.length || et.some(function (k) { return k !== 'largeHypersegmented'; }) ? true
            : (assessed ? false : null),
        hypolobatedPattern: fiveQ,
        hypolobated: fiveQ.length ? true : (megAssessed ? false : null),
        /* Megakaryocytes "usually increased in number" — see findingMegakaryocyteGroup
           for whose count this is. */
        increased: findingFromToggle(findingMegakaryocyteGroup(), ['increased'],
            ['adequate', 'decreased'])
    };
}


/* ----------------------------------------------------------------------------
   The snapshot
-------------------------------------------------------------------------- */

/* The percentage on the iron stain. A range is an answer where both ends fall on the same
   side of 5% and 15%; see `ringSideroblasts` below. */
function findingRingSideroblastPct() {
    const p = stainPercent('aspStain', 'iron');
    if (!p) return null;
    if (!p.range) return findingNumber(p.value);
    const ends = String(p.value).split('-').map(findingNumber);
    if (ends[0] === null || ends[1] === null) return null;
    const straddles = [5, 15].some(function (t) { return ends[0] < t && ends[1] >= t; });
    return straddles ? null : ends[0];
}

function marrowFindings() {
    const age = cbcPatientAge();
    const cellPct = findingNumber(document.getElementById('coreCellAbs')?.value);
    const band = age === null ? null : coreCellBand(age);

    /* ------------------------------------------------------------------------
       CELLULARITY, AND WHY THE CHIP HAD TO BECOME AN ANSWER

       `hyperForAge` and `hypoForAge` were derived from the typed percentage and
       the age alone, so clicking Hypercellular — the control a pathologist
       actually uses — moved nothing. It needed a percentage in ONE particular
       field plus a pasted CBC carrying a date of birth, and short of both it
       stayed null on a marrow the reader had already called hypercellular. That
       silenced a criterion in PV, prefibrotic PMF, CML, MDS-IB and ET at once.

       THE CHIP IS THE ANSWER, AND AN AGE IS NOT NEEDED TO INTERPRET IT.
       "Hypercellular" already MEANS hypercellular for age — that is what the word
       means at the scope, and nobody calls a 90% marrow in a two-year-old
       hypercellular. So a set chip answers the criterion outright, whether or not
       a percentage was typed and whether or not a CBC was ever pasted.

       IT WINS OVER THE ARITHMETIC, and that is the point rather than a
       concession. The pathologist looked down the microscope; the band is a
       published normal range being applied to one number. Where they disagree the
       reader is the one who is right, and this app never overrules a chip with a
       calculation anywhere else either. It also disposes of the circularity the
       old comment worried about: where the chip WAS written by coreCellDerive()
       it agrees with the numbers by construction, so reading it back changes
       nothing — and where the reader has overridden it, the override is exactly
       what should be read.

       THE NUMBERS ARE THE FALLBACK, for the case where a percentage was entered
       and the chip left alone. Absolute or range: the Core tab treats those two
       fields as one statement and makes them mutually exclusive, so this has to
       read both — a cellularity entered as 70-80 previously behaved exactly like
       an empty box.

       THE ABSOLUTE CUTOFFS (below 30% for hypoplastic MDS, below 25% for aplastic
       anemia) READ BOTH ENDS and not the midpoint, which is not a measurement. A
       range answers where both its ends fall on the same side (dxCellBelow,
       MarrowDxKernel.js). It used to answer none of them, so a dysplastic marrow
       of 10-20% stayed MDS-LB where one of 15% was hypoplastic.
    --------------------------------------------------------------------------- */
    const cellChip = toggleGroupValue('coreCellularity') || null;
    const cellEnds = (function () {
        if (cellPct !== null) return [cellPct, cellPct];
        const lo = findingNumber(document.getElementById('coreCellRangeLow')?.value);
        const hi = findingNumber(document.getElementById('coreCellRangeHigh')?.value);
        return lo === null || hi === null || lo > hi ? null : [lo, hi];
    })();
    const cellNumber = cellEnds === null ? null : (cellEnds[0] + cellEnds[1]) / 2;

    /* WITH NO AGE, A NUMBER OUTSIDE EVERY AGE'S BAND STILL ANSWERS: below 30% is hypocellular
       and above 85% hypercellular at any age. Between them it stays unknown. */
    const cellAnyAge = cellNumber === null ? null
        : cellNumber < coreCellBand(60)[0] ? 'hypo'
            : (cellNumber > coreCellBand(0)[1] ? 'hyper' : null);
    const cellForAge = function (end) {
        if (cellChip) return cellChip === (end === 'hyper' ? 'hypercellular' : 'hypocellular');
        if (band === null) return cellAnyAge === null ? null : cellAnyAge === end;
        if (cellNumber === null) return null;
        return end === 'hyper' ? cellNumber > band[1] : cellNumber < band[0];
    };

    /* THE HISTORY, and the one place where the same fact does two different jobs
       in the two classifications.

       An antecedent MDS or MDS/MPN is a CLASSIFIER in WHO-HAEM5 — a documented
       history by itself makes a ≥20% blast case "AML, myelodysplasia-related",
       with no genetic finding required — while ICC 2022 treats it as a diagnostic
       QUALIFIER ("progressed from MDS") appended to a diagnosis arrived at some
       other way. So `antecedentMyeloid` may move the WHO name and may only
       annotate the ICC one, and the rules must read it accordingly.

       An antecedent MPN is deliberately NOT part of that: WHO's criterion names
       MDS and MDS/MPN only, and a blast crisis of an established MPN is a
       different event with a different name. It is recorded because the row has
       to be answerable without lying, and read only as context.

       Prior cytotoxic therapy never changes which entity the case is in ICC
       (", therapy-related" is a bare qualifier), while WHO-HAEM5 keeps MN-pCT
       as an ENTITY (docs\who\mn-pct.md) whose essential criteria are simply
       "meets the criteria for any MDS, MDS/MPN or AML" plus the history — the
       underlying type is still worked up the same way, and the WHO name carries
       "post cytotoxic therapy" appended. Either way the history gates nothing,
       which is why it never appears in a `requires`. */
    const history = {
        priorTherapy: findingFromToggle('ancPriorTherapy', ['yes'], ['no']),
        antecedent: ancClinical('ancAntecedent') || null,
        antecedentMyeloid: findingFromToggle('ancAntecedent', ['mds', 'mdsMpn'], ['none', 'mpn']),
        antecedentMpn: findingFromToggle('ancAntecedent', ['mpn'], ['none', 'mds', 'mdsMpn'])
    };

    /* The clinical block, read once — `counts` needs the sex to resolve PV's
       thresholds, so it cannot be assembled independently of it. */
    const clinical = {
        /* The Ancillary chip when someone set it, else the CBC paste's demographics
           line - the chip is off screen, so this is where sex actually comes from. */
        sex: ancClinical('ancSex') || (typeof cbcPatientSex === 'function' ? cbcPatientSex() : null) || null,
        splenomegaly: findingFromToggle('ancSpleen', ['palpable'], ['absent']),
        ldhElevated: findingFromToggle('ancLdh', ['elevated'], ['normal']),
        epoSubnormal: findingFromToggle('ancEpo', ['subnormal'], ['normal', 'elevated'])
    };
    const counts = findingCounts(clinical.sex);
    const cytopenia = findingCytopenias(clinical.sex);

    return {
        templateType: currentTemplateType(),
        age: age,
        clinical: clinical,
        history: history,

        specimen: {
            blood: findingChecked('specPB'),
            aspirate: findingChecked('specAsp'),
            touchPrep: findingChecked('specTP'),
            clot: findingChecked('specPC'),
            core: findingChecked('specCB')
        },

        blasts: findingBlasts(),
        cytopenia: cytopenia,
        dysplasia: findingDysplasia(),
        fibrosis: findingFibrosis(),
        genetics: findingGenetics(clinical.sex),

        cellularity: {
            pct: cellPct,
            ends: cellEnds,
            quality: toggleGroupValue('coreCellularity') || null,
            severity: toggleGroupValue('coreCellSev') || null,
            expectedBand: band,
            /* Hypocellular FOR AGE, which is the only version of the question the
               classifications ask. The numbers answer it where they exist; the
               chip answers it where they cannot, and cannot be the autofill's own
               echo in that case. See the note at the top of this function. */
            hypoForAge: cellForAge('hypo'),
            /* The other end of the same band, and it is a criterion in its own
               right: "increased age-adjusted cellularity" is part of prefibrotic
               PMF's major morphologic criterion, and a normocellular-for-age marrow
               is one of the things that keeps a thrombocytosis in ET. */
            hyperForAge: cellForAge('hyper'),

            /* WHICH LINEAGE PREDOMINATES, straight off the Aspirate chip — which
               is itself derived from the M:E ratio against the reporting
               thresholds, so this is the counted answer and not an impression.
               `null` means no opinion was recorded, which on an uncounted
               aspirate is the honest state and not "balanced".

               Read for MDS-SF3B1, whose marrow "is typically hypercellular and
               shows erythroid predominance" — a likelihood in the
               histopathology section rather than a criterion in the box, so it
               is only ever scored, and it sits beside hyperForAge because the
               two are the same sentence's two halves. */
            predominance: toggleGroupValue('aspPredom') || null
        },

        ringSideroblasts: {
            state: toggleGroupValue(stainId('aspStain', 'iron', 'rings')) || null,
            /* A RANGE IS AN ANSWER TOO. It used to be discarded outright, so
               "30 to 35%" reached the rules as "present, not quantified" and
               MDS-SF3B1 lost its ≥ 15% substitution on a case that plainly met
               it. The criteria only ever ask about 5% and 15%, so a range
               answers them wherever both ends fall on the same side of both
               (its low end then decides exactly as any value in it would), and
               stays unknown where it straddles one: "10 to 20%" is not below
               15%, and rounding it to its low end would say that it was. */
            pct: findingRingSideroblastPct()
        },

        counts: counts,
        drivers: findingDrivers(),
        /* How much of each line is there. `megakaryocytes` below is the same
           lineage's MORPHOLOGY, and the two are kept apart because the entities
           that read them are: the MPN rules ask what the megakaryocytes look
           like, the marrow failure rules ask whether there are any. */
        lineages: findingLineages({ ends: cellEnds, band: band, hyperForAge: cellForAge('hyper') },
            counts.leukocytosis, cytopenia),
        /* The other axis: architecture, cytology and the lymphoid stains. Read
           only by MarrowDxLymphoid.js, which asks whether the marrow is involved
           and by what pattern — never by what entity. */
        lymphoid: findingLymphoid(),
        otherProcess: findingOtherProcess(),
        megakaryocytes: findingMegakaryocytes(),
        marrowMonocytes: findingMarrowMonocytes(),
        immatureGranulocytes: findingImmatureGranulocytes(),
        leukoerythroblastosis: findingLeukoerythroblastosis(),
        bloodSmear: findingBloodSmear(),
        plasma: findingPlasma()
    };
}
