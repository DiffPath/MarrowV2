/* ============================================================================
   MarrowDxCh.js — the boundary rules (CHIP, CCUS, ICUS, no neoplasm)

   Split out of the single MarrowDx.js; see MarrowDxKernel.js for the file
   header, the point ladder and the three-valued contract every rule here
   depends on. Loads before MarrowDxBmf.js, which reads its exclusions.
   ========================================================================= */

/* ----------------------------------------------------------------------------
   Clonal hematopoiesis — the prose shared by the boundary rules

   CHIP and CCUS are ONE FINDING SEEN FROM TWO SIDES: a clone with no morphologic
   evidence of a myeloid neoplasm, and a blood count that is either intact (CHIP)
   or not (CCUS). Everything the comment says ABOUT THE CLONE is therefore the same
   in both, and only the classification line and what to do next differ — so the
   clone sentence, the risk sentence and the VEXAS note are written once here
   rather than twice in two rules free to drift apart.

   Source: WHO-HAEM5, Clonal hematopoiesis (the CH/CHIP chapter), including its
   Table 2.02 driver-gene list — transcribed whole in MarrowFindings.js. Unlike
   the MDS and MPN rules above, THIS FAMILY WAS READ FROM THE CHAPTER TEXT: the
   essential criteria, the driver genes and their qualifying regions, the
   0.5–1%/year progression rate, the higher-risk genes, the clone-size and
   multiple-gene risk factors, the cardiovascular association and the VEXAS
   findings are all its own.
-------------------------------------------------------------------------- */

/* The clone, as a reader would write it: every variant with the change and the
   allele fraction as the laboratory reported them. Long lists stay long — a
   comment that summarised four variants as "four mutations" would drop the one
   thing the reader needs to check the classification against. */
function dxChCloneText(f) {
    const variants = f.genetics.variants;
    if (!variants.length) return '';
    const detail = function (v) {
        const bits = [];
        if (v.variant) bits.push(v.variant);
        if (v.vaf) bits.push(`VAF ${v.vaf}%`);
        return bits.length ? ` (${bits.join(', ')})` : '';
    };
    if (variants.length === 1) {
        const v = variants[0];
        return `${/^[AEFHILMNORSX]/.test(v.gene) ? 'an' : 'a'} ${v.gene} mutation${detail(v)}`;
    }
    return addCommas(variants.map(function (v) { return v.gene + detail(v); })) + ' mutations';
}

/* THE CHAPTER'S WAIVER CLAUSE, which is the reason a region mismatch is not a
   negative anywhere in this file: "cases with mutations in CH driver genes outside
   the regions specified in the table may qualify for a diagnosis of CHIP if the
   mutations are predicted to be deleterious and not rare, non-pathogenic
   variants."

   That is a question for whoever reads the molecular report, not one the app can
   settle from a gene symbol and a change string — so the comment asks it and hands
   it back. Silence would be the alternative, and silence here reads as though the
   variant had met a criterion it did not. */
function dxChRegionText(f) {
    const d = f.genetics.chDrivers;
    const parts = [];
    if (d.outside.length) {
        parts.push(`The reported ${d.outside.length > 1 ? 'changes' : 'change'} in ` +
            `${addCommas(d.outside)} ${d.outside.length > 1 ? 'lie' : 'lies'} outside the ` +
            `regions specified for ${d.outside.length > 1 ? 'those genes' : 'that gene'}; such ` +
            `mutations may still qualify if predicted to be deleterious rather than rare, ` +
            `non-pathogenic variants.`);
    }
    if (d.unlisted.length) {
        parts.push(`${addCommas(d.unlisted)} ${d.unlisted.length > 1 ? 'are' : 'is'} not among ` +
            `the listed clonal hematopoiesis driver genes.`);
    }
    return parts.join(' ');
}

/* THE REGION QUESTION IS THE PATHOLOGIST'S, so dxChRegionText is card text
   (`check`), never report text. */
/* WHAT MOVES THE RISK OF PROGRESSION, general statement first and then this case's
   own features — in that order, because the general figure is what makes the
   case-specific clause mean anything.

   The three risk factors are stated whether or not the case has them; the
   `raised` clause is added only for the ones it actually does. A comment that
   listed the risk factors and then said nothing about which applied would leave
   the reader to do the matching, and one that named only the case's own would read
   as though the others did not exist.

   CLONE SIZE IS NAMED AS A RISK FACTOR AND NEVER ASSERTED FOR THIS CASE, and that
   asymmetry is deliberate. "A large clone portends an increased risk" is the
   chapter's own sentence; what size counts as large it does not say, and the two
   cutoffs in circulation (VAF >=10% from the founding cohort studies, VAF >=20% in
   the later risk scores) come from outside it. The allele fraction is already
   printed in the sentence before this one, so a reader can weigh it — which is
   better than the app inventing the threshold and then hiding it inside a
   judgement. The other two factors are categorical and need no cutoff. */
/* THE GENE LIST IS THE CALLER'S, because the two chapters publish two lists and
   this function is called by both comments. It printed the CHIP list on the CCUS
   comment until the CCUS chapter was pasted — a report-facing sentence naming the
   wrong genes for the entity it was written under.

     CHIP  TP53, U2AF1, SRSF2, IDH2, IDH1, SF3B1, ASXL1
     CCUS  TP53, PPM1D, JAK2, RUNX1, SF3B1, SRSF2, U2AF1, IDH2, IDH1

   `which` is 'chip' or 'ccus'. The additional CCUS risk factors are its own too:
   the CCUS chapter adds the number and severity of the cytopenias, particularly
   after cytotoxic therapy, and singles out isolated DNMT3A as low risk. */
function dxChRiskText(f, which) {
    const ccus = which === 'ccus';
    const readout = ccus ? f.genetics.ccusHighRisk : f.genetics.chHighRisk;

    /* THE REPORT SAYS ONLY WHAT APPLIES TO THIS CASE. The chapter's general
       list is on the card (dxChRiskList). */
    const raised = [];
    if (f.genetics.somaticGenes.length > 1) raised.push('more than one mutated gene');
    if (readout.present === true) {
        raised.push(`${dxGenePhrase(readout.genes)}`);
    }
    const solitaryDnmt3a = f.genetics.somaticGenes.length === 1 &&
        f.genetics.somaticGenes[0] === 'DNMT3A';

    if (raised.length) {
        return `${dxCap(addCommas(raised))} ${raised.length > 1 ? 'are' : 'is'} associated with ` +
            `a higher risk of progression.`;
    }
    if (ccus && solitaryDnmt3a) return 'An isolated DNMT3A mutation carries a low risk of progression.';
    return '';
}

/* The chapter's general risk list, for the card. The two chapters publish two
   lists: CHIP's and CCUS's. */
function dxChRiskList(which) {
    return which === 'ccus'
        ? 'Higher-risk CCUS: a large clone, more than one mutated gene, or TP53, PPM1D, JAK2, ' +
          'RUNX1, SF3B1, SRSF2, U2AF1, IDH2 or IDH1.'
        : 'Higher-risk CHIP: a large clone, more than one mutated gene, or TP53, U2AF1, SRSF2, ' +
          'IDH2, IDH1, SF3B1 or ASXL1.';
}

/* BOTH OF THESE ARE DIAGNOSES OF EXCLUSION, so an outstanding study could take
   the case out of the category altogether (a del(5q) arriving on a cytopenic
   marrow with no dysplasia is MDS-5q, not CCUS). The pending line that says so
   is dxComment's, appended last to every comment. */

/* VEXAS, and the one gene symbol in this app that changes what the comment is
   about rather than what it is called. Every reported case carries a somatic UBA1
   mutation, so a UBA1 variant beside an otherwise unremarkable or cytopenic marrow
   is worth saying out loud — the marrow findings (vacuolated precursors, a
   hypercellular marrow usually without dysplasia) are ones the pathologist can go
   back to the slide for, and the clinical syndrome is one nobody will find unless
   somebody asks.

   Fires on a RECORDED UBA1 variant only. There is no reverse test: this app does
   not record cytoplasmic vacuolation, so a marrow cannot suggest the sequencing. */
function dxVexasNote(f) {
    if (f.genetics.uba1 !== true) return '';
    return 'The UBA1 mutation raises the possibility of VEXAS syndrome; review of the aspirate ' +
        'for vacuolated myeloid and erythroid precursors and clinical correlation are recommended.';
}

/* "Absence of features diagnostic for defined myeloid neoplasms" — the essential
   criterion CHIP and CCUS share, as far as this app can answer it. The
   AML-defining lesions and the two lesions that define a myelodysplastic neoplasm
   on genetics alone; the morphologic half of the same criterion is already carried
   by the dysplasia and blast gates on each rule.

   Null propagates, which is the point: with the karyotype outstanding this is
   unknown rather than absent, and an unknown exclusion is what keeps the candidate
   `pending` instead of letting it read as confirmed.

   BCR::ABL1 IS ON THE LIST AND WAS NOT, which the noNeoplasm regression below
   turned up. A BCR::ABL1-positive case with a co-mutation in a driver gene met
   every criterion CHIP and CCUS state — the fusion is not a somatic variant in
   the NGS sense and nothing else here looked at it — so clonal hematopoiesis was
   offered on a marrow that is chronic myeloid leukemia by definition. It is the
   single clearest "feature diagnostic for a defined myeloid neoplasm" there is. */
/* AND MULTI-HIT TP53 IS NOT, THOUGH IT WAS. The lesions above are each a neoplasm on their
   own; MDS-biTP53 still needs its dysplasia ("Essential: cytopenia ...; dysplasia involving
   one or more lineages", docs/who/mds-bitp53.md), and that chapter describes biallelic TP53
   in clonal hematopoiesis. With it on this list a cytopenic, bland marrow carrying two
   TP53 mutations was refused by MDS for want of dysplasia and by CCUS for want of a
   defined neoplasm, and nothing at all was offered. ICC 2022 does call it MDS: see
   dxCcusIcc. */
function dxDefinedNeoplasm(f, del5q) {
    return dxAnyOf([f.genetics.amlDefining.present, f.genetics.npm1, del5q, dxPhiladelphia(f)]);
}

const dxExcludeDefinedNeoplasm = ['a genetic abnormality defining a myeloid neoplasm is present',
    function (f) { return dxDefinedNeoplasm(f, f.genetics.del5q); }];

/* FOR CHIP AND CCUS, DEL(5q) DEFINES A NEOPLASM ONLY WHERE THE CASE CAN BE MDS-5q, which needs
   anemia, dysplasia, and neither −7/del(7q) nor a complex karyotype. Read as a lesion it took a
   del(5q) marrow with thrombocytopenia alone, or with monosomy 7, off all of these after MDS-5q
   had refused it, and prefibrotic PMF was what the list had left. WHO-HAEM5 has it as CCUS ("or a
   clonal chromosomal abnormality", docs/who/ccus.md) and ICC as MDS, so the CCUS rule prints
   both names (dxCcusIcc). The same distinction dxMds5qTakesCase makes for MDS-LB. Aplastic anemia
   keeps the lesion: whatever else del(5q) means in a hypocellular marrow, it argues against
   that. */
function dxMds5qDefines(f) {
    const takes = dxMds5qTakesCase(f);
    if (takes !== true) return takes;
    return f.dysplasia.any === false ? false : dxGate.mdsAnemia[1](f);
}

const dxExcludeNeoplasmMet = [dxExcludeDefinedNeoplasm[0],
    function (f) { return dxDefinedNeoplasm(f, dxMds5qDefines(f)); }];

/* THE KARYOTYPE ANSWERS FOR BCR::ABL1 ON THIS CLAUSE. No control records the fusion any more,
   so its null could never resolve, and CHIP, CCUS, ICUS and aplastic anemia read as waiting
   for a study on cases where every study was in. Chromosome analysis shows the t(9;22) or a
   variant of it in all but about 1% of CML (docs/who/mpn-cml.md), which is enough to say that
   a marrow with a resulted karyotype is not one. The abnormality list has no t(9;22), so a
   pasted report that mentions it leaves the question open. The MPN gates do not use this:
   they ask for the molecular test. */
function dxPhiladelphia(f) {
    if (f.drivers.bcrAbl !== null) return f.drivers.bcrAbl;
    if (f.genetics.karyotypeStatus !== 'resulted') return null;
    return /9;(?:\w+;)?22|BCR|ABL1|philadelphia/i.test(f.genetics.karyotypeText || '') ? null : false;
}

/* WHERE ICC 2022 GIVES CCUS AN MDS NAME. "Cytopenic cases with del(5q), multihit TP53
   mutation, or -7/del(7q) or complex karyotype that lack dysplasia or excess blasts are
   classified as MDS with del(5q), MDS with mutated TP53, or MDS, NOS" (docs/who/
   icc-2022-arber-blood.md); the last is Table 20's "MDS, NOS without dysplasia". Its next
   sentence is that "neither dysplasia nor ring sideroblasts are required to diagnose MDS-SF3B1".
   WHO-HAEM5 requires the dysplasia. ICC's multi-hit includes one mutation above 10% VAF in a
   complex karyotype. */
function dxCcusIcc(f) {
    const g = f.genetics;
    if (g.tp53MultiHit === true ||
        (g.tp53Presumptive === true && (g.tp53Vaf === null || g.tp53Vaf > 10))) {
        return 'MDS with mutated TP53';
    }
    if (dxMds5qTakesCase(f) === true) return 'MDS with del(5q)';
    if (g.del5q === true || g.minus7 === true || g.complex === true) return 'MDS, NOS without dysplasia';
    return dxMdsSf3b1TakesCase(f) === true && dxIccSf3b1(f) ? 'MDS with mutated SF3B1' : null;
}

/* Sub-threshold clones are excluded; UNMEASURED ones are not. `chClone` is
   tri-valued, and only its `false` — every reported fraction below the bar — is a
   finding this clause may act on, so the test is against `false` explicitly and
   the clause itself never returns null.

   Written this way round on purpose. As a `requires` clause the criterion would be
   unknown whenever the VAF column was left blank, which is most cases, and every
   CHIP comment would then be written as though it were awaiting a study that had
   already resulted. The chapter's threshold does real work where the number exists
   and says nothing where it does not. */
const dxExcludeSubthresholdClone = ['the clone is below the diagnostic threshold ' +
    '(VAF <2%, or <4% for an X-linked gene in a male)',
    function (f) { return f.genetics.chClone === false; }];

/* MULTIFOCAL AGGREGATES OF SPINDLED MAST CELLS ARE SYSTEMIC MASTOCYTOSIS, a myeloid
   neoplasm this table has no rule for. That is a gap, and not a reason to report the
   marrow as clonal hematopoiesis, an idiopathic cytopenia or no neoplasm. Only a
   demonstrated aggregate acts: CD117 is not a stain every marrow gets. */
const dxExcludeMastCells = ['aggregates of spindled mast cells are present',
    function (f) { return f.otherProcess.mastCellAggregates === true; }];

/* AN AUER ROD IS A NEOPLASTIC MYELOBLAST WHATEVER THE COUNT, so none of the four can
   stand beside one: CHIP and CCUS need the "absence of features diagnostic for defined
   myeloid neoplasms" (docs/who/ccus.md), and the rod by itself is what makes MDS-IB2. It
   can only ever be true or null (findingAuerRods). */
const dxExcludeAuerRods = ['Auer rods are present',
    function (f) { return f.blasts.auerRods === true; }];


/* WHICH CYTOPENIAS, NAMED, for the no-neoplasm comment. That rule no longer
   excludes a cytopenic case, so its comment has to account for one: a report that
   says "no morphologic evidence of a myeloid neoplasm" and never mentions the
   anemia the marrow was taken for reads as though the count had not been looked at.
   Only `true` is named — an unassessed lineage is not a normal one. */
function dxCytopeniasNamed(f) {
    const named = [];
    if (f.cytopenia.anemia === true) named.push('anemia');
    if (f.cytopenia.neutropenia === true) named.push('neutropenia');
    if (f.cytopenia.thrombocytopenia === true) named.push('thrombocytopenia');
    return named;
}

/* THE NEGATIVE FINDINGS, AND ONLY THE ONES ACTUALLY ESTABLISHED. "Blasts are not
   increased" is a claim about a count, so it may not be printed off the back of a
   gate that is merely unknown — the same rule dxFindingReported enforces for a
   positive result, applied to a negative one. An uncounted marrow simply drops the
   clause; the candidate is `incomplete` in that case anyway and the Scoring view
   says which criterion is outstanding. */
/* MEGAKARYOCYTES OF AN MPN, ON THE FOUR RULES THAT SAY THERE IS NONE. "In immune
   thrombocytopenic purpura and other autoimmune or reactive states, bone marrow biopsy
   histology may show increased numbers of megakaryocytes, but these would be normal in size
   or even smaller than normal and lack the characteristic atypia" (docs/who/mpn-et.md), and
   CCUS requires the "absence of features diagnostic for defined myeloid neoplasms"
   (docs/who/ccus.md). An `expects`, so a marrow described this way is contested rather than
   a confirmed unremarkable one. It may not exclude: the reading is poorly reproducible
   (see dxMpn in MarrowDxMpn.js). */
const dxNoMpnMegakaryocytes = ['no megakaryocyte atypia of a myeloproliferative neoplasm', 0, -3,
    function (f) { return dxNot(f.megakaryocytes.atypia); }];

/* What those four comments say when it is contradicted, in place of "no morphologic evidence
   of a myeloid neoplasm" where they say that. */
function dxMpnAtypiaText(f) {
    return f.megakaryocytes.atypia === true
        ? 'Atypical megakaryocytes are present, and a myeloproliferative neoplasm is not excluded.' : '';
}

function dxBlandMarrowText(f) {
    const observed = [];
    if (dxNot(f.dysplasia.any) === true) observed.push('there is no significant dysplasia');
    if (dxGate.lowBlastsBoth[1](f) === true) {
        observed.push('blasts are not increased' +
            (f.blasts.marrow === null ? '' : ` (${dxPct(f.blasts.marrow)}%)`));
    }
    if (!observed.length) return '';
    return dxCap(observed.join(', and ')) + '.';
}


/* ----------------------------------------------------------------------------
   The clone is the whole of these two entities, and it has to be demonstrated

   CHIP AND CCUS ARE DEFINED BY A MOLECULAR RESULT AND BY NOTHING ELSE. Every
   other criterion either rule carries is a negative — no cytopenia (or, for CCUS,
   one that any cause could produce), no dysplasia, no excess blasts, no defining
   lesion — so a marrow with the panel outstanding SATISFIES all of them, and the
   candidate reaches `pending` on morphology that cannot in principle point at a
   clone. The comment then wrote "A somatic mutation is present in a clonal
   hematopoiesis driver gene" out of the rule's own criteria rather than out of
   the case: a fabricated result, on the one finding the entity consists of.

   ICUS DELIBERATELY DECLARES NOTHING HERE. Its defining finding is the ABSENCE of
   a clone, which no study can be awaited for in the same sense, and its comment
   already branches on `anySomatic === false` and says "Clonality has not been
   assessed" otherwise — the mirror of this and the model for it.

   Each rule declares its own `definedBy` inline below and its comment reads that
   declaration back through `ctx.rule`, so there is exactly one copy of the
   finding and the comment cannot drift from the gate.
------------------------------------------------------------------------------ */

/* A clonal chromosome abnormality, as a finding: true for anything named on the
   karyotype, false only once a karyotype has resulted without one. */
function dxCytogeneticClone(f) {
    return f.genetics.abnormalities.length ? true
        : (f.genetics.karyotypeStatus === 'resulted' ? false : null);
}

/* A somatic mutation that counts as a clone. One reported only below the diagnostic
   allele fraction does not: the criterion is "a variant allele frequency (VAF) of >= 2%
   (>= 4% for X-linked gene mutations in male patients)". */
function dxSomaticClone(f) {
    return f.genetics.chClone === false ? false : f.genetics.anySomatic;
}

/* THE CLONE CCUS IS DEFINED BY, AND EITHER OF TWO FINDINGS IS ONE: "detection of one
   or more somatic mutations ... or a clonal chromosomal abnormality" (docs/who/ccus.md,
   Essential). The rule read only the first, so a pancytopenic marrow with monosomy 7
   and a negative panel was called idiopathic with a clone in hand. */
function dxCytopeniaClone(f) {
    return dxAnyOf([dxSomaticClone(f), dxCytogeneticClone(f)]);
}

/* The karyotype half of that sentence, as a finding for the comment. */
function dxCytogeneticCloneText(f) {
    return addCommas(f.genetics.abnormalities.map(function (k) { return ancAbnPhrase(k); }));
}

/* THE MARROW ACCOUNTS FOR THE BLOOD COUNT: a missing lineage, a markedly hypocellular
   marrow, a plasma cell or lymphoid infiltrate, or another process shown by a stain ordered to
   find it. "Unexplained" and "idiopathic" are false of such a case whatever else is on it. */
function dxMarrowExplainsCytopenia(f) {
    return dxAnyOf([dxLineageMissing(f), dxMarkedlyHypocellular(f), dxPlasmaExplains(f),
        dxLymphoidExplains(f), f.otherProcess.metastasis, f.otherProcess.amyloid,
        f.otherProcess.organisms]);
}

/* A LINEAGE THE MARROW IS NOT MAKING. Shared with the registry's `lineageAplasia`, which
   charges the three categories that call the cytopenia unexplained. A granulocytic line
   arrested before its neutrophils, or mostly gone, is one of them where the neutrophils are
   low: the blood count is missing exactly what the marrow stopped short of. */
function dxLineageMissing(f) {
    const gran = f.lineages.granulocytic;
    return dxAnyOf([f.lineages.erythroid.nearAbsent, gran.absent, f.lineages.megakaryocytic.absent,
        dxAllOf([f.cytopenia.neutropenia, dxAnyOf([gran.maturationArrest, gran.markedlyDecreased])])]);
}

/* HAS ANYTHING BEEN RECORDED ABOUT THIS CASE? A blood count or a marrow finding, and
   not the template, the age or a study's status, none of which is a finding. This is
   what puts the reference category in the comparison (`baseline`, on noNeoplasm). */
function dxCaseEntered(f) {
    const given = function (v) { return v !== null && v !== undefined; };
    return [f.counts.wbc, f.counts.hgb, f.counts.hct, f.counts.plt, f.counts.anc,
        f.counts.monocyteAbs, f.cytopenia.any, f.blasts.marrowBand, f.blasts.circulating,
        f.dysplasia.any, f.dysplasia.erythroid.atLeast10, f.dysplasia.myeloid.atLeast10,
        f.dysplasia.megakaryocytic.atLeast10, f.cellularity.ends, f.cellularity.quality,
        f.fibrosis.grade].some(given) || f.megakaryocytes.assessed === true;
}

/* THE AGE TIER ON A CLONE, FOR CHIP AND CCUS. "CH is rare in individuals younger than
   40 years of age, increases steadily in incidence in those aged > 65 years, and
   affects 10-40% of elderly individuals" (docs/who/ch-clonal-hematopoiesis.md). It is
   a statement about how often a clone will be FOUND, so it stops applying the moment
   one has been: a TET2 mutation in a cytopenic 30-year-old is no less CCUS for being
   unusual. */
function dxClonePrior(base, clone) {
    return function (f) {
        if (f.age === null || clone(f) === true) return base;
        return base - (f.age < 40 ? 3 : (f.age < 60 ? 1 : 0));
    };
}

/* ---- Boundaries ---- */
dxRules.push(
    /* ---- Boundaries ------------------------------------------------------ */
    /* THE THREE OF THEM ARE ONE DECISION TREE, and reading them apart is how they
       drift: a clone with intact counts is CHIP, the same clone with an
       unexplained cytopenia is CCUS, and the same cytopenia with no clone found is
       ICUS. The cytopenia gates separate the first from the second and the somatic
       mutation separates the second from the third, so the three sets are disjoint
       by construction and the engine can never offer two of them at once.

       `noNeoplasm` IS NOT THE FOURTH LEAF OF THAT TREE, and it used to be built as
       though it were — gated on "no cytopenia" so the four rules would partition
       the space. That is a category error and it produced the complaint that broke
       it: a marrow with anemia and nothing else ruled out "no morphologic evidence
       of a myeloid neoplasm" BECAUSE THE PATIENT WAS ANEMIC. A cytopenia is a blood
       count, not a morphologic finding; it cannot create evidence of a neoplasm in
       a marrow that shows none. The rule now says only what its name says, and it
       overlaps ICUS and CCUS deliberately — see the note on it below. */
    {
        id: 'chip',
        family: 'boundary',
        /* The boundary family sits at the top of DX_PRIOR_BAND: of the marrows sent
           to answer "is this a myeloid neoplasm?", more turn out not to be than to
           be. CHIP is the one member that needs a positive molecular result AND an
           intact blood count, so it is the least often reached of the four and sits
           a tier below its siblings rather than with them. */
        prior: dxClonePrior(-1, function (f) { return f.genetics.chDrivers.present; }),
        priorReason: 'a boundary outcome, but the only one needing both a clone and intact counts; ' +
            'rare under 40',
        who: 'Clonal hematopoiesis of indeterminate potential (CHIP)',
        /* Both classifications use the term unchanged, so naming ICC here would
           imply a divergence that is not there — the same rule the AML table
           follows. */
        icc: null,
        /* The clone IS the entity — see the block above. */
        definedBy: {
            finding: function (f) { return f.genetics.chDrivers.present; },
            phrase: 'a somatic mutation in a clonal hematopoiesis driver gene',
            study: 'molecular'
        },
        /* THE ESSENTIAL CRITERIA, in the chapter's own three parts: a somatic
           mutation in a CH driver gene; no unexplained cytopenia; and no features
           diagnostic of a defined myeloid neoplasm. The last is split across the
           dysplasia and blast gates here and the genetic exclusion below.

           THE GATE IS GENE MEMBERSHIP, NOT THE QUALIFYING REGION, and that is the
           chapter's own division rather than a convenience: a mutation outside the
           specified region "may still qualify if predicted to be deleterious", so
           the region can never close the criterion. It scores instead, and the
           comment puts the waiver question back to the reader. A mutation in no
           listed gene at all IS a real negative — that is what the table is for. */
        requires: [
            ['a mutation in a clonal hematopoiesis driver gene (WHO-HAEM5 Table 2.02)',
                function (f) { return f.genetics.chDrivers.present; }],
            ['no unexplained cytopenia', function (f) { return dxNot(f.cytopenia.any); }],
            ['no dysplasia meeting threshold', function (f) { return dxNot(f.dysplasia.any); }],
            dxGate.lowBlastsBoth
        ],
        excludes: [dxExcludeNeoplasmMet, dxExcludeSubthresholdClone, dxExcludeMastCells,
            dxExcludeAuerRods],
        expects: [dxNoMpnMegakaryocytes],
        supports: [
            /* THE LABEL USED TO RECITE THE GATES AND THE POINTS USED TO PAY FOR THEM.
               It read "a clonal marker with intact counts and no morphologic evidence
               of a neoplasm" at +4 — three findings named, one tested, and the other
               two are hard gates on this rule that are equally hard gates on CCUS and
               ICUS. Label laundering, and the reason the absence audit never saw it:
               the predicate is positive, so only a reader comparing it against its
               own text would notice. Relabelled to what it actually tests, and
               repriced against the field, where a Table 2.02 driver mutation is at
               least as frequent in MDS, CMML and AML as it is here. */
            ['a mutation in a clonal hematopoiesis driver gene', 2,
                function (f) { return f.genetics.chDrivers.present; }],
            /* CLONE SIZE AT OR ABOVE THRESHOLD SCORES NOTHING, and dropping it from
               +2 is the same argument. Every MDS, CMML and AML clone clears 2% as
               well, so the finding has a likelihood ratio of about one; the chapter's
               only statement about the threshold is what happens BELOW it —
               "Mutations involving CH driver genes with a very low VAF (< 2%) may be
               highly prevalent by middle age … but such clones have not been
               demonstrated to have pathological consequences" — and that direction is
               already carried categorically by dxExcludeSubthresholdClone. */
            /* The half of the criterion the gate deliberately does not enforce. A
               change that lands in the gene's specified region is the textbook
               case and outranks one that needs the deleteriousness waiver. Reduced
               to +1: the specified regions are what make a variant a driver
               anywhere, so an in-region DNMT3A is equally in-region in a
               myelodysplastic neoplasm. */
            ['the change meets the criteria specified for the gene', 1,
                function (f) { return f.genetics.chDrivers.qualifying.length > 0; }]
        ],
        comment: function (f, ctx) {
            const parts = [];
            const clone = dxChCloneText(f);
            if (ctx.mode === 'addendum') parts.push(DX_ADDENDUM_LEAD);
            const atypia = dxMpnAtypiaText(f);
            parts.push(atypia ? `There is no cytopenia. ${atypia}`
                : 'The marrow shows no morphologic evidence of a myeloid neoplasm, and there ' +
                  'is no cytopenia.');

            /* THE FINDING, ONLY WHERE THERE IS ONE — never printed from the criterion. */
            if (dxFindingReported(f.genetics.chDrivers.present)) {
                parts.push(clone ? `Molecular studies show ${clone}.`
                    : 'Molecular studies show a mutation in a clonal hematopoiesis driver gene.');
            }
            if (dxCytogeneticClone(f) === true) {
                parts.push(`Cytogenetic studies show ${dxCytogeneticCloneText(f)}.`);
            }

            const prefix = dxConfirmationPrefix(ctx.rule, f);
            parts.push(prefix
                ? prefix + 'the findings would be consistent with clonal hematopoiesis of ' +
                  'indeterminate potential (CHIP).'
                : 'The findings are consistent with clonal hematopoiesis of indeterminate ' +
                  'potential (CHIP).');

            /* CHIP is read as a pre-leukemic result; the chapter frames it as a
               precursor state with a predominantly benign course, and the rate is
               what makes that concrete for the reader. */
            parts.push('CHIP carries a low risk of progression to a myeloid neoplasm (about ' +
                '0.5–1% per year).');
            parts.push(dxChRiskText(f, 'chip'));
            parts.push('Periodic monitoring of the blood counts is recommended.');
            return parts.filter(Boolean).join(' ');
        },
        check: function (f) {
            return [dxChRegionText(f), dxChRiskList('chip')].filter(Boolean).join(' ');
        },
        caution: dxVexasNote
    },
    {
        id: 'ccus',
        family: 'boundary',
        who: 'Clonal cytopenia of undetermined significance (CCUS)',
        icc: null,
        iccFor: dxCcusIcc,
        diverges: function (f) { return dxCcusIcc(f) !== null; },
        divergence: 'ICC classifies a cytopenic marrow with del(5q), an SF3B1 mutation, multi-hit TP53, ' +
            '−7/del(7q) or a complex karyotype as MDS without requiring dysplasia. WHO-HAEM5 requires ' +
            'dysplasia and keeps it CCUS.',
        /* "CCUS IS A MORE FREQUENT DIAGNOSIS THAN MDS IN CYTOPENIC PATIENTS" (Kwok,
           Blood 2015;126:2355): 35% of the unexplained cytopenias that were not MDS
           carried a clone, which is about 29 marrows in 100 against MDS's 17 and
           ICUS's 54. One doubling under ICUS, and the two are one point apart. */
        prior: dxClonePrior(0, function (f) { return dxCytopeniaClone(f); }),
        priorReason: 'about 29% of marrows taken for an unexplained cytopenia; rare under 40',
        /* The clone IS the entity — see the block above. The cytopenia is what
           separates this from CHIP and is available from the count; the clone is
           what separates it from ICUS and is not. */
        definedBy: {
            finding: dxCytopeniaClone,
            /* Whichever study can still show one: once the panel is negative it is the
               karyotype that is being waited for. */
            phrase: function (f) {
                return dxSomaticClone(f) === false ? 'a clonal abnormality' : 'a somatic mutation';
            },
            study: function (f) { return dxSomaticClone(f) === false ? 'cytogenetic' : 'molecular'; }
        },
        requires: [
            dxGate.cytopenia,
            ['no dysplasia meeting threshold', function (f) { return dxNot(f.dysplasia.any); }],
            [function (f) {
                return dxSomaticClone(f) === false
                    ? 'a clonal cytogenetic abnormality is present'
                    : 'a somatic mutation or other clonal marker is present';
            }, dxCytopeniaClone],
            dxGate.lowBlastsBoth
        ],
        excludes: [dxExcludeNeoplasmMet, dxExcludeSubthresholdClone, dxExcludeMastCells,
            dxExcludeAuerRods],
        expects: [dxNoMpnMegakaryocytes],
        /* THE CLONE MOVED TO THE REGISTRY, as dxLikelihood.clone. It was
           `['clonal marker without morphologic dysplasia', 3, …]` — the same label
           laundering CHIP's clause carried, since the predicate tests only the clone
           and "without morphologic dysplasia" is a gate — and the same finding was
           written two other ways on the two sibling rules, one of them paying for an
           absence. One entry now states all four boundary weights together.

           No `supports` array remains: everything this rule scores is either a gate
           or a per-input weight, which for a category defined by one molecular
           finding and three absences is the honest shape. */
        comment: function (f, ctx) {
            const parts = [];
            const clone = dxChCloneText(f);
            if (ctx.mode === 'addendum') parts.push(DX_ADDENDUM_LEAD);
            parts.push(dxBlandMarrowText(f), dxMpnAtypiaText(f));
            if (dxFindingReported(f.genetics.anySomatic)) {
                parts.push(clone ? `Molecular studies show ${clone}.`
                    : 'Molecular studies show a somatic mutation.');
            }
            if (dxCytogeneticClone(f) === true) {
                parts.push(`Cytogenetic studies show ${dxCytogeneticCloneText(f)}.`);
            }

            /* THE CLAUSE THAT MOVES WITH THE MOOD: the cytopenia is the half in
               hand, so it is the half the conditional keeps. */
            const prefix = dxConfirmationPrefix(ctx.rule, f);
            const line = dxNameLine(ctx.rule.who, dxCcusIcc(f));
            parts.push(prefix
                ? `${prefix}the findings would be consistent with ${line}.`
                : `With an unexplained cytopenia, the findings are consistent with ${line}.`);
            parts.push('Other causes of the cytopenia should be excluded.');
            parts.push(dxChRiskText(f, 'ccus'));
            parts.push('Follow-up of the blood counts is recommended.');
            return parts.filter(Boolean).join(' ');
        },
        check: function (f) {
            return [dxChRegionText(f), dxChRiskList('ccus')].filter(Boolean).join(' ');
        },
        caution: dxVexasNote
    },
    {
        id: 'icus',
        family: 'boundary',
        who: 'Idiopathic cytopenia of undetermined significance (ICUS)',
        icc: null,
        /* The same argument as CCUS's, on the other side of the sequencing result —
           and the commoner side, since most unexplained cytopenias that get a marrow
           never turn up a clone. */
        prior: 1,
        priorReason: 'about 54% of marrows taken for an unexplained cytopenia',
        requires: [
            dxGate.cytopenia,
            ['no dysplasia meeting threshold', function (f) { return dxNot(f.dysplasia.any); }],
            /* A variant below CCUS's allele fraction leaves the cytopenia idiopathic:
               cases "without meeting diagnostic criteria for CCUS ... should be termed
               'idiopathic cytopenia of unknown significance'" (docs/who/ccus.md). */
            ['no somatic mutation identified', function (f) { return dxNot(dxSomaticClone(f)); }],
            ['no clonal cytogenetic abnormality identified',
                function (f) { return dxNot(dxCytogeneticClone(f)); }],
            dxGate.lowBlastsBoth
        ],
        /* THE SIBLINGS CARRIED THIS AND ICUS DID NOT, which showed up as an
           idiopathic cytopenia offered on a BCR::ABL1-positive marrow: the fusion
           is not a somatic variant in the NGS sense, so the "no somatic mutation"
           gate never saw it. A cytopenia is not idiopathic when a lesion defining a
           myeloid neoplasm is in hand — the same criterion CHIP and CCUS state, and
           there is no reason this branch of the same decision tree should be the
           one that omits it. */
        excludes: [dxExcludeDefinedNeoplasm, dxExcludeMastCells, dxExcludeAuerRods],
        expects: [dxNoMpnMegakaryocytes],
        /* THE LABEL AND THE PREDICATE DID NOT MATCH, and the repair introduced a
           second defect that the extended audit then caught.

           It was `['cytopenia without dysplasia or a clonal marker', 2, …]` testing
           the dysplasia alone — so it scored identically on a case nobody had
           sequenced and on one sequenced and negative, which is the entire
           difference between this entity and CCUS. Rewriting it as "clonality
           assessed and no somatic mutation identified" at +3 fixed the predicate and
           broke the polarity: an absence paying a positive, in a `supports` clause,
           in the exact week the doctrine against that was written down.

           It is now dxLikelihood.clone's `against` limb, which is where an
           absence belongs. NOT an `expects` clause: a false `expects` pushes the rule
           into the `contested` bucket, and a resulted-negative panel is the finding
           this category is MADE of rather than evidence against it. */
        comment: function (f, ctx) {
            const parts = [];
            if (ctx.mode === 'addendum') parts.push(DX_ADDENDUM_LEAD);
            parts.push(dxBlandMarrowText(f), dxMpnAtypiaText(f));

            /* THE HONEST ANSWER DEPENDS ON WHETHER ANYONE SEQUENCED: an unsequenced
               cytopenia is not ICUS, it is a cytopenia nobody has tested for
               clonality, and the comment says which of the two it is. */
            if (f.genetics.anySomatic === false) {
                parts.push('No somatic mutation is identified. The findings are consistent with ' +
                    'idiopathic cytopenia of undetermined significance (ICUS).');
            } else if (dxSomaticClone(f) === false) {
                parts.push('The somatic mutation is below the 2% VAF threshold for CCUS (4% for an ' +
                    'X-linked gene in a male). The findings are consistent with idiopathic ' +
                    'cytopenia of undetermined significance (ICUS).');
            } else if (f.genetics.ngsOutstanding) {
                parts.push('Pending molecular studies, the findings are provisionally those of ' +
                    'idiopathic cytopenia of undetermined significance (ICUS).');
            } else {
                parts.push('Molecular studies are recommended to exclude a clonal cytopenia; ' +
                    'without them, the findings are provisionally those of idiopathic cytopenia ' +
                    'of undetermined significance (ICUS).');
            }
            parts.push('Other causes of the cytopenia should be excluded.');
            return parts.filter(Boolean).join(' ');
        }
    },
    {
        id: 'noNeoplasm',
        family: 'boundary',
        who: 'No morphologic evidence of a myeloid neoplasm',
        icc: null,
        /* THE COMMONEST THING A MARROW IS. A specimen sent to answer "is this a
           myeloid neoplasm?" more often is not one than is one, and this rule
           scored nothing for that while the myeloproliferative rules scored the top
           of the band on general-population incidences.

           IT IS THE REFERENCE THE WHOLE BAND IS MEASURED FROM, and so `baseline`: it
           is in the comparison from the first value entered, since a likelihood
           ranked against everything except the commonest answer is not one. */
        prior: 2,
        priorReason: 'most marrows evaluated for a suspected myeloid neoplasm are not one',
        baseline: dxCaseEntered,
        /* *** THE CYTOPENIA GATE IS GONE, AND ITS REMOVAL IS THE POINT OF THIS RULE. ***

           It read `['no cytopenia', f => dxNot(f.cytopenia.any)]`, so recording
           anemia EXCLUDED "no morphologic evidence of a myeloid neoplasm" — the card
           said "Ruled out by no cytopenia" on a marrow whose only finding was that
           the patient was anemic. That is precisely backwards. A cytopenia is the
           REASON the marrow was taken; a bland marrow is the ANSWER; and an
           unexplained cytopenia with no morphologic, immunophenotypic or molecular
           abnormality is the single situation this statement exists for.

           The gate was there to keep the four boundary rules a partition (see the
           decision-tree note at the top of this push). They are not a partition and
           should never have been made one. The other three name a CLINICAL entity —
           each asserts something about the blood count and about clonality that a
           pathologist cannot fully establish from a slide. This one makes a
           MORPHOLOGIC statement and nothing more, so it is legitimately available
           underneath all three, and on a cytopenic bland marrow it is expected to
           rank beside ICUS rather than instead of it. Two candidates that say
           compatible things is not a defect; the earlier silence was.

           What still keeps it honest is what always did: the dysplasia and blast
           gates below. A dysplastic marrow cannot reach this rule, whatever the
           blood count says. */
        requires: [
            ['no dysplasia meeting threshold', function (f) { return dxNot(f.dysplasia.any); }],
            dxGate.lowBlastsBoth
        ],
        expects: [dxNoMpnMegakaryocytes],
        /* *** BOTH POSITIVE CLAUSES ARE GONE, AND THEY WERE THE AUDIT'S OWN BLIND
           SPOT. *** They read `['all assessed lineages unremarkable', 3, …]` and
           `['no excess blasts', 2, …]` — two absences paying five points between
           them, in `supports`, while dxLikelihoodAudit() was checking `expects`
           only. The audit now reads both arrays, which is what surfaced them.

           They are zero rather than smaller, and the reason is the polycythemia-vera
           precedent rather than the general absence rule: EVERY rule that a
           dysplastic or blast-rich marrow could go to is already excluded by that
           marrow, and every rule this one competes with when the marrow is bland —
           CHIP, CCUS, ICUS — requires the same two absences itself. The gates have
           answered in the direction the weight would push, and there is no live
           candidate left for it to argue against. A gate does not silence a weight
           when the competitors are gated differently; here they are gated the same,
           which is the case where it does.

           What ranks this rule is therefore its prior, which is as it should be for
           the floor of a differential: it leads when nothing else fits and yields the
           moment anything does. */
        supports: [
            /* A CLONE DOES NOT UNMAKE THIS STATEMENT — the absence of morphologic
               features of a myeloid neoplasm is precisely what CHIP requires — but
               it does make it the wrong headline. Now dxLikelihood.clone's
               `noNeoplasm` weight, stated beside CCUS's and ICUS's rather than three
               rules away from them.

               A weight rather than an exclusion, deliberately: gating this on the
               somatic mutation would make every unsequenced reactive marrow — which
               is most of them — read as awaiting a study nobody ordered. */
            /* A MYELOPROLIFERATIVE DRIVER IS NOT A MORPHOLOGIC FINDING AND STILL
               ENDS THIS STATEMENT. JAK2, CALR and MPL are not on the exclusion below
               because a driver mutation with intact counts and a bland marrow is a
               real clonal-hematopoiesis presentation — JAK2 is in Table 2.02 — so the
               case belongs to CHIP rather than nowhere.

               −2, NOT −4, BECAUSE IT STACKS AND I THOUGHT IT DID NOT. The clause was
               written at −4 on the reasoning that the clone weight "did not cover a
               driver recorded on the Ancillary tab rather than in the NGS paste".
               That is false: `f.drivers.anyDriver` is built by findingGene() over
               ngsVariants(), the same paste `anySomatic` reads, so the two always
               fire together and one finding was costing −6. Only BCR::ABL1 comes off
               the Ancillary tab, and it is in the `excludes` below. −2 on top of the
               clone's −2 is the intended −4 for a canonical driver, said once. */
            ['a myeloproliferative driver mutation is present', -2,
                function (f) { return f.drivers.anyDriver; }]
        ],
        /* *** THE HOLE THAT REMOVING THE CYTOPENIA GATE OPENED, AND IT IS WORTH
           KNOWING ABOUT BEFORE THE NEXT GATE COMES OFF ANYTHING. ***

           With the cytopenia gate gone and this rule's prior raised to the top of
           the band, a BCR::ABL1-POSITIVE MARROW RANKED "no morphologic evidence of a
           myeloid neoplasm" ABOVE CHRONIC MYELOID LEUKEMIA, 7 to 4 — because the
           only genetic finding this rule ever penalised was `anySomatic`, and a
           fusion is not a somatic variant in the NGS paste. The old gate had been
           hiding it: CML is usually anemic, so the cytopenia excluded the rule
           before the arithmetic could go wrong. A gate removed for a good reason can
           still be load-bearing for a bad one.

           These lesions ARE a myeloid neoplasm, with no morphology required, so the
           precedence is categorical and belongs in a gate rather than in points.
           The rule's name stays true — the marrow really does show no morphologic
           evidence — but it is not the headline, and CHIP is the rule that exists
           for saying "a clone, and a marrow that looks normal".

           IT COLLAPSES TO A BOOLEAN WITH `=== true`, WHICH IS THE WHOLE TRICK. As a
           three-valued clause an unanswered karyotype would return null, and an
           `excludes` null pushes the candidate to `incomplete` — so every unsequenced
           reactive marrow, which is most of them, would read as awaiting a study
           nobody ordered. That is the same objection that keeps the clone a support
           rather than a gate, and dxExcludeSubthresholdClone answers it the same
           way: only a demonstrated finding may act here, and silence is silence.

           DEL(5q) ENDS IT UNLESS MDS-5q HAS REFUSED THE CASE (dxMds5qDefines). It then stands
           where −7 does, a clone in a marrow that shows no neoplasm. */
        excludes: [
            ['a genetic abnormality defining a myeloid neoplasm has been demonstrated',
                function (f) {
                    return dxAnyOf([f.genetics.amlDefining.present, f.genetics.npm1,
                        f.genetics.del5q === true && dxMds5qDefines(f) !== false,
                        f.genetics.tp53MultiHit, f.drivers.bcrAbl]) === true;
                }],
            dxExcludeMastCells,
            dxExcludeAuerRods
        ],
        /* THE COMMENT THIS RULE NEVER HAD. It fell through to the generic
           dxComment, which builds "The findings are best classified as no
           morphologic evidence of a myeloid neoplasm" — a sentence that classifies
           a case as an absence, and which said nothing whatever about the blood
           count. That was tolerable only while the rule was gated on there being no
           cytopenia to say anything about.

           The register is the boundary family's, for the reason CHIP's comment
           gives: this is not a classification and not a diagnosis, it is what the
           findings ARE. */
        comment: function (f, ctx) {
            const parts = [];
            if (ctx.mode === 'addendum') parts.push(DX_ADDENDUM_LEAD);
            const bland = dxBlandMarrowText(f);
            const cytopenias = dxCytopeniasNamed(f);

            /* THE STATEMENT IS ABOUT THE MARROW, SO IT WAITS FOR ONE. The rule is in the
               comparison from the first value entered (`baseline`), and off a blood count
               alone this would report a marrow nobody has described. */
            if (!bland) {
                parts.push('If the marrow shows no significant dysplasia or increase in blasts, ' +
                    'there would be no morphologic evidence of a myeloid neoplasm.');
                return parts.join(' ');
            }
            parts.push(bland);
            /* A report that never mentions the abnormality reads as one that missed it. */
            if (dxCytogeneticClone(f) === true) {
                parts.push(`Cytogenetic studies show ${dxCytogeneticCloneText(f)}.`);
            }
            parts.push(dxMpnAtypiaText(f) || 'There is no morphologic evidence of a myeloid neoplasm.');

            /* THE CYTOPENIA IS THE QUESTION THE MARROW WAS ASKED, so a bland marrow
               answers it explicitly rather than by omission — unless the marrow does
               account for it. */
            /* Fibrosis with no neoplasm to account for it is a finding of its own, and it can
               account for the blood count. */
            if (dxBandAtLeast(f.fibrosis.grade, 2) === true) {
                parts.push(`${dxCap(dxMpnFibrosis(f))} is present; ${DX_SECONDARY_FIBROSIS}`);
            } else if (cytopenias.length && dxMarrowExplainsCytopenia(f) !== true) {
                parts.push(`The ${addCommas(cytopenias)} ${cytopenias.length > 1 ? 'are' : 'is'} ` +
                    'not explained by the marrow findings; other causes should be excluded.');
                /* A clonal cytopenia is morphologically indistinguishable from this. */
                if (f.genetics.anySomatic === null && dxCytogeneticClone(f) !== true) {
                    parts.push('A clonal cytopenia is not excluded without molecular studies.');
                }
            }
            return parts.filter(Boolean).join(' ');
        },
        /* WHERE A SUB-THRESHOLD OR UNLISTED CLONE LANDS: the laboratory reported a
           variant, and a report that never mentions it reads as one that missed it. */
        caution: function (f) {
            const notes = [];
            if (f.genetics.chClone === false) {
                notes.push('The somatic mutation is below the 2% VAF threshold for CHIP (4% for an ' +
                    'X-linked gene in a male); clones of this size are common with age and of no ' +
                    'known significance.');
            }
            if (f.genetics.chDrivers.present === false && f.genetics.chDrivers.unlisted.length) {
                notes.push(`${dxCap(dxGenePhrase(f.genetics.chDrivers.unlisted))} is present; ` +
                    `${f.genetics.chDrivers.unlisted.length > 1 ? 'these genes are' : 'the gene is'} ` +
                    'not a recognized clonal hematopoiesis driver, so the criteria for CHIP are not met.');
            }
            return notes.join(' ');
        }
    }
);
