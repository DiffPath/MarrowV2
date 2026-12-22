/* ============================================================================
   MarrowDxBmf.js — bone marrow failure: aplastic anemia and the three
   single-lineage aplasias

   Split by family like every other file here; see MarrowDxKernel.js for the
   point ladder, the three-valued contract and what a gate is for. Loads AFTER
   MarrowDxCh.js, which is a real constraint and not a preference: the aplastic
   anemia rule reads `dxExcludeDefinedNeoplasm` at load time, so a later
   boundary file is a ReferenceError.

   ---------------------------------------------------------------------------
   *** NO CRITERIA BOX EXISTS FOR ANY OF THESE, AND THAT IS NOT AN OMISSION IN
   docs/who/. ***

   Every other family in this table encodes a classification. This one cannot:
   neither WHO-HAEM5 nor ICC 2022 classifies acquired aplastic anemia, pure red
   cell aplasia, acquired amegakaryocytic thrombocytopenia or agranulocytosis —
   they are not neoplasms, and both documents are classifications of neoplasia.
   So there is no box to paste and no box to read a rule against, and the usual
   remedy in this repo (paste the chapter, correct the rule, clear the flag)
   does not apply. What these rules encode is the general hematology
   literature: Camitta's severity criteria for aplastic anemia, which are the
   ones every guideline still uses, and the standard marrow descriptions of the
   three single-lineage aplasias.

   TREAT THEM ACCORDINGLY. The repo's record is ten pasted sources correcting
   ten rules written from memory, nine of them in the SHAPE of the rule rather
   than in a threshold. Nothing has corrected these, and nothing is going to.
   The mitigation used instead is to gate only on what a marrow can actually
   show and to put everything else in the caution, which is MarrowDxPcn.js's
   approach for the same reason (its serum studies) and is the honest one:
   these are all clinical diagnoses of exclusion, and the app is holding a
   slide.

   ---------------------------------------------------------------------------
   THE LITERATURE THESE RULES WERE READ AGAINST (2026-09), in place of a box.
   Full texts read, not abstracts; the reference topics in MarrowRefData.js cite
   the same set.

     Aplastic anemia   Kulasekararaj A, et al. BSH guideline. Br J Haematol.
                       2024;204(3):784-804 — the definition, the diagnostic
                       counts, Camitta as modified (reticulocytes < 60 automated),
                       Table 3 (marrow), Table 4 (differentials), Table 5 (the
                       hypoplastic-MDS hg-score).
                       DeZern AE, Churpek JE. Blood Adv. 2021;5(12):2660-2671 —
                       the US workup, the cytogenetic and somatic-mutation
                       findings that do NOT indicate MDS, the ≤ 40 inherited
                       screen.
                       Young NS. Aplastic anemia. N Engl J Med.
                       2018;379(17):1643-1656 (PDF supplied by the author) —
                       spliceosome and multi-gene clones, ASXL1/DNMT3A, chromosome
                       7 as clonal evolution, CD34, associations.
                       Bono E, et al. Leukemia. 2019;33(10):2495-2505 (PDF
                       supplied by the author) — the h-score and hg-score with
                       their cutoff of 2, dysplasia compatible with AA, the AA
                       cohort's blast range.
     PRCA              Balasubramanian SK, et al. Haematologica.
                       2018;103(2):221-230 (Cleveland Clinic, 62 cases) — the
                       reticulocyte definition and the cause frequencies.
     Agranulocytosis   Curtis BR. Hematology Am Soc Hematol Educ Program.
                       2017;2017(1):187-193 (US; PDF supplied by the author) —
                       the < 0.5 definition, the US drug list, onset and
                       recovery timing, Table 1 (causes of neutropenia).
                       Andrès E, et al. J Clin Med. 2019;8(9):1351 — drug
                       imputability, the marrow as a predictor of recovery.
     AAMT              Case literature only (Jabbari-Zadeh F, et al. Case Rep
                       Med. 2026) — no consensus criteria and no megakaryocyte
                       threshold exist, which the topic says.

   Each clause below that came from one of them says so. What they changed:
   the diagnostic count thresholds and splenomegaly (new), the 25-50%
   cellularity route to severe disease (was read as "not severe"), the
   findings that argue for hypoplastic MDS by the hg-score, the lesions that
   occur in AA and must not tilt the pair (del(13q), trisomy 8, BCOR/BCORL1,
   PIGA), and PRCA's other-cytopenia exclusion, which deleted every
   T-LGL-associated case — the second commonest cause.

   ---------------------------------------------------------------------------
   WHAT THE MARROW CAN AND CANNOT SAY HERE

   Can:  cellularity for age, which lineages are present and in what proportion
         (f.lineages, MarrowFindings.js), the blood counts, dysplasia, blasts,
         fibrosis and the genetics.
   Cannot: the reticulocyte count — it is not in cbcComponents and so cannot be
         parsed out of a paste at all. That is the single most load-bearing
         absence in this file. Reticulocytopenia is definitional for pure red
         cell aplasia and is one of Camitta's three limbs for severity, so both
         are stated in the caution and neither is gated. Also unrecorded: the
         PNH clone by flow cytometry, T-cell clonality, parvovirus B19 serology
         or PCR, thymoma on imaging, the drug and toxin history, and the
         chromosome-breakage and telomere-length studies that answer the
         inherited syndromes. Each is named at the rule that needs it.

   ---------------------------------------------------------------------------
   ONE PASTED SOURCE DOES SPEAK TO APLASTIC ANEMIA, AND IT IS WORTH MORE THAN
   ITS LENGTH SUGGESTS: docs/who/mds-h-and-mds-ib.md

   Hypoplastic MDS's chapter describes aplastic anemia from the other side,
   because AA is what hMDS has to be told apart from. Everything WHO-HAEM5 says
   about this family it says there, and five sentences of it are load-bearing
   here. Each is quoted at the clause it produced rather than paraphrased:

     "The main differential diagnosis is with aplastic anaemia, which typically
      shows a marked decrease in megakaryocytes and haemoglobin F–containing
      erythroblasts."                                    -> the +3 support
     "Aplastic anaemia may be associated with dyserythropoietic changes … hence,
      morphological support for a diagnosis of hMDS requires identification of
      dysplastic features in myeloid and/or megakaryocytic lineages."
                                                         -> dxBmfExcludeDysplasia
     "Patients [with hMDS] are usually younger than those with other MDS types
      but older than those with aplastic anaemia."        -> the age weight
     "When cellularity is extremely low, it may be virtually impossible to
      distinguish hMDS from aplastic anaemia by cytomorphology."
                                                         -> the caution
     "When PIGA mutation is demonstrated in the absence of bona fide features of
      MDS, classification as paroxysmal nocturnal haemoglobinuria is preferred."
                                                         -> the PNH caution

   AND ONE SENTENCE THAT TOOK A CLAUSE AWAY. A relative marrow lymphocytosis was
   written as a +1 support — an emptied marrow over-represents what survives it,
   which is true — and the same chapter says hMDS too "may show an accompanying
   large granular lymphocyte expansion" in blood and marrow. A finding both
   sides of a differential show cannot rank one above the other, whatever it
   does for the reader's impression, so the clause is gone. It is still worth
   saying on the pure red cell aplasia rule, where what it points at is a cause
   (T-LGL) rather than a diagnosis, and it says it in the caution.

   THE DIFFERENTIAL THAT MATTERS IS THEREFORE ALREADY IN THE TABLE. Aplastic
   anemia against `mdsH` (MarrowDxMds.js) is the call this family exists to put
   in front of a reader, and the two rules partition on the criterion the hMDS
   box itself partitions them on. Nothing needed to change on the mdsH side: its
   essential criterion "hypocellular bone marrow … not explained by
   non-neoplastic bone marrow failure conditions" is operationalised by the same
   dysplasia gate it already carries (dxGate.myeloidOrMegDysplasia), which is
   how its own chapter operationalises it.
   ========================================================================= */


/* ----------------------------------------------------------------------------
   Shared helpers
-------------------------------------------------------------------------- */

/* AT LEAST N CYTOPENIAS, three-valued and counting the unknowns as still
   available. `f.cytopenia.count` cannot answer this: it counts the positives
   among the lineages that have an answer, so one cytopenia with a second
   lineage unmeasured reads as 1 and would fail a "two or more" gate on a case
   nobody has finished measuring. Here a case that could still reach n is null. */
function dxBmfCytopenias(f, n) {
    const all = [f.cytopenia.anemia, f.cytopenia.neutropenia, f.cytopenia.thrombocytopenia];
    const yes = all.filter(function (v) { return v === true; }).length;
    const unknown = all.filter(function (v) { return v === null; }).length;
    if (yes >= n) return true;
    if (yes + unknown < n) return false;
    return null;
}

/* HOW FAR THE ERYTHROID LINE IS GONE, AS ONE ANSWER, so that one observation pays once:
     3  nearly absent, with everything else as it should be. That is the definition: "the
        absence or near absence of erythroblasts from an otherwise normal marrow", under 1%
        or a few early forms "not exceeding 5%" (Means 2016). So it carries the pathognomonic
        weight and the entity's rarity stops counting against it.
     2  markedly reduced without meeting all of that: 5% or more, or with another line reduced,
        a leukocytosis or erythroid dysplasia beside it
     1  a share under 5% in a marrow crowded by other cells

   THE STEP FROM 3 TO 2 WAS AT 1%, and this rule led only below it. A marrow of 3% erythroid
   cells tied with "no morphologic evidence of a myeloid neoplasm" and came third, on the
   picture the gate had been widened to admit (the author's report). */

/* A LINE NOBODY DESCRIBED IS ANSWERED BY ITS BLOOD COUNT. Neutrophils and platelets are
   short-lived, so an intact count has a working line behind it. Without this an anemic marrow
   with no erythroblasts, normal platelets and the megakaryocyte number left blank ranked pure
   red cell aplasia third. */
function dxLineReduced(recorded, cytopenia) { return recorded === null ? cytopenia : recorded; }

function dxErythroidLoss(f) {
    const e = f.lineages.erythroid;
    const under1 = e.pct !== null && e.absent;
    if (e.markedlyReduced !== true) return e.markedlyReduced === false ? 0 : null;
    if (e.nearAbsent !== true) return 1;
    const othersReduced = dxAnyOf([
        dxLineReduced(f.lineages.granulocytic.reduced, f.cytopenia.neutropenia),
        dxLineReduced(f.lineages.megakaryocytic.decreased, f.cytopenia.thrombocytopenia)]);
    if (othersReduced !== false || f.dysplasia.erythroid.atLeast10 === true) return 2;
    return under1 || ((e.pct === null || e.pct < 5) && f.counts.leukocytosis !== true) ? 3 : 2;
}

/* ABOVE THE PUBLISHED RANGE FOR THE AGE, where there is a number to say so. The chip is "100
   minus age" unless someone changed it, and calls 60% markedly hypercellular at 75. */
function dxAboveUsualRange(f) {
    const ends = f.cellularity.ends, band = f.cellularity.expectedBand;
    return ends === null || band === null ? true : ends[0] > band[1];
}

/* The same for the megakaryocytic rule, whose exclusion has already asked for both counts. */
function dxOnlyMegakaryocytesReduced(f) {
    return dxAllOf([f.lineages.megakaryocytic.onCore, dxNot(dxAnyOf([
        dxLineReduced(f.lineages.erythroid.reduced, f.cytopenia.anemia),
        dxLineReduced(f.lineages.granulocytic.reduced, f.cytopenia.neutropenia)]))]);
}

/* THE CRITERION THAT SEPARATES THIS FAMILY FROM HYPOPLASTIC MDS, and it names
   two lineages rather than three for the reason the file header gives: the hMDS
   box excludes erythroid dysplasia from carrying that diagnosis precisely
   because aplastic anemia shows it. Kleene's OR, so one unassessed lineage
   cannot take a dysplastic other one away.

   An `excludes` rather than a `requires`, so an unanswered marrow leaves the
   candidate `incomplete` with the criterion named instead of failing it. */
const dxBmfExcludeDysplasia = ['granulocytic or megakaryocytic dysplasia is present, which is ' +
    'the criterion separating this from hypoplastic MDS', function (f) {
        return dxAnyOf([f.dysplasia.myeloid.atLeast10, f.dysplasia.megakaryocytic.atLeast10]);
    }];

/* MF-2/MF-3 IS NOT MARROW FAILURE, it is a marrow being replaced, and the
   differential it opens (primary myelofibrosis, a fibrotic MDS, metastatic
   disease) is a different question from an empty one.

   COLLAPSED TO A BOOLEAN with `=== true`, which is dxExcludeSubthresholdClone's
   trick and is load-bearing for the same reason: a reticulin stain is not
   performed on most of these marrows, so a three-valued clause would push every
   candidate in this family to `incomplete` awaiting a stain nobody ordered. */
const dxBmfExcludeFibrosis = ['reticulin fibrosis of MF-2 or MF-3 has been demonstrated',
    function (f) { return dxBandAtLeast(f.fibrosis.grade, 2) === true; }];

/* A DEMONSTRATED CLONAL LESION, for the three SINGLE-LINEAGE rules — and
   collapsed to a boolean where aplastic anemia's is not. The asymmetry is
   deliberate and is about what the study would settle.

   For aplastic anemia the karyotype is half the diagnosis: hypoplastic MDS is
   the thing it has to be separated from, and a case with cytogenetics
   outstanding genuinely IS unresolved, so that rule keeps the three-valued
   dxExcludeDefinedNeoplasm and sits at `pending` with the study named. An
   isolated erythroid aplasia is not waiting on the same question — a normal
   karyotype would not make it any more a pure red cell aplasia — so here only a
   DEMONSTRATED lesion may act, and silence stays silence. Without the collapse
   all three would read as awaiting studies nobody ordered, which is
   dxExcludeSubthresholdClone's argument applied one file over. */
const dxBmfExcludeClonal = ['a genetic abnormality defining a myeloid neoplasm has been ' +
    'demonstrated', function (f) {
        return dxAnyOf([f.genetics.amlDefining.present, f.genetics.npm1, f.genetics.del5q,
            f.genetics.tp53MultiHit, f.drivers.bcrAbl]) === true;
    }];

/* A named somatic mutation, three-valued: present by name is true whatever the
   study status; absent is false only once the panel has resulted. */
function dxBmfGene(f, pattern) {
    const genes = f.genetics.somaticGenes || [];
    if (genes.some(function (g) { return pattern.test(g); })) return true;
    return f.genetics.ngsStatus === 'resulted' ? false : null;
}

/* Every rule in this family ends here. These are diagnoses of exclusion in the
   strict sense — the marrow shows an absence, and what caused the absence is a
   clinical question — so no comment may close without saying so. */
const DX_BMF_CORRELATE = 'Correlation with the clinical history, including drugs, toxins and ' +
    'infection, is recommended.';


/* THE DIAGNOSTIC COUNTS, which are NOT the MDS cytopenia thresholds the gate
   uses. BSH 2024: "To diagnose AA, there must be at least two of" hemoglobin
   < 10 g/dL, platelets < 50 ×10⁹/L, neutrophils < 1.5 ×10⁹/L. Counted the way
   dxBmfCytopenias counts: a case that could still reach two is null. */
function dxAaDiagnosticCounts(f) {
    const limbs = [
        dxBelow(f.counts.hgb, 10),
        dxBelow(f.counts.plt, 50),
        dxBelow(f.counts.anc, 1.5)
    ];
    const yes = limbs.filter(function (v) { return v === true; }).length;
    const unknown = limbs.filter(function (v) { return v === null; }).length;
    if (yes >= 2) return true;
    if (yes + unknown < 2) return false;
    return null;
}

/* CAMITTA'S SEVERITY CRITERIA, as modified, and the limbs this app cannot read.

       Severe:       marrow cellularity < 25% (or 25-50% with < 30% residual
                     hematopoietic cells), with at least TWO of
                       neutrophils   < 0.5 ×10⁹/L
                       platelets     < 20 ×10⁹/L
                       reticulocytes < 60 ×10⁹/L (automated count)
       Very severe:  the same, with neutrophils < 0.2 ×10⁹/L
       Non-severe:   everything else.

   The reticulocyte limb was written here as "< 20 ×10⁹/L (or < 1% corrected)",
   Camitta's original manual-count figures. BSH 2024 and DeZern 2021 both give
   the automated < 60, and say why: an automated count reads higher than the
   manual counts the 1975 criteria were set on.

   THE RETICULOCYTE LIMB IS UNRECORDED, so it is carried as a permanent `null`
   and the count is done the way dxBmfCytopenias does it — which turns out to
   answer three different cases correctly where a "how many can I see" test
   answered one:

       ANC 0.3, platelets 12   two met, so two of three whatever the third is
                               -> SEVERE, and the reticulocyte adds nothing
       ANC 0.3, platelets 30   one met and one unknown limb left
                               -> UNKNOWN, and the reticulocyte would decide it
       ANC 0.7, platelets 30   neither met, and one limb cannot make two
                               -> NOT SEVERE, definitively, with no third count

   The first version of this returned "not assigned" for all three, so a marrow
   whose counts settled the question printed a note asking for a test that could
   not have changed the answer.

   THE CELLULARITY LIMB IS PART OF THE CRITERION and is ANDed in — severity is
   "cellularity < 25% plus two of three", not two of three alone. Where no
   percentage was typed, a MARKEDLY hypocellular chip answers it: that is the
   pathologist's own statement of the same fact, and reading the chip in place
   of a number nobody entered is what cellularity.hypoForAge already does one
   file over. A mildly hypocellular chip does not answer it and leaves it null.

   THE 25-50% ROUTE IS NULL, NOT FALSE. It qualifies when fewer than 30% of the
   residual cells are hematopoietic, and this app records no residual fraction;
   so a 35% marrow is genuinely unanswered, where it used to read as definitely
   not severe. dxMarkedlyHypocellular stays the plain < 25% test, because the
   registry uses it for a different question (does the marrow explain the
   cytopenia) where the residual-cell route does not apply. */
function dxBmfSeverityCellularity(f) {
    const ends = f.cellularity.ends;
    if (ends !== null) return ends[1] < 25 ? true : (ends[0] > 50 ? false : null);
    return dxMarkedlyHypocellular(f);
}

function dxMarkedlyHypocellular(f) {
    const entered = dxCellBelow(f, 25);
    if (entered !== null) return entered;
    return f.cellularity.quality === 'hypocellular' && f.cellularity.severity === 'markedly'
        ? true : null;
}

function dxBmfSeverity(f) {
    const anc = f.counts.anc;
    const plt = f.counts.plt;
    const limbs = [
        anc === null ? null : anc < 0.5,
        plt === null ? null : plt < 20,
        null                                 // the reticulocyte count: never recorded
    ];
    const yes = limbs.filter(function (v) { return v === true; }).length;
    const unknown = limbs.filter(function (v) { return v === null; }).length;
    const twoOfThree = yes >= 2 ? true : (yes + unknown < 2 ? false : null);

    const hypo = dxBmfSeverityCellularity(f);

    const met = [];
    if (limbs[0] === true) met.push(`neutrophils ${anc} ×10⁹/L`);
    if (limbs[1] === true) met.push(`platelets ${plt} ×10⁹/L`);

    const state = dxAllOf([twoOfThree, hypo]);
    return {
        state: state,
        grade: state !== true ? null : (anc !== null && anc < 0.2 ? 'very severe' : 'severe'),
        met: met,
        /* The one case where naming the missing test is worth a sentence: a
           single limb met, so the reticulocyte count is the deciding one. */
        reticWouldDecide: twoOfThree === null && yes >= 1,
        /* The counts reach severe and only the 25-50% cellularity route is
           open — the residual hematopoietic fraction decides it. */
        residualWouldDecide: twoOfThree === true && hypo === null && f.cellularity.ends !== null
    };
}

/* THE NEGATIVES, AND ONLY THE ESTABLISHED ONES — dxBlandMarrowText's rule
   (MarrowDxCh.js), which this family needs more than any other in the table.
   Every entity here is diagnosed by what is NOT in the marrow, so a comment
   that recited absences nobody had looked for would be the diagnosis itself
   fabricated. Each of the four rules first stated its preserved lineages
   outright, from the rule's own criteria; each now prints only what the case
   answered, and drops the clause otherwise.

   `names` is which lineages this rule wants to say are preserved — never all
   three, since the one the entity is about is the one that is gone. */
const DX_BMF_LINEAGE_NOUN = {
    erythroid: 'erythroid precursors',
    granulocytic: 'granulocytic maturation',
    megakaryocytic: 'megakaryocytes'
};

function dxBmfNegativeText(f, names) {
    const preserved = (names || []).filter(function (name) {
        return dxNot(name === 'megakaryocytic'
            ? f.lineages.megakaryocytic.decreased
            : f.lineages[name].reduced) === true;
    }).map(function (name) { return DX_BMF_LINEAGE_NOUN[name]; });

    const clauses = [];
    if (preserved.length) {
        // "Granulocytic maturation" is the one singular noun of the three.
        const one = preserved.length === 1 && preserved[0] === DX_BMF_LINEAGE_NOUN.granulocytic;
        clauses.push(`${addCommas(preserved)} ${one ? 'is' : 'are'} preserved`);
    }
    if (dxAnyOf([f.dysplasia.myeloid.atLeast10, f.dysplasia.megakaryocytic.atLeast10]) === false) {
        clauses.push('there is no granulocytic or megakaryocytic dysplasia');
    }
    if (dxGate.lowBlastsBoth[1](f) === true) clauses.push('blasts are not increased');
    if (dxBandAtLeast(f.fibrosis.grade, 2) === false) clauses.push('reticulin is not increased');

    if (!clauses.length) return '';
    const joined = addCommas(clauses);
    return joined.charAt(0).toUpperCase() + joined.slice(1) + '.';
}

/* "No morphologic evidence of a myeloid neoplasm" is a conclusion and may only
   be drawn once the two findings it rests on have actually been made. */
function dxBmfNoNeoplasmText(f) {
    const bland = dxAnyOf([f.dysplasia.myeloid.atLeast10,
        f.dysplasia.megakaryocytic.atLeast10]) === false && dxGate.lowBlastsBoth[1](f) === true;
    return bland ? 'There is no morphologic evidence of a myeloid neoplasm.' : '';
}

/* The cytopenias this case actually has, named. dxCytopeniasNamed (MarrowDxCh.js)
   does the same job for the boundary comments and is reused rather than
   reimplemented; this wrapper exists only to put a count with it, because
   "pancytopenia" is a word the reader expects when all three are present and
   "anemia, neutropenia and thrombocytopenia" is the sentence when they are not. */
function dxBmfCytopeniaPhrase(f) {
    const named = dxCytopeniasNamed(f);
    if (!named.length) return '';
    return named.length === 3 ? 'pancytopenia' : addCommas(named);
}


dxRules.push(
    /* ---- Aplastic anemia ------------------------------------------------- */
    {
        id: 'aplasticAnemia',
        family: 'bmf',
        who: 'Aplastic anemia',
        icc: null,
        /* 2-3 PER MILLION PER YEAR against MDS's 42, so about a sixteenth as common
           and -5 on DX_PRIOR_BAND. It was -1, on the argument that among the
           hypocellular pancytopenic marrows this rule competes for it is one of only
           three or four answers. That is true and it is not the prior's to say: the
           hypocellularity and the counts say it, below, and saying it twice let two
           mild cytopenias in a slightly hypocellular marrow be aplastic anemia. */
        prior: -5,
        priorReason: 'aplastic anemia incidence is 2-3 per million person-years',
        requires: [
            /* ALWAYS ANSWERED, which is what qualifies it as a gate: a core is
               reported with a cellularity or it is not reported. The chip
               answers it where no percentage was typed — see
               cellularity.hypoForAge in MarrowFindings.js. Below 25% is the severity
               criteria's own cutoff and meets it at any age. */
            ['a hypocellular marrow for age', function (f) {
                return dxMarkedlyHypocellular(f) === true ? true : dxHypocellular(f);
            }],
            /* TWO, NOT THREE. Pancytopenia is the classic presentation and is
               scored below, but the diagnosis does not require the third
               lineage to have fallen yet, and a two-lineage case is exactly the
               one a reader needs the candidate named on. */
            ['at least two cytopenias', function (f) { return dxBmfCytopenias(f, 2); }],
            dxGate.lowBlastsBoth
        ],
        excludes: [
            /* MEGAKARYOCYTIC DYSPLASIA ONLY, and it was granulocytic or
               megakaryocytic (dxBmfExcludeDysplasia, which the three
               single-lineage rules still use). Bono 2019 — 136 AA and 278 hMDS
               read blind by two hematopathologists — found "erythroid dysplasia,
               as well as mild to moderate myeloid dysplasia" in a hypocellular
               marrow "a frequent finding yet compatible with a diagnosis of AA";
               dysmegakaryopoiesis and SEVERE dysgranulopoiesis were the specific
               ones. This app does not record the severity of dysgranulopoiesis,
               so granulocytic dysplasia moves to `expects` below: it argues hard
               and leaves hypoplastic MDS to lead, without deleting the candidate
               on a finding the literature says it can show. */
            ['megakaryocytic dysplasia is present, which is specific for MDS', function (f) {
                return f.dysplasia.megakaryocytic.atLeast10;
            }],
            dxBmfExcludeFibrosis,
            /* A DEMONSTRATED CLONAL LESION ENDS THIS DIAGNOSIS, and unlike the
               fibrosis clause this one is deliberately left three-valued. The
               aplastic anemia / hypoplastic MDS distinction genuinely turns on
               the karyotype, so a case with cytogenetics outstanding SHOULD sit
               at `pending` with the study named — that is the true state of it,
               and the comment says so rather than asserting a diagnosis the
               study could overturn. */
            dxExcludeDefinedNeoplasm
        ],
        expects: [
            /* All three lineages, which is what the entity is: a marrow that
               has stopped rather than one lineage that has. Against is small
               because two-lineage disease is common enough to be the gate. */
            ['pancytopenia', 2, -1, function (f) { return dxBmfCytopenias(f, 3); }],
            /* THE DIAGNOSTIC COUNTS (dxAaDiagnosticCounts; BSH 2024). Soft rather
               than a gate: the gate's "two cytopenias" is at the MDS thresholds,
               and an early case can sit between the two. Small `for` — the
               hypoplastic MDS it competes with often reaches these counts too —
               and a large `against`, because two mild cytopenias with a
               hypocellular marrow is not what the definition describes. */
            ['at least two of hemoglobin <10 g/dL, platelets <50 ×10⁹/L, neutrophils <1.5 ×10⁹/L',
                1, -3, dxAaDiagnosticCounts],
            /* See the exclusion above. An absence, so `for` 0. */
            ['no granulocytic dysplasia', 0, -3, function (f) {
                return dxNot(f.dysplasia.myeloid.atLeast10);
            }]
        ],
        supports: [
            /* Camitta's cellularity limb, which is a tighter number than the
               gate's "hypocellular for age" and is therefore worth a point of
               its own. */
            ['marrow cellularity below 25%', 2, function (f) { return dxCellBelow(f, 25); }],
            /* AND ITS UPPER END. The severity criteria stop at 25-50% with few residual
               hematopoietic cells, so above 50% a marrow is outside every version of them,
               while the gate's "hypocellular for age" still admits it in a young adult: at 30
               years, aplastic anemia led marrows up to 60% cellular. */
            ['marrow cellularity above 50%', -3, function (f) {
                const ends = f.cellularity.ends;
                return ends === null ? null
                    : (ends[0] > 50 ? true : (ends[1] <= 50 ? false : null));
            }],
            /* CAMITTA'S COUNT LIMBS AS EVIDENCE, not only as a grade. A neutrophil
               count below 0.5 or platelets below 20 is what severe aplastic anemia
               is defined on, and it is far outside what the idiopathic and clonal
               cytopenias this rule competes with usually show — THAT comparison is
               clinical judgement rather than a published frequency, which is why
               this is +2 and not the +4 of a defining criterion. Without it a
               35%-cellular marrow at 66 with neutrophils of 0.3 ranked ICUS and
               CCUS above aplastic anemia on their per-cytopenia weights. */
            ['neutrophils <0.5 or platelets <20 ×10⁹/L (the severe-disease counts)', 2, function (f) {
                return dxAnyOf([dxBelow(f.counts.anc, 0.5), dxBelow(f.counts.plt, 20)]);
            }],
            /* THE ONE MORPHOLOGIC FINDING WHO-HAEM5 NAMES FOR THIS ENTITY, and
               it names it in exactly the comparison that matters: "The main
               differential diagnosis is with aplastic anaemia, which typically
               shows a marked decrease in megakaryocytes and haemoglobin
               F–containing erythroblasts" (hMDS chapter, Differential
               diagnosis). Typical in the entity and discriminating against the
               competitor it is quoted from, which is what a +3 is for. The
               haemoglobin F erythroblasts have no stain entry and no finding;
               they are not scored and not claimed. */
            ['megakaryocytes markedly reduced', 3, function (f) {
                return f.lineages.megakaryocytic.markedlyDecreased;
            }],
            /* +3, a major finding of the entity and not a supportive one: it is what an empty
               marrow looks like on a smear, and until there is a core it is the only sign of
               it. At +2 a severe pancytopenia in a young adult with two thirds lymphocytes on
               the aspirate tied with "no neoplasm". */
            ['erythroid and granulocytic precursors both reduced', 3, function (f) {
                return dxAllOf([f.lineages.erythroid.reduced, f.lineages.granulocytic.reduced]);
            }],
            /* "Patients [with hMDS] are usually younger than those with other MDS
               types but OLDER than those with aplastic anaemia" — a direction and
               no number, so the threshold is this file's and is said to be. 40 is
               chosen as the age below which an MDS of any type is uncommon, and
               it is deliberately the same number the inherited-syndrome caution
               fires at rather than a second, differently-derived age. Compare
               mdsH's own 'younger than the usual age for MDS' at 60: the two
               rungs are in the order their chapter puts the entities in. */
            ['younger than the usual age for a hypoplastic MDS', 1, function (f) {
                return dxBelow(f.age, 40);
            }],
            /* BSH 2024, Table 4: "Additional features, such as splenomegaly, make
               AA very unlikely." A named exclusion-level statement from the
               guideline, held as a large weight rather than a gate because the
               spleen is examined clinically and the chip is the pathologist's
               record of somebody else's finding. */
            ['palpable splenomegaly, which makes aplastic anemia very unlikely', -3, function (f) {
                return f.clinical.splenomegaly;
            }],
            /* THE hg-SCORE (Bono 2019, Tables 3-4; BSH 2024 Table 5) — the
               findings it scores TOWARD hypoplastic MDS, stated here as the
               matching evidence against aplastic anemia. Blasts of 5% or more
               already fail the gate.

               3-4%, NOT 2-4%, and the source disagrees with itself: Bono's text,
               its specificity analysis and its h-score table all say 3-4%, its
               hg-score table prints 2-4%, and BSH copied the latter. Its own AA
               cohort had blasts of 0-3%, so the 2% rung penalized real aplastic
               anemia. The narrower band is the one the specificity was shown for. */
            ['marrow blasts 3-4% (a hypoplastic MDS finding)', -2, function (f) {
                return dxAllOf([dxAtLeast(f.blasts.marrow, 3), dxBelow(f.blasts.marrow, 5)]);
            }],
            ['ring sideroblasts ≥15% (a hypoplastic MDS finding)', -2, function (f) {
                return dxAtLeast(f.ringSideroblasts.pct, 15);
            }],
            ['ring sideroblasts 5-14% (a hypoplastic MDS finding)', -1, function (f) {
                return dxAllOf([dxAtLeast(f.ringSideroblasts.pct, 5), dxBelow(f.ringSideroblasts.pct, 15)]);
            }],
            /* LESIONS THAT OCCUR IN AA AND MUST NOT TILT THE PAIR. hypoplastic MDS
               scores +1 for trisomy 8 and the registry pays the MDS family +2
               for BCOR (an ICC myelodysplasia-related gene). Both guidelines say
               these are seen in aplastic anemia: del(13q), trisomy 8 and 6p LOH
               "are not considered adverse or indicative of MDS (in the absence
               of dysplasia)" (DeZern 2021), and BCOR/BCORL1 mutations have no
               discriminating power between the two (≈5% of MDS, 4-10% of AA).
               PIGA is the PNH lesion, which favors AA outright. Matched weights,
               so the finding stops deciding a comparison it does not decide.

               TRISOMY 8 ONLY. del(13q) was in this clause and came out when Bono
               2019 was read: its hg-score gives 2 points to a cytogenetic
               abnormality presumptive of MDS by WHO criteria, and −13/del(13q) is
               on that list — while BSH and DeZern say del(13q) occurs in AA. With
               the sources in conflict it is scored by neither side here. */
            ['trisomy 8, which occurs in aplastic anemia', 1, function (f) {
                return dxAbn(f, 'trisomy8');
            }],
            /* SPLIT IN TWO BY WHAT EACH IS FOR (Young, NEJM 2018, read after the
               first pass). PIGA and BCORL1 are recurrent in AA and are paid by
               nothing on the MDS side, so they favor AA outright. BCOR and ASXL1
               are ICC myelodysplasia-related genes, so hypoplastic MDS is paid +2
               for them by the registry — and Young: "The finding of a DNMT3A- or
               ASXL1-mutated clone does not alter the diagnosis of aplastic
               anemia." That clause is a match and nothing more; DNMT3A is left
               out of it because nothing pays hypoplastic MDS for DNMT3A. */
            ['PIGA or BCORL1 mutation, recurrent in aplastic anemia', 2, function (f) {
                return dxBmfGene(f, /^(PIGA|BCORL1)$/i);
            }],
            ['BCOR or ASXL1 mutation, which does not alter the diagnosis of aplastic anemia', 2,
                function (f) { return dxBmfGene(f, /^(BCOR|ASXL1)$/i); }],
            /* "Spliceosome gene mutations and multiple mutated genes are
               characteristic of MDS but not of aplastic anemia" (Young 2018).
               Against, not excluding: the same review adds that hypoplastic MDS
               itself shares aplastic anemia's genomic pattern. */
            ['a spliceosome gene mutation (characteristic of MDS)', -2, function (f) {
                return dxAnyOf([f.genetics.sf3b1, f.genetics.otherSpliceosome.present]);
            }],
            ['two or more mutated genes (characteristic of MDS)', -2, function (f) {
                const genes = f.genetics.somaticGenes || [];
                if (genes.length >= 2) return true;
                return f.genetics.ngsStatus === 'resulted' ? false : null;
            }],
            /* Clonal evolution to MDS/AML "usually characterized by aneuploidy,
               especially loss of all or a portion of chromosome 7" (Young 2018).
               Not an exclusion: BSH 2024 notes monosomy 7 "can also be seen in AA"
               in adults. */
            ['−7 or del(7q) (the usual lesion of clonal evolution to MDS)', -2, function (f) {
                return f.genetics.minus7;
            }]
        ],
        comment: function (f, ctx) {
            const parts = [];
            const severity = dxBmfSeverity(f);
            const cytopenias = dxBmfCytopeniaPhrase(f);

            if (ctx.mode === 'addendum') {
                parts.push(DX_ADDENDUM_LEAD);
            } else if (f.cellularity.hypoForAge === true || f.cellularity.ends === null) {
                parts.push('The marrow is hypocellular for age' +
                    (f.cellularity.pct !== null ? ` (${dxPct(f.cellularity.pct)}%)` : '') + '.');
            } else {
                /* Through on a cutoff, with the core description calling it normal for age. */
                const ends = f.cellularity.ends;
                parts.push(`The marrow is ${ends[0] === ends[1] ? ends[0] : ends.join('-')}% cellular.`);
            }

            if (cytopenias) {
                parts.push(`The blood shows ${cytopenias}.`);
            }

            /* No lineage is named as preserved here: in this entity all three
               are down, which is what separates it from the other three rules. */
            parts.push(dxBmfNegativeText(f, []));
            parts.push(dxBmfNoNeoplasmText(f));

            /* The boundary family's register, and for its reason: this is not a
               classification and not a morphologic diagnosis — it is what the
               findings are, once somebody else has excluded the causes. The
               conditional clause is doing real work and is not hedging. */
            parts.push('With other causes of marrow hypoplasia excluded, the findings are ' +
                'consistent with aplastic anemia.');

            if (severity.state === true) {
                parts.push(`The counts (${addCommas(severity.met)}) meet the criteria for ` +
                    `${severity.grade} aplastic anemia.`);
            } else if (severity.state === false) {
                parts.push('The counts do not meet the criteria for severe aplastic anemia.');
            }
            parts.push(DX_BMF_CORRELATE);
            return parts.filter(Boolean).join(' ');
        },
        /* FOUR THINGS THIS APP CANNOT SEE AND ONE IT CAN, and every one of them
           changes what happens to the patient. Stated rather than guessed at,
           which is this repo's rule wherever a criterion is out of reach. */
        caution: function (f) {
            const notes = [];

            /* THE MISSING TEST, NAMED ONLY WHERE IT WOULD CHANGE SOMETHING: the
               comment has already assigned a severity or said the counts do not
               reach one; this fires on the middle case alone. */
            /* WHICH limb is open decides the sentence. The generic one used to fire
               whenever the grade was null, so a 35% marrow with neutrophils of 0.3
               was told it needed the neutrophil count. */
            const severity = dxBmfSeverity(f);
            if (severity.state === null) {
                if (severity.residualWouldDecide) {
                    notes.push('Severity grading requires the proportion of residual hematopoietic cells.');
                } else if (severity.reticWouldDecide) {
                    notes.push('Severity grading requires the reticulocyte count.');
                } else if (f.counts.anc === null || f.counts.plt === null) {
                    notes.push('Severity grading requires the neutrophil, platelet and reticulocyte counts.');
                }
            }

            /* PNH: the flow cytometric clone is not recorded by this app, so this
               can only ever be a recommendation. */
            notes.push('Flow cytometry for a PNH clone is recommended.');

            /* "40 years and younger" (DeZern 2021), where an inherited cause is
               found in 5-15% of adults and over 25% of children; it was `< 40`. */
            if (f.age !== null && f.age <= 40) {
                notes.push('An inherited marrow failure syndrome should be excluded, including ' +
                    'chromosome breakage and telomere length testing.');
            }
            return notes.join(' ');
        },
        /* The pathologist's half: the competitor and how it is separated, the
           adequacy question, and what the app does not know. */
        check: function (f) {
            const notes = ['Hypoplastic MDS is separated by dysmegakaryopoiesis, severe ' +
                'dysgranulopoiesis and cytogenetics; dyserythropoiesis and mild to moderate ' +
                'dysgranulopoiesis occur in aplastic anemia. An hg-score of 2 or more favors MDS. FISH ' +
                'for MDS abnormalities helps if the karyotype fails.'];
            if (f.dysplasia.myeloid.atLeast10 === true) {
                notes.push('Granulocytic dysplasia is recorded: if severe, hypoplastic MDS is favored.');
            }
            if (f.cellularity.severity === 'markedly') {
                notes.push('At this cellularity the two may be indistinguishable, and the aspirate ' +
                    'may be too sparse to assess dysplasia.');
            }
            if (f.age === null) {
                notes.push('No age is recorded: exclude an inherited marrow failure syndrome in a ' +
                    'patient 40 or younger.');
            }
            if (dxBmfSeverity(f).residualWouldDecide) {
                notes.push('At 25-50% cellularity, severe disease requires fewer than 30% residual ' +
                    'hematopoietic cells.');
            }
            notes.push('Monocytopenia should prompt exclusion of hairy cell leukemia and GATA2 deficiency.');
            notes.push('Confirm the core is adequate (at least 1.5 cm); a short, crushed or subcortical ' +
                'core underestimates cellularity.');
            return notes.join(' ');
        }
    },

    /* ---- Pure red cell aplasia -------------------------------------------- */
    {
        id: 'prca',
        family: 'bmf',
        who: 'Pure red cell aplasia',
        icc: null,
        // 1.06 per million person-years (Nakazawa, Blood Adv 2022;6:6282).
        prior: -6,
        priorReason: 'pure red cell aplasia incidence is about 1 per million person-years',
        requires: [
            /* ALWAYS ANSWERED (a CBC), and the subject of the entity. */
            ['anemia', function (f) { return f.cytopenia.anemia; }],
            /* THE ENTITY ITSELF, and it read `absent` (below 1%) when the label
               always said "or markedly reduced". So a marrow with a very high M:E
               and a few erythroblasts on the count - which Means 2016 expects ("a
               few proerythroblasts and/or basophilic erythroblasts … not
               exceeding 5%") - was EXCLUDED, on the finding that should have made
               it likelier (the author's report). `markedlyReduced` is below 5%,
               or under half the row's floor with an M:E of 10:1 or more, or the
               markedly-decreased chip - see findingLineages. Still a gate: an
               erythroid line that is merely reduced is not this diagnosis. */
            ['erythroid precursors absent or markedly reduced', function (f) {
                return f.lineages.erythroid.markedlyReduced;
            }],
            dxGate.lowBlastsBoth
        ],
        excludes: [
            dxBmfExcludeDysplasia,
            dxBmfExcludeFibrosis,
            dxBmfExcludeClonal
        ],
        expects: [
            /* PURE, BUT NOT A GATE. This was an exclusion — "another cytopenia is
               present" — and it deleted the second commonest cause outright: T-LGL
               leukemia, 22% of the Cleveland Clinic series (Balasubramanian 2018),
               which brings its own neutropenia. A neutropenic erythroid aplasia is
               the T-LGL presentation, not a reason to drop the candidate; it
               argues, and the caution names the cause. Thrombocytopenia argues
               the same way, towards an evolving aplastic anemia ("aPRCA may also
               be a forerunner of acquired aplastic anemia"). */
            ['no other cytopenia', 0, -1, function (f) {
                return dxNot(dxAnyOf([f.cytopenia.neutropenia, f.cytopenia.thrombocytopenia]));
            }],
            /* THE OTHER HALF OF "PURE", asked of the marrow rather than of the
               blood. A large `against`: an aplasia that has taken the
               granulocytic or megakaryocytic line with it is not this entity,
               and the marrow says so before the counts do.

               `for` 0 HERE AND ON BOTH SIBLINGS, and all three were +2: "preserved"
               is the absence of a reduction, true of nearly every marrow in the
               table, so it paid a rare aplasia two points on every normal marrow
               and kept it on screen. The kernel's absence rule; the whole weight
               is the `against`. */
            ['granulocytic and megakaryocytic lines preserved', 0, -3, function (f) {
                return dxNot(dxAnyOf([f.lineages.granulocytic.reduced,
                    f.lineages.megakaryocytic.decreased]));
            }],
            /* Normocytic normochromic is the described anemia. Macrocytosis is
               not an exclusion — it points at MDS and at the deficiency mimics,
               which is what the small negative says.

               `for` 0, AND IT WAS +1 UNDER A LABEL ITS PREDICATE DID NOT TEST: "a
               normocytic anemia" read only the MCV chip, so every normocytic
               patient paid this rule a point, anemic or not. Normocytosis is the
               default state of a red cell count; only its absence informs. */
            ['normocytic red cells', 0, -1, function (f) {
                return dxNot(dxAnyOf([f.counts.macrocytic, f.counts.microcytic]));
            }]
        ],
        supports: [
            /* THE DEFINING FINDING, SCORED THOUGH IT ALSO GATES — the same
               correction the megakaryocytic rule below needed, and this rule was
               the harder version of it. It carried two clauses that both needed a
               COUNTED differential ("erythroid precursors below 1%" and "a
               markedly elevated M:E ratio"), so on the ordinary path — chips, no
               500-cell count — the entity's whole finding scored zero and MDS-LB
               outranked it on an unassessed marrow. Clicking "markedly decreased
               erythroids" moved nothing.

               ONE CLAUSE, NOT THREE. The two it replaces were the same
               observation arriving by two arithmetic routes: an erythroid share
               below 1% IS a markedly raised M:E, so a counted case was paid
               twice for one finding — the "same finding scored twice in one rule"
               deviation that dxMergeEvidence cannot catch, because it dedupes
               local against registry and not local against local. `absent` reads
               the count where there is one and the chip where there is not, which
               is what the clause was trying to say all along. The ratio is still
               printed in the comment, where it informs without scoring. */
            /* Three rungs of one observation; see dxErythroidLoss. */
            ['erythroid precursors absent or markedly reduced, with the other lines preserved', 8, function (f) {
                const loss = dxErythroidLoss(f);
                return loss === null ? null : loss === 3;
            }],
            ['erythroid precursors markedly reduced', 7, function (f) {
                const loss = dxErythroidLoss(f);
                return loss === null ? null : loss === 2;
            }],
            ['erythroid precursors below 5%, in a marrow crowded by other cells', 4, function (f) {
                const loss = dxErythroidLoss(f);
                return loss === null ? null : loss === 1;
            }],
            ['a normocellular marrow', 1, function (f) {
                return f.cellularity.quality === 'normocellular' ? true : null;
            }],
            /* T-LGL leukemia is 22% of acquired PRCA (Balasubramanian 2018), and
               an increased marrow lymphocyte population is how it shows on the
               slide. Commoner here than in the idiopathic and clonal cytopenias
               this rule is ranked against, hence a point; not more, because a
               lymphocyte-rich emptied marrow is also what aplastic anemia looks
               like, which the other-cytopenia clause already separates. */
            ['increased marrow lymphocytes (T-LGL leukemia in 22% of PRCA)', 1, function (f) {
                return f.lineages.lymphocytes.increased;
            }],
            /* Means 2016: "If present, ring sideroblasts favor a myelodysplastic
               syndrome, as would marked hypercellularity" — primary PRCA has
               normal cellularity and normal myeloid and megakaryocytic maturation.
               The erythroid paucity makes rings hard to find, so any recorded
               ring sideroblasts count; a hypercellular marrow argues less than a
               MARKED one, which the chip's severity says. A leukocytosis is the same
               objection from the blood: the marrow is not otherwise normal, and
               granulocytes raise the M:E ratio by themselves.

               Erythroid dysplasia is in the same clause because rings are a form of it, and
               is a clause at all because the exclusion above reads the other two lines. */
            ['ring sideroblasts or erythroid dysplasia, which favor MDS', -2, function (f) {
                if (f.ringSideroblasts.state === 'present' || f.dysplasia.erythroid.atLeast10 === true) return true;
                if (dxAtLeast(f.ringSideroblasts.pct, 5) === true) return true;
                return f.ringSideroblasts.state === 'absent' ? false : null;
            }],
            ['marked hypercellularity, which favors MDS', -2, function (f) {
                return dxAllOf([f.cellularity.hyperForAge, f.cellularity.severity === 'markedly' ? true
                    : (f.cellularity.severity ? false : null), dxAboveUsualRange(f)]);
            }],
            ['leukocytosis, which raises the M:E ratio by itself', -2, function (f) {
                return f.counts.leukocytosis;
            }]
        ],
        comment: function (f, ctx) {
            const parts = [];
            if (ctx.mode === 'addendum') {
                parts.push(DX_ADDENDUM_LEAD);
            }

            parts.push('Erythroid precursors are markedly reduced' +
                (f.lineages.erythroid.pct !== null ? ` (${dxPct(f.lineages.erythroid.pct)}%` +
                    (f.lineages.meRatio !== null ? `; M:E ratio ${f.lineages.meRatio}:1)` : ')')
                    : (f.lineages.meRatio !== null ? ` (M:E ratio ${f.lineages.meRatio}:1)` : '')) +
                '.');
            parts.push(dxBmfNegativeText(f, ['granulocytic', 'megakaryocytic']));
            parts.push('The findings are consistent with pure red cell aplasia, pending ' +
                'correlation with the reticulocyte count.');
            return parts.filter(Boolean).join(' ');
        },
        /* THE CAUSES, WHICH ARE THE WHOLE OF THE WORKUP AND NONE OF WHICH THIS
           APP RECORDS. This caution is longer than most in the table on purpose:
           the diagnosis is a pattern, and a pattern with an unstated cause list
           is a dead end for whoever reads the report. */
        caution: function (f) {
            /* THE CAUSES ARE THE WHOLE OF THE WORKUP, and none is recorded here.
               A marrow lymphocytosis beside an erythroid aplasia is the T-LGL
               presentation, the one cause the app can point at. */
            /* The causes in the order the Cleveland Clinic series found them:
               T-LGL leukemia 22%, thymoma 15%, parvovirus B19 6%, then the B-cell
               dyscrasias and hypogammaglobulinemia, which is what the protein
               studies are for. A neutropenia beside the aplasia, or increased
               marrow lymphocytes, puts T-LGL first by name. */
            const lglFirst = f.lineages.lymphocytes.increased === true || f.cytopenia.neutropenia === true;
            const lgl = 'flow cytometry and TCR gene rearrangement studies for T-cell large granular ' +
                'lymphocytic leukemia';
            const notes = [lglFirst
                ? 'The findings raise T-cell large granular lymphocytic leukemia; flow cytometry and TCR ' +
                  'gene rearrangement studies are recommended, with parvovirus B19 PCR, chest CT for ' +
                  'thymoma, serum protein electrophoresis with immunoglobulin levels, and cytogenetics ' +
                  'to exclude MDS.'
                : `Evaluation for an underlying cause is recommended, including parvovirus B19 PCR, ` +
                  `chest CT for thymoma, ${lgl}, serum protein electrophoresis with immunoglobulin ` +
                  'levels, and cytogenetics to exclude MDS; drugs and autoimmune disease should also ' +
                  'be considered.'];
            /* "Abnormal cytogenetics in the setting of a characteristic marrow for
               PRCA indicates the myelodysplastic variant of PRCA" (Means 2016),
               which is treated as MDS — so it is said in the report, not left on
               the card. */
            if (f.genetics.abnormalities.length) {
                notes.push('The abnormal karyotype indicates the myelodysplastic variant of pure red ' +
                    'cell aplasia.');
            }
            if (f.age !== null && f.age < 5) {
                notes.push('In a young child, Diamond-Blackfan anemia and transient ' +
                    'erythroblastopenia of childhood should be considered.');
            }
            return notes.join(' ');
        },
        check: function () {
            return 'Look for giant pronormoblasts with vacuolated cytoplasm and pseudopodia ' +
                '(suggestive of parvovirus B19, not diagnostic). A few proerythroblasts or basophilic ' +
                'erythroblasts, up to 5%, are compatible. Reticulocytopenia (below 10 ×10⁹/L, or 1%) ' +
                'is required and is not recorded here; question the diagnosis above that. Clonal ' +
                'lymphocytes point to an associated lymphoproliferative disorder.';
        }
    },

    /* ---- Acquired amegakaryocytic thrombocytopenia ------------------------ */
    {
        id: 'amegakaryocytic',
        family: 'bmf',
        who: 'Acquired amegakaryocytic thrombocytopenia',
        icc: null,
        prior: -8,
        priorReason: 'vanishingly rare, known from case reports and small series',
        requires: [
            ['thrombocytopenia', function (f) { return f.cytopenia.thrombocytopenia; }],
            ['megakaryocytes absent or markedly reduced', function (f) {
                return f.lineages.megakaryocytic.absent;
            }],
            dxGate.lowBlastsBoth
        ],
        excludes: [
            ['another cytopenia is present, so the failure is not confined to the ' +
                'megakaryocytic line',
                function (f) { return dxAnyOf([f.cytopenia.anemia, f.cytopenia.neutropenia]); }],
            dxBmfExcludeDysplasia,
            dxBmfExcludeFibrosis,
            dxBmfExcludeClonal
        ],
        expects: [
            ['erythroid and granulocytic lines preserved', 0, -3, function (f) {
                return dxNot(dxAnyOf([f.lineages.erythroid.reduced,
                    f.lineages.granulocytic.reduced]));
            }]
        ],
        supports: [
            /* THE DEFINING FINDING, SCORED THOUGH IT ALSO GATES — and the first
               run of this family is what showed it has to be. Without it the
               rule scored 0 on its own worked example and ranked FIFTH, below
               idiopathic cytopenia of undetermined significance, on a marrow
               whose cytopenia the morphology plainly explains. The kernel's
               rule says why: a gate decides eligibility and a weight decides
               rank among the eligible, and ICUS — the candidate this loses to
               — is not gated on megakaryocytes at all.

               TWO RUNGS, as pure red cell aplasia's. An isolated thrombocytopenia whose
               megakaryocytes are gone from the CORE beside two preserved lines is this
               entity by its definition, and at +4 against a prior of -8 the rule could
               not lead the one marrow it exists for. An aspirate that shows few is weaker
               evidence, since a dilute one always does. */
            ['megakaryocytes markedly reduced on the core with the other lines preserved', 8, function (f) {
                return dxAllOf([f.lineages.megakaryocytic.absent, dxOnlyMegakaryocytesReduced(f)]);
            }],
            ['megakaryocytes markedly reduced', 6, function (f) {
                return dxAllOf([f.lineages.megakaryocytic.absent, dxOnlyMegakaryocytesReduced(f) !== true]);
            }],
            ['a normocellular marrow', 1, function (f) {
                return f.cellularity.quality === 'normocellular' ? true : null;
            }]
        ],
        comment: function (f, ctx) {
            const parts = [];
            if (ctx.mode === 'addendum') {
                parts.push(DX_ADDENDUM_LEAD);
            }
            parts.push('Megakaryocytes are markedly reduced to absent.');
            parts.push(dxBmfNegativeText(f, ['erythroid', 'granulocytic']));
            parts.push('With isolated thrombocytopenia, the findings are consistent with acquired ' +
                'amegakaryocytic thrombocytopenia.');
            return parts.filter(Boolean).join(' ');
        },
        /* THE POINT OF THE ENTITY IS THAT IT IS NOT ITP, and a report that does
           not say so will be read as one anyway — immune thrombocytopenia is
           several orders of magnitude commoner and is the working diagnosis of
           nearly every patient who reaches this marrow. */
        caution: function (f) {
            const notes = ['The absent megakaryocytes argue against immune thrombocytopenia.'];
            notes.push('MDS, drug effect, T-cell large granular lymphocytic leukemia and evolving ' +
                'aplastic anemia should be excluded; cytogenetic and molecular studies are ' +
                'recommended.');
            if (f.age !== null && f.age < 5) {
                notes.push('In an infant, congenital amegakaryocytic thrombocytopenia (MPL) and ' +
                    'thrombocytopenia with absent radii should be considered.');
            }
            return notes.join(' ');
        },
        /* The case literature's own two points: there is no count to grade
           against, and the entity can be the first stage of aplastic anemia
           (Jabbari-Zadeh 2026, with a PNH clone, as in AA). */
        check: function () {
            return 'No megakaryocyte count threshold is established. AAMT can evolve to aplastic ' +
                'anemia; a PNH clone may be present, and follow-up counts are warranted.';
        }
    },

    /* ---- Agranulocytosis --------------------------------------------------- */
    {
        id: 'agranulocytosis',
        family: 'bmf',
        who: 'Agranulocytosis',
        icc: null,
        /* 3.46 per million person-years (Ibanez, Arch Intern Med 2005;165:869), which
           is about a twelfth of MDS; one point further back because the offending drug
           is usually found, and stopped, without a marrow. */
        prior: -5,
        priorReason: 'agranulocytosis incidence is about 3.5 per million person-years, and many ' +
            'cases never need a marrow',
        requires: [
            ['neutropenia', function (f) { return f.cytopenia.neutropenia; }],
            /* THE MARROW HALF, AS TWO ROUTES. The classical description is
               either an absent granulocytic series or one arrested at the
               promyelocyte — the second of which looks like a PRESERVED early
               series with nothing beyond it, so a rule that asked only for
               reduction would miss the commoner picture. Kleene's OR, so the
               arrest limb can rescue the criterion but not fail it on its own.
               The arrest is a MARKED shift to immaturity only — a slight one is
               the ordinary reactive marrow (findingLineages). */
            ['granulocytic precursors markedly reduced, or maturation arrested', function (f) {
                return dxAnyOf([f.lineages.granulocytic.absent,
                    f.lineages.granulocytic.markedlyDecreased,
                    f.lineages.granulocytic.maturationArrest]);
            }],
            dxGate.lowBlastsBoth
        ],
        excludes: [
            ['another cytopenia is present, so the failure is not confined to the ' +
                'granulocytic line',
                function (f) { return dxAnyOf([f.cytopenia.anemia, f.cytopenia.thrombocytopenia]); }],
            dxBmfExcludeDysplasia,
            dxBmfExcludeFibrosis,
            dxBmfExcludeClonal
        ],
        expects: [
            ['erythroid and megakaryocytic lines preserved', 0, -3, function (f) {
                return dxNot(dxAnyOf([f.lineages.erythroid.reduced,
                    f.lineages.megakaryocytic.decreased]));
            }],
            /* The count that makes the word mean what it says, where the cytopenia
               gate above is satisfied at 1.8 — so this is the difference between a
               neutropenia and this entity, and it carries a real weight.

               < 0.5, THE US SOURCE'S BOUND. Curtis (ASH Education Program 2017):
               "severe neutropenia, or agranulocytosis (< 0.5 ×10⁹ neutrophils/L)".
               Andrès 2019 writes ≤ 0.5, and this was briefly ≤ on that reading;
               the template is US-based (CLAUDE.md), so Curtis decides the one
               count on which they differ.

               +5, WAS +3. The same paper puts drugs behind two thirds to three quarters of
               the cases below this count, so among isolated severe neutropenias this is
               the likeliest answer and not a rare one, and at +3 idiopathic cytopenia led
               an arrested marrow with a neutrophil count of 0.1. */
            ['neutrophils <0.5 ×10⁹/L', 5, -4, function (f) {
                return dxBelow(f.counts.anc, 0.5);
            }]
        ],
        supports: [
            /* The same argument as the megakaryocytic rule's, on this rule's own
               defining finding: the marrow half gates, and the candidate it
               competes with on an isolated neutropenia is not gated on anything
               about the granulocytic series. The two routes score the same —
               an arrested series and an absent one are one finding seen at two
               points, and a marrow shows one or the other, never both. */
            ['granulocytic maturation arrested at an early stage', 3, function (f) {
                return f.lineages.granulocytic.maturationArrest;
            }],
            ['granulocytic precursors markedly reduced', 3, function (f) {
                return dxAnyOf([f.lineages.granulocytic.absent,
                    f.lineages.granulocytic.markedlyDecreased]);
            }],
            ['a normocellular marrow', 1, function (f) {
                return f.cellularity.quality === 'normocellular' ? true : null;
            }],
            /* Hypersplenism is one of the three main differentials of an adult
               severe neutropenia named by Andrès 2019, beside sepsis and a
               marrow neoplasm. A palpable spleen points there instead. */
            ['palpable splenomegaly (consider hypersplenism)', -1, function (f) {
                return f.clinical.splenomegaly;
            }]
        ],
        comment: function (f, ctx) {
            const parts = [];
            if (ctx.mode === 'addendum') {
                parts.push(DX_ADDENDUM_LEAD);
            }
            parts.push(f.lineages.granulocytic.maturationArrest === true
                ? 'Granulocytic maturation is arrested, with preserved early forms and few or no ' +
                  'maturing neutrophils.'
                : 'Granulocytic precursors are markedly reduced.');
            parts.push(dxBmfNegativeText(f, ['erythroid', 'megakaryocytic']));
            parts.push('With isolated severe neutropenia, the findings are consistent with ' +
                'agranulocytosis.');
            return parts.filter(Boolean).join(' ');
        },
        /* THE DRUG LIST IS CURTIS'S (US; ASH Education Program 2017), with
           chemotherapy off it: chemotherapy neutropenia is the expected effect of
           a cytotoxic drug, not the idiosyncratic reaction this entity is. Drugs
           cause two-thirds to three-quarters of cases with neutrophils < 0.5.
           Levamisole-adulterated cocaine is the US-specific entry — neutropenia
           in up to 61% of those exposed — and neither the old list nor Andrès's
           European one named it. Metamizole (dipyrone), top of the European
           lists, is not marketed in the US and is left to the reference topic. */
        caution: function (f) {
            const notes = ['Review of the medication history is recommended, particularly ' +
                'antithyroid drugs, clozapine, sulfasalazine, trimethoprim-sulfamethoxazole, beta-lactam ' +
                'antibiotics and vancomycin, and exposure to levamisole-adulterated cocaine.'];
            if (f.lineages.granulocytic.maturationArrest === true) {
                notes.push('If the promyelocytes are atypical or hypergranular, PML::RARA testing ' +
                    'is recommended to exclude acute promyelocytic leukemia.');
            }
            return notes.join(' ');
        },
        /* The marrow as a predictor of recovery (Julia et al, cited by Andrès
           2019) is the pathologist's to know and the clinician's to be told;
           it stays on the card, where the comment rule puts prognosis. */
        check: function (f) {
            const notes = [];
            if (f.lineages.granulocytic.maturationArrest === true) {
                notes.push('With maturation arrest, neutrophil recovery usually follows within 2-7 ' +
                    'days of stopping the drug.');
            } else if (f.lineages.granulocytic.absent === true) {
                notes.push('With absent granulocytic precursors, recovery is unlikely before 14 days.');
            }
            /* Curtis 2017, Table 1, for the causes a marrow reader can still
               act on; onset timing is his too. */
            notes.push('Onset is usually 1-6 months after first exposure, and rapid on re-exposure.');
            notes.push('Also consider sepsis and viral infection, vitamin B12 or copper deficiency, ' +
                'hypersplenism, T-cell large granular lymphocytic leukemia, autoimmune neutropenia, ' +
                'benign ethnic neutropenia and, in an older patient, MDS or acute leukemia.');
            return notes.join(' ');
        }
    }
);
