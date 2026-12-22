/* ============================================================================
   MarrowDxMdsMpn.js — the myelodysplastic/myeloproliferative overlap

   Split out of the single MarrowDx.js; see MarrowDxKernel.js for the file
   header, the point ladder and the three-valued contract every rule here
   depends on. Reads dxMpn from MarrowDxMpn.js, which must load first.
   ========================================================================= */

/* ---------------------------------------------------------------------------
   Chronic myelomonocytic leukemia

   THE THIRD RULE WRITTEN FROM ITS OWN CRITERIA BOX (WHO-HAEM5 Box 2.19, with the
   chapter text beside it), and the first entity in the
   myelodysplastic/myeloproliferative family to get one. Everything below is from
   that chapter unless it says otherwise.

   THE BOX'S SHAPE IS UNUSUAL AND THE ENGINE HAS TO RESPECT IT. Four essential
   criteria, three DESIRABLE criteria, and then a rule that says how many of the
   desirable ones are needed — and that rule depends on the monocyte count:

       monocytosis >= 1.0 x10^9/L   one or more desirable criteria
       monocytosis <  1.0 x10^9/L   desirable criteria 1 AND 2 (both)

   So the oligomonocytic band is the strict one: dysplasia AND a clonal
   abnormality, and monocyte partitioning does not substitute for either. That is
   the formal route by which "oligomonocytic CMML" came in from MDS, and it is
   why dxCmmlDesirable() reads the band rather than applying one test.

   THREE OF THE CRITERIA CANNOT BE ANSWERED FROM ANYTHING THIS APP RECORDS, and
   each is handled by saying so rather than by guessing:

     - DESIRABLE 3, abnormal partitioning of the blood monocyte subsets (classic
       CD14+/CD16- monocytes >94% by flow cytometry). No flow input exists. This
       is why the ">= 1.0" branch below can never return FALSE: two of three
       desirable criteria being absent does not establish that none is met, and a
       hard false there would silently drop a case whose flow was never sent.
     - ESSENTIAL 4, the myeloid/lymphoid neoplasms with eosinophilia and tyrosine
       kinase gene fusions. PDGFRA, PDGFRB, FGFR1 and JAK2 fusions are not in the
       cytogenetic vocabulary, so this is a caution raised on eosinophilia — which
       is what the footnote itself asks for ("should be specifically excluded in
       cases with eosinophilia") — and never a gate that would sit unknown forever.
   PROMONOCYTES ARE BLAST EQUIVALENTS, and this used to be a third one. Both the
   20% ceiling and the CMML-1/CMML-2 split are read on "blasts and blast
   equivalents (myeloblasts, monoblasts, promonocytes)", and the differential had
   a Blasts key and no promonocyte key. It has both now — Promonos, and a combined
   Pros/blasts bucket for the other convention — so f.blasts.marrow and .blood ARE
   the blast-equivalent percentages whenever they were counted. What survives is a
   caution, and it now says which of the two the case is: a differential that used
   neither key still needs its percentage confirmed to include the promonocytes,
   and one that used them says so instead.

   PERSISTENCE IS THE OTHER THING A SINGLE SPECIMEN CANNOT SHOW. The monocytosis
   criterion says "persistent", which is a fact about serial counts; the app sees
   one. Named in the caution, exactly as the MDS introduction's proliferative
   redirect is.

   ICC 2022 (Table 13) HAS BEEN READ, and the two classifications agree on less
   than the shared name suggests. Four differences matter, and each is printed
   rather than resolved — gating on either reading would silently pick one:

     - ICC REQUIRES CLONALITY of every case (abnormal cytogenetics and/or a
       myeloid-neoplasm-associated mutation at a VAF >=10%), where WHO makes it a
       desirable criterion. A case with no clonal marker can be WHO's CMML and not
       ICC's, unless it takes ICC's own alternative route (see dxCmmlIccRoute).
     - ICC REQUIRES A CYTOPENIA, at MDS thresholds, which WHO does not ask for at
       all — softened by its own footnote that a small proportion of cases, usually
       early phase, show only borderline or none.
     - ICC's alternative route for a non-clonal case takes increased blasts at
       >=5% marrow / >=2% blood, thresholds that exist nowhere in WHO's box and are
       NOT the CMML-1/CMML-2 split.
     - ICC names two lesser categories WHO does not: CMUS and CCMUS, for a
       monocytosis whose marrow does not show CMML.
------------------------------------------------------------------------------ */

/* Both thresholds of essential criterion 1, and the band inside it where the
   desirable criteria harden. `findingCounts` owns the comparison; these exist so
   the comment can print the numbers it was read against. */
const DX_CMML_MONO_ABS = 0.5;
const DX_CMML_MONO_PCT = 10;
const DX_CMML_CLONALITY_BAND = 1.0;

/* The subtyping cut-off, unchanged since Bennett's 1994 series and substantiated
   in five later ones. The chapter puts 39-63% of cases on the proliferative side. */
const DX_CMML_MP_WBC = 13;

/* The subgrouping thresholds. CMML-0 IS GONE — cases with <1% blood and <5%
   marrow blasts were a subgroup in the previous edition and "this has been shown
   to have little to no correlation with outcome measures". Two tiers now. */
const DX_CMML_BLAST_PB = 5;
const DX_CMML_BLAST_BM = 10;

/* ICC 2022's clonality criterion, which is a different question from WHO's
   desirable criterion 2 in two ways: it is required of every case, and a mutation
   only counts "of at least 10% allele frequency". A laboratory that printed no
   fraction leaves this null rather than false — an unreported VAF is not a small
   one, the same reading tp53Vaf gets. */
const DX_CMML_ICC_VAF = 10;

/* ICC's own blast thresholds for its non-clonal route. NOT the CMML-1/CMML-2
   split, and the resemblance is the trap: 5 is the marrow number here and the
   BLOOD number there. */
const DX_CMML_ICC_BLAST_BM = 5;
const DX_CMML_ICC_BLAST_PB = 2;

/* DESIRABLE CRITERION 2: "acquired clonal cytogenetic or molecular abnormality".
   EITHER study can satisfy it, so this is a Kleene OR over the two, and each side
   keeps the file's usual asymmetry — a named finding is a finding whatever the
   status says, and an empty list is a negative only once that study has resulted.

   Deliberately ANY abnormality and any somatic variant, not the CMML gene list:
   the criterion asks whether the hematopoiesis is clonal, and narrowing it to
   the genes CMML usually mutates would make the engine stricter than the
   classification. CMML_GENES scores instead.

   EXCEPT IN THE OLIGOMONOCYTIC BAND, where Table 2.13's footnote a narrows it for
   the box: between 0.5 and 1.0 x10^9/L the criterion is met only by a mutation in
   one of twelve named genes — not by an abnormal karyotype, and not by TET2 or
   DNMT3A, the two commonest genes in the disease and the two commonest in
   age-related clonal hematopoiesis. That is the same band where the criterion is
   also mandatory, so the low band hardens twice over; see CMML_DESIRABLE_GENES. */
function dxCmmlClonal(f) {
    if (f.counts.monocytosisNeedsClonality === true) {
        return f.genetics.cmmlDesirableGenes.present;
    }
    const cyto = f.genetics.abnormalities.length ? true
        : (f.genetics.karyotypeStatus === 'resulted' ? false : null);
    return dxAnyOf([f.genetics.anySomatic, cyto]);
}

/* The same question as ICC asks it. Cytogenetics carry no fraction and are read
   as they are; a molecular finding has to clear the 10% bar, so a case whose only
   variant is a 4% subclone is clonal to WHO and not to ICC. */
function dxCmmlIccClonal(f) {
    const cyto = f.genetics.abnormalities.length ? true
        : (f.genetics.karyotypeStatus === 'resulted' ? false : null);
    const molecular = f.genetics.anySomatic === true
        ? dxAtLeast(f.genetics.maxVaf, DX_CMML_ICC_VAF)
        : f.genetics.anySomatic;
    return dxAnyOf([molecular, cyto]);
}

/* ICC's route for a case with no demonstrated clone: monocytes >=1.0 x10^9/L and
   >10% of leucocytes, PLUS increased blasts or dysplasia or a CMML
   immunophenotype. The immunophenotype is not something this app records, so a
   false here means "neither of the two we can see", never "none of the three" —
   the same asymmetry dxCmmlDesirable() applies to WHO's desirable 3. */
function dxCmmlIccAlternative(f) {
    const count = dxAllOf([
        dxNot(f.counts.monocytosisNeedsClonality),
        f.counts.monocytosis
    ]);
    const feature = dxAnyOf([
        f.dysplasia.any,
        dxMarrowBlastAtLeast(f, DX_CMML_ICC_BLAST_BM),
        dxAtLeast(f.blasts.blood, DX_CMML_ICC_BLAST_PB)
    ]);
    return dxAllOf([count, feature === false ? null : feature]);
}

/* The requirement rule, which is the one clause in this engine whose STRENGTH
   depends on another finding. See the header: below 1.0 x10^9/L both desirable
   criteria are mandatory and a false is real; at or above it, one of three
   suffices and the third is unassessable here, so a false is downgraded to
   unknown and the caution says which criterion was never tested. */
function dxCmmlDesirable(f) {
    const dysplasia = f.dysplasia.any;
    const clonal = dxCmmlClonal(f);
    const band = f.counts.monocytosisNeedsClonality;

    if (band === true) return dxAllOf([dysplasia, clonal]);
    if (band === false) {
        const either = dxAnyOf([dysplasia, clonal]);
        return either === false ? null : either;
    }
    return null;
}

/* Myelodysplastic or myeloproliferative, on the white cell count alone. */
function dxCmmlSubtype(f) {
    if (f.counts.wbc === null) return null;
    return f.counts.wbc >= DX_CMML_MP_WBC ? 'mp' : 'md';
}

/* CMML-1 or CMML-2, three-valued, and the asymmetry between them is the point:
   CMML-2 needs only ONE specimen to reach its threshold, while CMML-1 requires
   BOTH to be below theirs. So an uncounted blood film can confirm CMML-2 and can
   never confirm CMML-1 — which is the honest reading of "< 5% in peripheral blood
   and < 10% in bone marrow". */
function dxCmmlSubgroup(f) {
    const pb = f.blasts.blood, bm = f.blasts.marrow;
    if ((pb !== null && pb >= DX_CMML_BLAST_PB) || (bm !== null && bm >= DX_CMML_BLAST_BM)) {
        return 'CMML-2';
    }
    return (pb !== null && bm !== null) ? 'CMML-1' : null;
}

/* The name, subtype and subgroup included where the case supports them. The two
   subtype strings are the chapter's own ICD-O entries — "myelodysplastic chronic
   myelomonocytic leukemia", not "CMML, myelodysplastic type".

   NO POST-CYTOTOXIC-THERAPY QUALIFIER, unlike the AML names: a CMML phenotype
   after cytotoxic therapy is classified under myeloid neoplasms post cytotoxic
   therapy — a different category, not a suffix on this one — so that case gets a
   caution pointing there rather than a name that quietly absorbs it. */
function dxCmmlName(f) {
    const subtype = dxCmmlSubtype(f);
    const group = dxCmmlSubgroup(f);
    const base = subtype === 'mp' ? 'Myeloproliferative chronic myelomonocytic leukemia (MP-CMML)'
        : (subtype === 'md' ? 'Myelodysplastic chronic myelomonocytic leukemia (MD-CMML)'
            : 'Chronic myelomonocytic leukemia (CMML)');
    return group ? `${base}, ${group}` : base;
}

/* What the case says about the monocytes and the blasts — the numbers this
   diagnosis and its subtype are read off, printed rather than characterised. */
function dxCmmlFindingsText(f) {
    const c = f.counts;
    const parts = [];

    if (c.monocyteAbs !== null && c.monocytePct !== null) {
        parts.push(`Blood monocytes are ${c.monocyteAbs} × 10⁹/L (${dxPct(c.monocytePct)}% of ` +
            `leukocytes).`);
    } else if (c.monocyteAbs !== null) {
        parts.push(`Blood monocytes are ${c.monocyteAbs} × 10⁹/L.`);
    } else if (c.monocytePct !== null) {
        parts.push(`Blood monocytes are ${dxPct(c.monocytePct)}% of leukocytes.`);
    }

    const m = f.marrowMonocytes;
    if (m.pct !== null) {
        parts.push(`Marrow monocytes are ${m.increased === true ? 'increased, at ' : ''}` +
            `${dxPct(m.pct)}%.`);
    }

    /* WHAT THE PERCENTAGE IS OF: the criterion is written on blasts and blast
       equivalents, so a count that included the promonocytes says so and one that
       did not must not claim it. */
    const counts = [];
    if (f.blasts.marrow !== null) counts.push(`${dxPct(f.blasts.marrow)}% in the marrow`);
    if (f.blasts.blood !== null) counts.push(`${dxPct(f.blasts.blood)}% in the blood`);
    if (counts.length) {
        parts.push(`${f.blasts.equivalentsCounted ? 'Blasts and promonocytes' : 'Blasts'} are ` +
            `${addCommas(counts)}.`);
    }
    return parts.join(' ');
}

/* The desirable findings the case actually has, stated as findings. Which of
   them the box required at this monocyte count is the pathologist's question and
   is on the card (dxCmmlCheck). */
function dxCmmlSupportText(f) {
    const parts = [];

    if (f.dysplasia.any === true) {
        const lines = dxDysplasticLines(f);
        if (lines.rings) parts.push(lines.rings);
        if (lines.named.length) parts.push(`${dxCap(addCommas(lines.named))} dysplasia is present.`);
    }

    /* THE SAME SOURCE THE CRITERION IS READ FROM, band and all — in the
       oligomonocytic band only the minimal-panel genes count, and the karyotype
       clause drops out with it. See dxCmmlClonal(). */
    const low = f.counts.monocytosisNeedsClonality === true;
    const genes = low ? f.genetics.cmmlDesirableGenes.genes : f.genetics.somaticGenes;
    if (genes.length) parts.push(`Molecular studies show ${dxGenePhrase(genes)}.`);
    const abn = f.genetics.abnormalities;
    if (abn.length && !low) {
        parts.push(`Cytogenetic studies show ${addCommas(abn.map(function (k) {
            return ancAbnPhrase(k);
        }))}.`);
    }
    return parts.join(' ');
}

/* THE ICC DIFFERENCES THAT BITE ON THIS CASE, for the card. Each clause fires
   only where the case falls on the far side of it, so a fully clonal, cytopenic,
   dysplastic case prints nothing and the two classifications simply agree.
   Returns '' when they do, which is what `diverges` below is asked. */
function dxCmmlDivergence(f) {
    const notes = [];
    const clonal = dxCmmlIccClonal(f);

    if (clonal !== true) {
        /* AN UNPRINTED ALLELE FRACTION IS NOT A LOW ONE: the shortfall is claimed
           only where a fraction exists and falls under the bar. */
        let fraction = '';
        if (f.genetics.anySomatic === true) {
            if (f.genetics.maxVaf === null) fraction = ' No VAF is recorded for the variants.';
            else if (f.genetics.maxVaf < DX_CMML_ICC_VAF) {
                fraction = ` The variants are below ${DX_CMML_ICC_VAF}% VAF.`;
            }
        }
        const route = dxCmmlIccAlternative(f);
        notes.push(`ICC requires clonality (abnormal karyotype or a myeloid mutation at VAF ` +
            `≥${DX_CMML_ICC_VAF}%) or, without it, monocytes ≥${DX_CMML_CLONALITY_BAND.toFixed(1)} ` +
            `× 10⁹/L and >${DX_CMML_MONO_PCT}% with increased blasts, dysplasia or a CMML ` +
            `immunophenotype.` + fraction +
            (route === true ? ' This case meets the non-clonal route.'
                : (route === false ? ' This case meets neither.'
                    : ' Whether this case meets the non-clonal route is not established.')));
    }

    /* ICC's cytopenia criterion, fired only on a case that HAS no cytopenia. */
    if (f.cytopenia.any === false) {
        notes.push('ICC also requires a cytopenia (borderline or absent in some early cases); ' +
            'none is recorded.');
    }

    if (f.dysplasia.any === false && dxMarrowBlastAtLeast(f, DX_CMML_ICC_BLAST_BM) !== true) {
        notes.push('Without CMML marrow findings, ICC would consider CMUS, or CCMUS if cytopenic.');
    }

    return notes.join(' ');
}

/* One paragraph: the counts, the supporting findings, the classification. The
   subtype and subgroup are in the name itself; the thresholds behind them are
   not repeated. */
function dxCmmlComment(f, mode, rule) {
    const parts = [];
    if (mode === 'addendum') parts.push(DX_ADDENDUM_LEAD);
    parts.push(dxCmmlFindingsText(f));
    parts.push(dxCmmlSupportText(f));
    parts.push(dxClassificationSentence(rule, f, dxLower(dxCmmlName(f))));
    return parts.filter(Boolean).join(' ');
}

/* The report's recommendations. Each fires on the case in front of it except the
   first, which no single specimen can ever settle. */
function dxCmmlCaution(f) {
    const notes = ['Reactive causes of monocytosis should be excluded and persistence confirmed.'];

    /* ICC WOULD NOT CALL THIS CMML, which the name line cannot show because the
       two classifications share the name. Said in the report because it is a
       classification the reader needs, not a reason. */
    if (dxCmmlIccClonal(f) !== true && dxCmmlIccAlternative(f) === false) {
        notes.push('The ICC 2022 criteria for CMML, which require clonality at this monocyte ' +
            'count, are not met.');
    }

    /* BCR::ABL1: the p190 fusion mimics CMML and may be cryptic on karyotype. */
    if (f.drivers.bcrAbl !== false) {
        notes.push('BCR::ABL1 testing by RT-PCR or FISH is recommended to exclude CML.');
    }

    /* Essential criterion 4, raised where its own footnote raises it. */
    if (f.counts.eosinophilia === true) {
        notes.push('Given the eosinophilia, PDGFRA, PDGFRB, FGFR1 and JAK2 rearrangements should ' +
            'be excluded.');
    }

    if (dxBandAtLeast(f.fibrosis.grade, 2) === true) {
        notes.push('The fibrosis raises primary myelofibrosis or another MPN with monocytosis; ' +
            'megakaryocyte morphology and the JAK2 variant allele fraction help separate them.');
    }

    /* Prior therapy takes the case to a different WHO category outright. */
    if (f.history.priorTherapy === true) {
        notes.push('With the history of cytotoxic therapy, the case falls under myeloid neoplasm ' +
            'post cytotoxic therapy (WHO-HAEM5).');
    }

    return notes.join(' ');
}

/* The card's notes: the criteria the pathologist must weigh that no specimen in
   this app records, and the count rule behind the desirable findings. */
function dxCmmlCheck(f) {
    const notes = [];

    if (f.counts.monocytosisNeedsClonality === true) {
        notes.push(`Below ${DX_CMML_CLONALITY_BAND.toFixed(1)} × 10⁹/L both dysplasia and a clonal ` +
            'abnormality (minimal gene panel) are required.');
    }

    if (f.blasts.marrow !== null || f.blasts.blood !== null) {
        notes.push(f.blasts.equivalentsCounted
            ? 'Promonocytes were counted as blast equivalents; the promonocyte/immature monocyte ' +
              'call is poorly reproducible and decides the 20% ceiling and CMML-1/2.'
            : 'Confirm the blast percentage includes promonocytes; they decide the 20% ceiling ' +
              'and CMML-1/2.');
    }

    if (f.counts.wbc === null) notes.push('MD- versus MP-CMML needs a WBC (split at 13 × 10⁹/L).');
    if (!dxCmmlSubgroup(f)) {
        notes.push('CMML-1 versus CMML-2 needs both marrow and blood blast counts.');
    }

    notes.push('Monocyte subset partitioning (classic monocytes >94%) is not recorded here, and ' +
        'is uninterpretable with active autoimmune or inflammatory disease.');

    if (f.history.antecedentMyeloid === true) {
        notes.push('A prior MDS that now meets CMML criteria may be reclassified as CMML.');
    }
    if (f.genetics.anySomatic !== null) {
        notes.push('For prognosis, use a CMML-specific model (ASXL1, RUNX1, NRAS, SETBP1).');
    }
    return notes.join(' ');
}


/* ---- Myelodysplastic/myeloproliferative overlap ---- */
dxRules.push(
    /* ---- Myelodysplastic/myeloproliferative overlap ---------------------- */

    /* CMML IS THE COMMONEST MDS/MPN and is written from its own criteria box; see
       the section above dxRules for the three criteria this app cannot answer and
       what it does instead of guessing at them. */
    {
        id: 'cmml',
        /* Incidence 0.35-0.51 cases per 100 000 person-years across the Düsseldorf,
           Swedish, Netherlands and US registries — roughly half MDS-SF3B1's 0.84
           and several times MDS-5q's 0.1, so it is a common entity in absolute
           terms and much the commonest of the MDS/MPN overlaps.

           Against MDS's 4.2 that is about a tenth as common, which is -4 on
           DX_PRIOR_BAND. It was 0, level with a clonal cytopenia, and a bland marrow
           with a reactive monocytosis was CMML in every such case: in primary care
           about 0.1% of people with a sustained monocytosis turned out to have it
           (Christensen, Eur J Haematol 2023;110:362).

           THE AGE TIER REPLACES TWO SUPPORTS, "age 70 or over" and "male". "Median
           age at diagnosis 71-76 years" is also the age of the marrows it competes
           with, MDS and CCUS above all, so being old says nothing for CMML; being
           under 50 says a good deal against it. The sex ratio is MDS's too. */
        prior: function (f) { return f.age !== null && f.age < 50 ? -6 : -4; },
        priorReason: 'CMML incidence is 0.35-0.51 per 100 000 person-years, about a tenth of MDS; ' +
            'rare under 50',
        family: 'overlap',
        who: 'Chronic myelomonocytic leukemia (CMML)',
        /* The two classifications NAME the entity identically and both revised it
           in the same direction — the absolute threshold fell to 0.5 × 10⁹/L in
           BOTH, which is the item most often reported as a WHO-only change. So
           there is no second name to print, and `icc: null` means exactly that.
           It does NOT mean the criteria agree: they diverge in four places, which
           is what `divergence` below carries. ICC's own subtyping and subgrouping
           text was not part of what was read, so the subtype and subgroup wording
           in the comment is WHO-HAEM5's and says so. */
        icc: null,
        requires: [
            /* Essential criterion 1. Definitional — it is the entity's subject. */
            ['persistent monocytosis ≥0.5 × 10⁹/L and ≥10% of leukocytes',
                function (f) { return f.counts.monocytosis; }],
            /* Essential criterion 2, and the AML boundary, which is the one kind of
               clause this engine always gates on. Both specimens, since the
               criterion reads "in the peripheral blood and bone marrow". */
            ['blasts <20% in the blood and bone marrow', function (f) {
                return dxNot(dxBlastAtLeast(f, DX_BLAST_AML));
            }],
            /* Essential criterion 3, in the half of it this app can answer.
               BCR::ABL1 makes the case CML in every classification. The rest of
               "not meeting criteria for another MPN" is carried by the exclusions
               below and by the JAK2/CALR/MPL points, per footnote b. */
            dxMpn.noBcrAbl,
            /* The requirement rule over the desirable criteria. Its strength
               depends on the monocyte count — see dxCmmlDesirable(). */
            ['dysplasia and/or a clonal abnormality, as required at this monocyte count',
                dxCmmlDesirable]
        ],
        excludes: [
            /* Footnote b, and it is CATEGORICAL in the box's own words: "a
               documented history of MPN excludes CMML". A myeloproliferative
               neoplasm that evolves to a CMML-like phenotype is progression of
               that disease, not a new entity. */
            ['a documented history of a myeloproliferative neoplasm',
                function (f) { return f.history.antecedentMpn; }],
            /* NPM1-mutated cases "fulfil the diagnostic criteria for AML with NPM1
               mutation" in this edition — 2-5% of CMML, and those with a high
               mutation burden progress rapidly. dxExcludeAmlDefining carries both
               that and the defining karyotypes. */
            dxExcludeAmlDefining
        ],
        /* THE DESIRABLE CRITERIA AS EVIDENCE. The gate above asks for as many of them as the
           box needs at this count, and at 1.0 or more it cannot be refused, because the flow
           study nobody records could be the one that is met. So a marrow failing both of the
           other two passed it free, and CMML led monocytoses with a normal blood count, an
           unremarkable marrow and a negative panel: the reactive monocytosis it is most often
           confused with (Christensen, Eur J Haematol 2023;110:362).

           Each is charged only when absent. Dysplasia "is present to varying degrees" in the
           granulocytes and "common" in the megakaryocytes. Mutations are found "in as many as
           91.8% of patients", so a negative panel with a normal karyotype leaves one case in
           twelve. "Most patients present with anaemia", and ICC asks every case for a
           cytopenia while allowing that a few, usually early, have none. */
        expects: [
            ['dysplasia in >=1 lineage', 0, -3, function (f) { return f.dysplasia.any; }],
            ['a clonal abnormality', 0, -4, dxCmmlClonal],
            ['at least one cytopenia', 0, -1, function (f) { return f.cytopenia.any; }]
        ],
        /* THE LIKELIHOOD LADDER. Everything below the defining criterion is a
           frequency or a demographic the chapter publishes, never a criterion said
           twice — the two negatives included, which are its own "megakaryocyte
           clustering is not a prominent feature" and its 3% figure for fibrosis at
           diagnosis. Neither disqualifies, because neither is written as a
           criterion. */
        supports: [
            ['sustained monocytosis is the defining feature', 4,
                function (f) { return f.counts.monocytosis; }],
            /* THE MAGNITUDE, WHICH THE +4 ABOVE COLLAPSED. `f.counts.monocytosis` is
               a boolean at 0.5 x10^9/L plus 10%, so it fired identically at 0.51 and
               at 12.0 — and the chapter's own sentence is about the higher number:
               "Although the majority of patients with CMML have absolute monocytosis
               with monocyte counts of >= 1 × 10^9/L". Nothing else in this table
               reaches 1.0 except the p190 CML the chapter names as the mimic. */
            ['absolute monocytes >=1.0 x10^9/L', 2,
                function (f) { return dxAtLeast(f.counts.monocyteAbs, 1.0); }],
            /* "Monocytes in the bone marrow are usually increased and show
               left-shifted maturation", and the increase is what the chapter
               offers for the oligomonocytic band specifically.

               +3, AND IT WAS +2. No other rule in this table scores marrow monocytes
               at all, so the likelihood ratio against the field is near its maximum —
               and the chapter itself nominates this finding as the tie-breaker for
               the band where the criteria are strictest: "Such an increase is helpful
               in cases where the absolute monocytosis count in the peripheral blood
               is >= 0.5 × 10^9/L but < 1.0 × 10^9/L." A finding a chapter names as
               its own discriminator should not be priced like a supporting one. */
            ['marrow monocytes increased', 3, function (f) { return f.marrowMonocytes.increased; }],
            /* "Dysgranulopoiesis is present to varying degrees in CMML and is
               usually more common in MD-CMML... often more prominent in the bone
               marrow than in the peripheral blood." The granulocytic lineage
               specifically, which is why this is not the generic dysplasia clause
               already in the gate. */
            /* +1, not +2: the field this competes in is the eight-rule
               myelodysplastic block, where dysplasia is definitional, and the
               chapter qualifies the finding twice — "is present to varying degrees"
               and "Dysplastic changes may be mild in MP-CMML". It discriminates
               against the MPN and boundary half of the table and not against the
               half it most often competes with. */
            ['dysgranulopoiesis', 1, function (f) { return f.dysplasia.myeloid.atLeast10; }],
            /* "The majority of patients with CMML have a hypercellular bone marrow
               with a myelomonocytic predominance and a relative decrease in
               erythroid precursors" — one sentence, scored in its two halves. */
            ['myeloid predominance', 2, function (f) {
                return f.cellularity.predominance === null ? null
                    : f.cellularity.predominance === 'myeloid';
            }],
            ['hypercellular for age', 1, function (f) { return f.cellularity.hyperForAge; }],
            /* The mutational landscape, in "as many as 91.8%" of patients. Two
               points and not four: every gene on the list is also mutated in MDS,
               so this says myeloid neoplasm of this family rather than CMML. */
            ['mutations in the CMML landscape', 2, function (f) {
                return f.genetics.cmmlGenes.present;
            }],
            /* "Most patients present with anemia." */
            /* Anemia moved to dxLikelihood.anemia — see the note in MarrowDxMds.js
               where MDS-LB's clause went the same way. */
            /* "Circulating immature myeloid cells (promyelocytes, myelocytes, and
               metamyelocytes) are SIGNIFICANTLY INCREASED in MP-CMML." Scored in
               the registry (dxLikelihood.immatureGranIncreased) at the >= 10% line
               the classifications draw — "significantly" was being paid on a single
               metamyelocyte. */
            /* "DETECTION OF AUER RODS IS RARE, and such a finding should first prompt
               a thorough molecular genetic evaluation to exclude AML." Scored
               nowhere, though in the field it is MDS-IB2's own promoting criterion
               and an acute leukemia finding. It argues and does not disqualify — the
               chapter is explicit that such cases stay CMML absent something else:
               "In the absence of evidence to support an alternative diagnosis, the
               longstanding recommendation to subgroup such cases as CMML-2 remains
               unchanged." */
            ['Auer rods, which are rare in CMML', -2,
                function (f) { return f.blasts.auerRods; }],
            /* "The majority (~70%) of patients with CMML have a normal karyotype",
               and of the abnormalities that do occur "complex karyotype is less
               common". Against a field where a complex karyotype is >90% of
               MDS-biTP53 and common in MDS-IB2 and AML-MR, that is a real negative.
               −1 rather than −2: the chapter gives no percentage for it. */
            ['complex karyotype, which is less common in CMML', -1,
                function (f) { return f.genetics.complex; }],
            /* "Dysmegakaryopoiesis, characterized by small megakaryocytes and/or
               megakaryocytes with hypolobated or abnormally lobated nuclei, is
               common." Scored at 1, not at the 3 MDS-5q gives the same finding:
               there it is the entity's characteristic morphology, here it is a
               common accompaniment. */
            ['small or hypolobated megakaryocytes', 1,
                function (f) { return f.megakaryocytes.hypolobated; }],
            /* Splenomegaly is the commonest site of extramedullary disease and is
               concentrated in the proliferative subtype. */
            ['palpable splenomegaly', 1, function (f) { return f.clinical.splenomegaly; }],

            /* "An increased number of megakaryocytes may be seen in some cases, but
               megakaryocyte clustering is not a prominent feature." Dense
               clustering is the prefibrotic-PMF pattern and argues for that
               instead. */
            ['dense megakaryocyte clustering (not a feature of CMML)', -2, function (f) {
                return f.megakaryocytes.named.indexOf('megDenseClusters') !== -1 ? true
                    : (f.megakaryocytes.assessed ? false : null);
            }],
            ['reticulin fibrosis MF-2 or MF-3 (~3% of CMML at diagnosis)', -2, function (f) {
                return dxBandAtLeast(f.fibrosis.grade, 2);
            }],
            /* Footnote b: "the presence of MPN features in the bone marrow and/or a
               high burden of MPN-associated mutations (JAK2, CALR, or MPL) tends to
               support MPN with monocytosis rather than CMML". CALR and MPL are the
               two of the three that are NOT on the CMML gene list at all, so their
               presence is the version of this the app can read without a published
               figure for what "high burden" means. JAK2 is on both lists and is
               left to the fibrosis caution rather than scored against the case. */
            ['CALR or MPL mutation, which supports an MPN with monocytosis', -2, function (f) {
                return dxAnyOf([f.drivers.calr, f.drivers.mpl]);
            }]
        ],
        whoFor: dxCmmlName,
        /* The only rule whose divergence is COMPUTED. Everywhere else the two
           classifications differ in a fixed way and the paragraph is a constant;
           here they differ in four independent places, and which of them applies
           is a fact about the case. See dxCmmlDivergence(). */
        diverges: function (f) { return dxCmmlDivergence(f) !== ''; },
        divergence: dxCmmlDivergence,
        /* CLONALITY IS DEFINING ONLY IN THE OLIGOMONOCYTIC BAND, and that is the
           criteria table's own arithmetic rather than a shortcut: at monocytes
           0.5–1.0 x10^9/L footnote a makes BOTH desirable criteria mandatory, so
           there the clone is required and the entity cannot be asserted without
           it; at or above 1.0 one of three suffices and the same finding is
           genuinely only desirable. `dxCmmlDesirable` already splits on the band —
           this reads the same split rather than a second copy of it.

           So the `finding` is `true` (nothing to condition on) wherever clonality
           is not required, which is the honest answer for an entity whose
           definition is count-dependent. This is the one rule in the table whose
           `definedBy` is not a single fixed lesion, and it is the criteria that
           make it so, not the case. */
        definedBy: {
            finding: function (f) {
                if (f.counts.monocytosisNeedsClonality === true) return dxCmmlClonal(f);
                /* AT >= 1.0 THE CLONE BECOMES THE QUESTION ONCE DYSPLASIA IS ASSESSED
                   ABSENT. One of three desirable criteria suffices there - dysplasia,
                   a clone, or monocyte partitioning - and this form records no flow
                   cytometry, so with no dysplasia the clone is the one left that can
                   answer it. Without this the comment asserted CMML flatly on a
                   blood monocytosis with a bland marrow and the studies pending,
                   which is the reactive monocytosis this entity is most often
                   confused with (the synthetic-cohort run's commonest over-call). */
                if (f.dysplasia.any === false) return dxCmmlClonal(f);
                return true;
            },
            phrase: 'a clonal abnormality',
            study: 'cytogenetic and molecular'
        },
        comment: function (f, ctx) { return dxCmmlComment(f, ctx.mode, ctx.rule); },
        caution: dxCmmlCaution,
        check: dxCmmlCheck
    },
    {
        id: 'mdsMpnSf3b1T',
        family: 'overlap',
        /* A PRIOR WITHOUT A PUBLISHED FIGURE, and the reason says so. The chapter
           (docs/who/mdsmpn-sf3b1t.md) gives a median age of 68-75 and a slight
           female predominance but no incidence and no share. It used to be left at 0
           rather than guessed, but 0 IS a guess, and on this scale it says "as common
           as CCUS". What is known is an ordering: every report calls it rare, and it
           is much rarer than CMML, the overlap that has been counted. */
        prior: -7,
        priorReason: 'a rare overlap with no published incidence; placed well below CMML by judgment',
        who: 'MDS/MPN with SF3B1 mutation and thrombocytosis (MDS/MPN-SF3B1-T)',
        icc: 'MDS/MPN with SF3B1 mutation and thrombocytosis',
        /* THE MUTATION IS IN THE ENTITY'S OWN NAME, in both classifications, so
           this name cannot be asserted while the panel is out — the thrombocytosis
           and the anemia are counts and are always available, which is exactly how
           the rule reached `pending` with its defining half unanswered.

           NO VAF FLOOR HERE, deliberately, and it is not an oversight: unlike
           mdsSf3b1 this rule's own `requires` clause reads f.genetics.sf3b1 raw,
           and a definedBy stricter than the gate would put the comment into the
           conditional on a case the engine had already accepted. The pasted
           chapter settled the floors: WHO's Box 2.21 states NONE ("SF3B1
           heterozygous mutation" — the earlier ≥5% claim here was unsourced and
           is gone), ICC's Table 16 asks for VAF > 10%; `divergence` below is
           where that difference is printed. */
        definedBy: {
            finding: function (f) { return f.genetics.sf3b1; },
            phrase: 'an SF3B1 mutation',
            study: 'molecular'
        },
        /* THE MUTATION AND THE PLATELET COUNT STAY HARD; THE ANEMIA DOES NOT.

           SF3B1 and the thrombocytosis are both definitional and both always
           answerable — SF3B1 is half the entity's name, and a platelet count is
           on every CBC, so a false there really is false rather than "nobody
           looked". They also partition: ET excludes SF3B1-with-thrombocytosis and
           this rule is where those cases go, so softening either would offer both
           entities at once on the same marrow. */
        requires: [
            ['SF3B1 mutation', function (f) { return f.genetics.sf3b1; }],
            ['platelets >=450 x10^9/L', function (f) { return f.counts.thrombocytosis; }],
            dxMpn.noBcrAbl
        ],
        /* THE CASE THAT NAMED THE WHOLE DEFECT. Anemia was a `requires`, so
           recording it as ABSENT deleted this candidate outright — an SF3B1
           mutation, a platelet count over 450 and 20% ring sideroblasts, and the
           entity those three findings describe was not on screen, with nothing
           anywhere to say why. It scored 8 and ranked first with anemia present;
           one click and it was gone.

           It is heavily weighted because the anemia genuinely is expected here —
           this is a disease of ineffective erythropoiesis and the chapter pairs it
           with dyserythropoiesis — but "expected" is not "definitional", and the
           difference is the whole distinction the `expects` array exists to draw.
           The candidate now stays in the differential wearing the contradiction. */
        /* +1/-4, not +2/-4: anemia is one of this entity's own criteria and so is
           near-universal in it, which means meeting it separates this candidate
           from very little while failing it separates it from a great deal. The
           first cut paid +2 and the entity promptly led cases where its defining
           mutation had not even been looked for. See the asymmetry note in
           MarrowDxKernel.js's rule-shape block. */
        expects: [
            ['anemia with dyserythropoiesis', 1, -4, function (f) { return f.cytopenia.anemia; }],
            /* THE FINDING THAT SEPARATES THIS FROM ET BEFORE THE SEQUENCING, and it was worth
               two points, half of what MDS-SF3B1 pays for the same count. WHO requires it
               outright. -3 and not a gate because ICC does not. */
            ['ring sideroblasts >=15%', 4, -3, function (f) { return dxRingsAtLeast(f, 15); }]
        ],
        /* THE SECOND AND THIRD EXCLUSIONS ARE BOX 2.21's OWN "to be excluded"
           list, added when the chapter was pasted: myeloid neoplasms with a
           double-hit TP53 alteration, and t(3;3)/inv(3) (the MECOM
           rearrangement). Therapy-related neoplasms are on the same list and are
           not gated — the history control is off screen and would answer null
           forever, which an exclusion cannot use. */
        excludes: [
            ['del(5q) present', function (f) { return f.genetics.del5q; }],
            ['multi-hit TP53 alteration', function (f) { return f.genetics.tp53MultiHit; }],
            ['t(3;3)/inv(3) MECOM rearrangement', function (f) {
                return f.genetics.abnormalities.indexOf('mecom') !== -1 ? true
                    : (f.genetics.karyotypeStatus === 'resulted' ? false : null);
            }]
        ],
        supports: [
            /* THE TWO HALVES OF THE NAME, PAID SEPARATELY. As one clause worth +4 for the
               combination, neither half counted until the panel was back, so a sideroblastic
               anemia with 640 platelets was ET or prefibrotic PMF, which are paid four for
               the platelets alone. The thrombocytosis is in the registry with theirs; the
               mutation is worth what it is on MDS-SF3B1. */
            ['SF3B1 is a defining mutation', 6, function (f) { return f.genetics.sf3b1; }],
            /* The co-mutation is the mechanism, not a coincidence: JAK2 drives the
               proliferative half (the thrombocytosis) and SF3B1 the dysplastic half
               (the ring sideroblasts and the anemia). It is present in 50-65% of
               these cases and strongly supports the diagnosis — and it is CRITERIAL
               in WHO's Box 2.21, which asks for JAK2 V617F "or, in the absence of
               JAK2 V617F, mutation in another myeloproliferative gene such as MPL
               or CALR". Scored rather than gated: the box's own substitute path
               (sustained thrombocytosis >= 3 months where molecular testing is
               unavailable) is not recordable here, and ICC does not require the
               co-mutation at all. */
            ['co-mutated JAK2', 3, function (f) { return f.drivers.jak2; }],
            ['co-mutated MPL or CALR, the box\'s alternative to JAK2', 2, function (f) {
                return dxAnyOf([f.drivers.mpl, f.drivers.calr]);
            }],
            ['erythroid dysplasia', 2, function (f) { return f.dysplasia.erythroid.atLeast10; }]
        ],
        diverges: function () { return true; },
        /* THE OLD STRING HAD THE RING-SIDEROBLAST DIRECTION BACKWARDS AND A VAF
           FLOOR FROM NOWHERE. It read "WHO-HAEM5 ... admits cases with <15% ring
           sideroblasts, requiring a variant allele fraction of ≥5%; ICC 2022
           requires ≥10%" — but the pasted chapter's essential criteria REQUIRE
           >=15% ring sideroblasts, its box states no VAF floor at all, and it is
           ICC that admits ring-sideroblast-free cases on the mutation. */
        divergence: 'WHO-HAEM5 requires ≥15% ring sideroblasts and asks for a JAK2, MPL or CALR ' +
            'co-mutation; ICC requires SF3B1 at VAF >10% and no ring sideroblasts. MDS-SF3B1 ' +
            'that later gains a driver and thrombocytosis may be reclassified here by WHO-HAEM5; ' +
            'ICC calls it progression of MDS-SF3B1.'
    }

);
