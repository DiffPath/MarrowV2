/* ============================================================================
   MarrowDxMds.js — the myelodysplastic neoplasms

   Split out of the single MarrowDx.js; see MarrowDxKernel.js for the file
   header, the point ladder and the three-valued contract every rule here
   depends on. Loads first of the family files.
   ========================================================================= */

/* THE PRECEDENCE RULE, and the source states it in as many words: MDS with
   biallelic TP53 inactivation "supersedes MDS-5q and MDS-SF3B1" (Myelodysplastic
   neoplasms: Introduction). Categorical, because that is what "supersedes" means
   — a multi-hit TP53 marrow with an isolated del(5q) is one entity and not a
   choice between two.

   IT REACHES THE WHOLE FAMILY, not only the genetically defined half, and that
   was widened when the entity's own chapter was read: "MDS-biTP53 supersedes
   other MDS types", unqualified, where the Introduction had named only the two.
   The narrower reading was not a wrong inference from the Introduction — it was
   simply all the Introduction said — and it had a consequence worth recording,
   because it was the blast-defined rules it left out. A multi-hit TP53 marrow at
   12% blasts scored 7 points as MDS-IB2 against 6 as MDS-biTP53, so the engine
   ranked the superseded entity FIRST on exactly the case the same chapter calls
   enriched for biallelic TP53. Gates outrank points; this is why.

   THE CONVERSE IS EXPLICITLY NOT TRUE and must not be added: the same paragraph
   says an SF3B1 mutation, or a TP53 mutation that is *not* multi-hit, "does not
   per se override the diagnosis of MDS-5q" however much it may alter the biology
   or the prognosis. So mds5q carries no SF3B1 and no single-hit TP53 exclusion —
   the asymmetry is the rule, not an omission. */
const dxExcludeBiTp53 = ['biallelic (multi-hit) TP53 inactivation supersedes this category',
    function (f) { return f.genetics.tp53MultiHit; }];

/* THE FAMILY'S AGE TIER, on every MDS prior. "< 10% are younger than 50 years of
   age. The incidence of MDS is very low in people aged < 40 years (0.1 cases per
   100 000 person-years)" (docs/who/mds-introduction.md), against 4.2 overall. That
   is forty times rarer; fewer marrows are taken under 40 as well, which gives part
   of it back, so three points and not five. With no age in the paste the overall
   figure stands. */
function dxMdsPrior(base) {
    return function (f) {
        const young = f.age === null ? 0 : (f.age < 40 ? 3 : (f.age < 50 ? 1 : 0));
        return Math.max(DX_PRIOR_BAND[0], base - young);
    };
}

/* ---------------------------------------------------------------------------
   Does the entity that would supersede MDS-LB actually take the case?

   MDS-LB's fifth essential criterion is "not fulfilling diagnostic criteria for
   MDS with defining genetic alterations" — a statement about the CRITERIA, and
   not about the lesion. A del(5q) accompanied by monosomy 7 is expressly not
   MDS-5q; an SF3B1 variant below 5% VAF expressly does not qualify for
   MDS-SF3B1. WHO classifies both as MDS-LB.

   Reading the lesion alone excluded BOTH rules, and an excluded candidate is
   filtered out of the Comments view entirely — so those cases came back with no
   myelodysplastic candidate at all. That is the over-gating failure docs/
   diagnosis.md names, arriving exactly where it was predicted to.

   Each helper therefore mirrors the disqualifiers of the rule it defers to, and
   the finding's own three-valued answer passes through where the lesion is
   absent or unknown — so an outstanding karyotype still leaves MDS-LB
   unconfirmed rather than confirmed. Keep these in step with mds5q's and
   mdsSf3b1's own gates below; they are the same criteria read from the other
   side, which is why they live next to each other rather than inline.
------------------------------------------------------------------------------ */
function dxMds5qTakesCase(f) {
    if (f.genetics.del5q !== true) return f.genetics.del5q;
    if (f.genetics.minus7 === true || f.genetics.complex === true) return false;
    return f.genetics.abnormalities.length <= 2;
}

function dxMdsSf3b1TakesCase(f) {
    if (f.genetics.sf3b1 !== true) return f.genetics.sf3b1;
    if (f.genetics.sf3b1Vaf !== null && f.genetics.sf3b1Vaf < 5) return false;
    if (f.genetics.del5q === true || f.genetics.minus7 === true ||
        f.genetics.complex === true || f.counts.thrombocytosis === true) return false;
    return true;
}

/* ---------------------------------------------------------------------------
   hMDS's cellularity threshold — two-tiered, and the tier is the patient's age

   "Significantly decreased" is given a number by the chapter, and it is two
   numbers: "below 30% of normal cellularity in patients younger than 70 years
   and below 20% in patients aged >= 70 years". The gate used to be a single raw
   cut at 25% whose label claimed an age adjustment it never made.

   READ AS AN ABSOLUTE MARROW CELLULARITY. "Below 30% of normal cellularity" is
   literally ambiguous — 30 percentage points, or 30% of the age-expected value —
   and the absolute reading is both the conventional one and the only one
   #coreCellAbs can answer. Stated here rather than chosen silently.

   f.cellularity.hypoForAge IS NOT THIS CRITERION and must not be substituted for
   it: its band floor bottoms out at 30% for every age over 60, so at 75 it calls
   a 26% marrow hypocellular where this entity does not.

   WITH NO AGE THE ANSWER STRADDLES. f.age comes from a DOB line in the pasted
   CBC (cbcPatientAge), so it is null on every case where nothing was pasted —
   the common path, not an edge case. Outside 20-30 the two tiers agree and the
   answer is given regardless; inside it the answer genuinely depends on the
   question nobody answered, and picking a tier would be inventing the patient's
   age. Same shape as the hemoglobin straddle between the two sex thresholds. */
const DX_HMDS_CELL_UNDER70 = 30;
const DX_HMDS_CELL_70PLUS = 20;
const DX_HMDS_AGE_TIER = 70;

function dxHypoplasticCellularity(f) {
    if (f.age === null) {
        if (dxCellBelow(f, DX_HMDS_CELL_70PLUS) === true) return true;
        return dxCellBelow(f, DX_HMDS_CELL_UNDER70) === false ? false : null;
    }
    return dxCellBelow(f, f.age >= DX_HMDS_AGE_TIER ? DX_HMDS_CELL_70PLUS : DX_HMDS_CELL_UNDER70);
}

/* HYPOCELLULAR FOR AGE, OR BELOW THE CUTOFF ABOVE. The chip is usually the Core tab's own
   "100 minus age", which calls 8% normocellular at 85. It charged this entity on marrows that
   meet its criterion, with MDS-LB already excluded because they do, and refused aplastic
   anemia. */
function dxHypocellular(f) {
    return dxHypoplasticCellularity(f) === true ? true : f.cellularity.hypoForAge;
}

/* Does hypoplastic MDS actually take the case? Same shape and the same reason as
   dxMds5qTakesCase: the criterion names the superseding entity's CRITERIA, and
   the cellularity alone does not answer them — hMDS also requires dysplasia in
   the granulocytic or megakaryocytic lineage specifically. A 15%-cellular marrow
   whose only dysplastic lineage is erythroid is NOT hMDS but IS MDS-LB, and
   excluding it on the cellularity alone would leave it with no myelodysplastic
   candidate at all. Collapsed to a boolean, which is what mdsLB's exclude needs. */
function dxMdsHTakesCase(f) {
    return dxHypoplasticCellularity(f) === true &&
        dxAnyOf([f.dysplasia.myeloid.atLeast10,
            f.dysplasia.megakaryocytic.atLeast10]) === true;
}

/* ---------------------------------------------------------------------------
   The MDS-IB blast criterion — one "and/or" sentence read three times

   ">= 5% and < 20% in the bone marrow AND/OR >= 2% and < 20% in the peripheral
   blood". EITHER specimen carries the criterion alone, and the three subtypes
   differ only in which pair of numbers they read. Written once because a blast
   band that drifts between IB1, IB2 and MDS-F is the spine of the family
   drifting.

   THE BANDS ARE HALF-OPEN, as the box writes them: [min, max). dxBetween is
   inclusive at both ends, and the rules used to spell the bands 5-9 and 10-19
   with it — so a marrow of 9.5%, which findingBlastPct can perfectly well
   produce off a 500-cell differential, was false on IB1 AND false on IB2 and
   came back with no candidate at all. dxAllOf([dxAtLeast, dxBelow]) is the
   half-open form and has no such hole.

   THE 20% CEILING IS READ ACROSS BOTH SPECIMENS, and is folded in here rather
   than bolted on as dxGate.notAML: that gate's marrow limb returns null on an
   uncounted marrow, so a blood-only case would sit at `incomplete` for want of
   an aspirate — the bug dxGate.lowBlastsBoth exists to prevent, arriving from
   the other side. Here the ceiling may only ever FAIL. A specimen at >=20% is
   acute leukemia whatever the other reads; an uncounted one contributes no
   unknown of its own.

   Null while the marrow is uncounted, unless the blood meets it. The blood cannot
   answer no for the marrow (dxBlastAtLeast): a film with no blasts on it used to close
   all three rules before the aspirate was read. A blood differential is often missing, and
   a marrow of 7% answers the criterion by itself. */
function dxMdsIbBand(f, marrowMin, marrowMax, bloodMin, bloodMax) {
    if (dxBlastAtLeast(f, DX_BLAST_AML) === true) return false;
    const marrow = dxAllOf([dxMarrowBlastAtLeast(f, marrowMin),
        dxNot(dxMarrowBlastAtLeast(f, marrowMax))]);
    const blood = dxAllOf([dxAtLeast(f.blasts.blood, bloodMin),
        dxBelow(f.blasts.blood, bloodMax)]);
    return blood === true ? true : marrow;
}

function dxMdsIb1Band(f) { return dxMdsIbBand(f, 5, DX_BLAST_ICC, 2, 5); }
function dxMdsFBand(f) { return dxMdsIbBand(f, 5, DX_BLAST_AML, 2, DX_BLAST_AML); }

/* BLASTS SEEN AND NOT YET COUNTED. An aspirate chip or a CD34 that says "increased", or
   blasts on the film with the marrow unread, is most of what these three entities are, and
   with the band unanswered it paid them nothing. It stops where the band's own +4 starts. */
function dxMdsIbUncounted(label, points, band, also) {
    return [label, points, function (f) {
        if (f.blasts.marrow !== null || band(f) === true || (also && also(f) !== true)) return null;
        return dxAnyOf([dxMarrowBlastAtLeast(f, 5), dxAtLeast(f.blasts.circulating, 1)]);
    }];
}

/* AND A TYPE THAT IS A BLAST COUNT SAYS SO UNTIL THERE IS ONE. "The findings are consistent
   with MDS with increased blasts-2" was printed on a CBC. The blood can put a case in a
   band, and then what is still to be shown is that the marrow is not in the next one. */
function dxMdsIbCondition(band, span, ceiling) {
    return function (f) {
        const blasts = band(f) !== true ? `blasts are ${span}% of marrow cells`
            : (dxMarrowBlastAtLeast(f, ceiling) === false ? ''
                : `blasts are below ${ceiling}% of marrow cells`);
        return [blasts, dxMdsCondition(f)].filter(Boolean).join(' and ');
    };
}

/* Does MDS-IB2 take the case? IB1 and IB2 come out of ONE and/or sentence with
   two pairs of numbers, so a marrow already inside IB2's band can still satisfy
   IB1's blood limb, and a blood count of 6% promotes a 7% marrow to IB2. The
   higher assignment is the diagnosis. Deferring rather than vanishing, on the
   dxMds5qTakesCase precedent: IB2 shares every other gate IB1 has, so it is
   always on the list when this fires.

   AUER RODS MAKE IT IB2 AT ANY COUNT BELOW 20%, and are the second half of its
   definition rather than a refinement of the first: "≥10% and <20% blasts in the
   bone marrow and/or ≥5% and <20% blasts in the peripheral blood; without
   significant reticulin fibrosis **or with the presence of Auer rods**". The table
   of the classification is plainer: "10-19% BM or 5–19% PB or Auer rods" (Khoury,
   Leukemia 2022;36:1703, Table 3). This stopped at 5% of marrow or 2% of blood, so a
   marrow with 3% blasts and Auer rods led with MDS with low blasts. Of nine such
   cases five became AML and three more were fatal within a year (Willis, Am J Clin
   Pathol 2005;124:191).

   THE ROD LIMB CAN ONLY EVER ADD. f.blasts.auerRods is true or null and never
   false (findingAuerRods), so a case that did not name them is scored exactly as
   it was before this clause existed; nothing here can take a subtype away. */
function dxMdsIb2TakesCase(f) {
    const band = dxMdsIbBand(f, DX_BLAST_ICC, DX_BLAST_AML, 5, DX_BLAST_AML);
    if (band === true || f.blasts.auerRods !== true) return band;
    return dxNot(dxBlastAtLeast(f, DX_BLAST_AML));
}

/* The same, for the two low-blast types that then have to give the case up. A bare boolean:
   the rods are true or unrecorded, and an exclusion left unanswered would hold both types
   unconfirmed on every case. */
const dxExcludeMdsAuerRods = ['Auer rods are present (MDS with increased blasts-2)',
    function (f) { return f.blasts.auerRods === true; }];

/* "Without significant reticulin fibrosis" — the clause that separates IB1 and
   IB2 from MDS-F, which is the same blast range with MF-2/MF-3 beside it.
   Collapsed to a boolean on mdsLB's cellularity precedent: it fires only on an
   affirmative MF-2/MF-3, so an unperformed reticulin leaves IB1/IB2 alone rather
   than leaving them unconfirmed. Excluding is safe here in the way over-gating
   usually is not, because MDS-F carries the case — and carries the ICC reading
   with it. Where it cannot, which is Auer rods with fewer blasts than MDS-F
   needs, the case stays here. */
const dxExcludeMdsFibrosis = ['MF-2 / MF-3 fibrosis (MDS with increased blasts and fibrosis)',
    function (f) { return dxBandAtLeast(f.fibrosis.grade, 2) === true && dxMdsFBand(f) !== false; }];

/* hMDS's predisposition genes, as an NGS panel would report them: GATA2, DDX41,
   the telomerase complex, SAMD9/9L and the Fanconi genes. */
function dxMdsHPredisposition(f) {
    return ['GATA2', 'DDX41', 'TERT', 'TERC', 'DKC1', 'RTEL1', 'SRP72',
        'SAMD9', 'SAMD9L', 'FANCL', 'BRCA2', 'PALB2', 'BRIP1']
        .filter(function (g) { return f.genetics.somaticGenes.indexOf(g) !== -1; });
}

/* ---------------------------------------------------------------------------
   The MDS-IB likelihood ladder, shared by all three subtypes

   One copy because the three subtypes come out of one chapter and its published
   frequencies are about MDS-IB as a whole. Only the blast clause and MDS-F's
   fibrosis differ between them, and those stay in the rules.
------------------------------------------------------------------------------ */

/* The box's desirable criterion, and the same clause mdsLB carries — but the
   frequencies here are higher: clonal cytogenetics in 50-70% against MDS-LB's
   "sizeable subset with a normal karyotype", and mutations in 90%. */
/* THE SOMATIC LIMB DOES NOT FIRE ON A MYELODYSPLASIA-RELATED MUTATION ALONE, and
   that carve-out is the same one dxMdsIbHighRiskGenes documents twenty lines
   below — it was simply never applied here.

   An MR mutation is already worth +2 to every mds and aml candidate through
   dxLikelihood.mrMutation. Letting the generic "a clonal abnormality" clause also
   fire on it scored one SF3B1 twice, and it was visible on screen: MDS-IB2 listed
   "a clonal cytogenetic or molecular abnormality +2" directly above
   "myelodysplasia-related mutation (SF3B1) +2" for the same single variant.

   The clause keeps its full reach over CYTOGENETICS and over any non-MR somatic
   variant, which is what it was for. What it may no longer do is re-score a
   finding another clause has already paid for. */
const dxMdsIbClonal = ['a clonal cytogenetic or molecular abnormality', 2, function (f) {
    const cyto = f.genetics.abnormalities.length ? true
        : (f.genetics.karyotypeStatus === 'resulted' ? false : null);
    const somatic = f.genetics.mrICC.present === true &&
        f.genetics.somaticGenes.length === f.genetics.mrICC.genes.length
        ? false                      // the only clone IS the MR mutation, already scored
        : dxSomaticClone(f);         // and one under 2% VAF is not a clone (MarrowDxCh.js)
    return dxAnyOf([somatic, cyto]);
}];

/* "The prevalence of high-risk aberrations such as 7q deletion, monosomy 7, and
   complex karyotype is significantly higher than in MDS with low blasts." A
   frequency that discriminates WITHIN the family, which is the only thing a
   point is for. */
const dxMdsIbHighRiskCyto = ['−7 / del(7q) or a complex karyotype', 2, function (f) {
    return dxAnyOf([f.genetics.minus7, f.genetics.complex]);
}];

/* "An overrepresentation of higher-risk mutations, such as ASXL1, RUNX1, EZH2,
   NRAS, KRAS, and TP53." Three of those six are myelodysplasia-related genes and
   are ALREADY worth +2 to every myeloid candidate through the engine's family
   bonus — scoring them again would double-count a point MDS-LB receives just as
   readily, and a point that does not discriminate within the family is noise in
   the ranking. What is left is the three the MR lists do not carry. */
const dxMdsIbHighRiskGenes = ['NRAS, KRAS or TP53 mutation (over-represented in MDS-IB)', 1,
    function (f) {
        const genes = f.genetics.somaticGenes;
        const hit = ['NRAS', 'KRAS', 'TP53'].some(function (g) { return genes.indexOf(g) !== -1; });
        return hit ? true : (f.genetics.ngsStatus === 'resulted' ? false : null);
    }];

/* "Dysmegakaryopoiesis is almost invariably present."

   A SOFT CRITERION, NOT A SUPPORT, AND THE WORD "invariably" IS WHY. A `supports`
   clause fires only on `true` and contributes nothing on a `false`, so an ASSESSED,
   NON-DYSPLASTIC megakaryocyte line cost the three MDS-IB rules nothing at all —
   on a finding their own chapter says is almost always there. That is precisely
   what `expects` is for, and none of the three rules had an `expects` array.

   The two weights answer their two different questions. `against` is set by how
   universal the finding is in the entity: "almost invariably" is as universal as
   this table gets, so -3. `for` is set by how rare it is in the field, and
   megakaryocytic dysplasia is common to every myelodysplastic rule and to
   prefibrotic PMF, so 1. Same shape MDS-5q's own megakaryocyte criterion already
   uses at [0, -4]. */
const dxMdsIbDysmeg = ['dysplastic megakaryocytes (almost invariably present in MDS-IB)', 1, -3,
    function (f) { return f.dysplasia.megakaryocytic.atLeast10; }];

/* DYSPLASIA RANKS THESE THREE AND NO LONGER GATES THEM. It is essential in WHO-HAEM5
   ("dysplasia involving one or more lineages", docs/who/mds-h-and-mds-ib.md) and is not in
   ICC 2022, whose Table 20 has it "typically" for MDS-EB and MDS/AML: "although dysplasia is
   typically present in these entities, it is not required". As a gate it took a cytopenic
   marrow of 8% blasts with three unremarkable lineages off the list and left prefibrotic
   PMF leading it. Only -2, because dxMdsIbDysmeg has already charged the commonest half. */
const dxMdsSoftDysplasia = dxSoftGate('dysplasia in >=1 lineage', -2, dxGate.dysplasia[1]);

/* SO DOES THE CYTOPENIA, on every type whose other criteria are what was seen down the
   microscope. Both classifications require one, so its absence costs four points and turns
   the comment conditional (dxMdsCondition). What it no longer does is leave a marrow of 12%
   blasts and a normal blood count with nothing better to offer than an NPM1 leukemia nobody
   has tested for. WHO-HAEM5 itself allows the diagnosis with "milder degrees of anaemia if
   definitive morphological and cytogenetic findings are present" (dxWaive). */
const dxMdsSoftCytopenia = dxSoftGate('at least one cytopenia', -4, dxGate.mdsCytopenia[1]);

/* THE TYPES AN SF3B1 OR A TP53 LESION DEFINES KEEP THE GATE UNTIL THE MARROW SHOWS SOMETHING.
   A mutation, a normal count and an unremarkable marrow are clonal hematopoiesis, and the CHIP
   rule has the case. With dysplasia or increased blasts CHIP cannot take it and MDS-LB and
   MDS-IB have deferred to the lesion, so a gate left a dysplastic SF3B1-mutated marrow with a
   normal blood count, or one with two TP53 mutations and 7% blasts, on nobody's list. */
function dxMdsShown(f) { return dxAnyOf([f.dysplasia.any, dxMdsFBand(f)]) === true; }

const dxMdsLesionCytopenia = {
    asked: [function (f) { return dxMdsShown(f) ? dxMdsSoftCytopenia.asked[0](f) : dxGate.mdsCytopenia[0]; },
        function (f) { return (dxMdsShown(f) ? dxMdsSoftCytopenia.asked : dxGate.mdsCytopenia)[1](f); }],
    expected: dxMdsSoftCytopenia.expected
};

function dxMdsCondition(f) {
    return dxGate.mdsCytopenia[1](f) === false ? 'a persistent cytopenia is documented' : '';
}

/* WITHOUT DYSPLASIA ONLY ICC HAS A NAME FOR THE CASE, so only ICC's is printed: `who`
   carries it, tagged, and the ICC line stays empty. */
const DX_MDS_NO_DYSPLASIA = 'WHO-HAEM5 requires dysplasia in at least one lineage. ICC describes it ' +
    'as typical of this category and does not require it.';

function dxMdsNoDysplasia(f) { return f.dysplasia.any === false; }

function dxMdsNoDysplasiaNote(f) {
    return dxMdsNoDysplasia(f)
        ? 'No significant dysplasia is identified, which WHO-HAEM5 requires for this diagnosis.' : '';
}

function dxMdsNames(who, icc) {
    return {
        whoFor: function (f) { return dxMdsNoDysplasia(f) ? dxTag(icc(f), 'ICC 2022') : who; },
        iccFor: function (f) { return dxMdsNoDysplasia(f) ? null : icc(f); }
    };
}

/* WHO-HAEM5'S NAME FOR LOW-BLAST MDS OUTSIDE THE DEFINED TYPES.

   THE BOX'S TWO NAMED SUBTYPES are named here rather than split into two rules: SLD and MLD
   share every gate and differ only in a lineage count, so a split would double four gates, put
   two near-identical cards on screen, and ask the engine to rank a distinction that is
   arithmetic. Same floor-versus-count asymmetry as MDS-LB's supports: MLD is safe on two, SLD
   is a claim only at three. */
function dxWhoMdsLb(f) {
    const wildtype = f.genetics.sf3b1 === false;
    const fifteen = dxAtLeast(f.ringSideroblasts.pct, 15) === true;
    if (f.ringSideroblasts.state === 'present' && (wildtype || fifteen)) {
        return 'MDS with low blasts and ring sideroblasts (MDS-LB-RS)';
    }
    if (dxAtLeast(f.dysplasia.count, 2) === true) {
        return 'MDS with low blasts and multilineage dysplasia (MDS-LB-MLD)';
    }
    if (f.dysplasia.count === 1 && f.dysplasia.assessed === 3) {
        return 'MDS with low blasts and single-lineage dysplasia (MDS-LB-SLD)';
    }
    return 'MDS with low blasts (MDS-LB)';
}

/* THE SAME FOR THE TWO TYPES WHOSE BOX NAMES A LINEAGE: "dysplasia involving megakaryocytes" for
   MDS-5q and "erythroid lineage dysplasia" for MDS-SF3B1. ICC 2022 requires neither ("although
   dysplasia is typically present in these entities, it is not required", Table 20), so with that
   lineage assessed and normal the WHO name was printed on a case it does not fit. WHO-HAEM5 has
   that case as MDS-LB when another lineage is dysplastic, and as CCUS when none is, where the
   CCUS rule carries it. */
function dxMdsLineageNames(lineage, who, icc) {
    const absent = function (f) { return f.dysplasia[lineage].atLeast10 === false; };
    return {
        whoFor: function (f) {
            if (!absent(f)) return who;
            return f.dysplasia.any === true ? dxWhoMdsLb(f) : dxTag(icc(f), 'ICC 2022');
        },
        iccFor: function (f) { return absent(f) && f.dysplasia.any !== true ? null : icc(f); }
    };
}

/* ICC'S OWN LIMITS ON THE SF3B1 TYPE: "SF3B1 (≥ 10% VAF), without multi-hit TP53, or RUNX1"
   (Table 20), where WHO-HAEM5 takes 5% and has no gene that disqualifies. Outside them ICC has the
   case as MDS, NOS. A fraction the laboratory did not report is not a low one. */
function dxIccSf3b1(f) {
    return dxAtLeast(f.genetics.sf3b1Vaf, 10) !== false && f.genetics.somaticGenes.indexOf('RUNX1') === -1;
}

/* ICC's residual type, by the number of dysplastic lineages. A single lineage is a claim only
   once all three have been assessed. */
function dxIccMdsNos(f) {
    if (dxAtLeast(f.dysplasia.count, 2) === true) return 'MDS, NOS with multilineage dysplasia';
    if (f.dysplasia.count === 1 && f.dysplasia.assessed === 3) return 'MDS, NOS with single lineage dysplasia';
    return 'MDS, NOS';
}

/* DOES ICC CALL THIS MDS/AML? Table 20 starts it at 10% blasts in marrow or blood, so MDS-IB2
   reached by 5-9% of blood or by an Auer rod is still its MDS-EB (5-9% of marrow, 2-9% of
   blood). Under 18 "the entity MDS/AML does not apply" and MDS-EB runs to 19%. */
function dxIccMdsAml(f) {
    return dxBlastAtLeast(f, DX_BLAST_ICC) === true && dxBelow(f.age, 18) !== true;
}

/* The same for MDS-IB2, whose sentence is conditional while its band is unanswered ("if
   blasts are 10–19% of marrow cells"): the ICC name printed is the one for that condition. */
function dxMdsIb2IccMdsAml(f) {
    return dxMdsIb2TakesCase(f) === true ? dxIccMdsAml(f) : dxBelow(f.age, 18) !== true;
}

/* "The core biopsy usually shows hypercellular bone marrow" — a likelihood, so a
   point. THERE IS DELIBERATELY NO NEGATIVE AT THE OTHER END: the same chapter
   says "in a minority of cases, the bone marrow is normocellular or
   hypocellular", and a −2 on hypocellularity would push exactly those cases
   toward hypoplastic MDS — which their blast count has already excluded them
   from. A minority is not an argument against. Do not add the mirror. */
const dxMdsIbHypercellular = ['hypercellular marrow for age', 1, function (f) {
    return f.cellularity.hyperForAge;
}];

/* The MDS-IB caution, shared by all three subtypes. */
function dxMdsIbCaution(f) {
    const notes = [dxMdsNoDysplasiaNote(f)];

    /* AUER RODS MAKE THE CASE MDS-IB2 AT ANY BLAST COUNT BELOW 20%
       (dxMdsIb2TakesCase gates on them). Said in the report only where the rods,
       not the count, are what make it IB2; the reminder to look for them when
       none are recorded is dxMdsIbCheck's. */
    if (f.blasts.auerRods === true &&
        dxMdsIbBand(f, DX_BLAST_ICC, DX_BLAST_AML, 5, DX_BLAST_AML) !== true) {
        notes.push('Auer rods are present, which places the case in MDS-IB2 regardless of the ' +
            'blast percentage.');
    }

    /* Monoallelic TP53 is present in about a third of cases and — unusually for
       this gene — means nothing prognostically here: "outcomes for patients with
       monoallelic TP53 mutations do not appear to differ from those with wildtype
       TP53". Which is why it is stated and never scored. The ICC half (mdsIB2's
       iccFor renames the case on a single mutation above 10% VAF) is on the
       card, in dxMdsIbCheck. */
    if (f.genetics.tp53 === true && f.genetics.tp53MultiHit !== true &&
        f.genetics.tp53Presumptive !== true) {
        notes.push('A single TP53 mutation is present; without biallelic inactivation it does not ' +
            'change the classification.');
    }

    return notes.filter(Boolean).join(' ');
}

/* The MDS-IB notes that stay on the card. */
function dxMdsIbCheck(f) {
    const notes = [];
    /* Their ABSENCE is not recordable (f.blasts.auerRods is true or null), so
       silence means nobody looked — and the subtype may be sitting on the slide. */
    if (f.blasts.auerRods !== true) {
        notes.push('Auer rods are not recorded. Review the smears: their presence makes the case ' +
            'MDS-IB2 at any blast count below 20%.');
    }
    if (f.genetics.tp53 === true && f.genetics.tp53MultiHit !== true &&
        f.genetics.tp53Presumptive !== true) {
        notes.push('Monoallelic TP53 (about a third of MDS-IB) does not change outcome. ICC names ' +
            'a TP53-mutated MDS/AML at 10–19% blasts on any TP53 mutation above 10% VAF, ' +
            'without multi-hit status.');
    }
    return notes.join(' ');
}

/* ---------------------------------------------------------------------------
   The caution every myelodysplastic candidate carries

   Its first half is the chapter's own general precaution, and it is the reason
   this is attached to the whole family rather than to any one rule: cytopenia
   and dysplasia are not specific findings, and the differential is a clinical
   one that no amount of morphology settles. The remaining clauses fire only on
   the case in front of them.

   `thrombocytosisAllowed` exists for MDS-5q alone, which is the single MDS type
   in which a platelet count >=450 x10^9/L is permitted rather than a redirect to
   the myelodysplastic/myeloproliferative family.
------------------------------------------------------------------------------ */
function dxMdsCaution(options) {
    const thrombocytosisAllowed = !!(options && options.thrombocytosisAllowed);
    const secondaryCauses = !!(options && options.secondaryCauses);

    return function (f) {
        const notes = [];

        /* THE CHAPTER'S GENERAL PRECAUTION, in the one line a sign-out carries —
           and only where it is a live question: a morphologically defined,
           low-blast MDS (MDS-LB, MDS-h) with no clonal marker in hand. A del(5q),
           an SF3B1 mutation or 14% blasts has already answered it. The growth
           factor and drug-history halves are the pathologist's (dxMdsCheck). */
        if (secondaryCauses && f.genetics.anySomatic !== true && !f.genetics.abnormalities.length) {
            /* MEGALOBLASTIC CHANGE NAMES THE CAUSE TO EXCLUDE. MDS-LB's box makes
               "exclusion of relevant nutritional deficiencies (e.g. folic acid and
               vitamin B12)" an essential criterion, and megaloblastic change is the
               morphology that deficiency produces - so alongside other erythroid
               features the generic line becomes the specific one. When it is the
               ONLY erythroid feature, mdsLB's own caution already says this in
               stronger terms, so the generic line stands as it did. */
            const ery = f.dysplasia.erythroid.features;
            notes.push(ery.indexOf('megaloblastoid') !== -1 && ery.length > 1
                ? 'Given the megaloblastic changes, vitamin B12 and folate deficiency should be ' +
                  'excluded before a diagnosis of MDS.'
                : 'Correlation to exclude secondary causes of dysplasia (medications, ' +
                  'nutritional deficiency, infection) is recommended.');
        }

        if (dxCytopeniaWaived(f)) {
            notes.push('Although no lineage meets the cytopenia thresholds, WHO-HAEM5 allows the ' +
                'diagnosis with milder anemia when the morphologic and cytogenetic findings are ' +
                'definitive.');
        }

        /* THE REDIRECT OUT OF THE FAMILY. "Persistent neutrophilia, monocytosis,
           erythrocytosis, or thrombocytosis in a patient with cytopenias and
           dysplastic morphology generally warrants classification as a
           myelodysplastic/myeloproliferative neoplasm or myeloproliferative
           neoplasm." Named and not gated: persistence is a fact about serial
           counts, which this app records one of. */
        const proliferative = [];
        if (f.counts.monocytosis === true) proliferative.push('monocytosis');
        if (f.counts.neutrophilia === true) proliferative.push('neutrophilia');
        if (f.counts.erythrocytosis === true) proliferative.push('erythrocytosis');
        if (!thrombocytosisAllowed && f.counts.thrombocytosis === true) {
            proliferative.push('thrombocytosis');
        }
        if (proliferative.length) {
            notes.push(`The ${addCommas(proliferative)}, if persistent, would favor an MDS/MPN or ` +
                `MPN.`);
        }

        return notes.join(' ');
    };
}

/* The family's card notes: what the pathologist should confirm before signing,
   and what the blast percentage rests on where that is thinner than the 500-cell
   count the classification assumes (in this family it is often the whole
   classification). The CD34 basis itself is in the report's findings sentence. */
function dxMdsCheck(f) {
    const notes = ['Confirm the drug history is known and the patient is not on growth factor ' +
        'therapy (including erythropoietin).'];
    if (f.blasts.marrowBasis === 'counted' && f.blasts.countedCells > 0 &&
        f.blasts.countedCells < 500) {
        notes.push(`The blast percentage rests on a ${f.blasts.countedCells}-cell count; a ` +
            `500-cell differential is recommended where it decides the classification.`);
    } else if (f.blasts.marrowBasis === 'cd34' || f.blasts.marrowBasis === 'cd34Range') {
        notes.push('A CD34 estimate is not equivalent to a 500-cell differential; perform one if ' +
            'the aspirate or touch preparation allows.');
    }
    return notes.join(' ');
}

/* ---------------------------------------------------------------------------
   The MDS-biTP53 caution

   This entity's chapter is unusual in how much of it the app cannot answer, and
   every clause below is a case of saying so rather than guessing. Four of them
   are traps the chapter lays deliberately:

   1. A KARYOTYPE CALL OF del(17p) IS NOT COPY-NUMBER LOSS. The chapter is
      explicit — "the mere detection of 17p13.1 deletion is not usually sufficient
      to establish TP53 copy-number loss" — and asks for FISH or another
      copy-number technique alongside sequencing of at least exons 4–11. This app
      infers multi-hit status from the karyotype checkbox (MarrowFindings.js), so
      wherever that inference is what made the case, the note says which evidence
      would settle it. See also the open item in docs/diagnosis.md.

   2. A VAF ABOVE 49% IS PRESUMPTIVE AND THE CHAPTER SAYS "NOT DEFINITIVE". It is
      therefore stated and never gated, and it carries its own precondition: a
      constitutional TP53 variant must be excluded first, which nothing here
      records. It ranks (dxLikelihood.tp53Presumptive), since presumptive is what
      a likelihood is.

   3. COPY-NEUTRAL LOH IS THE OTHER ROUTE TO BIALLELIC and the app has no finding
      for it. A single mutation with 17p intact is read as monoallelic unless the
      VAF or a complex karyotype says otherwise (tp53Presumptive), so the caution
      names it wherever a single mutation is present.

   4. >=30% PROERYTHROBLASTS MAKES THE CASE ACUTE ERYTHROID LEUKEMIA, not this.
      The boundary is in the entity's definition and in its differential diagnosis
      but NOT in its essential criteria, which is why it is here and not a gate:
      the app cannot count proerythroblasts at all, so it can only raise it.

   The fifth clause is the chapter's prognostic fallback for the case this app
   most often has — multi-hit status unresolved — and the sixth states what
   monoallelic TP53 means, because a single-hit case reads as a near miss on
   screen and is, per the chapter, an entirely different prognosis.
------------------------------------------------------------------------------ */
function dxTp53Caution(f) {
    const g = f.genetics;
    const notes = [dxMdsNoDysplasiaNote(f)];
    const single = g.tp53 === true && g.tp53MultiHit !== true;

    if (g.tp53MultiHit === true && g.tp53VariantCount === 1 && g.del17p === true) {
        notes.push('Biallelic status rests on a 17p deletion by karyotype; FISH for TP53 copy ' +
            'loss is recommended to confirm it.');
    }

    if (single) {
        notes.push('Only a single TP53 mutation is reported; biallelic inactivation requires a ' +
            'second mutation, TP53 copy loss, or copy-neutral loss of heterozygosity.');
        if (g.tp53Vaf !== null && g.tp53Vaf > TP53_PRESUMPTIVE_VAF) {
            notes.push('The TP53 variant allele fraction of ' + dxPct(g.tp53Vaf) + '% suggests, ' +
                'but does not establish, loss of the other allele, provided a germline variant ' +
                'is excluded.');
        }
    }

    if (g.tp53MultiHit === null && g.tp53 === true) {
        notes.push('Multi-hit TP53 status is not established.');
    }

    return notes.filter(Boolean).join(' ');
}

/* The MDS-biTP53 card notes: what this app cannot record, and the prognostic
   fallback for an unresolved multi-hit status. */
function dxTp53Check(f) {
    const g = f.genetics;
    const notes = [];
    if (g.tp53 === true && g.tp53MultiHit !== true) {
        notes.push('Copy-neutral LOH is not recorded in this app; check the molecular report.');
    }
    if (g.tp53MultiHit === null && g.tp53 === true) {
        notes.push('Without multi-hit analysis, a TP53 VAF of 40% or more and/or a complex ' +
            'karyotype carries a similar prognosis.');
    }
    if (g.tp53MultiHit === true) {
        notes.push('Proerythroblasts of 30% or more would make this acute erythroid leukemia; ' +
            'they are not counted in this app.');
    }
    return notes.join(' ');
}


/* ---- Myelodysplastic neoplasms ---- */
dxRules.push(
    /* ---- Genetically defined -------------------------------------------- */
    /* MDS-5q IS THE FIRST RULE WRITTEN FROM ITS OWN CRITERIA BOX rather than from
       recollection, and it carries that box's five essential criteria: four of them
       gate, and the megakaryocytic dysplasia is an `expects` for the reason given
       there. Three of them were wrong before:
       the cytopenia was generic where the criterion names ANEMIA, megakaryocytic
       dysplasia was a +2 support where it is essential, and the blood blast
       ceiling was missing entirely.

       THE NAME LOST A WORD. WHO-HAEM5 calls this "MDS with low blasts and 5q
       deletion" — not "isolated 5q deletion", which was the 4th edition's name
       and is still ICD-11's label. The word had to go because the entity no
       longer requires isolation: one additional abnormality is allowed. */
    {
        id: 'mds5q',
        family: 'mds',
        /* "MDS-5q accounts for about 2.5% of all MDS cases and has an incidence of
           about 0.1 cases per 100 000 person-years." The least common of the
           myelodysplastic types this engine carries, by an order of magnitude
           against MDS-LB — so it starts behind, and a del(5q) has to be found for
           it to get in front. That is the correct order of operations for an
           entity whose defining lesion is a cytogenetic result. */
        prior: dxMdsPrior(-6),
        priorReason: 'MDS-5q is about 2.5% of MDS',
        who: 'MDS with low blasts and 5q deletion (MDS-5q)',
        icc: 'MDS with del(5q)',
        ...dxMdsLineageNames('megakaryocytic', 'MDS with low blasts and 5q deletion (MDS-5q)',
            function () { return 'MDS with del(5q)'; }),
        diverges: function (f) { return f.dysplasia.megakaryocytic.atLeast10 === false; },
        divergence: 'WHO-HAEM5 requires megakaryocytic dysplasia for MDS-5q. ICC describes dysplasia as ' +
            'typical and does not require it.',
        /* THE DELETION IS NOT A MORPHOLOGIC DIAGNOSIS. Non-lobated megakaryocytes
           in a macrocytic anemia are as close as the smear gets, and they are
           still only a +3 support — so until the karyotype names the deletion this
           entity may be offered but must not be asserted. See dxConfirmationPrefix
           in the kernel for the sentence this produces. */
        definedBy: {
            finding: function (f) { return f.genetics.del5q; },
            phrase: 'deletion of 5q',
            study: 'cytogenetic'
        },
        /* MEGAKARYOCYTIC DYSPLASIA MOVED TO `expects`, AND IT IS THE ONE CLAUSE ON
           THIS RULE THAT COULD STILL SILENTLY DELETE A CASE.

           Anemia cannot: dxWaive turns its false into null whenever del(5q) sits
           beside any dysplasia, which is this rule's own situation, so the anemia
           gate was already incapable of excluding here (the chapter's mild-anemia
           sentence, implemented). Megakaryocytic dysplasia had no such waiver — so
           a confirmed del(5q) marrow whose only dysplastic lineage was erythroid
           left the differential outright, with the entity its karyotype names
           nowhere on screen.

           The lesion is what defines this entity; the megakaryocyte morphology is
           what usually accompanies it. Weighted heavily in both directions because
           the chapter makes it essential and names non-lobated forms as
           characteristic — but "usually" is not "always", and this is exactly the
           case a reader needs offered rather than withheld. */
        requires: [
            dxGate.mdsAnemia,
            dxGate.lowBlastsBoth,
            /* "5q deletion, isolated or with one additional cytogenetic
               aberration other than monosomy 7 or 7q deletion" — so the count is
               a criterion, and cases with one additional abnormality "have
               similar features and outcomes". Two or more takes the case out.
               `abnormalities` is what the pathologist NAMED, which is the app's
               only view of the karyotype; a complex karyotype recorded as the
               single key `complex` is caught by the exclusion below instead. */
            ['5q deletion, alone or with one other abnormality', function (f) {
                if (f.genetics.del5q !== true) return f.genetics.del5q;
                return f.genetics.abnormalities.length <= 2;
            }]
        ],
        /* LOW FOR, HIGH AGAINST — the asymmetry a near-universal criterion needs.
           Meeting it says almost nothing, because nearly every case of this entity
           meets it; failing it says a great deal. Paying +3 for the met case would
           have been the gate restated as a point, which is the pattern this whole
           rework replaces — and it showed up immediately, lifting every ordinary
           del(5q) marrow by three for a finding that does not discriminate. */
        /* `for` IS 0, AND HERE IT IS A CONFIRMED DOUBLE COUNT RATHER THAN A DOCTRINE
           CALL. `MEG_5Q_PATTERN` is `['hypolobatedForms', 'smallHypolobated']`, and
           both keys are ALSO members of `dysplasticDescriptors.megakaryocytic`. So
           ticking the single descriptor "hypolobated forms" sets
           `megakaryocytes.hypolobated` true AND `dysplasia.megakaryocytic.atLeast10`
           true, scoring +3 on the support below and +1 here — four points from one
           checkbox, with nothing to dedupe them, because dxEvaluate keys evidence by
           label text and the two labels differ.

           The doctrine reaches the same answer independently: megakaryocytic
           dysplasia is one of the three MDS lineages and is common across MDS-LB,
           MDS-IB and prefibrotic PMF, so its likelihood ratio against the field is
           about one. `against` stays -4 — it is an essential criterion, so an
           assessed, non-dysplastic megakaryocyte line genuinely argues. */
        expects: [
            ['dysplasia involving megakaryocytes', 0, -4, dxGate.megDysplasia[1]]
        ],
        excludes: [
            dxExcludeAmlDefining,
            dxExcludeBiTp53,
            ['−7 / del(7q) present', function (f) { return f.genetics.minus7; }],
            ['complex karyotype (more than one additional abnormality)',
                function (f) { return f.genetics.complex; }]
        ],
        /* THE FIRST LIKELIHOOD LADDER IN THE TABLE. Everything below the defining
           abnormality is a frequency the chapter publishes, not a criterion said
           twice — which is what docs/diagnosis.md asks supports to be and what
           none of them were. The two negatives are the chapter's own "significant
           granulocytic dysplasia is uncommon" and "bone marrow fibrosis is
           typically absent"; neither disqualifies, because neither is written as
           a criterion. */
        supports: [
            /* +6, "all but pathognomonic", and it was +4: the lesion the entity is named for
               was worth a point more than its megakaryocytes. A del(5q) elsewhere is in a
               complex karyotype or an AML, and the gates have taken both. */
            ['del(5q) is a defining abnormality', 6, function (f) { return f.genetics.del5q; }],
            /* "Conspicuously non-lobated and hypolobated nuclei" is the entity's
               characteristic morphology, and unlike plain megakaryocytic dysplasia
               it discriminates — hence +3 where the gate takes the generic form. */
            ['non-lobated / hypolobated megakaryocytes', 3, function (f) {
                return f.megakaryocytes.hypolobated;
            }],
            ['megakaryocytes increased in number', 2, function (f) {
                return f.megakaryocytes.increased;
            }],
            ['macrocytic anemia', 2, function (f) { return f.counts.macrocytic; }],
            // Thrombocytosis in one third of cases — characteristic, not usual.
            /* +3, AND IT WAS +1 ON THE REASONING THAT ONE THIRD OF CASES IS NOT
               "usual". That is the prevalence-in-entity question, which sets
               `against`; `for` is set by rarity in the FIELD, and the introduction
               chapter states this one outright: "Persistent neutrophilia,
               monocytosis, erythrocytosis, or thrombocytosis in a patient with
               cytopenias and dysplastic morphology generally warrants classification
               as a myelodysplastic/myeloproliferative neoplasm or myeloproliferative
               neoplasm. HOWEVER, THROMBOCYTOSIS (PLATELET COUNT >= 450 × 10^9/L) IS
               ALLOWED IN MDS-5q."

               So within the myelodysplastic family this finding is near-unique to
               this entity — every rival either redirects out of MDS on it or, in
               MDS-SF3B1's case, excludes on it explicitly. One third of cases here
               against approximately none elsewhere is a large likelihood ratio, and
               it was being paid the same point as "macrocytic anemia". */
            ['thrombocytosis', 3, function (f) { return f.counts.thrombocytosis; }],
            /* "The bone marrow is usually normocellular or hypercellular, and it
               frequently exhibits ERYTHROID HYPOPLASIA." The rule read neither half.
               A myeloid predominance is the aspirate's way of recording erythroid
               hypoplasia, and MDS-5q is the one myelodysplastic entity whose
               erythroid line is expected to be hypoplastic — MDS-SF3B1, its nearest
               low-blast rival, is scored +2 for the opposite chip. */
            ['myeloid predominance (erythroid hypoplasia)', 2, function (f) {
                return f.cellularity.predominance === null ? null
                    : f.cellularity.predominance === 'myeloid';
            }],
            /* Female predominance, and it is the exception that makes it worth a
               point: the introduction names MDS-5q as the one type more common in
               women where MDS overall has a slight male predominance. */
            ['female (MDS-5q is more common in women)', 1, function (f) {
                return f.clinical.sex === null ? null : f.clinical.sex === 'female';
            }],
            ['significant granulocytic dysplasia (uncommon in MDS-5q)', -2, function (f) {
                return f.dysplasia.myeloid.atLeast10;
            }],
            ['reticulin fibrosis MF-2 or MF-3 (typically absent in MDS-5q)', -2, function (f) {
                return dxBandAtLeast(f.fibrosis.grade, 2);
            }]
        ],
        /* THE ONE MDS TYPE IN WHICH THROMBOCYTOSIS IS ALLOWED — platelets
           >=450 x10^9/L do not redirect this case to the overlap family. */
        caution: function (f) {
            const notes = [f.dysplasia.megakaryocytic.atLeast10 === false
                ? 'No megakaryocytic dysplasia is identified, which WHO-HAEM5 requires for MDS-5q.' : '',
                dxMdsCaution({ thrombocytosisAllowed: true })(f)];

            /* TP53, AND IT IS THE ONE THING THAT CHANGES MANAGEMENT HERE. Present
               at diagnosis in as many as 18%, and associated with both a reduced
               response to lenalidomide — the drug this deletion is the target for
               — and a higher risk of transformation. Single-hit only: multi-hit
               takes the case to MDS-biTP53 through dxExcludeBiTp53 and would be a
               different diagnosis rather than a modifier of this one. */
            if (f.genetics.tp53 === true) {
                notes.push('The TP53 mutation predicts a reduced response to lenalidomide and a ' +
                    'higher risk of progression.');
            } else if (f.genetics.tp53 === null) {
                notes.push('TP53 mutation status should be determined, as it predicts response ' +
                    'to lenalidomide.');
            }

            /* WHY THE ENGINE IS NOT OFFERING MDS-SF3B1, said before the reader
               has to wonder. SF3B1 is mutated in 20% of MDS-5q and is probably a
               secondary event, so ring sideroblasts do not take the case out of
               this category — the exclusion runs the other way, and only one of
               the two rules should be on screen. */
            if (f.genetics.sf3b1 === true) {
                notes.push('The SF3B1 mutation does not alter the classification.');
            } else if (f.ringSideroblasts.state === 'present') {
                notes.push('Ring sideroblasts do not alter the classification.');
            }

            /* THE OTHER FALSE ALARM. A JAK2 or MPL mutation alongside del(5q) is
               a minority finding that alters neither the phenotype nor the
               prognosis, and in some cases the two have been shown to sit in
               DIFFERENT clones — so this is worth saying precisely because the
               engine will have a myeloproliferative candidate on the list. */
            if (f.drivers.jak2V617F === true || f.drivers.mplW515 === true) {
                notes.push(`The concurrent ${f.drivers.jak2V617F === true ? 'JAK2' : 'MPL'} ` +
                    'mutation does not alter the classification.');
            }

            return notes.filter(Boolean).join(' ');
        },
        /* Not a criterion and not scored — the chapter reports thrombocytopenia
           as a marker of where the disease has got to. */
        check: function (f) {
            const notes = [dxMdsCheck(f)];
            if (f.cytopenia.thrombocytopenia === true) {
                notes.push('Thrombocytopenia is uncommon in MDS-5q and suggests more advanced ' +
                    'disease.');
            }
            return notes.join(' ');
        }
    },
    {
        id: 'mdsSf3b1',
        family: 'mds',
        /* "MDS-SF3B1 accounts for 17% of all MDS cases … incidence of 0.84 cases
           per 100 000 person-years." The commonest of the genetically defined
           types by a wide margin, and seven times MDS-5q. */
        prior: dxMdsPrior(-3),
        priorReason: 'MDS-SF3B1 is about 17% of MDS',
        who: 'MDS with low blasts and SF3B1 mutation (MDS-SF3B1)',
        icc: 'MDS with mutated SF3B1',
        ...dxMdsLineageNames('erythroid', 'MDS with low blasts and SF3B1 mutation (MDS-SF3B1)',
            function (f) { return dxIccSf3b1(f) ? 'MDS with mutated SF3B1' : dxIccMdsNos(f); }),
        diverges: function (f) { return f.dysplasia.erythroid.atLeast10 === false || !dxIccSf3b1(f); },
        divergence: function (f) {
            return [f.dysplasia.erythroid.atLeast10 === false
                ? 'WHO-HAEM5 requires erythroid dysplasia for MDS-SF3B1. ICC describes dysplasia as ' +
                  'typical and does not require it.' : '',
                dxIccSf3b1(f) ? '' : 'ICC requires an SF3B1 VAF of at least 10% and no RUNX1 mutation for ' +
                  'this type.'].filter(Boolean).join(' ');
        },
        condition: dxMdsCondition,
        /* Ring sideroblasts are the morphologic correlate and they are explicitly
           NOT this entity's name — a case diagnosed on the surrogate is MDS-LB with
           ring sideroblasts, which is what mdsLB.whoFor emits. So this name requires
           the mutation, at the same VAF floor the criterion carries. */
        definedBy: {
            finding: function (f) {
                if (f.genetics.sf3b1 !== true) return f.genetics.sf3b1;
                return f.genetics.sf3b1Vaf === null ? true : f.genetics.sf3b1Vaf >= 5;
            },
            phrase: 'an SF3B1 mutation',
            study: 'molecular'
        },
        requires: [
            /* THE VARIANT ALLELE FRACTION IS PART OF THE CRITERION, not a
               footnote to it: "the presence of a SF3B1 variant at a VAF of < 5%
               does not qualify for MDS-SF3B1". So a reported fraction below the
               floor makes this FALSE even though the gene is mutated — the one
               place in the table where a recorded mutation does not count as
               one. A variant the laboratory reported without a fraction is
               unaffected: no number is not a low number.

               THE SURROGATE IS DELIBERATELY NOT HERE. The box allows ring
               sideroblasts >=15% to stand in "if SF3B1 mutation analysis is not
               available", but the terminology note is equally explicit that a
               case diagnosed that way is called MDS with low blasts and ring
               sideroblasts — which is precisely what mdsLB's whoFor already
               emits for it. Admitting the surrogate here would put the same case
               on screen twice under the same name. Instead an untested case sits
               at `pending` (findingGene returns null until NGS results) and the
               caution below states that the surrogate satisfies the criterion
               and gives the term to use. */
            ['SF3B1 mutation', function (f) {
                if (f.genetics.sf3b1 !== true) return f.genetics.sf3b1;
                return f.genetics.sf3b1Vaf === null ? true : f.genetics.sf3b1Vaf >= 5;
            }],
            dxGate.lowBlastsBoth,
            dxMdsLesionCytopenia.asked
        ],
        /* ERYTHROID DYSPLASIA MOVED TO `expects`, the same trade as MDS-5q's
           megakaryocyte clause and for the same reason: the mutation defines the
           entity, the lineage morphology accompanies it. An SF3B1-mutated marrow
           whose recorded dysplasia was megakaryocytic used to leave the list
           entirely, which is the wrong way round — the chapter's own
           histopathology says the granulocytes are usually spared and
           megakaryocytic dysplasia is uncommon, so an atypical lineage pattern is
           evidence to weigh, not grounds to refuse the diagnosis.

           Weighted like MDS-5q's, and deliberately so: this is a disease of
           ineffective erythropoiesis, the ring sideroblast IS an erythroid
           precursor, and its absence in the erythroid line genuinely argues. */
        expects: [
            /* +2, level with the +2 MDS-LB takes for a single dysplastic lineage. At +1 this
               rule was a point behind it on every sideroblastic marrow, for the lineage that
               defines this entity and not that one. */
            ['dysplasia involving the erythroid lineage', 2, -4, dxGate.erythroidDysplasia[1]],
            /* THE NEGATIVE IRON STAIN SAID NOTHING. The chapter puts the mutation in 90% of
               MDS with 5% ring sideroblasts or more, so an iron stain that finds none is most
               of the evidence there is against it before sequencing. Not asked once the
               mutation is known: "often ring sideroblasts" is all the definition claims, and
               ICC requires none. The label leaves the mutation out because the to-do list
               reads it: named there, this went to sequencing and not to the iron stain. */
            ['ring sideroblasts >=5% of erythroid precursors', 0, -3, function (f) {
                return f.genetics.sf3b1 === true ? DX_MOOT : dxRingsAtLeast(f, 5);
            }],
            dxMdsLesionCytopenia.expected
        ],
        excludes: [
            dxExcludeAmlDefining,
            dxExcludeBiTp53,
            ['del(5q) present', function (f) { return f.genetics.del5q; }],
            ['−7 / del(7q) present', function (f) { return f.genetics.minus7; }],
            ['complex karyotype', function (f) { return f.genetics.complex; }],
            /* Then neither classification takes it: WHO-HAEM5 for want of the dysplasia, ICC on
               its own limits. It is CCUS in both. */
            ['no dysplasia, and outside the ICC criteria for this type (VAF ≥10%, no RUNX1 mutation)',
                function (f) { return f.dysplasia.any === false && !dxIccSf3b1(f); }],
            /* The redirect, from the other side. SF3B1 WITH thrombocytosis is the
               overlap entity, not MDS — and this half is what stops the engine
               offering both at once. It is the same clause ET carries, pointing the
               other way: one finding, two categories it takes a case out of. */
            ['thrombocytosis (MDS/MPN-SF3B1-T rather than MDS)', function (f) {
                return f.counts.thrombocytosis;
            }],
            /* Only reachable on the wildtype branch, where the SF3B1 gate has
               already failed — so this never changes a bucket. It is here to name
               the gene in the audit trail, because "excluded: SRSF2 mutation with
               wildtype SF3B1" tells the reader something "excluded: no SF3B1"
               does not. */
            ['a spliceosome mutation with wildtype SF3B1', function (f) {
                if (f.genetics.sf3b1 !== false) return false;
                return f.genetics.otherSpliceosome.present;
            }]
        ],
        /* THE SECOND LIKELIHOOD LADDER IN THE TABLE, and everything below the
           defining mutation is a frequency the chapter publishes rather than a
           criterion said twice. Erythroid dysplasia is absent from this list on
           purpose: it is an `expects`, which carries its own two weights.

           THE MALE PREPONDERANCE IS DELIBERATELY NOT SCORED. The chapter calls it
           slight, and MDS overall has a slight male preponderance — so it does
           not discriminate between this entity and the family it sits in, which
           is the only thing a point is for. Contrast MDS-5q, where female sex
           earns +1 precisely because it is the exception to that baseline. */
        supports: [
            /* +6 for the reason del(5q) is. Not 8: a clonal cytopenia, CMML and the overlap
               with thrombocytosis carry the same mutation. */
            ['SF3B1 is a defining mutation', 6, function (f) { return f.genetics.sf3b1; }],
            /* Ring sideroblasts are the phenotype, not the definition — SF3B1 is
               found in 90% of low-blast MDS with >=5% ring sideroblasts, so their
               presence is strong evidence for the mutation and neither is a
               criterion once the other is known. The >=15% tier stacks because it
               is the figure the classification itself trusts as a surrogate. */
            /* *** THESE TWO USED TO STACK TO +5, AND THE CHAPTER'S OWN NUMBER WAS
               UNUSED. *** `['ring sideroblasts identified', 3]` fired on the chip
               alone and `['ring sideroblasts >=15%', 2]` fired on top of it, so a
               15% count scored five points — more than the +4 this rule pays for the
               defining mutation it already gates on. And the lower clause paid +3 to
               a count of 1-2%, which is field background: ring sideroblasts turn up
               in alcohol excess, copper deficiency, MDS-LB and hypoplastic MDS.

               The chapter publishes the tier that was missing: "SF3B1 mutation is
               detected in 90% of MDS cases that have >= 5% of ring sideroblasts",
               and the introduction says the same from the other side — MDS-SF3B1
               "includes > 90% of cases of MDS with >= 5% ring sideroblasts". 5% is
               where the posterior for this entity turns over, and it was recorded,
               available in `f.ringSideroblasts.pct`, and read by nothing.

               THE BANDS ARE DISJOINT rather than a ladder, because dxCollapseLadders
               lives in the registry and this is a rule-local finding — the same
               pattern fibrosisMf1/fibrosisMf2 use. Half-open, [5,15) and [15,∞), so
               no count can satisfy two. The unquantified chip is the lowest rung: a
               reader who ticked "present" without counting has said something, just
               not much. */
            ['ring sideroblasts present, not quantified', 2, function (f) {
                if (f.ringSideroblasts.pct !== null) return false;
                return f.ringSideroblasts.state === null ? null : f.ringSideroblasts.state === 'present';
            }],
            ['ring sideroblasts 5-14% of erythroid precursors', 3, function (f) {
                return dxAllOf([dxAtLeast(f.ringSideroblasts.pct, 5),
                    dxNot(dxAtLeast(f.ringSideroblasts.pct, 15))]);
            }],
            ['ring sideroblasts >=15% of erythroid precursors', 4, function (f) {
                return dxAtLeast(f.ringSideroblasts.pct, 15);
            }],
            ['erythroid predominance', 2, function (f) {
                return f.cellularity.predominance === null
                    ? null : f.cellularity.predominance === 'erythroid';
            }],
            ['hypercellular for age', 1, function (f) { return f.cellularity.hyperForAge; }],
            /* "MACROCYTIC normochromic or normocytic normochromic", and MDS-LB takes a point
               for macrocytosis on the same kind of sentence. Unpaid here it was a point to
               the residual category over this one on a finding both have; the marrows that
               lack it are mostly not MDS. MICROCYTIC means look elsewhere: congenital
               sideroblastic anemia presents that way, and so do several of the acquired
               mimics. The caution names them. */
            ['macrocytosis', 1, function (f) { return f.counts.macrocytic; }],
            ['microcytic anemia (suggests a non-neoplastic cause of ring sideroblasts)', -2,
                function (f) { return f.counts.microcytic; }],
            /* Granulocytic dysplasia is no longer charged: "the granulocytic lineage may show
               dysplastic changes" describes this entity, and only the megakaryocytic line is
               called uncommon. */
            ['megakaryocytic dysplasia (uncommon in MDS-SF3B1)', -1, function (f) {
                return f.dysplasia.megakaryocytic.atLeast10;
            }],
            ['reticulin fibrosis MF-2 or MF-3 (typically absent in MDS-SF3B1)', -2, function (f) {
                return dxBandAtLeast(f.fibrosis.grade, 2);
            }]
        ],
        caution: function (f) {
            const notes = [f.dysplasia.erythroid.atLeast10 === false
                ? 'No erythroid dysplasia is identified, which WHO-HAEM5 requires for MDS-SF3B1.' : '',
                dxMdsCaution()(f)];

            /* THE SURROGATE, said at the only moment it is usable — SF3B1 not
               resulted, ring sideroblasts at or above the figure. Names the
               alternative term too, because the chapter restricts it to exactly
               this circumstance and a reader offered "MDS-SF3B1, pending" needs
               to know what to sign out if sequencing never happens. */
            if (f.genetics.sf3b1 === null && dxAtLeast(f.ringSideroblasts.pct, 15) === true) {
                notes.push('If SF3B1 testing is not available, ring sideroblasts of 15% or more ' +
                    'allow the designation MDS with low blasts and ring sideroblasts.');
            }

            /* The reported fraction, when it is below the floor the box sets. */
            if (f.genetics.sf3b1 === true && f.genetics.sf3b1Vaf !== null &&
                f.genetics.sf3b1Vaf < 5) {
                notes.push(`The SF3B1 variant allele fraction of ${dxPct(f.genetics.sf3b1Vaf)}% ` +
                    'is below the 5% required for MDS-SF3B1.');
            }

            /* THE NON-NEOPLASTIC MIMICS, and the reason they are a caution rather
               than an exclusion: not one of them is answerable from a marrow. The
               chapter lists them as things that "must be excluded", which is a
               clinical instruction to the reader, so the engine's job is to put
               the list in front of them rather than to pretend it can check it.
               Fires on the finding, not on the diagnosis — ring sideroblasts
               anywhere raise the same question. */
            /* Once the mutation is in hand the mimics are moot. */
            if (f.ringSideroblasts.state === 'present' && f.genetics.sf3b1 !== true) {
                notes.push('Non-neoplastic causes of ring sideroblasts (alcohol, lead, ' +
                    'isoniazid, copper deficiency) should be excluded.');
            }

            /* The prognosis, and the two findings that take it away. Worth saying
               together: this is the best-outcome MDS type, which is a fact a
               report is entitled to carry, and both qualifications are readable
               from data the engine already has. */
            if (f.genetics.sf3b1 === true) {
                const adverse = f.genetics.sf3b1AdverseCo;
                if (adverse.present === true) {
                    /* "co-mutation of X" rather than "the co-mutation X",
                       because the phrasing has to survive one gene and five
                       without a number-agreement branch. */
                    notes.push('Co-mutation of ' + addCommas(adverse.genes) + ' is associated ' +
                        'with a worse outcome.');
                }
            }

            return notes.filter(Boolean).join(' ');
        },
        check: function (f) {
            const notes = [dxMdsCheck(f)];
            if (f.ringSideroblasts.state === 'present' && f.genetics.sf3b1 !== true &&
                (f.counts.microcytic === true || dxBelow(f.age, 40) === true)) {
                notes.push('Consider congenital sideroblastic anemia, which presents younger and ' +
                    'microcytic.');
            }
            return notes.join(' ');
        }
    },
    /* WRITTEN FROM ITS OWN CRITERIA BOX (WHO-HAEM5, "Myelodysplastic neoplasm with
       biallelic TP53 inactivation"), and the box added TWO essential criteria this
       rule did not have: the cytopenia and the dysplasia. Both had been left out
       on the assumption that the genetic lesion carried the diagnosis by itself —
       the same mistake MDS-5q's box corrected, and the reason a rule written from
       recollection tends to be too permissive rather than too strict.

       The blast criterion also gained its other half. The box reads "<20% of cells
       in the peripheral blood AND bone marrow"; dxGate.notAML tested the marrow
       alone until this entity was read, and now carries both for every rule that
       uses it.

       "Acceptable: myelodysplastic neoplasm with multi-hit TP53 inactivation" —
       the box's own alternative name, which is also the phrase ICC uses, so the
       two classifications' labels differ less than the `icc` line suggests. */
    {
        id: 'mdsTp53',
        family: 'mds',
        /* "TP53 alterations … detected in 7-11% of all MDS cases", and "biallelic
           in about two thirds of MDS cases with TP53 alteration" — so roughly
           5-7% of MDS, which would put it just behind MDS-SF3B1.

           ITS OWN CHAPTER'S TWO NUMBERS DO NOT AGREE, and the disagreement is
           left visible rather than resolved. The same paragraph estimates "about
           0.03 cases per 100 000 person-years", which is a THIRD of MDS-5q's 0.1
           — yet MDS-5q is 2.5% of MDS against this entity's 5-7%. Both cannot be
           right. The share is the figure used, because every other MDS prior rests
           on a share, and the next reader gets the conflict rather than a number
           that hides it. */
        prior: dxMdsPrior(-5),
        priorReason: 'MDS-biTP53 is roughly 5-7% of MDS',
        who: 'MDS with biallelic TP53 inactivation (MDS-biTP53)',
        icc: 'MDS with mutated TP53 (multi-hit)',
        /* ICC Table 21: "MDS with mutated TP53" is 0-9% blasts, and at 10-19% the entity
           is MDS/AML with mutated TP53. */
        ...dxMdsNames('MDS with biallelic TP53 inactivation (MDS-biTP53)', function (f) {
            return dxBlastAtLeast(f, DX_BLAST_ICC) === true
                ? 'MDS/AML with mutated TP53' : 'MDS with mutated TP53 (multi-hit)';
        }),
        /* Both studies are named because either can be the second hit: two
           mutations is molecular alone, one mutation plus 17p loss needs the
           karyotype as well (see tp53MultiHit in MarrowFindings.js). */
        definedBy: {
            finding: function (f) { return f.genetics.tp53MultiHit; },
            phrase: 'biallelic (multi-hit) TP53 inactivation',
            study: 'molecular and cytogenetic'
        },
        /* DYSPLASIA OR INCREASED BLASTS. With neither, the case is CCUS in WHO-HAEM5 and the
           ccus rule has it, with ICC's name beside it. With blasts at 5% and unremarkable
           lineages CCUS is out, MDS-IB1 defers to this rule, and nothing was left. */
        condition: dxMdsCondition,
        requires: [
            dxMdsLesionCytopenia.asked,
            ['dysplasia in >=1 lineage, or increased blasts', function (f) {
                return dxAnyOf([f.dysplasia.any, dxMdsFBand(f)]);
            }],
            ['biallelic / multi-hit TP53', function (f) { return f.genetics.tp53MultiHit; }],
            dxGate.notAML
        ],
        excludes: [dxExcludeAmlDefining],
        /* THE RULE HAD NO `expects` ARRAY AT ALL, so nothing in it could ever argue
           against the candidate — every clause was a `supports`, which fires only on
           `true` and contributes nothing on a `false`. The complex karyotype is the
           one criterion that should: "More than 90% of patients have complex — mostly
           very complex (more than three) — chromosome abnormalities."

           At that rate a RESULTED, non-complex karyotype is genuinely surprising, so
           `against` is large. `for` is large too, and for the separate reason: both
           other genetically defined myelodysplastic rules EXCLUDE on a complex
           karyotype, so within the family this is close to unique to this entity.
           This is the rare case where the two questions give the same answer.

           NOT CHARGED ONCE THE SECOND HIT IS SHOWN OR IMPLIED. A normal karyotype with a VAF
           of 60% is what copy-neutral LOH looks like, and ICC counts that VAF as multi-hit
           outright; charged, the case tied with MDS-LB or ranked below it. */
        expects: [
            ['complex karyotype (>=3 abnormalities)', 3, -3, function (f) {
                const secondHit = f.genetics.tp53MultiHit === true || f.genetics.tp53Presumptive === true;
                return f.genetics.complex === false && secondHit ? DX_MOOT : f.genetics.complex;
            }],
            /* Essential here too, and -4 where the MDS-IB types pay -2 and then -3 more
               for the megakaryocytes. Uncharged, this rule led every marrow of
               increased blasts and unremarkable lineages until the panel was back. */
            ['dysplasia in >=1 lineage', 0, -4, dxGate.dysplasia[1]],
            dxMdsLesionCytopenia.expected
        ],
        /* The desirable criterion is the complex karyotype, scored above as a soft
           criterion because >90% of these patients have one, and mostly a VERY
           complex one (more than three abnormalities).
           The other two are the chapter's epidemiology rather than its criteria —
           biallelic TP53 is "highly enriched in MDS with increased blasts", and the
           entity is associated with marrow fibrosis — so they rank and do not gate.

           The label names the >=3 threshold the box states. The finding behind it
           is a ticked vocabulary key rather than a count, so the number is what the
           person ticking it meant; see the open item in docs/diagnosis.md. */
        supports: [
            /* +8, THE PATHOGNOMONIC TIER, so a demonstrated one settles the prior. It was
               +6 because another rule could narrowly take the case, and the two that can
               are both decided by a gate and not by the arithmetic: AML by a blast count
               of 20%, CCUS by a marrow with no dysplasia. With either unread, a cytopenia
               with two TP53 mutations is this entity far more often than it is CCUS, and
               at +6 less a prior of -5 the two were level. */
            ['multi-hit TP53 is defining', 8, function (f) { return f.genetics.tp53MultiHit; }],
            /* "This type of MDS is associated with high-risk morphological findings, such
               as a higher blast count", "highly enriched in MDS with increased blasts".
               At +1 the finding was worth less to this rule than to any rival. */
            ['biallelic TP53 is enriched in MDS with increased blasts', 3,
                function (f) { return dxMarrowBlastAtLeast(f, 5); }],
            /* "Dysplastic changes overlap with those of other MDS types", so the finding
               is worth here what every other type is paid for it. Without it the rule was
               three points down on each of them whenever the second hit was unproven. */
            ['multilineage dysplasia', 3, function (f) { return dxAtLeast(f.dysplasia.count, 2); }],
            ['marrow fibrosis, which is associated with this entity', 1,
                function (f) { return dxBandAtLeast(f.fibrosis.grade, 1); }]
        ],
        /* ICC caps this category at <10% blasts; at 10-19% the case becomes
           MDS/AML with mutated TP53 and at >=20% AML with mutated TP53. WHO keeps
           MDS-biTP53 to <20% and has no TP53-defined AML at all. Said in the
           comment rather than gated, so the divergence is visible instead of
           silently resolved.

           THE TWO CRITERIA ARE ALSO DIFFERENT, not just the blast bands: WHO
           requires biallelic inactivation at every blast count, whereas ICC
           requires multi-hit only BELOW 10% and accepts any somatic mutation at a
           VAF above 10% once the blast count reaches 10%. A monoallelic case at
           12% blasts is therefore ICC's entity and not WHO's. */
        diverges: function (f) {
            return dxBlastAtLeast(f, DX_BLAST_ICC) === true || f.genetics.tp53Presumptive === true ||
                dxMdsNoDysplasia(f);
        },
        divergence: function (f) {
            const notes = [dxMdsNoDysplasia(f) ? DX_MDS_NO_DYSPLASIA : ''];
            if (dxBlastAtLeast(f, DX_BLAST_ICC) === true) {
                notes.push('At 10–19% blasts ICC calls this MDS/AML with mutated TP53, on any TP53 ' +
                    'mutation above 10% VAF without multi-hit status. WHO-HAEM5 keeps MDS-biTP53 up ' +
                    'to 20% and requires biallelic inactivation.');
            } else if (f.genetics.tp53Presumptive === true) {
                notes.push('ICC accepts a single TP53 mutation above 10% VAF as MDS with mutated TP53 ' +
                    'where the karyotype is complex or the VAF is above 50%. WHO-HAEM5 requires TP53 ' +
                    'copy loss or copy-neutral LOH to be shown.');
            }
            return notes.filter(Boolean).join(' ');
        },
        /* The entity's own caution FIRST, then the family's. The family caution
           opens with the general precaution about cytopenia and dysplasia not
           being specific findings, which is the right last word but the wrong
           first one on a rule whose specific traps are this numerous. */
        caution: function (f) {
            return [dxTp53Caution(f), dxMdsCaution()(f)].filter(Boolean).join(' ');
        },
        check: function (f) {
            return [dxTp53Check(f), dxMdsCheck(f)].filter(Boolean).join(' ');
        }
    },

    /* ---- Blast-defined --------------------------------------------------- */
    {
        id: 'mdsIB2',
        family: 'mds',
        /* "MDS-IB represents 28-39% of MDS cases" — the chapter does not split
           that between IB1 and IB2, so neither does this: each carries half the
           band, and nothing here pretends to a precision the source does not
           have. The two are partitioned by their blast gates anyway, so the
           prior never has to choose between them. */
        prior: dxMdsPrior(-3),
        priorReason: 'MDS-IB is 28-39% of MDS, taken as evenly divided between IB1 and IB2',
        who: 'MDS with increased blasts-2 (MDS-IB2)',
        icc: 'MDS/AML',
        requires: [
            /* dxMdsIb2TakesCase, not the band directly — it is the same helper
               mdsIB1 excludes on, so the two rules cannot disagree about which of
               them a case belongs to. The Auer-rod limb lives inside it. */
            ['marrow blasts 10–19% and/or blood blasts 5–19%, or Auer rods with blasts below 20%',
                dxMdsIb2TakesCase],
            dxMdsSoftDysplasia.asked,
            dxMdsSoftCytopenia.asked
        ],
        condition: dxMdsIbCondition(dxMdsIb2TakesCase, '10–19', DX_BLAST_AML),
        excludes: [dxExcludeAmlDefining, dxExcludeBiTp53, dxExcludeMdsFibrosis],
        supports: [
            dxMdsIbUncounted('increased or circulating blasts, marrow not counted', 3, dxMdsIb2TakesCase),
            /* The +4 reads the SAME helper as the gate, not the marrow alone.
               It used to read `dxBetween(f.blasts.marrow, 10, 19)`, so a case
               qualifying on its blood — marrow 7%, blood 6%, which is MDS-IB2 by
               the box — scored 0 for its own defining criterion while MDS-IB1
               scored 4 for the marrow. The engine head-lined the wrong subtype on
               exactly the case the blood limb exists to promote. An Auer-rod case
               is that same trap arriving through morphology instead of a count. */
            ['blasts 10–19% in the marrow or 5–19% in the blood, or Auer rods', 4, dxMdsIb2TakesCase],
            ['multilineage dysplasia', 3, function (f) { return dxAtLeast(f.dysplasia.count, 2); }],
            dxMdsIbClonal,
            dxMdsIbHighRiskCyto,
            dxMdsIbHighRiskGenes,
            dxMdsIbHypercellular
        ],
        expects: [dxMdsIbDysmeg, dxMdsSoftDysplasia.expected, dxMdsSoftCytopenia.expected],
        /* ICC's 10–19% category is *MDS/AML*, and when a myelodysplasia-related
           mutation is present it is the named subtype *MDS/AML with
           myelodysplasia-related gene mutations*. WHO-HAEM5 stays MDS-IB2 at this
           blast range whatever the genetics — its AML-MR only starts at 20% — so
           only the ICC name moves. */
        /* ICC's FOUR MDS/AML subtypes, in ICC's own precedence: TP53 first, then
           the myelodysplasia-related gene mutations, then the myelodysplasia-related
           cytogenetic abnormalities, then NOS. The residual is "MDS/AML, not
           otherwise specified" — ICC Table 1's wording — and not the bare
           "MDS/AML", which is the family name rather than a diagnosis. */
        ...dxMdsNames('MDS with increased blasts-2 (MDS-IB2)', function (f) {
            // Reached by Auer rods alone, which ICC's table does not list.
            if (dxMdsIb2TakesCase(f) === true && dxMdsFBand(f) === false) return dxIccMdsNos(f);
            if (!dxMdsIb2IccMdsAml(f)) return 'MDS with excess blasts (MDS-EB)';
            // Table 20: MDS/AML excludes "NPM1, bZIP CEBPA or TP53", and from 10% this is its AML.
            if (f.genetics.cebpaBzip === true) return 'AML with in-frame bZIP CEBPA mutations';
            if (f.genetics.tp53 === true && f.genetics.tp53Vaf !== null && f.genetics.tp53Vaf > 10) {
                return 'MDS/AML with mutated TP53';
            }
            if (f.genetics.mrICC.present === true) {
                return 'MDS/AML with myelodysplasia-related gene mutations';
            }
            if (f.genetics.mrCytoICC.present === true) {
                return 'MDS/AML with myelodysplasia-related cytogenetic abnormalities';
            }
            return 'MDS/AML, not otherwise specified';
        }),
        /* KEYED ON THE ACTUAL ICC THRESHOLD, not on reaching this rule. IB2 can
           now be reached on the blood limb alone — marrow 7%, blood 6% is MDS-IB2
           by the box — and on that case the blast count is not 10-19%, so ICC's
           MDS/AML category does not apply and there is no divergence to print. */
        diverges: function (f) {
            return dxMdsIb2IccMdsAml(f) || dxMdsNoDysplasia(f) || dxMdsFBand(f) === false;
        },
        divergence: function (f) {
            return [dxMdsNoDysplasia(f) ? DX_MDS_NO_DYSPLASIA : '',
                dxMdsFBand(f) === false
                    ? 'WHO-HAEM5 classifies MDS with Auer rods as MDS-IB2 at any blast count below 20%. ' +
                      'ICC does not list Auer rods, so below 5% blasts it remains MDS, NOS.' : '',
                dxMdsIb2IccMdsAml(f) && f.genetics.cebpaBzip === true
                    ? 'ICC classifies an in-frame bZIP CEBPA mutation as AML from 10% blasts; ' +
                      'WHO-HAEM5 requires 20%.' : '',
                dxMdsIb2IccMdsAml(f) && f.genetics.cebpaBzip !== true
                    ? 'ICC classifies 10–19% blasts as MDS/AML. WHO-HAEM5 keeps MDS-IB2 but allows ' +
                      'it to be treated as AML-equivalent for therapy and trial eligibility.' : '']
                .filter(Boolean).join(' ');
        },
        caution: function (f) { return [dxMdsIbCaution(f), dxMdsCaution()(f)].filter(Boolean).join(' '); },
        check: function (f) { return [dxMdsIbCheck(f), dxMdsCheck(f)].filter(Boolean).join(' '); }
    },
    {
        id: 'mdsIB1',
        family: 'mds',
        /* Same 28-39% as MDS-IB2, and undivided in the source for the same
           reason — see the note there. */
        prior: dxMdsPrior(-3),
        priorReason: 'MDS-IB is 28-39% of MDS, taken as evenly divided between IB1 and IB2',
        who: 'MDS with increased blasts-1 (MDS-IB1)',
        icc: 'MDS with excess blasts (MDS-EB)',
        ...dxMdsNames('MDS with increased blasts-1 (MDS-IB1)',
            function () { return 'MDS with excess blasts (MDS-EB)'; }),
        diverges: dxMdsNoDysplasia,
        divergence: DX_MDS_NO_DYSPLASIA,
        requires: [
            ['marrow blasts 5–9% and/or blood blasts 2–4%', dxMdsIb1Band],
            dxMdsSoftDysplasia.asked,
            dxMdsSoftCytopenia.asked
        ],
        condition: dxMdsIbCondition(dxMdsIb1Band, '5–9', DX_BLAST_ICC),
        excludes: [
            dxExcludeAmlDefining,
            dxExcludeBiTp53,
            dxExcludeMdsFibrosis,
            ['the blast count reaches MDS-IB2', dxMdsIb2TakesCase]
        ],
        supports: [
            ['blasts 5–9% in the marrow or 2–4% in the blood', 4, dxMdsIb1Band],
            dxMdsIbUncounted('increased or circulating blasts, marrow not counted', 3, dxMdsIb1Band),
            ['multilineage dysplasia', 3, function (f) { return dxAtLeast(f.dysplasia.count, 2); }],
            dxMdsIbClonal,
            dxMdsIbHighRiskCyto,
            dxMdsIbHighRiskGenes,
            dxMdsIbHypercellular
        ],
        expects: [dxMdsIbDysmeg, dxMdsSoftDysplasia.expected, dxMdsSoftCytopenia.expected],
        caution: function (f) { return [dxMdsIbCaution(f), dxMdsCaution()(f)].filter(Boolean).join(' '); },
        check: function (f) { return [dxMdsIbCheck(f), dxMdsCheck(f)].filter(Boolean).join(' '); }
    },
    {
        id: 'mdsF',
        family: 'mds',
        /* "In about 15% of MDS-IB cases, the bone marrow shows moderate or severe
           fibrosis" — 15% of the 28-39% band, so roughly 4-6% of MDS overall. It
           starts behind its two unfibrotic siblings, which is right: the fibrosis
           gate is what should promote it, not a standing head start. */
        prior: dxMdsPrior(-5),
        priorReason: 'MDS-F is about 15% of MDS-IB, so roughly 5% of MDS',
        who: 'MDS with increased blasts and fibrosis (MDS-F)',
        icc: null,   // filled per case: the base category moves at 10% blasts
        requires: [
            /* THE BLOOD LIMB MATTERS MOST HERE, and it was missing entirely. This
               is the one subtype in which the aspirate routinely fails — "bone
               marrow smears are often suboptimal or inadequate" — so the rule that
               refused to read the blood was refusing it on exactly the cases that
               have nothing else. A dry tap with MF-3 and 8% blood blasts used to
               leave this gate null. */
            ['marrow blasts 5–19% and/or blood blasts 2–19%', dxMdsFBand],
            ['reticulin fibrosis MF-2 or MF-3', function (f) { return dxBandAtLeast(f.fibrosis.grade, 2); }],
            dxMdsSoftDysplasia.asked,
            dxMdsSoftCytopenia.asked
        ],
        condition: dxMdsIbCondition(dxMdsFBand, '5–19', DX_BLAST_AML),
        excludes: [dxExcludeAmlDefining, dxExcludeBiTp53],
        supports: [
            ['blasts 5–19% with MF-2/MF-3 fibrosis', 4, dxMdsFBand],
            /* +5, two more than its siblings, because here the grade is known and is the other
               half of the definition. This is the subtype whose aspirate fails. */
            dxMdsIbUncounted('increased or circulating blasts, marrow not counted, with MF-2/MF-3 fibrosis',
                5, dxMdsFBand, function (f) { return dxBandAtLeast(f.fibrosis.grade, 2); }),
            ['multilineage dysplasia', 3, function (f) { return dxAtLeast(f.dysplasia.count, 2); }],
            /* "A characteristic finding is an increased number of megakaryocytes
               with a high degree of dysplasia" — so the megakaryocyte carries more
               weight here than in the other two subtypes, where the chapter says
               only "normal or increased". */
            ['megakaryocytes increased in number', 2, function (f) {
                return f.megakaryocytes.increased;
            }],
            dxMdsIbClonal,
            dxMdsIbHighRiskCyto,
            dxMdsIbHighRiskGenes
        ],
        expects: [dxMdsIbDysmeg, dxMdsSoftDysplasia.expected, dxMdsSoftCytopenia.expected],
        /* THE QUALIFIER IS RIGHT BUT THE BASE CATEGORY MOVES. MDS-F spans 5–19%
           blasts, and at 10–19% ICC's base category is MDS/AML rather than MDS
           with excess blasts — so a fixed string was wrong over half this rule's
           range. */
        ...dxMdsNames('MDS with increased blasts and fibrosis (MDS-F)', function (f) {
            return dxIccMdsAml(f) ? 'MDS/AML with fibrosis' : 'MDS with excess blasts, with fibrosis';
        }),
        diverges: function () { return true; },
        divergence: function (f) {
            return [dxMdsNoDysplasia(f) ? DX_MDS_NO_DYSPLASIA : '',
                'ICC treats fibrosis as a qualifier on the blast-defined category, not a ' +
                'separate entity; at 10–19% blasts that category is MDS/AML.'].filter(Boolean).join(' ');
        },
        caution: function (f) { return [dxMdsIbCaution(f), dxMdsCaution()(f)].filter(Boolean).join(' '); },
        check: function (f) { return [dxMdsIbCheck(f), dxMdsCheck(f)].filter(Boolean).join(' '); }
    },

    /* ---- Morphologically defined ----------------------------------------- */
    {
        id: 'mdsH',
        family: 'mds',
        /* "hMDSs represent about 10-15% of all MDSs." Comparable to MDS-biTP53 and
           well behind MDS-LB, which matters because these two are the pair the
           engine most often has to separate — hypoplastic MDS used to headline
           over MDS-LB purely by having one fewer way to be unsure. */
        prior: dxMdsPrior(-4),
        priorReason: 'hypoplastic MDS is 10-15% of MDS',
        who: 'MDS, hypoplastic (MDS-h)',
        icc: 'MDS, NOS with hypocellularity',
        requires: [
            ['marrow cellularity <30%, or <20% at age ≥70', dxHypoplasticCellularity],
            /* The blood limb is what implements this box's "not fulfilling
               criteria for MDS with increased blasts", and it has to be here
               rather than as an exclude: MDS-IB1 starts at 2% BLOOD blasts, so a
               hypocellular marrow with 3% marrow blasts and 3% blood blasts used
               to satisfy this rule and MDS-IB1 at once. With both limbs the two
               partition exactly, and no cross-exclude is needed in either
               direction — which matters, because MDS-IB is hypocellular in a
               minority of cases and must never acquire a cellularity clause. */
            dxGate.lowBlastsBoth,
            dxGate.myeloidOrMegDysplasia,
            dxMdsSoftCytopenia.asked
        ],
        expects: [dxMdsSoftCytopenia.expected],
        condition: dxMdsCondition,
        excludes: [
            dxExcludeAmlDefining,
            dxExcludeBiTp53,
            dxExcludeMdsAuerRods,
            ['del(5q) defines this case', dxMds5qTakesCase],
            ['SF3B1 defines this case', dxMdsSf3b1TakesCase]
        ],
        /* THE LADDER, and note what is NOT on it. `markedly hypocellular for age`
           used to score +3 and has been removed: every cellularity band's floor is
           at least 30%, so once the gate is <30% (or <20%) the support is implied
           by the gate on every case where the age is known — the "gate said twice"
           deviation. Its label was wrong too; "markedly" lives in
           f.cellularity.severity, which no rule reads.

           Multilineage dysplasia is kept although this chapter publishes no
           frequency for it, because it is what separates hMDS from aplastic
           anemia — the one differential this entity is really about. */
        supports: [
            ['multilineage dysplasia', 2, function (f) { return dxAtLeast(f.dysplasia.count, 2); }],
            /* Desirable: "detection of a clonal cytogenetic and/or molecular
               abnormality" — the same clause mdsLB and the MDS-IB rules carry. */
            /* THE SHARED CLAUSE, WHICH THIS RULE HAD A PRIVATE COPY OF — WITHOUT THE
               CARVE-OUT. dxMdsIbClonal drops the somatic limb when the only clone IS
               a myelodysplasia-related mutation, because dxLikelihood.mrMutation
               already pays every mds rule +2 for that. The copy here did not, so a
               lone SRSF2 or ASXL1 variant scored +4 and printed "a clonal cytogenetic
               or molecular abnormality +2" directly above "myelodysplasia-related
               mutation (SRSF2) +2" on one card. Two rules carried the uncarved copy;
               both now read the shared one. */
            dxMdsIbClonal,
            /* "a lower median white blood cell count (2.4 vs 3.7 × 10^9/L, P = 0.002)"

               THE THRESHOLD WAS 3, WHICH IS A MIDPOINT THE CHAPTER NEVER STATES.
               Both of its numbers were sitting in the comment above the clause and
               neither was used; 3 is what you get by splitting the difference, and
               splitting a difference is inventing a threshold.

               ONE POINT, AND ONE RUNG. Half of this entity is under 2.4 because that is
               its median, and so is something like a quarter of every other type, whose
               median is 3.7: twice as likely, which is one point. It was three, with a
               second point for 2.4-3.7, where the two groups barely differ, and the
               neutropenia that makes the count low was paid again in the registry. A
               pancytopenia of 2.0 led with hypoplastic MDS before anybody had seen the
               marrow. */
            ['white cell count below 2.4 ×10⁹/L (this entity’s median)', 1, function (f) {
                return dxBelow(f.counts.wbc, 2.4);
            }],
            /* "Patients are usually younger than those with other MDS types." This
               is a point mdsLB deliberately does NOT have — its eighth-decade peak
               is true of MDS as a whole — and it is legitimate here for exactly the
               opposite reason: youth discriminates WITHIN the family. */
            ['younger than the usual age for MDS', 1, function (f) {
                return dxBelow(f.age, 60);
            }],
            /* "More low- and intermediate-risk cytogenetic changes such as trisomy
               8 and del(20q)", against the −7 / complex karyotype that dominate the
               blast-defined types. */
            ['trisomy 8 or del(20q)', 1, function (f) {
                return dxAnyOf([dxAbn(f, 'trisomy8'), dxAbn(f, 'del20q')]);
            }],
            /* *** THIS CLAUSE POINTED THE WRONG WAY AND THE RULE'S OWN CAUTION SAID
               SO. *** It read `['ring sideroblasts >5% of erythroid precursors', 1]`,
               sourced to "Iron stain on the bone marrow aspirate is helpful to
               identify an increased proportion (> 5%) of ring sideroblasts" — a
               sentence about which STAIN TO ORDER, not about what the finding means.
               The very next sentence in the chapter is the meaning: "If the
               percentage of ring sideroblasts exceeds 15%, then MDS with low blasts
               and SF3B1 mutation should be considered." And the introduction settles
               the field rate outright — MDS-SF3B1 "includes > 90% of cases of MDS
               with >= 5% ring sideroblasts".

               So ring sideroblasts above 5% point at MDS-SF3B1, not at this entity,
               and this rule was paying itself a point for its rival's finding. Now
               negative, and only -1 because hypoplastic MDS is not incompatible with
               a few ring sideroblasts — it is simply not what they suggest. */
            ['ring sideroblasts >5% of erythroid precursors (which suggest MDS-SF3B1)', -1,
                function (f) {
                    return f.ringSideroblasts.pct === null ? null : f.ringSideroblasts.pct > 5;
                }],
            // "Reticulin fibrosis is rare."
            ['reticulin fibrosis MF-2 or MF-3 (rare in hypoplastic MDS)', -2, function (f) {
                return dxBandAtLeast(f.fibrosis.grade, 2);
            }],
            /* "The presence of micromegakaryocytes is rare."

               −2, AND THE −1 WAS ARGUED AGAINST AN ENTITY THAT IS NOT IN THIS TABLE.
               The halving was justified by aplastic anemia — "the same finding is
               real evidence AGAINST aplastic anemia, which is this entity's main
               differential" — which is true clinically and irrelevant to a score.
               A weight ranks this rule against the rules the engine can actually
               offer, and among those the finding runs the other way in every one:
               MDS-F calls it "characteristic", MDS-IB "almost invariably present",
               and MDS-5q and MDS-LB both score it. Rare here, common in all of them.

               The aplastic-anemia point is real and belongs in the caution, which
               already recommends the PNH clone and the cytogenetics. */
            ['micromegakaryocytes (rare in hypoplastic MDS)', -2, function (f) {
                const named = f.megakaryocytes.named.concat(f.dysplasia.megakaryocytic.features);
                if (named.indexOf('micromegakaryocytes') !== -1) return true;
                return f.megakaryocytes.assessed ? false : null;
            }]
        ],
        diverges: function () { return true; },
        divergence: 'ICC treats hypocellularity as a qualifier, not a separate entity.',
        /* THE ONE MDS TYPE WITH A NON-NEOPLASTIC DIFFERENTIAL OF ITS OWN, which
           is why it gets a sentence the rest of the family does not. Hypoplastic
           MDS, aplastic anemia and paroxysmal nocturnal hemoglobinuria share a
           T cell-mediated attack on hematopoietic stem and progenitor cells,
           several morphologic features, and an association with clonal
           hematopoiesis — so the three overlap in exactly the marrow that
           reaches this rule. */
        caution: function (f) {
            const notes = ['Aplastic anemia and PNH are the main differentials; flow cytometry ' +
                'for a PNH clone is recommended.'];

            if (f.genetics.somaticGenes.indexOf('PIGA') !== -1) {
                notes.push('Without definite features of MDS, the PIGA mutation would favor PNH.');
            }

            /* The chapter's four predisposition groups, as an NGS panel would
               report them. Named and never gated, because this application cannot
               tell a germline variant from a somatic one. */
            const predisposition = dxMdsHPredisposition(f);
            if (predisposition.length) {
                notes.push('Germline testing should be considered for the ' +
                    addCommas(predisposition) + (predisposition.length > 1 ? ' variants.' : ' variant.'));
            }

            /* Same clause mdsLB carries: once dxMdsSf3b1TakesCase is an exclude, a
               SEQUENCED SF3B1 case can no longer reach this rule at all. */
            if (dxAtLeast(f.ringSideroblasts.pct, 15) === true && f.genetics.sf3b1 === null) {
                notes.push('SF3B1 testing is recommended given ring sideroblasts of 15% or more.');
            }

            notes.push(dxMdsCaution({ secondaryCauses: true })(f));
            return notes.filter(Boolean).join(' ');
        },
        /* THE ONE MDS TYPE WITH A NON-NEOPLASTIC DIFFERENTIAL OF ITS OWN. What
           separates it from aplastic anemia is for the pathologist to weigh, so it
           is said here rather than in the report. */
        check: function (f) {
            const notes = ['At very low cellularity hypoplastic MDS and aplastic anemia may be ' +
                'indistinguishable on morphology; erythroid dysplasia alone does not support ' +
                'MDS-h. FISH for MDS-associated abnormalities helps if cytogenetics fail.'];
            if (!dxMdsHPredisposition(f).length) {
                notes.push('Exclude an inherited marrow failure syndrome (GATA2, DDX41, Fanconi ' +
                    'anemia, telomere genes) in a younger patient; germline status and family ' +
                    'history are not recorded here.');
            }
            notes.push(dxMdsCheck(f));
            return notes.join(' ');
        }
    },
    {
        id: 'mdsLB',
        family: 'mds',
        /* "MDS-LB-SLD accounts for 15-20% of MDS cases, and MDS-LB-MLD for 30%" —
           45-50% together, the commonest myelodysplastic neoplasm by some way, so
           one doubling under the family.

           IT WAS CAPPED LEVEL WITH THE ENTITIES IT DEFERS TO, on the reasoning that
           a leftover is common by construction. The cap is off. MDS-LB is what a
           dysplastic marrow with low blasts IS until a karyotype or a panel says
           otherwise, so while those are out it should lead at its real share; and
           once MDS-5q, MDS-SF3B1 or MDS-biTP53 is shown, its own exclusions take it
           off the list. See DX_PRIOR_BAND in MarrowDxKernel.js. */
        prior: dxMdsPrior(-2),
        priorReason: 'MDS-LB is 45-50% of MDS, the commonest type',
        who: 'MDS with low blasts (MDS-LB)',
        icc: null,   // filled per case: SLD vs MLD
        requires: [
            dxGate.lowBlastsBoth,
            dxGate.dysplasia,
            dxMdsSoftCytopenia.asked
        ],
        expects: [dxMdsSoftCytopenia.expected],
        condition: dxMdsCondition,
        /* MDS-LB IS THE RESIDUAL CATEGORY. A case with a defining genetic
           abnormality is that entity, not this one — so the genetically defined
           categories exclude it outright rather than merely outscoring it.
           Without this, a confirmed SF3B1 case still ranked MDS-LB first, because
           generic morphology (multilineage dysplasia + no excess blasts) can
           out-point a single defining criterion. Precedence is categorical here,
           and that is exactly what a gate is for.

           The first two read the superseding rule's CRITERIA rather than its
           lesion — see dxMds5qTakesCase / dxMdsSf3b1TakesCase above for why that
           distinction is the difference between deferring and vanishing.
           mdsTp53 has no disqualifier beyond dxExcludeAmlDefining, so the
           multi-hit clause stays a bare finding. */
        excludes: [
            dxExcludeAmlDefining,
            dxExcludeMdsAuerRods,
            ['del(5q) defines this case', dxMds5qTakesCase],
            ['SF3B1 defines this case', dxMdsSf3b1TakesCase],
            ['multi-hit TP53 defines this case', function (f) { return f.genetics.tp53MultiHit; }],
            /* The box's fifth essential criterion also names hypoplastic MDS, and
               this reads MDS-h's CRITERIA rather than its cellularity alone — the
               same distinction dxMds5qTakesCase exists for, and it became load
               bearing when MDS-h's dysplasia gate narrowed to the granulocytic and
               megakaryocytic lineages. A 15%-cellular marrow whose only dysplastic
               lineage is erythroid is not MDS-h; excluding it here on the
               cellularity alone would leave it with no myelodysplastic candidate.
               Collapsed to a boolean inside the helper, because an untyped
               cellularity is most cases and an unknown here would unconfirm the
               residual category on all of them. */
            ['the criteria for MDS, hypoplastic are met', dxMdsHTakesCase]
        ],
        /* THE LADDER. `no excess blasts` used to sit here and was dxGate.lowBlasts
           said a second time — the deviation this file's other supports headers
           name. What replaces it is the box's two DESIRABLE criteria (desirable,
           so points and never gates) and two frequencies the chapter publishes.
           The eighth-decade age peak is deliberately absent: it is true of MDS as
           a whole, and a point that does not discriminate within the family is
           noise in the ranking. */
        supports: [
            ['multilineage dysplasia', 3, function (f) { return dxAtLeast(f.dysplasia.count, 2); }],
            /* `count` is a FLOOR, not a count — summariseDysplasia returns it as
               soon as any one lineage has an answer — so single-lineage dysplasia
               is a claim only once all three have been assessed. Multilineage is
               the safe direction: two dysplastic lineages are multilineage whatever
               the third turns out to be. */
            /* PAID AT ONE LINEAGE WHETHER OR NOT THE OTHER TWO WERE READ. As evidence the
               finding is that there IS dysplasia; whether it is single-lineage is a question
               about the name, and whoFor asks it with all three assessed. An aspirate where
               only the erythroid row had been filled in was earning nothing for it. */
            ['dysplasia in one lineage', 2, function (f) {
                return f.dysplasia.count === null ? null : f.dysplasia.count === 1;
            }],
            // Desirable: "hypercellular bone marrow for age". "The bone marrow is
            // usually hypercellular", so this is likelihood and not a gate restated.
            /* +1, not +2. "The bone marrow is usually hypercellular" — near-universal
               in the entity, which sets `against` and not `for`, and common right
               across the field: MDS-IB "usually shows hypercellular bone marrow"
               (+1), MDS-SF3B1 "typically hypercellular" (+1). The kernel's point
               ladder names a hypercellular marrow as its own example of the
               genuinely small `for`. At +2 this was a standing point to the RESIDUAL
               category over the defined ones on a finding all three share — and the
               one hypocellular rival, MDS-h, is already removed by an exclude. */
            ['hypercellular marrow for age', 1, function (f) { return f.cellularity.hyperForAge; }],
            /* Desirable: "detection of clonal cytogenetic and/or molecular
               abnormality" — the criterion asks whether the hematopoiesis is
               clonal, so any named abnormality or any somatic variant answers it.
               The myelodysplasia-related subset is already scored by the engine's
               family bonus; this catches a clonal karyotype or a non-MR variant. */
            /* THE SHARED CLAUSE, WHICH THIS RULE HAD A PRIVATE COPY OF — WITHOUT THE
               CARVE-OUT. dxMdsIbClonal drops the somatic limb when the only clone IS
               a myelodysplasia-related mutation, because dxLikelihood.mrMutation
               already pays every mds rule +2 for that. The copy here did not, so a
               lone SRSF2 or ASXL1 variant scored +4 and printed "a clonal cytogenetic
               or molecular abnormality +2" directly above "myelodysplasia-related
               mutation (SRSF2) +2" on one card. Two rules carried the uncarved copy;
               both now read the shared one. */
            dxMdsIbClonal,
            /* Anemia moved to dxLikelihood.anemia, which carries the same ">70%"
               figure alongside every other entity's rate — MDS-SF3B1's 57%, and
               the MDS-IB chapter naming it as merely one of three cytopenias. The
               number only discriminates when it can be read against its rivals'
               numbers, which is the whole reason that table is keyed by input. */
            // "The erythrocytes frequently show anisopoikilocytosis with macrocytosis."
            ['macrocytosis', 1, function (f) { return f.counts.macrocytic; }]
        ],
        /* MDS-LB-RS — AN ACCEPTABLE ALTERNATIVE NAME, NOT A SEPARATE ENTITY.
           MDS-SF3B1 now captures >90% of the cases that used to be called MDS with
           ring sideroblasts, so WHO-HAEM5 retained "MDS with low blasts and ring
           sideroblasts" only "for cases with wildtype SF3B1 and/or >=15% ring
           sideroblasts" — to keep the classification usable where sequencing is
           not available, and to leave somewhere for the rare cases driven by a
           different splicing component.

           "AND/OR" IS LOAD-BEARING, so both halves stand alone: a wildtype-SF3B1
           marrow with ring sideroblasts at any percentage qualifies, and so does
           one at >=15% where SF3B1 was never sequenced. What neither half allows
           is ring sideroblasts nobody looked for — iron stain state null gives the
           plain name, since the alternative asserts a finding.

           SF3B1-MUTATED CASES CANNOT REACH HERE AT ALL: mdsLB excludes them
           outright as the residual category, so this can never quietly rename the
           entity that supersedes it. */
        whoFor: dxWhoMdsLb,
        iccFor: dxIccMdsNos,
        /* A divergence of NAME and not of criteria, which is the useful thing to
           say: the diagnosis line prints both names, and the reader should know
           there is nothing to reconcile between them. */
        diverges: function () { return true; },
        divergence: 'Names only: the criteria are the same. WHO-HAEM5 names it by blast level, ICC ' +
            'as the residual MDS, NOS; both subtype by single versus multilineage dysplasia.',
        caution: function (f) {
            const notes = [];

            /* MEGALOBLASTOID CHANGE ON ITS OWN DOES NOT ESTABLISH DYSERYTHROPOIESIS
               — the chapter says so in as many words — and it is the morphologic
               signature of the very deficiency the fourth essential criterion asks
               to be excluded. findingDysplasia leaves the lineage open on it, so this
               rule stays on the list with its dysplasia gate unanswered and says why. */
            if (f.dysplasia.erythroid.features.length === 1 &&
                f.dysplasia.erythroid.features[0] === 'megaloblastoid') {
                notes.push('Megaloblastoid change alone does not establish dyserythropoiesis; ' +
                    'vitamin B12 and folate deficiency should be excluded.');
            }

            /* "Identification of rare (≤1%) peripheral blood blasts in conjunction
               with <5% blasts in the bone marrow does not alter the classification.
               However, the finding of rare blasts in the peripheral blood on two
               separate occasions may qualify as MDS with excess blasts." The app
               records one occasion and has no view of a prior differential, so the
               second sentence can only ever be a prompt. */
            if (f.blasts.blood !== null && f.blasts.blood > 0 && f.blasts.blood < 2) {
                notes.push('Rare circulating blasts do not change the classification, but if ' +
                    'seen on two occasions the case may qualify as MDS-IB1.');
            }

            /* Ring sideroblasts "are typically <15% of erythroid precursors" in
               this category. Above that with SF3B1 never sequenced, whoFor above
               quietly renames the case MDS-LB-RS — an acceptable alternative name
               that exists precisely for where sequencing is unavailable, so the
               reader should be told sequencing would settle it. */
            if (dxAtLeast(f.ringSideroblasts.pct, 15) === true && f.genetics.sf3b1 === null) {
                notes.push('SF3B1 testing is recommended; a mutation would reclassify the case ' +
                    'as MDS-SF3B1.');
            }

            notes.push(dxMdsCaution({ secondaryCauses: true })(f));
            return notes.filter(Boolean).join(' ');
        },
        check: dxMdsCheck
    }

);
