/* ============================================================================
   MarrowDxMpn.js — the myeloproliferative neoplasms

   Split out of the single MarrowDx.js; see MarrowDxKernel.js for the file
   header, the point ladder and the three-valued contract every rule here
   depends on. dxMpn is also read by the CMML rule, so this file must load before MarrowDxMdsMpn.js.
   ========================================================================= */

/* ---------------------------------------------------------------------------
   The myeloproliferative gates

   THE ONE RULE THAT SHAPES THIS WHOLE SECTION: fibrosis grade may gate,
   megakaryocyte morphology may only score. Fibrosis grading reproduces at kappa
   >=0.8 across observers (Kvasnicka, Histopathology 2016; Mod Pathol 2014), while
   the ET-versus-prefibrotic-PMF morphologic call reproduces at kappa 0.41 with six
   observers reaching full consensus on 13% of cases (European Bone Marrow Working
   Group, Haematologica 2012;97:360). Weighting the two alike would assert a
   confidence the reference standard does not have. See dxUnresolvedPair() for what
   the engine does instead when those two candidates end up level.
------------------------------------------------------------------------------ */

const dxMpn = {
    /* Categorical in every classification: BCR::ABL1 makes the case CML, and its
       ABSENCE is a requirement of PV, ET and PMF. Note this is the negative that
       OPENS those three — which is why ancBcrAbl() reports "negative" as a real
       false and "pending" as null. */
    noBcrAbl: ['BCR::ABL1 not detected', function (f) { return dxNot(f.drivers.bcrAbl); }],
    driver: ['JAK2, CALR or MPL mutation', function (f) { return f.drivers.anyDriver; }],
    notFibrotic: ['reticulin fibrosis below MF-2', function (f) {
        return dxNot(dxBandAtLeast(f.fibrosis.grade, 2));
    }],
    fibrotic: ['reticulin fibrosis MF-2 or MF-3', function (f) {
        return dxBandAtLeast(f.fibrosis.grade, 2);
    }]
};

/* MAJOR CRITERION 3, AND IT IS A THREE-WAY DISJUNCTION WHOSE THIRD LIMB IS A
   NEGATIVE. Verbatim, and identical in both boxes:

     "JAK2, CALR, or MPL mutation or presence of another clonal marker or
      ABSENCE OF REACTIVE BONE MARROW FIBROSIS"

   The rule had this as `dxMpn.driver` — a bare requirement for a driver mutation
   — and that is the fourth MPN chapter in a row to correct the SHAPE of the
   accepted paths rather than a threshold. The cost was not subtle. A driver is
   absent in 5-10% of PMF by this chapter's own molecular figures (JAK2 ~60%,
   CALR 25-35%, MPL 5-10%), so `anyDriver === false` FAILED the gate and put
   triple-negative primary myelofibrosis in the `excluded` bucket — removed from
   the differential outright, on a marrow with MF-3 and classic atypical
   megakaryocytes. The `pmf` rule already carried a support clause and a caution
   written FOR that case; neither could ever fire, which is the contradiction
   that should have given it away.

   THE THIRD LIMB CANNOT BE ANSWERED HERE AND MUST THEREFORE BE NULL, never
   false. "Absence of reactive bone marrow fibrosis" is a clinical exclusion —
   footnote d lists infection, autoimmune and other chronic inflammatory
   conditions, hairy cell leukaemia and other lymphoid neoplasms, metastatic
   malignancy, and toxic myelopathy — and this app records none of them. Since
   dxAnyOf is true as soon as anything is true and false only when EVERYTHING is
   false, a permanently null limb makes this criterion unfailable: met when a
   driver or another clonal marker is present, unknown otherwise. That is the
   honest reading. The criterion is genuinely open on a triple-negative case
   until someone excludes the reactive causes, and the caution on `pmf` is what
   asks them to.

   ANOTHER CLONAL MARKER is any somatic mutation or any clonal cytogenetic
   abnormality. Footnote c names the intended search — "ASXL1, EZH2, TET2, IDH1,
   IDH2, SRSF2, and SF3B1 mutations ... may be of help in determining the clonal
   nature of the disease" — with "e.g.", so it is an illustration and not a list
   to match against. Any reported somatic variant is a clonal marker. */
function dxPmfClonality(f) {
    const cytogeneticClone = f.genetics.abnormalities.length ? true
        : (f.genetics.karyotypeStatus === 'resulted' ? false : null);
    return dxAnyOf([
        f.drivers.anyDriver,
        f.genetics.anySomatic,
        cytogeneticClone,
        null                        // absence of reactive fibrosis — not recordable here
    ]);
}

/* MPN-NOS's clonality criterion, and THE FIFTH SHAPE CORRECTION FROM A PASTED
   CHAPTER: the rule gated on `dxMpn.driver` — a bare JAK2/CALR/MPL requirement
   — where Box 2.14 (docs/who/mpn-nos.md) reads "presence of driver mutations
   such as JAK2, CALR, or MPL mutations, OR ANOTHER CLONAL MARKER", and ICC
   Table 9 writes the same two limbs. So a triple-negative marrow whose
   clonality was a TET2 mutation or a clonal karyotype was `excluded` from the
   residual category outright — the same first-limb-only error PMF's criterion
   had, caught the same way.

   Footnote c names the intended search (ASXL1, EZH2, TET2, IDH1, IDH2, SRSF2,
   SF3B1, and ABL1 translocations) with "e.g.", so any somatic variant or clonal
   cytogenetic abnormality counts. UNLIKE PMF's criterion there is no third
   limb: with drivers, panel and karyotype all resulted negative, this is a real
   false, and the residual category genuinely closes. */
function dxMpnUClonality(f) {
    const cytogeneticClone = f.genetics.abnormalities.length ? true
        : (f.genetics.karyotypeStatus === 'resulted' ? false : null);
    return dxAnyOf([f.drivers.anyDriver, f.genetics.anySomatic, cytogeneticClone]);
}

/* NO DRIVER AND NO OTHER CLONE, as evidence against ET and both stages of PMF alike. By
   the chapters' own figures the three drivers account for 80-100% of ET and 90-100% of PMF,
   and a reactive marrow has none of them. Only ET was charged, so a thrombocytosis with a
   negative panel ranked prefibrotic PMF above ET, which is four times as common. PMF can still
   be diagnosed this way ("absence of reactive bone marrow fibrosis"), so it is a weight. */
const DX_MPN_NO_CLONE_POINTS = -4;

function dxMpnNoClone(f) { return dxNot(dxMpnUClonality(f)); }

/* Whether the megakaryocytes look like an MPN's at all, in either pattern. Which pattern is
   the poorly reproducible half of the question; whether there is one is not. */
function dxMpnMegAtypia(f) {
    const m = f.megakaryocytes;
    if (m.etLike === true || m.pmfLike === true) return true;
    return m.etLike === false && m.pmfLike === false ? false : null;
}

/* MAJOR CRITERION 1 OF BOTH STAGES, ASKED AND NOT ENFORCED. It was a hard gate on the PMF
   pattern, against this section's own rule that megakaryocyte morphology may only score, so a
   fibrotic marrow with a CALR mutation and megakaryocytes described in ET's words had PMF
   removed from the list and CHIP at the head of it. The PMF pattern keeps its points below
   and prefibrotic PMF is charged for the ET one; what costs either stage most of its rank is
   megakaryocytes with neither, which is what the secondary fibroses show.

   PROLIFERATION IS THE OTHER HALF OF THE SAME CRITERION, AND NEITHER STAGE READ IT: "the
   megakaryocytes are increased in number" (docs/who/mpn-pmf.md, of both). The atypia carried
   the whole charge, so megakaryocytes that were increased and unremarkable cost as much as
   megakaryocytes that were neither, and a JAK2-mutated marrow with MF-2 fibrosis tied with
   MDS with low blasts. Prefibrotic PMF is charged for the number exactly as ET is, because it
   does not separate the two; the overt stage has no such partner and is also paid for it.

   THE TWO CHARGES DO NOT ADD UP IN FULL. A reader who has missed the atypia will often have
   missed the increase with it, so a marrow with neither costs one point more than the atypia
   alone, and not both. */
const dxPmfSoftMegakaryocytes = dxSoftGate('megakaryocytic atypia (major criterion 1)', -4, dxMpnMegAtypia);
function dxPmfMegakaryocyteNumber(points, against) {
    return ['increased megakaryocytes (major criterion 1)', points,
        function (f) { return dxMpnMegAtypia(f) === false ? -1 : against; },
        function (f) { return f.megakaryocytes.increased; }];
}

/* WHAT THE NAME OF EITHER STAGE ASSERTS AND THE CASE HAS NOT SHOWN, for the conditional
   sentence. The stage is the reticulin grade, and a driver mutation can put the entity first
   before anyone has stained for it. The other is the criterion above, now that megakaryocytes
   read without atypia no longer take the entity off the list. */
function dxPmfCondition(stage, stageText) {
    return function (f) {
        return [
            stage[1](f) === true ? '' : stageText,
            dxMpnMegAtypia(f) !== false ? ''
                : (f.megakaryocytes.increased === true ? 'megakaryocytic atypia is present on review'
                    : 'megakaryocytic proliferation and atypia are present on review')
        ].filter(Boolean).join(' and ');
    };
}

/* PMF's minor criteria. THE TWO BOXES DO NOT CARRY THE SAME LIST, and the code
   had the difference backwards: it passed `includeLeuko` true for BOTH stages on
   the belief that "WHO-HAEM5 additionally lists it for the prefibrotic stage".
   The chapter refutes that. Its prefibrotic box has FOUR minors — anaemia,
   leukocytosis, splenomegaly, LDH — and its fibrotic box has those four plus
   LEUKOERYTHROBLASTOSIS. Leukoerythroblastosis is a minor criterion of overt
   disease only, in WHO-HAEM5 as well as in ICC 2022.

   It is the right way round clinically too, which is why it read as plausible:
   the fibrotic chapter opens "the peripheral blood smear shows anisopoikilocytosis
   of red blood cells, dacrocytes (teardrop forms), and leukoerythroblastosis",
   while the prefibrotic one says only "thrombocytosis and/or leukocytosis". */
function dxPmfMinors(f) {
    return [
        ['anemia not attributable to a comorbid condition', f.cytopenia.anemia],
        ['leukocytosis >=11 x10^9/L', f.counts.leukocytosis],
        ['palpable splenomegaly', f.clinical.splenomegaly],
        ['LDH above the reference range', f.clinical.ldhElevated]
    ];
}

/* "There is no significant dysplasia in erythroid or granulocytic precursors at the time of
   initial diagnosis" (docs/who/mpn-pmf.md, overt stage; the prefibrotic paragraph says the
   same). ET and PV carry this clause over all three lineages. */
const dxPmfNoDysplasia = ['no dysplasia in the erythroid or granulocytic lineage', 0, -3, function (f) {
    return dxNot(dxAnyOf([f.dysplasia.erythroid.atLeast10, f.dysplasia.myeloid.atLeast10]));
}];

function dxPmfMinorAny(f, includeLeuko) {
    const values = dxPmfMinors(f).map(function (m) { return m[1]; });
    if (includeLeuko) values.push(f.leukoerythroblastosis);
    return dxAnyOf(values);
}

function dxPmfMinorsMet(f, includeLeuko) {
    const met = dxPmfMinors(f).filter(function (m) { return m[1] === true; })
        .map(function (m) { return m[0]; });
    if (includeLeuko && f.leukoerythroblastosis === true) met.push('leukoerythroblastosis');
    return met;
}

/* CML phase. WHO-HAEM5 ABOLISHED accelerated phase — it has chronic and blast
   only, and treats 10-19% blasts and >=20% basophils as high-risk features of
   chronic phase. ICC 2022 retained all three and uses those same numbers to define
   accelerated phase. So the findings are identical and only the name moves, which
   is exactly the case dxDiagnosisLine exists to print both halves of. */
function dxCmlBlastPhase(f) {
    return dxBlastAtLeast(f, DX_BLAST_AML);
}

/* 10% up to but not including 20: a count of 19.4% was in neither phase. */
function dxCmlAccelerated(f) {
    return dxAnyOf([
        dxAllOf([dxBlastAtLeast(f, DX_BLAST_ICC), dxNot(dxBlastAtLeast(f, DX_BLAST_AML))]),
        dxAtLeast(f.counts.basophilPct, 20)
    ]);
}

/* ---------------------------------------------------------------------------
   PV's FOOTNOTE b — the route that skips the bone marrow biopsy

   "Major criterion 2 (bone marrow biopsy) may not be required in patients with
   sustained absolute erythrocytosis (haemoglobin concentrations of > 18.5 g/dL in
   men or > 16.5 g/dL in women, or haematocrit values of > 55.5% in men or > 49.5%
   in women) if major criterion 3 and the minor criterion are present."

   A SECOND, HIGHER SET OF THRESHOLDS than major criterion 1's, and the two are
   easy to conflate: 16.5 is the male DIAGNOSTIC hemoglobin and also the female
   WAIVER hemoglobin. Named separately so neither can be read as the other.

   Same sex-straddle rule as findingErythrocytosis: with no sex recorded the answer
   is given only where the two thresholds agree, because picking one would invent
   the patient's sex. */
const DX_PV_WAIVER_HGB_MALE = 18.5;
const DX_PV_WAIVER_HGB_FEMALE = 16.5;
const DX_PV_WAIVER_HCT_MALE = 55.5;
const DX_PV_WAIVER_HCT_FEMALE = 49.5;

function dxPvSustainedErythrocytosis(f) {
    const hgb = f.counts.hgb, hct = f.counts.hct;
    if (hgb === null && hct === null) return null;
    const meets = function (hgbLimit, hctLimit) {
        return (hgb !== null && hgb > hgbLimit) || (hct !== null && hct > hctLimit);
    };
    const asMale = meets(DX_PV_WAIVER_HGB_MALE, DX_PV_WAIVER_HCT_MALE);
    const asFemale = meets(DX_PV_WAIVER_HGB_FEMALE, DX_PV_WAIVER_HCT_FEMALE);
    if (f.clinical.sex === 'male') return asMale;
    if (f.clinical.sex === 'female') return asFemale;
    return asMale === asFemale ? asMale : null;
}

/* THE JAKPOT RULE: which erythrocytosis is likely to carry a JAK2 mutation, from the CBC.

   Chin-Yee, J Gen Intern Med 2023;38:1828: 901 patients referred for a raised
   hemoglobin. Of those meeting none of the three (red cells > 6.45, platelets > 350,
   neutrophils > 6.2), 1.2% carried a JAK2 mutation in the derivation cohort and nobody
   did in the validation cohort. The rule would have spared over half of the tests, so
   about half of the unmutated meet one of the three: meeting it is weak evidence and
   meeting none of it is strong. */
function dxJakpot(f) {
    const over = function (value, limit) { return value === null ? null : value > limit; };
    return dxAnyOf([over(f.counts.rbc, 6.45), over(f.counts.plt, 350), over(f.counts.anc, 6.2)]);
}

/* Major criterion 2, with footnote b applied. Returns NULL rather than TRUE when
   the waiver fires — the marrow criterion genuinely has not been met, and claiming
   otherwise would be a worse lie than the one it replaces. Exactly the shape
   dxWaive uses for the MDS mild-anemia sentence. */
function dxPvMarrowCriterion(f) {
    const panmyelosis = f.cellularity.hyperForAge;
    if (panmyelosis !== false) return panmyelosis;
    const waived = dxAllOf([dxPvSustainedErythrocytosis(f), f.drivers.jak2, f.clinical.epoSubnormal]);
    return waived === true ? null : panmyelosis;
}

/* CNL's white count threshold, and the cleanest numeric divergence in the MPN
   family: WHO-HAEM5 requires >=25 x10^9/L of every case, ICC 2022 lowers it to
   >=13 when CSF3R T618I or another activating CSF3R mutation is present. Gated on
   the more permissive reading so an ICC-eligible case is not silently dropped; the
   divergence is then named in the comment. */
const DX_CNL_WBC_WHO = 25;
const DX_CNL_WBC_ICC_CSF3R = 13;

function dxCnlIccOnly(f) {
    return dxAllOf([
        f.drivers.csf3r,
        dxAtLeast(f.counts.wbc, DX_CNL_WBC_ICC_CSF3R),
        dxNot(dxAtLeast(f.counts.wbc, DX_CNL_WBC_WHO))
    ]);
}


/* ---------------------------------------------------------------------------
   The MPN comments

   THE GENERIC OPENING IS THE MDS ONE - dysplasia and blasts - and on an MPN it
   said the wrong thing or nothing. "Blasts are not increased (1%)." was the
   whole findings statement for polycythemia vera, essential thrombocythemia and
   both stages of PMF, and CML's dwarf megakaryocytes (a dysplastic descriptor on
   the form) came out as "Megakaryocytic dysplasia is present". An MPN is decided
   by a blood count, the megakaryocytes and, for PMF, the reticulin, so those are
   what its comment states. Built only from what the case has: a count that was
   never pasted is left out, never written as normal.
------------------------------------------------------------------------------ */

function dxMpnBloodSentence(items) {
    const list = items.filter(Boolean);
    return list.length ? `The blood shows ${addCommas(list)}.` : '';
}

/* The marrow clause list ends with the blasts, stated either way: on an MPN a
   blast count is about phase and progression, not about the classification. */
function dxMpnMarrowSentence(f, features) {
    const items = features.filter(Boolean);
    if (f.blasts.marrow !== null) {
        items.push(dxBelow(f.blasts.marrow, 5) === true ? 'no increase in blasts'
            : `${dxPct(f.blasts.marrow)}% blasts${dxBlastBasis(f)}`);
    } else if (f.blasts.marrowBand) {
        items.push(dxMarrowBlastAtLeast(f, 5) ? 'increased blasts' : 'no increase in blasts');
    }
    const cell = f.cellularity.hyperForAge === true ? 'hypercellular for age'
        : (f.cellularity.hypoForAge === true ? 'hypocellular for age'
            : (f.cellularity.quality === 'normocellular' ? 'normocellular for age' : ''));
    if (cell) return items.length ? `The marrow is ${cell}, with ${addCommas(items)}.` : `The marrow is ${cell}.`;
    return items.length ? `The marrow shows ${addCommas(items)}.` : '';
}

const dxMpnCounts = {
    wbc: function (f) { return `${f.counts.wbc} × 10⁹/L`; },
    plt: function (f) { return `${f.counts.plt} × 10⁹/L`; },
    hgb: function (f) { return `hemoglobin ${f.counts.hgb} g/dL`; }
};

function dxMpnLeukocytosis(f) {
    return f.counts.leukocytosis === true ? `leukocytosis (${dxMpnCounts.wbc(f)})` : '';
}
function dxMpnThrombocytosis(f) {
    return f.counts.thrombocytosis === true ? `thrombocytosis (${dxMpnCounts.plt(f)})` : '';
}
function dxMpnAnemia(f) {
    return f.cytopenia.anemia === true && f.counts.hgb !== null ? `anemia (${dxMpnCounts.hgb(f)})`
        : (f.cytopenia.anemia === true ? 'anemia' : '');
}

/* "increased numbers of large, mature megakaryocytes" - the count chip, when it
   was set, in front of whatever the morphology phrase is. */
function dxMpnMegakaryocytes(f, phrase) {
    if (!phrase) return f.megakaryocytes.increased === true ? 'increased megakaryocytes' : '';
    return f.megakaryocytes.increased === true ? `increased numbers of ${phrase}` : phrase;
}
function dxMpnNamed(f, key) { return f.megakaryocytes.named.indexOf(key) !== -1; }

const DX_SECONDARY_FIBROSIS = 'secondary causes of fibrosis (metastatic carcinoma, hairy cell ' +
    'leukemia and other lymphomas, autoimmune myelofibrosis, infection) should be excluded.';

/* MF grade as the reader writes it; a straddling option stays a range. */
function dxMpnFibrosis(f) {
    const g = f.fibrosis.grade;
    if (!g) return '';
    if (g[1] === 0) return 'no increase in reticulin fibrosis';
    return g[0] === g[1] ? `reticulin fibrosis MF-${g[0]}` : `reticulin fibrosis MF-${g[0]} to MF-${g[1]}`;
}

/* The recommendation every non-CML MPN shares while its genetics are out: the
   driver panel that is one of its criteria, and the fusion whose absence is
   another. The panel is not asked for while a molecular study is already
   pending (the pending line covers it); BCR::ABL1 still is, because a karyotype
   does not exclude a cryptic fusion. Silent once both have answered. */
function dxMpnDriverTesting(f) {
    const tests = [];
    if (f.drivers.anyDriver === null && !f.genetics.ngsOutstanding) tests.push('JAK2, CALR and MPL mutation testing');
    if (f.drivers.bcrAbl === null) tests.push('BCR::ABL1 testing');
    if (!tests.length) return '';
    return `${addCommas(tests)} ${tests.length > 1 ? 'are' : 'is'} recommended.`;
}

/* Findings, classification, recommendation. Cautions and the pending line are
   appended by dxComment. */
function dxMpnComment(kind, f, ctx) {
    const rule = ctx.rule;
    const c = f.counts;
    const parts = [];
    if (ctx.mode === 'addendum') parts.push(DX_ADDENDUM_LEAD);

    if (kind === 'cml') {
        parts.push(dxMpnBloodSentence([
            c.leukocytosis === true ? `leukocytosis (${dxMpnCounts.wbc(f)})` +
                (f.immatureGranulocytes.myelocytePeak === true ? ' with a myelocyte peak' : '') : '',
            c.basophilPct !== null && c.basophilPct > 2 ? `basophilia (${dxPct(c.basophilPct)}%)` : '',
            c.eosinophilia === true ? 'eosinophilia' : ''
        ]));
        const dwarf = f.megakaryocytes.hypolobatedPattern.indexOf('smallHypolobated') !== -1;
        parts.push(dxMpnMarrowSentence(f, [
            f.cellularity.predominance === 'myeloid' ? 'granulocytic proliferation' : '',
            dxMpnMegakaryocytes(f, dwarf ? 'small hypolobated megakaryocytes' : ''),
            dxBandAtLeast(f.fibrosis.grade, 1) === true ? dxMpnFibrosis(f) : ''
        ]));
    } else if (kind === 'pv') {
        let red = '';
        if (c.hgb !== null || c.hct !== null) {
            const v = [c.hgb !== null ? `hemoglobin ${c.hgb} g/dL` : '', c.hct !== null ? `hematocrit ${c.hct}%` : '']
                .filter(Boolean).join(', ');
            red = c.erythrocytosis === true ? `erythrocytosis (${v})` : v;
        }
        parts.push(dxMpnBloodSentence([red, dxMpnThrombocytosis(f), dxMpnLeukocytosis(f)]));
        parts.push(dxMpnMarrowSentence(f, [
            dxMpnMegakaryocytes(f, dxMpnNamed(f, 'megPleomorphic') ? 'pleomorphic megakaryocytes' : ''),
            dxMpnFibrosis(f)
        ]));
    } else if (kind === 'et') {
        parts.push(dxMpnBloodSentence([
            c.thrombocytosis === true ? `thrombocytosis (${dxMpnCounts.plt(f)})` : '',
            dxMpnLeukocytosis(f), dxMpnAnemia(f)
        ]));
        const et = f.megakaryocytes.etLike === true
            ? 'large, mature megakaryocytes' + (dxMpnNamed(f, 'megStaghorn') ? ' with hyperlobulated nuclei' : '') +
              (dxMpnNamed(f, 'megLooseClusters') ? ' in loose clusters' : '')
            : '';
        parts.push(dxMpnMarrowSentence(f, [dxMpnMegakaryocytes(f, et), dxMpnFibrosis(f)]));
    } else {
        // Both stages of primary myelofibrosis.
        parts.push(dxMpnBloodSentence([
            dxMpnAnemia(f),
            dxMpnThrombocytosis(f),
            f.cytopenia.thrombocytopenia === true && c.plt !== null ? `thrombocytopenia (${dxMpnCounts.plt(f)})` : '',
            dxMpnLeukocytosis(f),
            f.leukoerythroblastosis === true ? 'a leukoerythroblastic picture' : ''
        ]));
        const atypia = f.megakaryocytes.pmfLike === true
            ? 'atypical megakaryocytes' + (dxMpnNamed(f, 'megDenseClusters') ? ' in dense clusters' : '')
            : '';
        parts.push(dxMpnMarrowSentence(f, [
            kind === 'prePmf' && f.cellularity.predominance === 'myeloid' ? 'granulocytic proliferation' : '',
            dxMpnMegakaryocytes(f, atypia),
            dxMpnFibrosis(f)
        ]));
        if (dxMpnMegAtypia(f) === false) parts.push('No megakaryocytic atypia is identified.');
    }

    const who = rule.whoFor ? rule.whoFor(f) : rule.who;
    const icc = rule.iccFor ? rule.iccFor(f) : rule.icc;
    parts.push(dxClassificationSentence(rule, f, dxNameLine(who, icc)));

    if (kind === 'cml') {
        parts.push('Quantitative BCR::ABL1 RT-PCR is recommended as a baseline for monitoring.');
    } else if (kind === 'pv') {
        const tests = [];
        if (f.drivers.jak2 === null && !f.genetics.ngsOutstanding) tests.push('JAK2 mutation testing (V617F, then exon 12)');
        if (f.clinical.epoSubnormal === null) tests.push('a serum erythropoietin level');
        if (tests.length) parts.push(`${dxCap(addCommas(tests))} ${tests.length > 1 ? 'are' : 'is'} recommended.`);
    } else {
        /* The grade is what separates ET from both stages of PMF, so a case
           named without one asks for it. */
        if (f.fibrosis.grade === null) parts.push('A reticulin stain is recommended to grade the fibrosis.');
        parts.push(dxMpnDriverTesting(f));
    }
    return parts.filter(Boolean).join(' ');
}

/* ---- Myeloproliferative neoplasms ---- */
dxRules.push(
    /* ---- Myeloproliferative neoplasms ------------------------------------ */
    {
        id: 'cml',
        family: 'mpn',
        comment: function (f, ctx) { return dxMpnComment('cml', f, ctx); },
        who: 'Chronic myeloid leukemia, BCR::ABL1-positive',
        icc: null,
        /* THE FIRST PRIOR IN THE TABLE THAT IS A FUNCTION, and CML is the entity
           that earns the seam. "Worldwide, CML has an annual incidence of 1-2
           cases per 100 000 population… The annual incidence increases with age,
           from < 0.1 cases per 100 000 children to >= 2.5 cases per 100 000
           elderly individuals."

           That is a THIRTY-FOLD spread across the age range, inside one entity.
           A single number would be wrong at both ends: it would offer CML too
           readily in a child and too grudgingly in the eighth decade.

           Against MDS's 4.2 per 100 000, 1-2 is about a third as common, which puts
           it at -2 beside polycythemia vera and essential thrombocythemia, whose
           incidences it matches almost exactly. It once sat at +2, the top of the
           band, from comparing a population incidence against shares of MDS.

           Three points further back under 20 rather than five: a marrow taken in a
           child is itself uncommon, so part of the thirty-fold cancels.

           f.age comes from a DOB line in the pasted CBC, so it is null on most
           cases; the untiered value is the overall figure, which is the right thing
           to assume when nobody has said. */
        prior: function (f) {
            return f.age !== null && f.age < 20 ? -5 : -2;    // < 0.1 per 100 000 in children
        },
        priorReason: 'CML incidence is 1-2 per 100 000 person-years, about a third of MDS; ' +
            'rare under 20',
        /* THE ONLY MPN IN THE TABLE THAT IS GENETICALLY DEFINED, and its own name
           says so. Basophilia and splenomegaly point at it and never make it; the
           fusion does. The other six rules deliberately declare nothing here —
           PV's JAK2 criterion has a published waiver (a panmyelotic marrow with
           subnormal erythropoietin), and the driver mutation is one criterion
           among several for the rest, so none of their names asserts a result. */
        definedBy: {
            finding: function (f) { return f.drivers.bcrAbl; },
            phrase: 'the BCR::ABL1 fusion',
            study: 'cytogenetic and molecular'
        },
        requires: [
            ['BCR::ABL1 detected', function (f) { return f.drivers.bcrAbl; }]
        ],
        /* THE BOX HAS TWO ESSENTIAL CRITERIA AND THIS RULE HAD ONE. "Essential:
           peripheral blood neutrophilic leukocytosis; detection of the Ph
           chromosome and/or BCR::ABL1." The leukocytosis was missing outright —
           the same rate of correction the MDS criteria boxes produced, now holding
           for the first MPN chapter read against source.

           IT GOES TO `expects`, NOT TO `requires`, AND THE CHAPTER IS WHY: it
           contradicts its own essential criterion four paragraphs earlier.
           "Atypical presentations include marked thrombocytosis without
           leukocytosis that mimics essential thrombocythaemia or other types of
           myeloproliferative neoplasms." A BCR::ABL1-positive marrow with a normal
           white count is a real presentation the chapter names, and it is exactly
           the case where a reader most needs CML on the list — so a hard gate here
           would delete the diagnosis on the presentation most likely to be missed
           without it. Heavy against, because it genuinely is atypical.

           Granulocytic dysplasia is the mirror image: "Granulocytic dysplasia
           should be absent" and "Dysplastic changes should be absent", said twice,
           once for blood and once for marrow. Still not a gate — the fusion
           defines the entity and a dysplastic BCR::ABL1-positive marrow is still
           CML — but it argues, and it is what separates CML from the atypical
           myeloid neoplasms it can resemble.

           ITS `for` IS ZERO, AND THAT IS THE GENERAL RULE FOR AN ABSENCE. It was 1,
           which paid a point towards chronic myeloid leukemia to every marrow that
           was not dysplastic — which is most marrows, including every reactive one.
           An absence cannot be evidence FOR anything here: the field CML competes
           in is overwhelmingly non-dysplastic, so "no granulocytic dysplasia" has a
           likelihood ratio of about one and its whole weight belongs on the
           `against` side, where dysplasia present really does argue for an atypical
           myeloid neoplasm instead. See the point-ladder note in MarrowDxKernel.js;
           dxLikelihoodAudit() warns if this creeps back.

           The leukocytosis clause has the same shape for a different reason: the
           bare threshold is common in the reactive field, so only its absence
           discriminates. */
        expects: [
            /* `for` 0, AND IT WAS +4. The +4 was priced against the
               myelodysplastic, boundary and acute candidates — but a neutrophilic
               leukocytosis of 11-25 is overwhelmingly REACTIVE, and the reactive
               marrow is in this table as noNeoplasm. Against that field the bare
               threshold has a likelihood ratio near one, and the +4 put CML at the
               top of every infected marrow. What does discriminate is the MAGNITUDE
               (the wbcMagnitude ladder, >= 25 upward, median ~80) and the immature
               population (immatureGranIncreased), both in the registry. The
               `against` stays, and is -5: the chapter's range starts at a white
               count of 12. */
            ['peripheral blood neutrophilic leukocytosis', 0, -5, function (f) {
                return dxAllOf([f.counts.leukocytosis, f.counts.neutrophilia]);
            }],
            ['granulocytic dysplasia absent', 0, -3, function (f) {
                return dxNot(f.dysplasia.myeloid.atLeast10);
            }]
        ],
        /* *** THE HISTOPATHOLOGY PARAGRAPH, READ AGAIN AND IN FULL. ***

           "The peripheral blood shows leukocytosis … due primarily to neutrophils
           in various stages of maturation, with peaks in the proportions of
           myelocytes and segmented neutrophils. … Granulocytic dysplasia should be
           absent. Absolute basophilia and eosinophilia are common."

           The first pass through this paragraph extracted the fourth sentence and
           nothing else — the one clause that is a negative, and the only one that
           does not raise CML above its rivals. The maturation spectrum had no
           clause at all, the basophilia clause existed only at the >= 20%
           high-risk threshold and not at the "common" one the sentence is about,
           and eosinophilia was a single point. What is scored below is the whole
           paragraph plus the marrow one that follows it. */
        supports: [
            /* PATHOGNOMONIC — the top of the ladder. "A myeloproliferative neoplasm
               DEFINED BY the BCR::ABL1 fusion gene"; nothing else in this table is
               compatible with a demonstrated fusion, and every other MPN rule
               excludes it outright. At +4 it was worth three soft morphologic
               findings on a competitor, which is not what "defined by" means. */
            ['BCR::ABL1 is the defining abnormality', 8, function (f) { return f.drivers.bcrAbl; }],
            /* A KARYOTYPE WITHOUT IT IS NEARLY AS TELLING. The t(9;22) or a variant of it is seen
               in all but about 1% of CML (docs/who/mpn-cml.md), and this rule read a normal
               karyotype as nothing at all. Not an exclusion, because the cryptic fusion is what
               FISH and RT-PCR are for.

               A KARYOTYPE MARKED RESULTED AND NOT PASTED IS CHARGED LESS. The abnormality list
               has no t(9;22), so that may be a CML with nowhere to record it; at the full
               charge one with a white count of 90 only tied with prefibrotic PMF. The -2 is a
               judgment. */
            ['a karyotype without the t(9;22)', -5, function (f) {
                return f.genetics.karyotypeText ? dxNot(dxPhiladelphia(f)) : null;
            }],
            ['a karyotype has resulted and no t(9;22) is recorded', -2, function (f) {
                return f.genetics.karyotypeText ? null : dxNot(dxPhiladelphia(f));
            }],
            /* NEITHER COUNT RAISED. The chapter's one presentation without a leukocytosis has a
               marked thrombocytosis, and cases with neither are "extremely rare": 31 from the
               pathology group that collected them (Rivera, Mod Pathol 2024;37:100406). With only
               the leukocytosis charged, CML led marrows with 7% blasts and a normal blood count,
               because MDS is charged for the missing cytopenia and nothing else fit. */
            ['neither leukocytosis nor thrombocytosis', -3, function (f) {
                return dxAllOf([dxNot(f.counts.leukocytosis), dxNot(f.counts.thrombocytosis)]);
            }],
            /* A MODEST LEUKOCYTOSIS IS THE OTHER END OF THE SAME RANGE: 12 to 1000, with a
               median of about 80. Most of the marrows with a count like this are reactive, and
               CML was charged for it only when the count was normal. */
            ['a white cell count below 25 x10^9/L, low for CML (median about 80)', -2, function (f) {
                return dxAllOf([f.counts.leukocytosis, dxBelow(f.counts.wbcMyeloid, 25)]);
            }],
            /* "Absolute basophilia and eosinophilia are COMMON" — a sentence about
               ordinary chronic-phase CML, which had no clause at all. The only
               basophil clause was the >= 20% one below, a HIGH-RISK feature: a
               different threshold answering a different question, and using it as
               the entity's basophil signal meant an unremarkable CML with 6%
               basophils scored nothing for the finding its chapter calls common.
               DX_BASOPHILIA_PCT is the kernel's conventional upper limit of normal,
               already justified there. Basophilia is rare in the field, so it is
               worth more than its frequency in CML alone would suggest.

               ABOVE the limit, not AT it: `>= 2` paid +2 to a basophil count sitting
               on the top of the blood counter's own reference range ([0, 2]). */
            ['basophils above the reference range (>2%)', 2, function (f) {
                return f.counts.basophilPct === null ? null : f.counts.basophilPct > DX_BASOPHILIA_PCT;
            }],
            /* A HIGH-RISK FEATURE, not a diagnostic one, and the distinction is the
               chapter's: ">= 20% basophils in the peripheral blood" is listed among
               the features that make this "chronic phase with high-risk features".
               It stacks with the clause above on purpose — marked basophilia is
               both commoner in CML than in anything else here AND a phase marker —
               and it drives the name through whoFor below. */
            ['basophilia >=20% of leukocytes', 2, function (f) { return dxAtLeast(f.counts.basophilPct, 20); }],
            /* Same sentence, other limb. Raised from 1: the threshold the app
               records is the CEL one (>= 1.5 x10^9/L), which is a high bar, so
               meeting it is a stronger statement than "eosinophilia" usually is —
               and its absence correspondingly says nothing, which is why this is a
               support and not an `expects`. */
            ['eosinophilia', 2, function (f) { return f.counts.eosinophilia; }],
            /* "NEUTROPHILS IN VARIOUS STAGES OF MATURATION, WITH PEAKS IN THE
               PROPORTIONS OF MYELOCYTES AND SEGMENTED NEUTROPHILS." Scored in the
               registry now (immatureGranIncreased, immatureGranFew, myelocytePeak),
               by HOW MANY immature forms and in what shape. The local clause here
               fired +3 on a single metamyelocyte. */
            ['palpable splenomegaly', 1, function (f) { return f.clinical.splenomegaly; }],
            /* "Megakaryocytes are increased in number in more than half of the
               cases, typically with altered morphology that includes small size and
               hyposegmented nuclei (referred to as dwarf megakaryocytes)." More
               than half is a frequency, so it scores. */
            ['megakaryocytes increased in number', 1, function (f) { return f.megakaryocytes.increased; }],
            /* THE MORPHOLOGIC HALF OF THAT SENTENCE, which was also missing. The
               dwarf megakaryocyte is `smallHypolobated` in the descriptor
               vocabulary, and `megakaryocytes.hypolobated` is the two-key pattern
               that contains it. IT IS SHARED WITH MDS-5q and that is acceptable
               here: the finding genuinely points at both, and BCR::ABL1 is what
               separates them — a shared descriptor that discriminates CML from its
               MPN neighbours is doing its job even when it cannot discriminate CML
               from an entity a gate already handles. */
            ['small hypolobated (dwarf) megakaryocytes', 2,
                function (f) { return f.megakaryocytes.hypolobated; }],
            /* "The bone marrow is hypercellular, with marked granulocytic
               proliferation at all stages" — near-universal in CML but common
               across the field too, so it stays at a point. */
            ['hypercellular for age', 1, function (f) { return f.cellularity.hyperForAge; }],
            /* "Marked granulocytic proliferation at all stages of differentiation"
               and "Erythroid precursors are typically decreased" — the two halves
               of one picture, and together they are a good deal rarer in the
               MYELODYSPLASTIC field than a hypercellular marrow is — but not in the
               reactive one, where an infected or G-CSF marrow is myeloid-predominant
               too. The chip says "myeloid", not "marked"; back to 1. */
            ['myeloid predominance', 1, function (f) {
                return f.cellularity.predominance === null ? null
                    : f.cellularity.predominance === 'myeloid';
            }],
            /* "Absolute monocytosis may be present, but the proportion of monocytes
               is usually < 3%, except in rare cases with the p190 BCR::ABL1
               isoform, which often mimic chronic myelomonocytic leukaemia."

               The one clause here aimed at a specific rival rather than at the
               field. CMML's own essential criterion is monocytes >= 10% of
               leukocytes, so a film at or above that bar is describing the entity
               this chapter names as the mimic — which argues, and does not
               disqualify, because the chapter says in the same breath that the p190
               cases really do look like that. */
            ['monocytes >=10% of leukocytes (the chronic myelomonocytic mimic)', -2,
                function (f) { return dxAtLeast(f.counts.monocytePct, 10); }]
        ],
        whoFor: function (f) {
            if (dxCmlBlastPhase(f) === true) return 'Chronic myeloid leukemia, blast phase';
            if (dxCmlAccelerated(f) === true) {
                return 'Chronic myeloid leukemia, chronic phase with high-risk features';
            }
            return 'Chronic myeloid leukemia, BCR::ABL1-positive';
        },
        iccFor: function (f) {
            if (dxCmlBlastPhase(f) === true) return 'Chronic myeloid leukemia, blast phase';
            if (dxCmlAccelerated(f) === true) return 'Chronic myeloid leukemia, accelerated phase';
            return null;
        },
        diverges: function (f) { return dxCmlAccelerated(f) === true; },
        divergence: 'WHO-HAEM5 has dropped accelerated phase: 10–19% blasts or ≥20% basophils are ' +
            'high-risk features of chronic phase. ICC keeps accelerated phase on the same findings.'
    },
    {
        id: 'pv',
        family: 'mpn',
        comment: function (f, ctx) { return dxMpnComment('pv', f, ctx); },
        who: 'Polycythemia vera',
        icc: null,
        /* "According to data from the Surveillance, Epidemiology, and End Results
           (SEER) Program, the overall incidence rate is 1.57 cases (95% CI:
           1.55-1.60) per 100 000 person-years." Squarely inside CML's 1-2, so the
           three classical myeloproliferative neoplasms sit at one baseline — which
           is right, and which the erythrocytosis and BCR::ABL1 gates keep from ever
           mattering between PV and CML, since no marrow can be both.

           1.57 against MDS's 4.2 is a little over a third as common: -2 on
           DX_PRIOR_BAND, whose note says how an incidence becomes a tier. */
        prior: -2,
        priorReason: 'PV incidence is 1.57 per 100 000 person-years, about a third of MDS',
        /* THE PATH STRUCTURE WAS WRONG, and reading the box is what showed it.

           "The diagnosis requires either all three major criteria or the first two
           major criteria plus the minor criterion." Both paths contain major 2 —
           the marrow. So the criteria are:

               major 1  erythrocytosis                       (both paths)
               major 2  panmyelosis                          (both paths)
               major 3 OR minor   JAK2, or subnormal EPO      (whichever path)

           The clause here used to read "JAK2, or a panmyelotic marrow with
           subnormal erythropoietin", which let a JAK2-positive erythrocytosis
           satisfy the rule with NO marrow criterion at all. That is only permitted
           under footnote b, and footnote b demands considerably more: the higher
           sustained-erythrocytosis thresholds AND JAK2 AND subnormal EPO together.

           ERYTHROCYTOSIS STAYS A HARD GATE, and the chapter is unusually direct
           about why. It acknowledges the problem — "at times erythrocytosis may be
           masked by an underlying iron deficiency", and thrombotic presentations
           "can have normal blood counts" — and then answers it: a JAK2-mutated
           case without sufficient erythrocytosis is not to be called masked PV but
           "MPN-NOS", reviewed closely. So the threshold really is definitional,
           and the alternative diagnosis is one this table already carries. */
        requires: [
            ['hemoglobin or hematocrit above the sex-specific threshold', function (f) {
                return f.counts.erythrocytosis;
            }],
            ['JAK2 mutation (major criterion 3) or subnormal erythropoietin (the minor criterion)',
                function (f) {
                    return dxAnyOf([f.drivers.jak2, f.clinical.epoSubnormal]);
                }]
        ],
        /* MAJOR CRITERION 2 IS SOFT, AND THE CHAPTER ARGUES FOR IT TWICE. Exon 12
           cases — "reported in almost all cases lacking JAK2 p.V617F" — have "a
           more isolated erythrocytosis", so the trilineage panmyelosis this
           criterion describes is exactly what they do NOT show. A hard gate would
           delete the JAK2-negative-for-V617F cases the rule already carries a
           support clause to protect. Footnote b then waives the criterion outright
           on a sufficiently erythrocytotic, JAK2-positive, EPO-low case.

           Low `for`: nearly every PV has it, so meeting it separates little. */
        /* THE LABEL PROMISED PANMYELOSIS AND THE PREDICATE DELIVERED CELLULARITY.
           Major criterion 2 is "age-adjusted hypercellularity with trilineage growth
           (panmyelosis), including prominent erythroid, granulocytic, and
           megakaryocytic proliferation with pleomorphic, mature megakaryocytes";
           dxPvMarrowCriterion tests f.cellularity.hyperForAge and nothing else.

           Relabelled rather than rebuilt, and that is the deliberate half of the
           choice. A genuine trilineage conjunction would use dxAllOf, which is
           false-dominant — so a polycythemia vera whose megakaryocytes were charted
           "adequate" would take the whole -3 for a criterion it may well meet. The
           other two limbs are better expressed as their own weights, where each can
           be null independently, and they are now below. `for` stays 1 because what
           it tests IS near-universal in the field as well as in the entity: CML,
           prefibrotic PMF, CMML and AML marrows are all hypercellular too. */
        expects: [
            ['age-adjusted hypercellularity (part of major criterion 2)', 1, -3,
                dxPvMarrowCriterion],
            /* THE EPO PAIR, MERGED. It was two support clauses — `['subnormal serum
               erythropoietin', 3]` and `['erythropoietin not subnormal', -1]` — one
               finding written twice, which is the shape doctrine 7 forbids and which
               kept the pair out of the audit's reach. Both MarrowDxLikelihood.js and
               MarrowDxEngine.js already describe it in their headers as ONE soft
               criterion at "+3 present, -1 absent"; it now is one. The asymmetry is
               the sourced part: specificity for PV against secondary erythrocytosis
               is ~90-96% at a sensitivity of only ~64-80%, so a low value is strong
               evidence and a normal one is weak evidence against. */
            ['subnormal serum erythropoietin', 3, -1,
                function (f) { return f.clinical.epoSubnormal; }],
            /* +4 when found, not the pathognomonic +8: three MPN rules read JAK2. Its
               ABSENCE used to cost nothing, so a resulted-negative panel left an
               erythrocytosis reading as PV. Exon 12 mutations account for "almost all
               cases lacking JAK2 p.V617F" (docs/who/mpn-pv.md), so a panel negative for
               both leaves next to no PV: "If comprehensive JAK2 testing remains
               negative, secondary causes of erythrocytosis should be systematically
               investigated, rather than assuming a diagnosis of PV" (Georgiou, Ther Adv
               Hematol 2026;17:20406207261495790). Not a gate, because the criteria accept
               a JAK2-negative case on a subnormal erythropoietin. */
            ['JAK2 mutation (V617F or exon 12)', 4, -5,
                function (f) { return f.drivers.jak2; }],
            ['red cells >6.45, platelets >350 or neutrophils >6.2 (JAKPOT)', 1, -3, dxJakpot],
            /* "Granulocytic cells show a normal pattern of maturation, and blasts are
               not increased." An absence, so `for` is 0 — the field polycythemia vera
               competes in is largely non-dysplastic — and the whole weight is on the
               contradiction. Essential thrombocythemia already carries this exact
               pair; polycythemia vera carried neither half. */
            ['no dysplasia in any lineage', 0, -3, function (f) { return dxNot(f.dysplasia.any); }]
        ],
        excludes: [
            ['BCR::ABL1 detected', function (f) { return f.drivers.bcrAbl; }]
        ],
        supports: [
            /* The JAK2 mutation and the erythropoietin are in `expects` above, each merged
               with its own negative half. The panmyelosis clause likewise. */
            /* "Bone marrow smears show a prominent erythroid proliferation with
               either a normal or a reduced myeloid-to-erythroid ratio", and
               "Histological sections usually show a hypercellular bone marrow with
               proliferation in all lineages (panmyelosis), often with erythroid
               predominance in untreated patients."

               THE ERYTHROID LIMB OF MAJOR CRITERION 2, WHICH THE RULE READ NOWHERE.
               Among the entities that survive an erythrocytosis this is close to
               unique — CML, prefibrotic PMF and CNL are myeloid or balanced, and
               essential thrombocythemia scores ANY recorded predominance at -2. */
            ['erythroid predominance', 2, function (f) {
                return f.cellularity.predominance === null ? null
                    : f.cellularity.predominance === 'erythroid';
            }],
            /* The mirror of the same sentence, and the reason it is worth stating
               separately: "either a normal or a reduced myeloid-to-erythroid ratio"
               names the two states the chapter permits, and a recorded myeloid
               predominance is neither. It is what the neighbours look like. */
            ['myeloid predominance (PV expects a normal or reduced M:E ratio)', -2, function (f) {
                return f.cellularity.predominance === null ? null
                    : f.cellularity.predominance === 'myeloid';
            }],
            /* "Megakaryocytes are increased in number and show atypical morphology,
               with enlarged and hypersegmented nuclei." The rule scored the
               MORPHOLOGY and never the NUMBER — the same half-a-sentence omission
               the CML rule had, found in the same audit. One point: megakaryocytes
               are increased across most of the MPN family. */
            ['megakaryocytes increased in number', 1,
                function (f) { return f.megakaryocytes.increased; }],
            /* "Physical manifestations of PV are not universal but can include
               plethora (especially pre-phlebotomy), OCCASIONALLY splenomegaly, and
               rarely hepatomegaly." Occasionally — so it stays at +1 and must not
               be read as characteristic the way it is in myelofibrosis. */
            ['palpable splenomegaly', 1, function (f) { return f.clinical.splenomegaly; }],
            /* "Megakaryocytes vary in size and morphology and usually include forms
               with hypersegmented (staghorn-like) hyperchromatic nuclei" — the same
               descriptor the app records for essential thrombocythemia, and the
               reason it may only ever SCORE here: staghorn nuclei do not separate
               PV from ET, the erythrocytosis does. */
            ['pleomorphic megakaryocytes with hypersegmented staghorn nuclei', 1,
                function (f) { return f.megakaryocytes.etLike; }],
            /* "Leukocytosis (usually neutrophilia) and/or thrombocytosis are variably
               present at baseline." The neutrophils are priced by the JAKPOT clause above,
               at a published cutoff. So is a platelet count of 351; one that also meets ET's
               threshold is worth two more, because a raised hemoglobin from smoking,
               hypoxia or testosterone does not bring a thrombocytosis with it. */
            ['thrombocytosis', 2, function (f) { return f.counts.thrombocytosis; }],
            /* "Neutrophilia with some left shift" is no longer scored: it is as true
               of every reactive marrow as of PV, and a clause firing on one
               metamyelocyte was keeping PV on screen for cases with no blood count
               at all. See dxLikelihood.immatureGranIncreased. */
            /* A JAK2 change that is not V617F is, in an erythrocytosis, most often
               exon 12 — and that variant's marrow shows ISOLATED ERYTHROID
               HYPERPLASIA rather than panmyelosis, with normal platelets and white
               count. It is noted so a bland-megakaryocyte marrow is not read as
               evidence against PV in the one case where it is expected. */
            ['JAK2 mutation other than V617F (exon 12 phenotype: isolated erythroid hyperplasia)', 1,
                function (f) { return f.drivers.jak2NonV617F; }]
        ],
        diverges: function () { return true; },
        /* The trailing hedge ("verify against the source tables") is gone: ICC's
           Table 3 is now pasted at docs/who/icc-2022-arber-blood.md, and what the
           reordering does is verified — ICC's first two majors are the threshold
           and the JAK2 mutation, so its combination rule permits a MARROW-FREE
           diagnosis (threshold + mutation + subnormal EPO), where WHO's first two
           are the threshold and the biopsy, a mutation-free route. */
        divergence: 'ICC keeps red cell mass (>25% above predicted) as an alternative to the ' +
            'hemoglobin and hematocrit thresholds. Its major criteria are ordered differently, so ' +
            'ICC\'s "first two plus the minor" route (threshold, JAK2, low EPO) needs no biopsy.'
    },
    {
        id: 'et',
        family: 'mpn',
        comment: function (f, ctx) { return dxMpnComment('et', f, ctx); },
        who: 'Essential thrombocythemia',
        icc: null,
        /* "According to SEER data, the overall incidence rate is 1.55 cases (95%
           CI: 1.52-1.57) per 100 000 person-years" — statistically indistinguishable
           from PV's 1.57, so the two sit at the same baseline, as they should.

           IT IS TWO POINTS AHEAD OF PREFIBROTIC PMF, and that is now a comparison of
           two chapters: 1.55 against 30-50% of all PMF, which is about a quarter as
           common. dxUnresolvedPair() is unaffected: it compares the prior-free
           subtotal precisely so a prevalence figure can never settle the one
           comparison the engine refuses to settle. */
        prior: -2,
        priorReason: 'ET incidence is 1.55 per 100 000 person-years, about a third of MDS',
        requires: [
            ['platelets >=450 x10^9/L', function (f) { return f.counts.thrombocytosis; }],
            dxMpn.noBcrAbl,
            /* ET HAS NO MARROW WAIVER and PV does — the cleanest asymmetry in the
               classical triad. The bone marrow is ET's major criterion 2, so it
               falls inside "the first three" and appears in BOTH accepted paths;
               the alternative path waives the DRIVER MUTATION, not the biopsy.

               So this gate can be true or unknown and never false. It asks whether
               a marrow was described, NOT whether it looked like ET — excluding ET
               on a megakaryocyte gestalt is the thing the reproducibility data
               forbids (see the note above dxMpn). */
            ['bone marrow examined (ET has no marrow waiver)', function (f) {
                return f.megakaryocytes.assessed ? true : null;
            }]
        ],
        /* THE PATH STRUCTURE WAS WRONG HERE TOO, and in the direction that matters
           most: MAJOR CRITERION 4 WAS NOT REPRESENTED AT ALL.

           "The diagnosis requires either all the major criteria or the first three
           major criteria plus a minor criterion." Major 4 is the driver mutation,
           and it is the one the alternative path waives — in exchange for a minor
           criterion, which is "presence of a clonal marker" OR "exclusion of
           reactive thrombocytosis". Neither path lets a thrombocytosis through with
           no clonal evidence and no secondary cause excluded.

           The rule scored the driver +4 and required nothing. So a reactive
           thrombocytosis — infection, iron deficiency, post-splenectomy, the single
           commonest cause of a platelet count over 450 — met every gate and landed
           `supported`. That is a false positive on the commonest differential the
           entity has, which is worse than PV's missing marrow criterion was.

           SOFT, NOT A GATE, for the usual reason: a driver panel that has not
           resulted is unknown rather than negative, and 5-15% of real ET is triple
           negative ("in cases that lack mutant JAK2, CALR, and MPL, a diagnosis of
           ET might remain challenging"). Low `for` because ~90% of ET meets it, so
           meeting it separates little; heavy `against` because failing it means no
           driver AND no clonal marker at once.

           THE THIRD ARM IS UNANSWERABLE HERE. "Exclusion of reactive thrombocytosis"
           is a clinical judgement the template records nothing for — no iron
           studies, no inflammatory markers, no splenectomy history. So this clause
           reads only the clonal half, and a genuinely triple-negative ET diagnosed
           by excluding secondary causes will be marked against on a criterion it
           actually met. Same class of gap as CMML's three unanswerable criteria.

           MAJOR CRITERION 3 supplies the other two clauses. "WHO criteria for ...
           other myeloid neoplasms are not met", which the histopathology section
           states plainly as "dysplastic changes should not be present in any
           lineage, and blasts are not increased". Dysplasia is soft rather than
           excluding because minor dysplastic change in a myeloproliferative marrow
           is common and the alternative is deleting the candidate outright. */
        expects: [
            /* `for` IS 0 FOR TWO INDEPENDENT REASONS, and the second one is a defect
               rather than a doctrine.

               (1) THE SAME FINDING WAS SCORED TWICE IN ONE RULE. This clause's first
               limb is `f.drivers.anyDriver`, and `supports` pays that same finding
               +4 twenty lines below — so a driver-positive ET took +5 for one
               finding, above the ladder's ceiling for anything short of
               pathognomonic. dxMergeEvidence dedupes a local clause against the
               REGISTRY, not against another local clause, so nothing caught it.

               (2) THE PREDICATE IS NOT A DRIVER TEST. Its weaker limbs — any somatic
               mutation, any named karyotypic abnormality — are common right across
               the field: `anySomatic` is true of every CHIP and CCUS case by
               definition and of most myelodysplastic ones. Paying a `for` here would
               score a DNMT3A-mutant marrow with platelets of 460 exactly as it
               scores a JAK2-mutant essential thrombocythemia. The driver's weight
               belongs on the driver, where it already is.

               `against` is untouched at -4 and is what this clause is for: failing it
               means no driver AND no clonal marker AND no abnormal karyotype at once,
               which is the case that was reaching `supported` as confident ET before
               this clause existed. */
            ['JAK2, CALR or MPL mutation, or in its absence a clonal marker', 0, DX_MPN_NO_CLONE_POINTS,
                dxMpnUClonality],
            /* `for` 0: an absence, and the field essential thrombocythemia is ranked
               against is mostly non-dysplastic, so meeting this separates nothing.
               The weight is all on the `against` side, where dysplasia genuinely
               redirects the case. Same correction as CML's granulocytic-dysplasia
               clause; see the point-ladder note in MarrowDxKernel.js. */
            ['no dysplasia in any lineage', 0, -3, function (f) { return dxNot(f.dysplasia.any); }],
            /* MAJOR CRITERION 2, required on BOTH accepted paths ("all the major
               criteria or the first three major criteria plus a minor criterion"):
               "proliferation mainly of the megakaryocytic lineage, with increased
               numbers of enlarged, mature megakaryocytes". The rule scored the
               morphology and nothing read the COUNT, so a reactive thrombocytosis
               with normal megakaryocytes - the commonest differential the entity
               has - ranked ET first on the platelet count alone (34 of 40 such cases
               in the synthetic-cohort run, with the driver panel pending). The count
               is the reproducible half of the criterion; the morphology stays a
               score, as the section header requires. Soft rather than a gate because
               an unread core leaves it unknown and a misjudged chip should cost
               rank, not the candidate. */
            ['increased megakaryocytes (major criterion 2)', 0, -4, function (f) { return f.megakaryocytes.increased; }],
            /* THE OTHER HALF OF THE SAME DISTINCTION. "In immune thrombocytopenic
               purpura and other autoimmune or reactive states, bone marrow biopsy
               histology may show increased numbers of megakaryocytes, but these
               would be normal in size or even smaller than normal and lack the
               characteristic atypia." So a core whose megakaryocytes were described
               with NEITHER the ET nor the PMF pattern is the reactive picture.
               Read only on that bland case: where a pattern was named, ET against
               prefibrotic PMF stays the score-only call the section header
               requires, and this clause is met. */
            ['enlarged or atypical megakaryocytes (reactive ones are normal-sized and lack atypia)', 0, -2,
                dxMpnMegAtypia]
        ],
        excludes: [
            ['reticulin fibrosis MF-2 or MF-3', function (f) { return dxBandAtLeast(f.fibrosis.grade, 2); }],
            ['erythrocytosis meeting the polycythemia vera threshold', function (f) {
                return f.counts.erythrocytosis;
            }],
            /* THE TRAP THIS ENTRY EXISTS FOR. A JAK2 V617F case with thrombocytosis
               reads as textbook ET — but SF3B1 co-occurs with JAK2 in 50-65% of
               MDS/MPN-SF3B1-T, where the JAK2 drives the platelets and the SF3B1
               drives the anemia and the ring sideroblasts. Categorical, not
               points: without the redirect the engine confidently calls ET on a
               case that is not ET. */
            ['SF3B1 mutation with thrombocytosis (MDS/MPN-SF3B1-T)', function (f) {
                return dxAllOf([f.genetics.sf3b1, f.counts.thrombocytosis]);
            }]
        ],
        supports: [
            ['a myeloproliferative driver mutation', 4, function (f) { return f.drivers.anyDriver; }],
            ['large, mature megakaryocytes with hyperlobulated staghorn nuclei', 3,
                function (f) { return f.megakaryocytes.etLike; }],
            /* THE CHAPTER CORRECTED THIS ONE. It used to read "marrow not
               hypercellular for age", which is TRUE of a hypocellular marrow — so a
               hypocellular marrow earned ET two points for a finding the chapter
               lists as a reason to doubt the diagnosis: "Bone marrow cellularity is
               typically normal for age. HYPOCELLULARITY OR hypercellularity without
               a clear cause should prompt careful consideration of other
               differential diagnostic possibilities." Normocellular means neither
               end, and the definition already says so — "in a normocellular bone
               marrow". */
            /* +1, and it was +2: "typically normal for age" is as true of the reactive
               marrow this is most often confused with. Against prefibrotic PMF the
               finding is worth three, because that rule is charged for it too. */
            ['normocellular for age', 1, function (f) {
                return dxAllOf([dxNot(f.cellularity.hyperForAge), dxNot(f.cellularity.hypoForAge)]);
            }],
            /* MAJOR CRITERION 2's SECOND HALF: "no significant increase or left
               shift in neutrophil granulopoiesis or erythropoiesis", restated in the
               histopathology section as "the myeloid-to-erythroid ratio is usually
               in the normal range". A recorded predominance is therefore against ET
               whichever way it leans — myeloid points at prefibrotic PMF or CML,
               erythroid at PV — which is why one clause covers both.

               Only ever negative. `predominance` is null both when the M:E ratio
               was balanced and when no aspirate was counted, so there is no reading
               of it that means "normal ratio, confirmed"; claiming the points on a
               null would be claiming them on an uncounted aspirate. */
            ['myeloid or erythroid predominance (ET expects a normal M:E ratio)', -2, function (f) {
                return f.cellularity.predominance === null ? null : true;
            }],
            /* "these types are found with SIMILAR FREQUENCY in ET" — so type 2 is
               not enriched in ET in absolute terms, and the old label said it was.
               The claim that survives is comparative: type 1 dominates in PMF, so
               type 2 tilts the one comparison this rule is really making. Worth a
               point in that comparison and nothing on its own, which is what +1
               against prefibrotic PMF's mirrored +1 for type 1 already encodes. */
            ['CALR type 2, which favors ET over primary myelofibrosis', 1,
                function (f) { return f.drivers.calrType2; }],
            /* The blast count was a clause here and on no other MPN. It is in the registry
               now (blasts5to9, blasts10, blasts20), weighted alike across the family. */
            /* THE FOUR THAT ARGUE FOR PREFIBROTIC PMF INSTEAD. Each is a published
               discriminator in that specific comparison and each is worth only -2,
               because none of them individually settles it — the best published
               composite (Lekovic, Cancers 2023) reaches 88% positive predictive
               value only at a score requiring several together, and even then at
               ~40-52% sensitivity. */
            ['megakaryocyte pattern favors prefibrotic PMF', -2,
                function (f) { return f.megakaryocytes.pmfLike; }],
            ['LDH above the reference range', -2, function (f) { return f.clinical.ldhElevated; }],
            ['palpable splenomegaly', -2, function (f) { return f.clinical.splenomegaly; }],
            ['JAK2 allele burden above 50%', -2, function (f) { return dxAtLeast(f.drivers.jak2Vaf, 50); }],
            /* A minor criterion of prefibrotic PMF and not of ET, moved here from
               the prePmf rule so it tilts the pair without paying prePmf +1 on
               every reactive leucocytosis. −1, not −2: it is a single count and the
               commonest of the four minors. */
            ['leukocytosis >=11 x10^9/L (a prefibrotic PMF minor criterion)', -1,
                function (f) { return f.counts.leukocytosis; }]
        ],
        /* "Any amount of erythrocytosis OR IRON DEFICIENCY (especially in the
           setting of the JAK2 p.V617F mutation) should raise the question of
           whether the diagnosis is more accurately polycythaemia vera."

           The erythrocytosis half is already a hard exclusion above, so only the
           iron-deficiency half needs saying — and it needs saying as a caution
           rather than as points, because the chapter's instruction is to go and
           check something, not to shift a score. This is the same masked-PV case
           the PV chapter refuses to name masked PV: there, a JAK2 case short of the
           threshold becomes MPN-NOS; here, the reason it fell short may simply be
           that the iron is gone. */
        caution: function (f) {
            if (dxAllOf([f.counts.microcytic, f.drivers.jak2V617F]) !== true) return '';
            return 'Microcytosis with a JAK2 V617F mutation raises the possibility of polycythemia ' +
                'vera masked by iron deficiency; iron studies and reassessment after repletion are ' +
                'recommended.';
        }
    },
    {
        id: 'prePmf',
        family: 'mpn',
        comment: function (f, ctx) { return dxMpnComment('prePmf', f, ctx); },
        condition: dxPmfCondition(dxMpn.notFibrotic, 'reticulin fibrosis is MF-0 or MF-1'),
        who: 'Primary myelofibrosis, prefibrotic/early stage',
        icc: null,
        /* "Data on the incidence of pre-PMF are limited, but some reports suggest that
           it accounts for 30-50% of all PMF cases" (docs/who/mpn-pmf.md). */
        prior: -4,
        priorReason: 'prefibrotic PMF is 30-50% of PMF, about a quarter as common as ET',
        requires: [
            dxPmfSoftMegakaryocytes.asked,
            dxMpn.notFibrotic,
            dxMpn.noBcrAbl,
            ['a driver mutation, another clonal marker, or no reactive cause of fibrosis',
                dxPmfClonality],
            /* FOUR MINORS AT THIS STAGE, not five — see dxPmfMinors. */
            ['at least one minor criterion', function (f) { return dxPmfMinorAny(f, false); }]
        ],
        /* WHAT THE CHAPTER SAYS IT LOOKS LIKE, in the negative, and the rule had none of it.
           Its gates are the megakaryocytes, the reticulin, two genetic studies and a minor
           criterion that can never be refused (nobody records a spleen or an LDH), so a
           marrow whose megakaryocytes nobody had described charged it nothing while every
           rule that read the counts was being marked down, and it led normal blood counts.

           "The peripheral blood smear usually shows thrombocytosis and/or leukocytosis",
           and "there is no increase in blasts or overt dysplasia" (docs/who/mpn-pmf.md).
           The blasts are in the registry. The dysplasia is asked of the two lineages the
           fibrotic stage's paragraph names, because the megakaryocytes ARE atypical here
           and the form records that atypia on the dysplasia rows. */
        expects: [
            ['thrombocytosis or leukocytosis', 0, -3, function (f) {
                return dxAnyOf([f.counts.thrombocytosis, f.counts.leukocytosis]);
            }],
            dxPmfNoDysplasia,
            dxPmfSoftMegakaryocytes.expected,
            dxPmfMegakaryocyteNumber(0, -4)
        ],
        supports: [
            ['a myeloproliferative driver mutation', 4, function (f) { return f.drivers.anyDriver; }],
            ['pleomorphic, hypolobulated, densely clustered megakaryocytes', 3,
                function (f) { return f.megakaryocytes.pmfLike; }],
            /* +1 EACH, AND BOTH WERE +3. "The bone marrow in pre-PMF is
               hypercellular (UNLIKE MOST CASES OF ESSENTIAL THROMBOCYTHAEMIA) and
               most often shows a significant increase in myeloid-to-erythroid ratio
               (UNLIKE BOTH ET AND PV)." Those are discriminators AGAINST ET AND PV,
               and those two rules already carry them from their own side (ET's
               normocellular +2 and predominance −2, PV's myeloid predominance −2).
               Paid here at +3 they applied against the WHOLE field instead — where
               a hypercellular, myeloid-predominant marrow is the ordinary reactive,
               CML or CMML marrow — and prefibrotic PMF led infected marrows whose
               megakaryocytes nobody had described. Its defining finding is the
               megakaryocyte (pmfLike, +3 below); these two only tilt the pair. */
            ['increased age-adjusted cellularity', 1, function (f) { return f.cellularity.hyperForAge; }],
            ['granulocytic proliferation with myeloid predominance', 1, function (f) {
                return f.cellularity.predominance === null ? null
                    : f.cellularity.predominance === 'myeloid';
            }],
            ['LDH above the reference range', 2, function (f) { return f.clinical.ldhElevated; }],
            ['palpable splenomegaly', 2, function (f) { return f.clinical.splenomegaly; }],
            ['JAK2 allele burden above 50%', 2, function (f) { return dxAtLeast(f.drivers.jak2Vaf, 50); }],
            ['CALR type 1, which is enriched in PMF', 1, function (f) { return f.drivers.calrType1; }],
            /* LEUCOCYTOSIS AND ANEMIA ARE NO LONGER SCORED HERE. Both are minor
               criteria, and both separate prefibrotic PMF from ET — but against
               the whole field they are the commonest findings there are (a
               reactive leucocytosis, an MDS or CCUS anemia), and at +1 each they
               let this rule lead reactive marrows whose megakaryocytes nobody had
               described. They now tilt the pair from ET's side, like the other
               four published discriminators: ET carries anemia −1 in the
               registry and leucocytosis −1 in its own supports. */
            /* "AGE 60 OR OVER", +1, IS GONE. It is true of nearly every marrow in
               the field this rule competes in - MDS (median ~70), CCUS, CMML - so it
               discriminated nothing and only lifted this rule above reactive
               marrows whose megakaryocytes nobody had described. The synthetic-
               cohort run showed it doing exactly that. The prefibrotic-vs-ET age
               difference it was meant to carry is a few years, not a threshold. */
            /* The other half of the chapter sentence quoted above: "hypercellular
               (unlike most cases of essential thrombocythaemia)". A normocellular
               marrow is the ET picture and argues against this stage, and a hypocellular
               one more. */
            ['not hypercellular for age (prefibrotic PMF is hypercellular)', -2, function (f) {
                return dxNot(f.cellularity.hyperForAge);
            }],
            ['hypocellular for age', -1, function (f) { return f.cellularity.hypoForAge; }],
            ['ET megakaryocyte pattern argues against', -2, function (f) { return f.megakaryocytes.etLike; }],
            ['no driver mutation and no other clonal marker', DX_MPN_NO_CLONE_POINTS, dxMpnNoClone]
        ],
        /* THE DIVERGENCE NOTE THAT WAS HERE HAS BEEN DELETED, not reworded. It
           said leukoerythroblastosis is a minor criterion for prefibrotic PMF in
           WHO-HAEM5 but not in ICC 2022 — and WHO-HAEM5's prefibrotic box, now
           pasted at docs/who/mpn-pmf.md, lists four minors and not that one. The
           two classifications agree here, so there is no divergence to print.

           What survives is the clinical half of the old note, which is true and
           belongs to the finding rather than to either classification: a
           leukoerythroblastic picture reflects disrupted marrow architecture and
           is seen with metastatic carcinoma and other infiltrative processes. It
           argues for a marrow that is ALREADY fibrotic, so on a prefibrotic
           candidate it is evidence for the overt-stage rule next door — which is
           what the fibrosis gate already says, without a sentence. */
        caution: function (f) {
            if (f.leukoerythroblastosis !== true) return '';
            return 'The leukoerythroblastic blood picture suggests disrupted marrow architecture; ' +
                'correlation with the reticulin grade and exclusion of an infiltrative process are ' +
                'recommended.';
        }
    },
    {
        id: 'pmf',
        family: 'mpn',
        comment: function (f, ctx) { return dxMpnComment('pmf', f, ctx); },
        condition: dxPmfCondition(dxMpn.fibrotic, 'reticulin fibrosis is MF-2 or MF-3'),
        who: 'Primary myelofibrosis, overt fibrotic stage',
        icc: null,
        /* "The estimated incidence of fibrotic PMF is 0.44-1.5 cases per 100 000
           person-years" (docs/who/mpn-pmf.md). */
        prior: -3,
        priorReason: 'fibrotic PMF incidence is 0.44-1.5 per 100 000 person-years',
        requires: [
            dxPmfSoftMegakaryocytes.asked,
            dxMpn.fibrotic,
            dxMpn.noBcrAbl,
            ['a driver mutation, another clonal marker, or no reactive cause of fibrosis',
                dxPmfClonality],
            /* FIVE MINORS AT THIS STAGE — leukoerythroblastosis is the fifth, and
               it belongs to overt disease in both classifications. */
            ['at least one minor criterion', function (f) { return dxPmfMinorAny(f, true); }]
        ],
        /* AN ENTIRELY NORMAL BLOOD COUNT IS NOT THIS STAGE'S. The minor criteria can never be
           refused, because nobody records a spleen or an LDH, so one cost this rule nothing and
           a JAK2 clone alone put it first. The median hemoglobin of 411 cases was 11.3 g/dL
           (Dingli, Blood Cancer J 2025;15:72). Any abnormal count will do, or a
           leukoerythroblastic smear. */
        expects: [
            ['an abnormal hemoglobin, white cell or platelet count', 0, -2, function (f) {
                return f.leukoerythroblastosis === true ? true
                    : dxAnyOf([f.cytopenia.anemia, f.counts.leukocytosis, f.counts.thrombocytosis,
                        f.cytopenia.thrombocytopenia]);
            }],
            dxPmfNoDysplasia,
            dxPmfSoftMegakaryocytes.expected,
            dxPmfMegakaryocyteNumber(1, -3)
        ],
        supports: [
            ['reticulin and/or collagen fibrosis of grade 2 or 3', 4,
                function (f) { return dxBandAtLeast(f.fibrosis.grade, 2); }],
            ['a myeloproliferative driver mutation', 4, function (f) { return f.drivers.anyDriver; }],
            ['megakaryocytic atypia with clustering', 3, function (f) { return f.megakaryocytes.pmfLike; }],
            /* THE BLOOD OF THIS STAGE: "anisopoikilocytosis of red blood cells, dacrocytes
               (teardrop forms), and leukoerythroblastosis" (docs/who/mpn-pmf.md). It is what
               raises the question before the core is read, and it is not specific: the picture
               was found in 19% of septic intensive care patients (Fujii, BMC Anesthesiol
               2026;26:615), and teardrops are described in vitamin B12 deficiency and
               autoimmune hemolysis. So together they bring this rule level with "no
               neoplasm", and the megakaryocytes and the reticulin decide it. */
            ['leukoerythroblastosis', 3, function (f) { return f.leukoerythroblastosis; }],
            ['teardrop red cells', 2, function (f) { return f.bloodSmear.teardrops; }],
            ['palpable splenomegaly', 2, function (f) { return f.clinical.splenomegaly; }],
            ['LDH above the reference range', 2, function (f) { return f.clinical.ldhElevated; }],
            /* ANEMIA IS NOT SCORED, for the reason it is not on prefibrotic PMF: it is a
               minor criterion and the commonest finding in the field. Its point had this
               rule leading anemic marrows on which no reticulin stain had been graded. The
               other MPN are charged for it in the registry, which is where it separates. */
            /* TRIPLE-NEGATIVE MEANS OPPOSITE THINGS IN THE TWO DISEASES and must
               not be scored as one fact: it is ~10-12% of ET and prognostically
               neutral-to-favorable there, but only ~5-15% of PMF and markedly
               adverse. In a fibrotic marrow with no driver, the reactive and
               infiltrative causes of fibrosis — metastatic carcinoma, hairy cell
               leukemia, autoimmune myelofibrosis — are collectively commoner than
               triple-negative PMF, so this argues against rather than for. */
            ['no driver mutation identified; consider secondary causes of fibrosis', -2,
                function (f) { return f.drivers.tripleNegative; }],
            // The other half of the charge, spared where another clone meets the criterion.
            ['no other clonal marker', DX_MPN_NO_CLONE_POINTS + 2, dxMpnNoClone]
        ],
        caution: function (f) {
            if (f.drivers.tripleNegative !== true) return '';
            return 'No driver mutation is identified; ' + DX_SECONDARY_FIBROSIS;
        }
    },
    {
        id: 'cnl',
        family: 'mpn',
        who: 'Chronic neutrophilic leukemia',
        icc: null,
        /* "An overall incidence of 0.1 cases per 1 million person-years in the USA"
           (docs/who/mpn-cnl.md): the rarest entity in the table, competing with the
           leukemoid reaction, which is among the commonest reasons for its count. */
        prior: -8,
        priorReason: 'CNL incidence is 0.1 per million person-years; a leukemoid reaction is far commoner',
        requires: [
            ['leukocytosis at the classification threshold', function (f) {
                return dxAnyOf([
                    dxAtLeast(f.counts.wbc, DX_CNL_WBC_WHO),
                    dxAllOf([f.drivers.csf3r, dxAtLeast(f.counts.wbc, DX_CNL_WBC_ICC_CSF3R)])
                ]);
            }],
            ['segmented and band neutrophils >=80% of leukocytes', function (f) {
                return dxAtLeast(f.counts.neutrophilPct, 80);
            }],
            dxMpn.noBcrAbl
        ],
        excludes: [
            /* CSF3R T618I is close to pathognomonic for CNL, but it also occurs in
               proliferative CMML and in atypical CML — so the two findings that
               separate those from CNL stay categorical and outrank it. */
            ['monocytosis meeting CMML criteria', function (f) { return f.counts.monocytosis; }],
            ['dysgranulopoiesis', function (f) { return f.dysplasia.myeloid.atLeast10; }],
            /* The same essential criterion: "neutrophil precursors (promyelocytes,
               myelocytes, and metamyelocytes) constitute < 10% of the WBCs". */
            ['neutrophil precursors >=10% of leukocytes', function (f) {
                return f.immatureGranulocytes.increased;
            }]
        ],
        /* "The bone marrow is uniformly hypercellular", and essential criterion 2 opens with
           it. Soft, so that a cellularity read off a poor core does not remove a case with
           the mutation. */
        expects: [
            ['hypercellular for age', 0, -3, function (f) { return f.cellularity.hyperForAge; }]
        ],
        supports: [
            /* PATHOGNOMONIC ONCE THE GATES HAVE PASSED. They leave a neutrophilia of 25 or
               more (13 with this mutation) without monocytosis, dysplasia or a left shift,
               which is the entity; T618I elsewhere is in CMML and MDS/MPN with neutrophilia,
               and both have left. It was +4 against a prior of -8, so a confirmed CNL
               ranked level with "no neoplasm". Another CSF3R change is worth half: the box
               accepts "another activating" one, and the panel does not say it activates. */
            ['CSF3R T618I', 8, function (f) { return f.drivers.csf3rT618I; }],
            ['CSF3R mutation other than T618I', 4, function (f) {
                return dxAllOf([f.drivers.csf3r, dxNot(f.drivers.csf3rT618I)]);
            }],
            ['palpable splenomegaly', 1, function (f) { return f.clinical.splenomegaly; }]
        ],
        diverges: function (f) { return dxCnlIccOnly(f) === true; },
        divergence: 'This WBC meets ICC’s threshold but not WHO-HAEM5’s: ICC accepts ≥13 × 10⁹/L ' +
            'with an activating CSF3R mutation, WHO-HAEM5 requires ≥25 × 10⁹/L in every case.'
    },
    {
        id: 'mpnU',
        family: 'mpn',
        /* The residual of its family: "features of a myeloproliferative neoplasm
           that PREVENT assignment to a specific subtype", so it cannot be
           confirmed while something more specific fits the case better. The
           behaviour is dxResidualCategory's and used to key on this rule's id;
           the flag is what generalised it when the lymphoid axis brought a
           second residual (MarrowDxEngine.js). */
        residual: true,
        /* THE NAMING IS THE REVERSE OF WHAT IT LOOKS LIKE, and it is easy to get
           backwards: WHO-HAEM5 renamed the category to "not otherwise specified",
           while ICC 2022 kept "unclassifiable". It was WHO that moved away from the
           older word, not ICC. */
        who: 'Myeloproliferative neoplasm, not otherwise specified (MPN-NOS)',
        icc: 'MPN, unclassifiable (MPN-U)',
        /* "Limits the frequency to <= 5% of all cases of MPN" (docs/who/mpn-nos.md). */
        prior: -5,
        priorReason: 'MPN-NOS is 5% or less of MPN when the work-up is complete',
        requires: [
            ['a JAK2, CALR or MPL mutation, or another clonal marker', dxMpnUClonality],
            dxMpn.noBcrAbl
        ],
        supports: [
            /* Deliberately low. This is the residual category and must rank below
               every specific entity it could be — it earns its place by being a
               real answer for a driver-positive marrow that does not fit, not by
               competing with the entities that do fit. */
            ['a myeloproliferative driver mutation without features of a specific subtype', 2,
                function (f) { return f.drivers.anyDriver; }]
        ],
        diverges: function () { return true; },
        divergence: 'Names only: WHO-HAEM5 says "not otherwise specified", ICC "unclassifiable".'
    }

);
