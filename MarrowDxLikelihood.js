/* ============================================================================
   MarrowDxLikelihood.js — the per-input likelihood registry

   Loads AFTER the eight family files and BEFORE MarrowDxEngine.js. The order is
   not cosmetic: dxLikelihoodAudit() checks every entity key against the finished
   `dxRules`, so it needs the table complete, and the engine calls into this file
   from dxEvaluate, so it needs these functions defined.

   ---------------------------------------------------------------------------
   WHY THE TABLE IS KEYED BY INPUT AND NOT BY ENTITY

   The rest of the engine is organised by entity, because a criteria box is the
   unit of work. Likelihood is the one thing that is not: the question a reader
   actually has is "I ticked anemia — what did that do?", and answering it from a
   per-entity table means opening forty-five rules and hoping none was missed.
   So an input is declared ONCE, with what it does to everything.

   The engine folds the result back into each candidate's own evidence list, so
   the Scoring view still reads entity by entity. Neither view is derived from the
   other's shape; both are first-class.

   ---------------------------------------------------------------------------
   WHAT A WEIGHT MEANS, AND IT IS NOT WHAT THE OLD `supports` NUMBERS MEANT

       A weight is how much this input moves THIS entity RELATIVE TO ITS
       COMPETITORS — not how important the criterion is to the definition.

   A clause that fires identically for every eligible candidate is worth zero
   however central it is. `amlNpm1` requiring an NPM1 mutation and then scoring +4
   for "NPM1 is a defining mutation" is the pattern to avoid: it cannot separate
   two candidates, because the gate already removed everything it would separate
   them from. The discriminating numbers come from frequencies — how often this
   entity shows this finding, against how often its rivals do.

   TWO CONSEQUENCES THAT ARE EASY TO GET BACKWARDS, both of which this file did:

   A FINDING RARER IN THE ENTITY THAN IN THE FIELD SCORES NEGATIVE, even where the
   entity's own chapter names it among its presenting features. `anemia` paid
   chronic myeloid leukemia +1, sourced to a true sentence — anemia is one of six
   findings the CML chapter lists at presentation, in roughly half of cases. But
   the marrows CML is ranked against are MDS, CCUS and ICUS, which are anemic by
   definition or close to it. Half is BELOW the field, so the sign was wrong, and
   the effect was that recording anemia helped CML more than it helped MDS. A
   weight read off one chapter without its rivals' numbers beside it has no sign it
   can trust; that is the whole reason this table is keyed by input.

   A GATE DOES NOT SILENCE A WEIGHT. This file used to zero an entry wherever the
   same criterion already gated the rule — "the gate restated" — and the casualty
   was cytopenia, the commonest discriminating finding anywhere in this
   differential. It gates the myelodysplastic rules and both clonal-cytopenia
   rules, so under that policy it was worth NOTHING to every entity defined by it
   and +1 to one that merely often has it. A gate decides ELIGIBILITY and a weight
   decides RANK AMONG THE ELIGIBLE; they answer different questions, and a finding
   that gates an entity is by construction one that entity always shows, which in
   likelihood terms is a HIGH `for`, not a zero. What must still never happen is
   the same finding scored twice, once in a rule's `supports` and once here — that
   is a different problem, and dxMergeEvidence is where it is solved.

   ---------------------------------------------------------------------------
   THE SHAPE

     dxLikelihood.<key> = {
         label   what the Scoring view prints
         kind    'case' (a finding). The only kind an entry may declare.
         source  the sentence the weights came from, quoted or cited. REQUIRED.
         ladder  optional group name; only the strongest firing member counts
         test    (f) => true | false | null
         family  { mds: {for, against}, ... }   the default for a whole family
         entity  { mds5q: {for, against}, ... } overrides, by rule id
     }

   `against` is what the input contributes when it reads FALSE, and it is always
   written out. It is NEVER derived by negating `for`: absence of a rare feature
   is weak evidence against, absence of an obligate one is strong, and the two are
   not one number with a sign flipped. Polycythemia vera's subnormal
   erythropoietin is the case that settles it — +3 present, -1 absent, because the
   test is ~90-96% specific but only ~64-80% sensitive, so a normal value barely
   argues against. Defaults to 0.

   `null` always contributes nothing. That is the three-valued contract the whole
   engine rests on: nobody has said is not a no.
   ========================================================================= */


const dxLikelihood = {};


/* ----------------------------------------------------------------------------
   MIGRATED FROM THE ENGINE — the myelodysplasia-related mutation bonus

   This lived in dxEvaluate as a hard-coded `+2 to every mds and aml rule`. It is
   the clearest possible case of an input with a per-family weight, so it is the
   first entry: it proves the shape against behaviour that already existed.

   Moving it also exposes a collision the engine could not see. `dxMdsIbHighRiskGenes`
   in MarrowDxMds.js carries a comment explaining that it deliberately drops
   ASXL1/RUNX1/EZH2 to avoid double-counting this bonus — a rule reaching around
   the engine to compensate for a constant it cannot reference. With both in one
   table the compensation can be stated instead of inferred.
-------------------------------------------------------------------------- */

dxLikelihood.mrMutation = {
    label: 'myelodysplasia-related mutation',
    kind: 'case',
    source: 'ICC 2022 (Arber, Blood 2022;140:1200) Table 25 — the myelodysplasia-related ' +
        'gene list. Evidence the process is a myeloid neoplasm, and at the blast ' +
        'thresholds it is what names the WHO/ICC MR subtypes (see mdsIB2.iccFor, aml.whoFor).',
    test: function (f) { return f.genetics.mrICC.present; },
    /* Names the genes, so the reason reads as evidence rather than as a category. */
    detail: function (f) { return f.genetics.mrICC.genes.join(', '); },
    family: {
        mds: { for: 2, against: 0 },
        aml: { for: 2, against: 0 }
    },
    entity: {
        /* SILENCED, BECAUSE ON THIS ENTITY THE BONUS IS CIRCULAR. SF3B1 is on
           ICC's myelodysplasia-related gene list AND is the entity's own defining
           lesion, so a single SF3B1 variant was paying MDS-SF3B1 twice: "SF3B1 is
           a defining mutation +4" and "myelodysplasia-related mutation (SF3B1) +2"
           sat one above the other on the card.

           The general bonus means "the process is a myeloid neoplasm of the
           myelodysplasia-related kind". On the rule that IS that mutation, this is
           already established by the +4 and adds no information — the definition
           of a clause that should be worth nothing. */
        mdsSf3b1: { for: 0, against: 0 },
        /* Same circularity, found the same way. AML-MR already scores the
           myelodysplasia-related mutation at +4 as its OWN defining criterion, so
           the general bonus paid it a second time — and on a marrow whose blasts
           had not been counted at all, that was enough to put AML-MR at the top of
           the differential on the strength of one SF3B1.

           A rule that is named for a finding must not also be paid the general
           bonus for having it. That is the test to apply to any new entry here. */
        amlMr: { for: 0, against: 0 }
    },
    /* Otherwise a between-family statement and nothing more: the mutation says
       "this is a myeloid neoplasm of the myelodysplasia-related kind", which is
       equally true of every mds and aml candidate. It does not order either family
       internally and is not supposed to, so the audit's usual complaint does not
       apply. Stated rather than left for the next reader to re-derive. */
    familyWide: true
};


/* ----------------------------------------------------------------------------
   THE BLAST COUNT, FOR THE ACUTE LEUKEMIAS AND THE MYELOPROLIFERATIVE NEOPLASMS

   One ladder for both, where each AML rule carried its own copy and two of them (AML-MR
   and the TP53 type) had none, so they were ranked against types paid three points for the
   same count. The MDS and CMML types are not here: a blast band is their own criterion.

   AN MPN IS DIAGNOSED IN CHRONIC PHASE. "Blasts are not increased" in ET and PV and there
   is "no increase in blasts" in prefibrotic PMF; 10-19% is their accelerated phase and 20%
   their blast phase. So a raised count in a marrow seen for the first time points at MDS or
   AML, and only ET said so. It argues and does not exclude: the phases are real, this table
   has no name for them, and a mutated, fibrotic marrow with 25% blasts should still show
   which MPN it came from. CML is the exception, because its phases are in its name.

   THE LEUKEMIA ITSELF IS PAID TWICE WHAT ANY ONE TYPE IS. At 20% blasts what is certain is
   that this is acute leukemia, and which type it is waits on the genetics. The `aml` rule
   is that statement (it excludes itself as soon as a type is named), so it has to lead each
   type until one of them has a finding of its own.
-------------------------------------------------------------------------- */

dxLikelihood.blasts20 = {
    label: 'blasts ≥20%',
    kind: 'case',
    ladder: 'leukemicBlasts',
    source: 'docs/who/aml-introduction.md and each AML chapter: 20% is the threshold for AML in ' +
        'WHO-HAEM5 and ICC 2022, and most cases of the types defined by a lesion are above it ' +
        'though they "may be < 20%".',
    test: function (f) { return dxBlastAtLeast(f, DX_BLAST_AML); },
    family: {
        aml: { for: 3, against: 0 },
        mpn: { for: -5, against: 0 }
    },
    entity: {
        aml: { for: 6, against: 0 },
        cml: { for: -2, against: 0 }
    }
};

/* AN AML TYPE DEFINED BY A LESION CAN SIT HERE AND SELDOM DOES. ICC sets its floor at 10%
   and WHO has none, but most of these leukemias are far above 20% at diagnosis, so before the
   genetics return a count of 13% is MDS-IB2 first. Paying a point for meeting ICC's floor said the reverse, and put
   NPM1 level with it. */
dxLikelihood.blasts10 = {
    label: 'blasts ≥10%',
    kind: 'case',
    ladder: 'leukemicBlasts',
    source: 'docs/who/mpn-et.md, mpn-pmf.md, mpn-nos.md — 10-19% blasts is the accelerated phase. ' +
        'Each chapter for an AML type defined by a lesion allows a count that "may be < 20%".',
    test: function (f) { return dxBlastAtLeast(f, DX_BLAST_ICC); },
    family: {
        /* -3, WAS -1, now that the cytopenias are paid to both sides: they are as common in
           MDS with increased blasts, so they may not carry an unproven lesion past it. */
        aml: { for: -3, against: 0 },
        mpn: { for: -3, against: 0 }
    },
    entity: {
        aml: { for: 0, against: 0 },        // gated at 20%, so it has already left
        amlTp53: { for: -1, against: 0 },   // ICC names it from 10%
        amlApl: { for: 0, against: 0 },     // counted with its promyelocytes, at the rule
        cml: { for: -1, against: 0 }
    }
};

/* A band and not a rung, because the acute leukemias pay for it and are then paid. */
dxLikelihood.blasts5to9 = {
    label: 'blasts 5–9%',
    kind: 'case',
    source: 'docs/who/mpn-et.md and mpn-pv.md "blasts are not increased"; mpn-pmf.md (prefibrotic) ' +
        '"There is no increase in blasts"; mpn-cnl.md "myeloblasts constitute < 5% of the nucleated ' +
        'cells". ICC 2022 calls nothing in this range acute leukemia.',
    test: function (f) {
        return dxAllOf([dxAtLeast(f.blasts.marrow, 5), dxNot(dxBlastAtLeast(f, DX_BLAST_ICC))]);
    },
    family: {
        aml: { for: -3, against: 0 },
        mpn: { for: -2, against: 0 }
    },
    entity: {
        aml: { for: 0, against: 0 },
        amlApl: { for: 0, against: 0 },
        cnl: { for: -3, against: 0 },
        /* Neither chapter puts a chronic-phase ceiling below 10%. */
        cml: { for: 0, against: 0 },
        pmf: { for: 0, against: 0 },
        mpnU: { for: 0, against: 0 }
    }
};


/* ----------------------------------------------------------------------------
   BLASTS NOBODY HAS COUNTED IN THE MARROW

   A dry tap, a CD34 read as "increased", a film with 8% blasts: each is most of the case for
   an acute leukemia or MDS with increased blasts, and none of them scored. The marrow's
   count takes over as soon as it exists. Both sit on the blast ladder, so nothing here is
   added to a count that has met a threshold.
-------------------------------------------------------------------------- */

const DX_BLAST_BLOOD_SOURCE = 'Newly diagnosed AML — median blood blasts 24% with NPM1 (n=396) and ' +
    '9% without (n=1819) (Farhat, Cancer 2026, PMID 42590967), 11% in 604 older patients (Jahn, ' +
    'Leukemia 2023, PMID 37591941). MDS — median 0%, range 0-8 (van Spronsen, Leukemia 2024, ' +
    'PMID 38459168). docs/who/mds-lb.md — "Blasts are not usually identified in the peripheral ' +
    'blood"; mpn-cnl.md — "Myeloblasts are almost never observed in the blood"; mpn-cml.md — ' +
    '"Blasts typically account for < 2% of the white blood cells"; mdsmpn-sf3b1t.md — ' +
    '"Circulating blasts are absent or rare".';

/* true or null: with the marrow counted, or said not to be increased, this is not the question. */
function dxBlastsUncounted(f, said) {
    if (f.blasts.marrow !== null || dxMarrowBlastAtLeast(f, 5) === false) return null;
    return said === true ? true : null;
}

dxLikelihood.bloodBlasts5Uncounted = {
    label: 'blasts ≥5% of blood leukocytes or frequent on the smear, marrow not counted',
    kind: 'case',
    ladder: 'leukemicBlasts',
    source: DX_BLAST_BLOOD_SOURCE,
    test: function (f) { return dxBlastsUncounted(f, dxAtLeast(f.blasts.circulating, 3)); },
    family: { aml: { for: 2, against: 0 } },
    entity: { aml: { for: 5, against: 0 } }
};

dxLikelihood.blastsRaisedUncounted = {
    label: 'increased blasts, marrow not counted',
    kind: 'case',
    ladder: 'leukemicBlasts',
    source: DX_BLAST_BLOOD_SOURCE,
    test: function (f) {
        return dxBlastsUncounted(f, dxAnyOf([dxMarrowBlastAtLeast(f, 5),
            dxAtLeast(f.blasts.circulating, 2)]));
    },
    family: { aml: { for: 1, against: 0 }, mpn: { for: -2, against: 0 } },
    entity: {
        aml: { for: 3, against: 0 },
        cnl: { for: -3, against: 0 },
        cml: { for: 0, against: 0 },
        pmf: { for: 0, against: 0 },
        mpnU: { for: 0, against: 0 }
    }
};

/* BLASTS IN THE BLOOD, whatever the marrow holds. 2% is where both classifications stop
   calling a cytopenic marrow low-grade. PMF and CMML are the chronic neoplasms that have
   them. A count of none argues against acute leukemia and settles nothing. */
dxLikelihood.circulatingBlasts2 = {
    label: 'circulating blasts ≥2% or occasional',
    kind: 'case',
    ladder: 'leukemicBlasts',
    source: DX_BLAST_BLOOD_SOURCE,
    test: function (f) { return dxAtLeast(f.blasts.circulating, 2); },
    family: { mds: { for: -4, against: 0 }, bmf: { for: -5, against: 0 } },
    entity: {
        mdsIB1: { for: 0, against: 0 },     // paid by the band, at the rule
        mdsIB2: { for: 0, against: 0 },
        mdsF: { for: 0, against: 0 },
        mdsTp53: { for: 1, against: 0 },
        noNeoplasm: { for: -5, against: 0 },
        icus: { for: -5, against: 0 },
        chip: { for: -5, against: 0 },
        ccus: { for: -4, against: 0 },
        cmml: { for: 2, against: 0 },
        mdsMpnSf3b1T: { for: -3, against: 0 },
        pmf: { for: 2, against: 0 },
        et: { for: -3, against: 0 },
        pv: { for: -3, against: 0 },
        cnl: { for: -4, against: 0 }
    }
};

dxLikelihood.circulatingBlasts = {
    label: 'circulating blasts',
    kind: 'case',
    ladder: 'leukemicBlasts',
    source: DX_BLAST_BLOOD_SOURCE,
    test: function (f) { return dxAtLeast(f.blasts.circulating, 1); },
    family: {
        mds: { for: 1, against: 0 },
        aml: { for: 1, against: -2 },
        bmf: { for: -3, against: 0 }
    },
    entity: {
        mdsIB1: { for: 0, against: 0 },
        mdsIB2: { for: 0, against: 0 },
        mdsF: { for: 0, against: 0 },
        amlApl: { for: 1, against: 0 },     // its cells are counted as promyelocytes
        noNeoplasm: { for: -2, against: 0 },
        icus: { for: -2, against: 0 },
        chip: { for: -2, against: 0 },
        ccus: { for: -1, against: 0 },
        cmml: { for: 2, against: 0 },
        pmf: { for: 2, against: 0 },
        prePmf: { for: 1, against: 0 },
        cml: { for: 1, against: 0 },
        et: { for: -1, against: 0 },
        pv: { for: -1, against: 0 },
        cnl: { for: -3, against: 0 }
    }
};

/* DYSPLASTIC NEUTROPHILS ON THE FILM, while the marrow's granulocytes are unread. Once they
   have been read, the marrow's answer is the one the rules use and this says nothing. Small
   on the categories without a neoplasm, because pseudo-Pelger-Huët forms are also a drug
   effect. */
dxLikelihood.bloodDysgranulopoiesis = {
    label: 'dysplastic neutrophils in the blood, marrow granulocytes not assessed',
    kind: 'case',
    source: 'docs/who/aml-mr.md — dysplasia "must be assessed on well-stained smears of peripheral ' +
        'blood and bone marrow"; mpn-cml.md — "Granulocytic dysplasia should be absent"; ICC 2022 ' +
        '(CNL) — "No significant dysgranulopoiesis".',
    test: function (f) {
        return f.dysplasia.myeloid.atLeast10 === null ? f.bloodSmear.dysgranulopoiesis : null;
    },
    family: {
        mds: { for: 3, against: 0 },
        aml: { for: 1, against: 0 },
        mpn: { for: -3, against: 0 },
        bmf: { for: -2, against: 0 }
    },
    entity: {
        mds5q: { for: 0, against: 0 },
        mdsSf3b1: { for: 1, against: 0 },
        cmml: { for: 2, against: 0 },
        mdsMpnSf3b1T: { for: 1, against: 0 },
        amlMr: { for: 2, against: 0 },
        noNeoplasm: { for: -1, against: 0 },
        chip: { for: -1, against: 0 },
        icus: { for: -1, against: 0 },
        ccus: { for: -1, against: 0 }
    }
};


/* ----------------------------------------------------------------------------
   AUER RODS, before anybody has counted

   They gate MDS-IB2 and exclude the four categories that need an unremarkable marrow; this
   is what they say about everything else. "Detection of Auer rods is rare" in CMML
   (scored at the rule), and ICC describes CNL by "an absence of Auer rods".
-------------------------------------------------------------------------- */

dxLikelihood.auerRods = {
    label: 'Auer rods',
    kind: 'case',
    source: 'docs/who/: aml-runx1-runx1t1.md "Auer rods are frequently found"; ' +
        'aml-apl-pml-rara.md bundles "present in most cases"; aml-with-maturation.md "blasts may ' +
        'have azurophilic granules and Auer rods"; mds-h-and-mds-ib.md makes them MDS-IB2.',
    test: function (f) { return f.blasts.auerRods; },
    family: {
        aml: { for: 3, against: 0 },
        mpn: { for: -3, against: 0 },
        bmf: { for: -6, against: 0 }
    },
    entity: {
        amlRunx1t1: { for: 4, against: 0 },     // "frequently found"
        amlDek: { for: 1, against: 0 }          // "infrequent" (aml-dek-nup214.md)
    }
};


/* ----------------------------------------------------------------------------
   A MARROW OF PROMYELOCYTES

   APL is "characterized by a predominance of abnormal promyelocytes", and "abnormal
   promyelocytes in APL are considered equivalent to blasts". A pathologist who counts them
   as promyelocytes leaves the blast count at 3%, and with nothing reading the promyelocyte
   row that marrow ranked as "no morphologic evidence of a myeloid neoplasm".

   20% IS THE LEUKEMIA THRESHOLD applied to the equivalent. A normal marrow is a few
   percent, and the reactive marrow that gets there is one regenerating after a neutropenia,
   which is why agranulocytosis is not charged for it.
-------------------------------------------------------------------------- */

/* FLT3, WHICH IS NEARLY ALWAYS LEUKEMIA. It read as "a somatic mutation" and so as evidence for
   clonal cytopenia: a pancytopenia with an FLT3-ITD and no blast count was led by CCUS and MDS
   with low blasts. Thirty AML for each MDS is five doublings, split between the two; CMML sits
   between them at 4.3% and is left alone. Nothing here can make a marrow leukemia once its
   blasts are counted, because the AML gates still ask. */
dxLikelihood.flt3 = {
    label: 'FLT3 mutation',
    kind: 'case',
    source: 'Daver, Am J Hematol 2013;88:56 — FLT3 mutated in 12 of 1232 MDS (0.95%) and 13 of 302 ' +
        'CMML (4.3%); Daver, Leukemia 2019;33:299 — about 30% of AML. Not among the clonal ' +
        'hematopoiesis driver genes of WHO-HAEM5 Table 2.02 (docs/who/ch-table-2.02-driver-genes.md).',
    test: function (f) { return f.genetics.flt3; },
    family: {
        aml: { for: 3, against: 0 },
        mds: { for: -2, against: 0 }
    },
    entity: {
        ccus: { for: -2, against: 0 },
        noNeoplasm: { for: -2, against: 0 }
    }
};

dxLikelihood.promyelocytes20 = {
    label: 'promyelocytes ≥20% of the marrow differential',
    kind: 'case',
    source: 'docs/who/aml-apl-pml-rara.md — "characterized by a predominance of abnormal ' +
        'promyelocytes"; "considered equivalent to blasts in terms of blast enumeration".',
    test: function (f) { return dxAtLeast(f.blasts.promyelocytes, DX_BLAST_AML); },
    family: {
        mds: { for: -3, against: 0 },
        mpn: { for: -3, against: 0 },
        overlap: { for: -3, against: 0 },
        boundary: { for: -3, against: 0 },
        bmf: { for: -3, against: 0 }
    },
    entity: {
        amlApl: { for: 6, against: 0 },
        agranulocytosis: { for: 0, against: 0 }
    }
};


/* ----------------------------------------------------------------------------
   A TP53 MUTATION THAT IS PROBABLY BIALLELIC, and the one entry that moves two sides of
   the same decision. If the second hit is there the case is MDS-biTP53 and every other
   type is superseded (dxExcludeBiTp53); if it is not, the mutation changes nothing. Until
   somebody shows it both are live, and what separates them is how likely it is: a single
   mutation in a complex karyotype is biallelic in about four cases in five.

   Read off the finding, which is false once the second hit is proven, so it is never paid
   on top of the rule's own +8.
-------------------------------------------------------------------------- */

dxLikelihood.tp53Presumptive = {
    label: 'one TP53 mutation, probably biallelic (complex karyotype or VAF above 49%)',
    kind: 'case',
    source: 'docs/who/mds-bitp53.md — "A TP53 VAF of > 49% may be regarded as presumptive (not ' +
        'definitive) of copy loss on the trans allele or copy-neutral LOH"; "More than 90% of ' +
        'patients have complex ... chromosome abnormalities"; TP53 alterations "are biallelic in ' +
        'about two thirds of MDS cases with TP53 alteration". Bernard, Nat Med 2020;26:1549 — ' +
        'the association with complex karyotype was "specific to multi-hit patients only". ICC ' +
        '2022 Table 21 accepts "TP53 mutation (VAF > 10%) and complex karyotype" outright.',
    test: function (f) { return f.genetics.tp53Presumptive; },
    family: {
        mds: { for: -3, against: 0 }
    },
    entity: {
        mdsTp53: { for: 6, against: 0 }
    }
};


/* ----------------------------------------------------------------------------
   ANEMIA — the worked example of what this table is for

   It is a gate on the boundary rules and it is `cytopenia.any` that gates the
   myelodysplastic ones, so anemia SPECIFICALLY is free to score across almost the
   whole MDS block. That is the opening the weights below use: a neutropenia-only
   marrow satisfies "at least one cytopenia" just as well, so which cytopenia it
   actually is has been carrying no information at all.

   The figures are each entity's own chapter, and they genuinely differ — this is
   not one number applied eight times:

     MDS-LB      "The majority (> 70%) of patients present with anaemia."
     MDS-SF3B1   "Initial symptoms are usually related to anaemia (57%) and less
                 commonly to thrombocytopenia (13%) and neutropenia (8%)."
     MDS-IB      "Most patients present with clinical features related to anaemia,
                 thrombocytopenia, and/or neutropenia."  — one of three, so weak
     MDS-biTP53  "related to cytopenias, usually including anaemia, neutropenia,
                 and thrombocytopenia."  — likewise one of three
     hMDS        distinguished by DEPTH of cytopenia and specifically by lower
                 white cell and neutrophil counts, not by anemia
     CMML        "Most patients present with anaemia."

   MDS-5q WAS SILENCED at { for: 0 } BECAUSE ANEMIA GATES IT, and that was the
   gate-silencing policy the header now rejects. Anemia being MDS-5q's own
   essential criterion means every MDS-5q is anemic — a likelihood ratio near its
   maximum, not zero. It scores like the rest of the family.

   POLYCYTHEMIA VERA still needs no negative weight, and the reason is worth
   stating because it looks like an omission — but it is NOT the silencing policy
   coming back. PV requires ERYTHROCYTOSIS, so an anemic marrow fails a hard gate
   and leaves the differential outright; a -4 would be arithmetic on a candidate
   that is already gone. The distinction is between a gate that has already ANSWERED
   in the same direction the weight would (stay quiet) and one that has answered in
   the opposite direction (score it).

   THE BOUNDARY RULES CARRY THE HEAVIEST WEIGHTS IN THIS ENTRY, which is what was
   most obviously missing: CCUS and ICUS have "cytopenia" in their names, are among
   the commonest answers a marrow gives, and scored nothing at all for one.
-------------------------------------------------------------------------- */

dxLikelihood.anemia = {
    label: 'anemia',
    kind: 'case',
    source: 'WHO-HAEM5 per-entity chapters, docs/who/: MDS-LB >70%; MDS-SF3B1 57%; ' +
        'MDS-IB and MDS-biTP53 name it as one of three cytopenias; CMML "most patients"; ' +
        'hMDS is marked by neutropenia rather than anemia; CH chapter — an unexplained ' +
        'cytopenia is the essential criterion of both CCUS and ICUS.',
    test: function (f) { return f.cytopenia.anemia; },
    family: {
        mds: { for: 1, against: 0 },
        /* PAID AS MDS IS. Only MDS was, so every pancytopenia with the blasts uncounted
           leaned to it. Median hemoglobin 9 g/dL and platelets 47 x10^9/L in 604 patients
           (Jahn, Leukemia 2023, PMID 37591941); platelets 34 and 37 in 2215 (Farhat, Cancer
           2026, PMID 42590967). A normal count is therefore the more informative answer. */
        aml: { for: 1, against: -2 }
    },
    /* +1 IS THE CEILING ON THIS ROW. Anemia is what most of these marrows were taken
       for, so even an entity that shows it in every case is no more than about twice
       as likely once it is seen. MDS-5q and MDS-LB were each at 2.

       CCUS AND ICUS ARE NOT HERE: any one cytopenia satisfies them, so they are paid
       once, by dxLikelihood.unexplainedCytopenia below. */
    entity: {
        /* NOT scored, and for PV's reason rather than by omission: CHIP requires
           the absence of unexplained cytopenia, so an anemic case has already
           failed a gate and a weight here would be arithmetic on a dead candidate. */
        chip: { for: 0, against: 0 },
        /* NEUTRAL, DELIBERATELY. Anemia is below the field's rate here — the
           entities this competes with on an anemic marrow are anemic by
           definition — which argues for a negative. It is held at zero instead
           because this rule is the floor of the differential and has to stay
           reachable on exactly the case it exists for: an unexplained cytopenia
           with no morphologic, immunophenotypic or molecular abnormality. Its
           prior does the work of ranking it. */
        noNeoplasm: { for: 0, against: 0 },
        /* >70%, the highest in the family, and the only one where ABSENCE is worth
           anything: at that rate a non-anemic marrow is mildly surprising. Still
           only -1 — nearly a third of these patients are not anemic at
           presentation, so this may argue, never disqualify. */
        mdsLB: { for: 1, against: -1 },
        /* 57% against MDS-LB's >70%: the same point on this scale, and only
           MDS-LB's absence is informative enough to argue. */
        mdsSf3b1: { for: 1, against: 0 },
        /* Cytopenias here are deeper but specifically leukopenic; anemia carries
           no more weight than it does for MDS generally. */
        mdsH: { for: 1, against: 0 },
        /* "Most patients present with anaemia" — the overlap family has no default,
           so this is stated per entity. */
        cmml: { for: 1, against: 0 },
        /* THE ENTRY THAT SHOWED THE SIGN CONVENTION WAS WRONG. "Common findings at
           presentation include splenomegaly, fatigue, malaise, weight loss, night
           sweats, and anaemia" — one of six named presenting findings, in roughly
           half of cases, and it was read as +1 because the sentence is true.

           A weight is relative to the field, and the field an anemic marrow puts
           CML in is MDS, CCUS and ICUS: anemic by definition or close to it. Half
           is below that, so the likelihood ratio is less than one and the sign is
           negative. The practical effect of the old +1 was that ticking anemia
           moved chronic myeloid leukemia UP the list faster than it moved the
           myelodysplastic candidates, which is the opposite of what an anemic
           marrow means.

           Only -1. Anemia is genuinely common in CML and a BCR::ABL1-positive
           anemic marrow is still CML — this may argue, never disqualify, and the
           fusion outranks it several times over. Note this is the MPN family,
           which has no default: the weight is stated per entity so it cannot leak
           to polycythemia vera, where erythrocytosis is a gate. */
        cml: { for: -1, against: 0 },
        /* The ET chapter states this from two directions. Descriptively: "Most
           often, the red and white cells do
           not show any changes" — anemia is not part of the picture. Prognostically:
           anemia is listed among the "risk factors associated with the development
           of post-ET MF and blast phase transformation", so where it does appear it
           marks progression away from chronic-phase ET rather than ET itself.

           Only -1. The same chapter allows that "concurrent anaemia may result in
           expansion of precursors", so an anemic ET is possible, merely unexpected —
           and the finding's real work is done by the neighbours it favours instead,
           where anemia is a named minor criterion of both PMF stages. */
        et: { for: -1, against: 0 }
    }
};


/* ----------------------------------------------------------------------------
   THE OTHER TWO CYTOPENIAS, which had no entry at all

   Anemia was declared and neutropenia and thrombocytopenia were not, so a
   pancytopenic marrow and an anemic one scored identically everywhere. That is a
   real loss of information in the direction that matters most: the number of
   cytopenic lineages is one of the few things this app knows for certain from a
   blood count, it is what the classifications themselves grade severity by, and
   it separates the boundary categories from the myelodysplastic ones about as
   well as anything non-genetic can.

   THEY ARE THREE ENTRIES AND NOT ONE `cytopenia.any`, AND NOT A LADDER. A ladder
   keeps only its strongest firing member, so putting the three on one would score
   a pancytopenia exactly like an isolated anemia — the information the entries
   were added to capture. Three independent entries let a bicytopenia sum to more
   than a monocytopenia, which is the behaviour the source text describes. CCUS and
   ICUS are the exception and have the one entry (unexplainedCytopenia): for them a
   second cytopenia is the same criterion met twice.

   The weights are smaller than anemia's on purpose. Anemia is the commonest
   cytopenia in nearly every entity here, so a case that has one of the other two
   usually has anemia as well and the two entries stack; paying each of them at
   anemia's rate would let a blood count out-score a defining genetic lesion.
-------------------------------------------------------------------------- */

dxLikelihood.neutropenia = {
    label: 'neutropenia',
    kind: 'case',
    source: 'WHO-HAEM5 per-entity chapters, docs/who/: hMDS is distinguished by the DEPTH of ' +
        'cytopenia and specifically by lower white cell and neutrophil counts; MDS-SF3B1 names ' +
        'neutropenia in 8% at presentation, the lowest rate in the family; MDS-IB and ' +
        'MDS-biTP53 name it as one of three.',
    test: function (f) { return f.cytopenia.neutropenia; },
    family: {
        mds: { for: 1, against: 0 },
        /* No `against`: an acute leukemia with a high count need not be neutropenic. */
        aml: { for: 1, against: 0 }
    },
    entity: {
        /* THE ENTITY THE CHAPTER SEPARATES ON THIS FINDING. The separation is in the
           DEPTH of the count and is scored there, on the white cell count (mdsH); the
           neutropenia itself is as common in the other types as the family default says.
           It was 2 here and 3 there for what is one low count. */
        mdsH: { for: 1, against: 0 },
        /* 8% at presentation — far below the field, in which the myelodysplastic
           and boundary rivals are neutropenic several times as often. Not merely
           unremarkable: it argues, mildly, for something other than SF3B1. */
        mdsSf3b1: { for: -1, against: 0 },
        /* Gated out, as with anemia: CHIP requires no unexplained cytopenia. */
        chip: { for: 0, against: 0 },
        noNeoplasm: { for: 0, against: 0 },
        /* SILENCED, BECAUSE THE SOURCE LINE DOES NOT SAY THIS. The +1 was justified
           by "Most patients present with anaemia" — which is the ANEMIA entry's
           sentence, quoted under neutropenia. The word "neutropenia" does not appear
           anywhere in the CMML chapter, so there is nothing here to weight. An
           unsourced number is worse than a missing one: it cannot be checked and it
           moves the ranking anyway. */
        cmml: { for: 0, against: 0 }
    }
};

dxLikelihood.thrombocytopenia = {
    label: 'thrombocytopenia',
    kind: 'case',
    source: 'WHO-HAEM5 per-entity chapters, docs/who/: MDS-5q — thrombocytopenia is uncommon ' +
        'and marks advanced disease, thrombocytosis being characteristic; MDS-SF3B1 names ' +
        'thrombocytopenia in 13% at presentation; MDS-IB and MDS-biTP53 name it as one of three. ' +
        'APL — platelets at presentation 23 x10^9/L, upper quartile 55 or lower in both arms of ' +
        '233 patients (Tian, Ther Adv Hematol 2026;17:20406207261505293). CML — "marked ' +
        'thrombocytopenia is uncommon in CP" (docs/who/mpn-cml.md); 11% of 134 at diagnosis, ' +
        'median platelets 400 x10^9/L (Jonte, Sangre 1992;37:345).',
    test: function (f) { return f.cytopenia.thrombocytopenia; },
    family: {
        mds: { for: 1, against: 0 },
        aml: { for: 1, against: -2 }        // the medians are on dxLikelihood.anemia
    },
    entity: {
        /* THE ONE PLACE A CYTOPENIA ARGUES AGAINST A MYELODYSPLASTIC NEOPLASM.
           MDS-5q's essential criterion is anemia "with or without other cytopenias
           AND/OR THROMBOCYTOSIS", and the chapter says separately that
           thrombocytopenia here is uncommon and marks advanced disease. So a
           thrombocytopenic marrow is a reason to look at the rest of the family
           first, which is exactly the discrimination a per-input table is for —
           and it is invisible from inside the MDS-5q rule, where anemia and
           thrombocytopenia both merely satisfy "at least one cytopenia". */
        mds5q: { for: -1, against: 0 },
        /* 13% at presentation, "less commonly" in the chapter's own words. Below
           the field for the same reason neutropenia is. */
        mdsSf3b1: { for: 0, against: 0 },
        chip: { for: 0, against: 0 },
        noNeoplasm: { for: 0, against: 0 },
        cmml: { for: 1, against: 0 },
        /* One patient in nine, against nearly half of the marrows it is compared with. With a
           raised white count and low platelets the leukemias come first. */
        cml: { for: -2, against: 0 },
        /* THE ONE AML TYPE WHERE A NORMAL PLATELET COUNT IS NEWS. The coagulopathy
           consumes them, so nearly every patient presents low, and a marrow full of
           promyelocytes with 240 platelets is a recovering neutropenia before it is APL. */
        amlApl: { for: 1, against: -3 }
    }
};

/* THE TWO CATEGORIES WHOSE NAME IS THE FINDING, PAID FOR IT ONCE.

   CCUS and ICUS were paid +2 by each of the three entries above, so a pancytopenia gave
   ICUS six points before anyone had looked at the marrow, and it outranked MDS-LB with
   dysplasia still unread. The criterion is "one or more otherwise unexplained persistent
   cytopenias": the first one meets it and the third adds nothing. What a second and a
   third do say is that a myelodysplastic neoplasm or a failing marrow is likelier, and
   those are the rules the lineage entries pay.

   +1 AND NOT MORE, because the priors of both already are their share of CYTOPENIC
   marrows (see DX_PRIOR_BAND); this is only the step from every marrow to those. */
dxLikelihood.unexplainedCytopenia = {
    label: 'at least one cytopenia',
    kind: 'case',
    source: 'WHO-HAEM5 CCUS, docs/who/ccus.md, Essential — "one or more otherwise unexplained ' +
        'persistent cytopenias"; cases without a clone "should be termed idiopathic cytopenia ' +
        'of unknown significance".',
    test: function (f) { return f.cytopenia.any; },
    entity: {
        ccus: { for: 1, against: 0 },
        icus: { for: 1, against: 0 }
    }
};


/* ----------------------------------------------------------------------------
   THE WHITE CELL COUNT'S MAGNITUDE — the first ladder in this table, and the
   reason the ladder mechanism was built

   "The peripheral blood shows leukocytosis (white blood cell count: 12–1000 ×
   10^9/L, median: ~80 × 10^9/L) due primarily to neutrophils" — WHO-HAEM5,
   chronic myeloid leukaemia.

   A COUNT OF 12 AND A COUNT OF 300 ARE NOT THE SAME FINDING, and until now the
   engine could not tell them apart: `f.counts.leukocytosis` is a boolean at >= 11,
   so a barely-raised count and a count that is essentially diagnostic scored
   identically. The median CML presents at 80. Nothing else in this differential
   does that — a myelodysplastic, boundary or acute candidate with a white count of
   80 is not what any of those entities look like — so magnitude is one of the
   strongest discriminators available, and it was invisible.

   THE RUNGS OVERLAP AND THAT IS THE POINT. A count of 120 satisfies all three
   predicates; dxCollapseLadders keeps the strongest and reports the rest as
   suppressed, so the reader sees "white cell count >= 100" scored and the two
   lower rungs stated and not double-counted. Writing them as disjoint bands would
   work too and would silently re-score every case above the top band the moment a
   fourth rung was added — which is the failure this mechanism exists to prevent.

   CHRONIC NEUTROPHILIC LEUKEMIA DELIBERATELY CARRIES NO WEIGHT HERE, and its
   absence is a statement rather than an oversight. Its rule gates on the count
   already (>= 25, or >= 13 with CSF3R by ICC), it is the rarest entity in the table,
   and what tells it from a leukemoid reaction of the same height is CSF3R, which is
   where its points are.
-------------------------------------------------------------------------- */

const DX_WBC_SOURCE = 'WHO-HAEM5 Chronic myeloid leukemia — "leukocytosis (white blood cell ' +
    'count: 12–1000 × 10^9/L, median: ~80 × 10^9/L) due primarily to neutrophils in various ' +
    'stages of maturation".';

/* THE LADDER'S LOWEST RUNG BELONGS TO A DIFFERENT ENTITY, which is the argument
   for a shared ladder rather than three private ones. CMML's chapter publishes its
   own white-count number and the app used it for the NAME and never for the score:
   "The clinical and molecular distinction between MD-CMML and MP-CMML based on a
   white blood cell count cut-off point of 13 × 10^9/L { 7986717 }, has been
   substantiated in multiple studies", with "the proportion of MP-CMML ranged from
   39% to 63% of all CMML cases".

   No `against`: the other 37-61% is MD-CMML and is still CMML. And no `cml` weight
   at this rung — 13 is far below that entity's range, so its lowest meaningful rung
   stays 25. */
dxLikelihood.wbcOver13 = {
    label: 'white cell count >=13 x10^9/L',
    kind: 'case',
    source: 'WHO-HAEM5 MDS/MPN and CMML — "a white blood cell count cut-off point of 13 × 10^9/L ' +
        '{ 7986717 }, has been substantiated in multiple studies"; MP-CMML is 39-63% of CMML. ' +
        'ICC 2022 (MDS) — "persistent leukocytosis (WBC ≥ 13.0 × 10^9/L ...) ... at the time of ' +
        'initial diagnosis excludes MDS and warrant classification as MDS/MPN or MPN."',
    ladder: 'wbcMagnitude',
    test: function (f) { return dxAtLeast(f.counts.wbcMyeloid, 13); },
    entity: {
        cmml: { for: 2, against: 0 },
        /* THE MDS/MPN BOUNDARY, which no MDS rule read. ICC states it as an
           exclusion; it is a weight and not a gate because "persistent" is not
           something one CBC can show, and a reactive leukocytosis at the time of
           the biopsy is common. -3 is the price of a finding that would exclude
           the entity if sustained. Found by the synthetic-cohort run, where
           leukocytic reactive marrows with an untouched dysplasia row were being
           offered MDS-LB; the same three cytoses are weighted below. */
        mdsLB: { for: -3, against: 0 },
        mdsIB1: { for: -3, against: 0 },
        mdsIB2: { for: -3, against: 0 },
        mdsF: { for: -3, against: 0 },
        mdsH: { for: -3, against: 0 },
        mdsSf3b1: { for: -3, against: 0 },
        mdsTp53: { for: -3, against: 0 },
        mds5q: { for: -3, against: 0 },
        /* THE CYTOPENIC CATEGORIES STAND ON THE SAME SIDE OF THIS LINE AS MDS, being
           what is left when a cytopenic marrow falls short of it. A reactive or a
           proliferative marrow is the commoner reason for an anemia with a white count
           of 13. -2 rather than -3: here the ICC sentence is applied by extension. */
        ccus: { for: -2, against: 0 },
        icus: { for: -2, against: 0 }
    }
};

/* MONOCYTOSIS AT THE CMML THRESHOLD, read by the MDS rules only. CMML scores the
   same finding as its own defining clause, so it is not weighted here. The ICC
   sentence quoted on wbcOver13 names it as the second of the three cytoses that
   exclude MDS; WHO reaches the same place through CMML's own criteria. */
dxLikelihood.monocytosisCmml = {
    label: 'monocytosis at the CMML threshold (>=10% and >=0.5 x10^9/L)',
    kind: 'case',
    source: 'ICC 2022 (MDS) — "monocytosis (monocytes ≥ 10% of leukocytes and absolute monocyte ' +
        'count ≥ 0.5 × 10^9/L) at the time of initial diagnosis excludes MDS and warrant ' +
        'classification as MDS/MPN or MPN."',
    test: function (f) { return f.counts.monocytosis; },
    entity: {
        mdsLB: { for: -3, against: 0 },
        mdsIB1: { for: -3, against: 0 },
        mdsIB2: { for: -3, against: 0 },
        mdsF: { for: -3, against: 0 },
        mdsH: { for: -3, against: 0 },
        mdsSf3b1: { for: -3, against: 0 },
        mdsTp53: { for: -3, against: 0 },
        mds5q: { for: -3, against: 0 }
    }
};

/* THE SAME FINDING AT THE COUNT WHERE A CLONE COMPLETES THE DIAGNOSIS. From 1.0 x10^9/L CMML
   needs dysplasia or a clonal abnormality and not both (dxCmmlDesirable), so a clone with
   this count is CMML by WHO-HAEM5's criteria and not a clonal cytopenia or CHIP, both of
   which require that no defined neoplasm be present. A TET2 and SRSF2 mutated marrow with a
   monocyte count of 1.35 was reported as CCUS. Below 1.0 the dysplasia is needed as well, and
   nothing is charged. */
dxLikelihood.monocytosisOver1 = {
    label: 'monocytes >=1.0 x10^9/L and >=10% of leukocytes',
    kind: 'case',
    source: 'WHO-HAEM5 CMML, Box 2.19 (dxCmmlDesirable in MarrowDxMdsMpn.js), and docs/who/ccus.md - ' +
        '"absence of features diagnostic for defined myeloid neoplasms". ICC 2022 names the case ' +
        'CMUS or CCMUS when the marrow does not show CMML, which is not CHIP or CCUS either.',
    test: function (f) {
        return dxAllOf([f.counts.monocytosis, dxAtLeast(f.counts.monocyteAbs, DX_CMML_CLONALITY_BAND)]);
    },
    entity: {
        ccus: { for: -4, against: 0 },
        chip: { for: -4, against: 0 }
    }
};

/* HOW MUCH OF THE DIFFERENTIAL IS MONOCYTES. The threshold of 10% is where a reactive
   monocytosis sits too; a quarter of the leukocytes is the middle of CMML and far above it. So
   the share separates the two where the absolute count, which rises with any leukocytosis,
   does not. */
dxLikelihood.monocytes25 = {
    label: 'monocytes >=25% of leukocytes',
    kind: 'case',
    source: 'Median share of monocytes 24-26% in CMML (Baumgartner, Blood 2024;143:1139), and 9% in ' +
        'marrows taken for a monocytosis that were not AML or MDS (Xu, Front Med 2026;13:1902149).',
    test: function (f) {
        return dxAllOf([dxAtLeast(f.counts.monocytePct, 25),
            dxAtLeast(f.counts.monocyteAbs, DX_CMML_CLONALITY_BAND)]);
    },
    entity: {
        cmml: { for: 2, against: 0 },
        noNeoplasm: { for: -2, against: 0 },
        chip: { for: -2, against: 0 },
        icus: { for: -2, against: 0 },
        ccus: { for: -1, against: 0 }
    }
};

dxLikelihood.wbcOver25 = {
    label: 'white cell count >=25 x10^9/L',
    kind: 'case',
    source: DX_WBC_SOURCE + ' In essential thrombocythemia the highest count was 23 in 1000 cases ' +
        '(Gangat, Blood Cancer J 2024;14:11) and 28 in another 269; in 109 of prefibrotic PMF it was ' +
        '23.5 (Rumi, Oncotarget 2017;8:101735).',
    ladder: 'wbcMagnitude',
    test: function (f) { return dxAtLeast(f.counts.wbcMyeloid, 25); },
    /* Well below the median, so this is the rung that says "raised in a way the
       rest of the table does not do" and no more. */
    entity: {
        cml: { for: 2, against: 0 },
        /* A LEUKOCYTOSIS OF THIS SIZE IS NOT PART OF EITHER. ET lost one point for any white
           count above 11 and prefibrotic PMF none, so with platelets of 600 ET ran level with
           CML at a white count of 60 and one point behind it at 150. */
        et: { for: -4, against: 0 },
        prePmf: { for: -2, against: 0 }
    }
};

/* THE COUNT ARGUES AGAINST A REACTIVE MARROW AS WELL AS FOR CML, and only the second half was
   here, so a white count of 200 was reported as no evidence of a neoplasm. Nothing is charged
   below 50: from 35 to 50 infection is the commonest cause. Above 50 it is still a quarter of
   them, and the malignancies in that series were mostly CLL, whose cells this count leaves
   out (wbcMyeloid), so the charge is small. At 100 or more none was an isolated infection. */
const DX_WBC_REACTIVE_SOURCE = ' Of 80 admissions with a count of 35 or more, infection was the ' +
    'commonest cause up to 50 and caused 23% of the 17 above it (Viner, Cureus 2023;15:e38062). Of ' +
    '285 adults at 100 or more, 97% had a hematologic malignancy, the rest an advanced solid ' +
    'tumor, and none an isolated infection (Moutzouri, Ann Med 2026;58:2636347).';

dxLikelihood.wbcOver50 = {
    label: 'white cell count >=50 x10^9/L',
    kind: 'case',
    source: DX_WBC_SOURCE + DX_WBC_REACTIVE_SOURCE,
    ladder: 'wbcMagnitude',
    test: function (f) { return dxAtLeast(f.counts.wbcMyeloid, 50); },
    entity: {
        cml: { for: 3, against: 0 },
        noNeoplasm: { for: -2, against: 0 },
        chip: { for: -2, against: 0 },
        icus: { for: -4, against: 0 },
        ccus: { for: -4, against: 0 }
    }
};

dxLikelihood.wbcOver100 = {
    label: 'white cell count >=100 x10^9/L',
    kind: 'case',
    source: DX_WBC_SOURCE + DX_WBC_REACTIVE_SOURCE,
    ladder: 'wbcMagnitude',
    test: function (f) { return dxAtLeast(f.counts.wbcMyeloid, 100); },
    /* Above the median for adult CML and outside anything else in this table
       entirely. Not the pathognomonic tier — a reactive leukemoid reaction and CNL
       both reach it — but the top of the ordinary range. */
    entity: {
        cml: { for: 4, against: 0 },
        noNeoplasm: { for: -5, against: 0 },
        chip: { for: -5, against: 0 },
        icus: { for: -5, against: 0 },
        ccus: { for: -5, against: 0 }
    }
};

/* BASOPHILS AS A NUMBER OF CELLS. The CML rule's own clauses read the percentage, which a
   leukopenia raises as easily as a basophilia does, and nothing charged the reactive marrow
   for either: a white count of 20 with 12% basophils was reported as no evidence of a
   neoplasm. 1.0 x10^9/L is above every one of 658 cases of ET and 8 to 10 times the median of
   PMF and PV, so among the MPN it points at CML. Of 2110 patients who had a marrow, 3.0% had
   blood basophilia of any degree, and basophilia of both blood and marrow was associated
   significantly with CML alone (24 of 33 cases). No series gives this count in reactive
   states, but the highest in 165 patients with ulcerative colitis was 0.35. */
dxLikelihood.basophilsOver1 = {
    label: 'basophils >=1.0 x10^9/L',
    kind: 'case',
    source: 'Absolute basophilia in 83% of 134 cases of CML (Jonte, Sangre 1992;37:345) and 3.0% of ' +
        '2110 patients having a marrow (Arnalich, J Med 1987;18:293). Highest count 0.35 in ulcerative ' +
        'colitis (Amouzadeh-Ghadikolai, Scand J Gastroenterol 2020;55:248). Median (range): PV 0.1 ' +
        '(0-3.2), ET 0.07 (0-0.8) (Faldu, Ann Hematol 2025;104:3223); PMF 0.13 (0-23.9) (Dingli, ' +
        'Blood Cancer J 2025;15:72).',
    test: function (f) { return dxAtLeast(f.counts.basophilAbs, 1.0); },
    entity: {
        cml: { for: 3, against: 0 },
        noNeoplasm: { for: -3, against: 0 },
        chip: { for: -3, against: 0 },
        icus: { for: -3, against: 0 },
        ccus: { for: -3, against: 0 }
    }
};


/* ----------------------------------------------------------------------------
   CIRCULATING IMMATURE GRANULOCYTES — HOW MANY, NOT WHETHER

   These were three local clauses on one boolean at > 0: CML +3 ("maturation
   across all stages"), CMML +2 ("significantly increased in MP-CMML") and PV +1
   ("some left shift"). A single metamyelocyte fired all three, and on a marrow
   with nothing else recorded CML then LED the differential on a 1% left shift.
   That is backwards: a trace of immature forms is what an infection does, and a
   counted differential that finds only a trace is evidence AGAINST chronic
   myeloid leukemia, whose leukocytosis is made of them.

   THE THRESHOLDS ARE THE CLASSIFICATIONS' OWN (findingImmatureGranulocytes):
   10% is where WHO's CNL box and ICC's aCML criteria both draw a significant
   immature population, and "< 5%" is the CNL chapter's description of a
   neutrophilia without one. Between the two, nothing is scored.

   PV's clause is DELETED rather than moved. "Neutrophilia with some left shift"
   is true of PV and at least as true of every reactive marrow in the field, so
   its likelihood ratio is about one — and it was the only evidence keeping PV on
   screen for a case with no blood count at all.
-------------------------------------------------------------------------- */

const DX_IG_SOURCE = 'WHO-HAEM5 CNL — neutrophil precursors "usually account for < 5% of the ' +
    'white blood cells (WBCs), although they can account for up to 10%", criterion "< 10%"; ICC ' +
    '2022 aCML — precursors "constituting >= 10% of the leukocytes"; WHO-HAEM5 CML — ' +
    '"neutrophils in various stages of maturation, with peaks in the proportions of myelocytes ' +
    'and segmented neutrophils"; WHO-HAEM5 CMML — "significantly increased in MP-CMML".';

dxLikelihood.immatureGranIncreased = {
    label: 'circulating immature granulocytes >=10% of leukocytes',
    kind: 'case',
    source: DX_IG_SOURCE,
    test: function (f) { return f.immatureGranulocytes.increased; },
    entity: {
        /* The film CML is made of. Not higher: aCML and MP-CMML reach it too,
           and a leukemoid reaction occasionally does. */
        cml: { for: 3, against: 0 },
        cmml: { for: 2, against: 0 }
    }
};

/* A COUNT THAT FOUND FEW OR NONE. "Few" is a real finding only where someone counted or the analyser
   reported, so null stays null. -3 on CML because a chronic-phase film without
   an immature population is not merely unusual, it is the wrong picture; it
   still only argues, because the chapter's own atypical presentation (marked
   thrombocytosis without leukocytosis) exists, and the fusion outranks it. */
dxLikelihood.immatureGranFew = {
    label: 'circulating immature granulocytes <5% of leukocytes',
    kind: 'case',
    source: DX_IG_SOURCE,
    test: function (f) { return f.immatureGranulocytes.few; },
    entity: {
        cml: { for: -3, against: 0 }
    }
};

/* THE SHAPE OF THE LEFT SHIFT, which the old clause's own comment said the app
   could not see. It can: the counter records myelocytes and metamyelocytes
   separately, and "a peak in myelocytes" is a comparison, not a threshold. Asked
   only of an increased, counted population (see findingImmatureGranulocytes),
   so a trace never produces one. A tapering shift at >= 10% is the leukemoid
   pattern, hence the small `against`. */
dxLikelihood.myelocytePeak = {
    label: 'myelocytes outnumber metamyelocytes (myelocyte peak)',
    kind: 'case',
    source: DX_IG_SOURCE,
    test: function (f) { return f.immatureGranulocytes.myelocytePeak; },
    entity: {
        cml: { for: 2, against: -1 }
    }
};


/* ----------------------------------------------------------------------------
   THE OTHER THREE GATES THAT SCORED NOTHING

   Chronic myeloid leukemia's neutrophilic leukocytosis was not the only essential
   criterion worth no points. A full audit of every rule against its own chapter
   found the same shape three more times, and in each case for the same reason: the
   finding gates the rule, so the old policy read it as "the gate restated" and
   silenced it — while the candidates it is actually ranked against are not gated on
   it at all, and mostly never show it.

     POLYCYTHEMIA VERA    erythrocytosis. A gate, scored nowhere. A hematocrit of
                          62% and one of 49.5% ranked PV identically.
     ESSENTIAL           thrombocytosis. A gate, scored nowhere, on the entity whose
     THROMBOCYTHEMIA     definition opens "characterized by sustained thrombocytosis".
     CLONAL CYTOPENIA    a somatic mutation. Scored locally on three of the four
     / CHIP / ICUS       boundary rules, in three different shapes, one of which paid
                          for an absence — now one entry, below.
-------------------------------------------------------------------------- */

/* PV's two published tiers, as a ladder. Major criterion 1 is the diagnostic bar;
   footnote b's higher bar is the one at which the chapter will let a diagnosis be
   made WITHOUT a bone marrow biopsy at all, which is its own statement that the
   magnitude carries more than the threshold does.

   +5 AND +6, WERE +3 AND +4, WHICH COULD NOT OFFER PV BEFORE A JAK2 RESULT. Erythrocytosis
   is universal in PV and uncommon among marrows, and at +3 against a prior of -2 a
   hemoglobin of 19 ranked below "no neoplasm". What keeps the secondary causes from
   reading as PV is no longer a low price here but the evidence that separates them, which
   the rule now carries: JAKPOT -3, a normocellular marrow -3, a negative JAK2 -5. Not 8:
   "PV must be distinguished from reactive or secondary polycythaemias". */
dxLikelihood.erythrocytosis = {
    label: 'erythrocytosis above the sex-specific threshold',
    kind: 'case',
    source: 'WHO-HAEM5 Polycythemia vera, major criterion 1 — "Elevated hemoglobin ' +
        'concentration (> 16.5 g/dL in men, > 16.0 g/dL in women) or elevated hematocrit ' +
        '(> 49% in men, > 48% in women)".',
    ladder: 'erythrocytosisMagnitude',
    test: function (f) { return f.counts.erythrocytosis; },
    entity: {
        pv: { for: 5, against: 0 },
        /* Both PMF boxes require "not meeting WHO criteria for ... PV", and an
           erythrocytosis at PV's threshold is the half of those criteria a count
           can show - the mirror of ET's hard exclusion, kept a weight because the
           PMF boxes word it as a criterion set rather than a count. */
        prePmf: { for: -3, against: 0 },
        pmf: { for: -3, against: 0 }
    }
};

dxLikelihood.erythrocytosisSustained = {
    label: 'sustained absolute erythrocytosis (the marrow-waiver thresholds)',
    kind: 'case',
    source: 'WHO-HAEM5 Polycythemia vera, footnote b — "sustained absolute erythrocytosis ' +
        '(hemoglobin concentrations of > 18.5 g/dL in men or > 16.5 g/dL in women, or ' +
        'hematocrit values of > 55.5% in men or > 49.5% in women)", at which the marrow ' +
        'criterion "may not be required".',
    ladder: 'erythrocytosisMagnitude',
    test: function (f) { return dxPvSustainedErythrocytosis(f); },
    entity: { pv: { for: 6, against: 0 } }
};

/* ESSENTIAL THROMBOCYTHEMIA'S DEFINING COUNT — AND THE ONE WEIGHT IN THIS FILE
   THAT IS DELIBERATELY MIRRORED RATHER THAN DISCRIMINATING.

   "Essential thrombocythaemia (ET) is a myeloproliferative neoplasm (MPN)
   characterized by sustained thrombocytosis and increased numbers of large, mature
   megakaryocytes in a normocellular bone marrow." A platelet count over 450 is
   near-absent from the field this competes in — the MDS introduction treats
   thrombocytosis as a proliferative finding that redirects a case OUT of the MDS
   family, and CHIP, CCUS, ICUS and the AML rules essentially never show it.

   PREFIBROTIC PMF CARRIES THE IDENTICAL WEIGHT, and that is the whole point of
   entering it here rather than on the ET rule. dxUnresolvedPair() declares the pair
   unresolved within a margin of 2 on the PRIOR-FREE subtotal, and thrombocytosis is
   usual in both ("The peripheral blood smear usually shows thrombocytosis and/or
   leukocytosis", docs/who/mpn-pmf.md) — so a weight given to ET alone would move that
   comparison by 4 and dissolve the "unresolved" answer on precisely the cases it exists
   for. Equal weights leave the margin exactly where it was and still lift both above
   the myelodysplastic and boundary candidates, which is the discrimination that was
   actually missing. */
dxLikelihood.thrombocytosis = {
    label: 'thrombocytosis (platelets >=450 x10^9/L)',
    kind: 'case',
    source: 'WHO-HAEM5 Essential thrombocythemia — "characterized by sustained thrombocytosis ' +
        'and increased numbers of large, mature megakaryocytes in a normocellular bone marrow"; ' +
        'major criterion 1 "Platelet count >= 450 × 10^9/L". Weighted equally on prefibrotic PMF, ' +
        'whose blood "usually shows thrombocytosis and/or leukocytosis" (docs/who/mpn-pmf.md). ' +
        'Present in 48% of 134 cases of CML (Jonte, Sangre 1992;37:345).',
    test: function (f) { return f.counts.thrombocytosis; },
    entity: {
        et: { for: 4, against: 0 },
        prePmf: { for: 4, against: 0 },
        // Half of CML has it, and few marrows outside the MPNs do.
        cml: { for: 3, against: 0 },
        /* Half of the entity's name, and paid what ET is paid for it. Silenced here while
           the rule scored the combination, it earned nothing before the SF3B1 result. */
        mdsMpnSf3b1T: { for: 4, against: 0 },
        /* Scored locally by both rules: mds5q's "with or without other cytopenias
           and/or thrombocytosis", and pv's beside the JAKPOT counts. */
        mds5q: { for: 0, against: 0 },
        pv: { for: 0, against: 0 },
        /* The third cytosis that excludes MDS (ICC 2022: "thrombocytosis (platelets
           ≥ 450 × 10^9/L, except in cases meeting criteria for MDS with del(5q) or
           with inv(3q)/t(3;3)…)"). mds5q is the stated exception and keeps its own
           +3; mdsSf3b1 already excludes on it outright (MDS/MPN-SF3B1-T instead). */
        mdsLB: { for: -3, against: 0 },
        mdsIB1: { for: -3, against: 0 },
        mdsIB2: { for: -3, against: 0 },
        mdsF: { for: -3, against: 0 },
        mdsH: { for: -3, against: 0 },
        mdsTp53: { for: -3, against: 0 },
        /* As on wbcOver13. Thrombocytosis with anemia is iron deficiency, inflammation
           or a myeloproliferative neoplasm before it is an idiopathic cytopenia: 88% of
           unselected platelet counts of 500 or more are secondary (Griesshammer, J
           Intern Med 1999;245:295). */
        ccus: { for: -2, against: 0 },
        icus: { for: -2, against: 0 }
    }
};

/* A PLATELET COUNT NO LONGER MOSTLY REACTIVE. From 450 it is: 83% of 1202 adults, which is why
   a thrombocytosis alone leaves "no neoplasm" in front of ET. Above 1000 the order turns over,
   and a count of 1500 on its own was still being read as reactive. The charge is on the
   categories that name no neoplasm and not a point for ET, which would move its margin over
   prefibrotic PMF. ADULTS ONLY: in children 98% are secondary at this count too. */
dxLikelihood.thrombocytosisOver1000 = {
    label: 'platelets >=1000 x10^9/L in an adult',
    kind: 'case',
    source: 'Of 437 patients above 1000, 49% had an MPN and 10% CML, against 13% infection and 12% ' +
        'asplenia (Chen, Front Med 2025;12:1650704). Of 1202 adults above 450, 83.1% were secondary ' +
        '(Edahiro, Intern Med 2022;61:3323). Of 204 children above 1000, 98% were secondary ' +
        '(Lashansky, Pediatr Blood Cancer 2025;72:e31893).',
    test: function (f) {
        return f.age !== null && f.age < 18 ? false : dxAtLeast(f.counts.plt, 1000);
    },
    entity: {
        noNeoplasm: { for: -2, against: 0 },
        chip: { for: -2, against: 0 },
        icus: { for: -2, against: 0 },
        ccus: { for: -2, against: 0 }
    }
};

/* THE CLONE. ONE ENTRY REPLACING THREE LOCAL CLAUSES, one of which paid for an absence.

   The boundary rules all turn on whether a clone was demonstrated, and each had
   written it differently: CCUS scored `anySomatic` +3 under the label "clonal marker
   without morphologic dysplasia" (two gated absences recited in the label of a
   clause whose predicate tests neither); ICUS scored `dxNot(anySomatic)` +3, an
   absence paying a positive; noNeoplasm scored `anySomatic` −2. Three shapes, one
   finding, and the label laundering is why none of them tripped the audit.

   Stated once, with the sign each entity actually needs. ICUS's weight lands on
   `against`, which is where an absence belongs — and note it may NOT become an
   `expects` clause instead: a false `expects` pushes the rule into the `contested`
   bucket, and a resulted-negative panel is the finding ICUS is MADE of, not
   evidence against it.

   IT ASKS FOR A CLONE AND NOT FOR A MUTATION. The CCUS criterion is a somatic mutation
   "or a clonal chromosomal abnormality", and while this read only the first, a
   pancytopenic marrow with monosomy 7 and a negative panel left ICUS in the lead. One
   test over both, so a case with a mutation AND a karyotype is still paid once.

   THE MDS FAMILY IS HERE FOR THE NEGATIVE ALONE; the positive is each rule's own clause
   (dxMdsIbClonal) or mrMutation. "A somatic genetic aberration is identifiable on
   targeted NGS panels in approximately 90% and conventional karyotype in 50%" of MDS (ICC
   2022), so a negative panel and a normal karyotype together are seen in at most one MDS
   in ten and in about seven unexplained cytopenias in ten. While the dysplasia is unread
   that is most of what is known about the case.

   THE AML FAMILY LIKEWISE, and for more: it was not charged at all, so a pancytopenia with no
   blast count and a clean workup could be led by acute leukemia. Each genetic type leaves on
   the same result; this is for the two rules that do not. */
dxLikelihood.clone = {
    label: 'a somatic mutation or a clonal cytogenetic abnormality',
    kind: 'case',
    source: 'WHO-HAEM5 CCUS, docs/who/ccus.md — "one or more somatic mutations ... or a clonal ' +
        'chromosomal abnormality"; "Approximately 30% of people with one or more cytopenias will ' +
        'have a detectable mutation in a myeloid driver gene or a chromosomal abnormality". ICC ' +
        '2022 — "a somatic genetic aberration is identifiable on targeted NGS panels in ' +
        'approximately 90% and conventional karyotype in 50% of cases" of MDS. In AML 86% of 1540 ' +
        'adults had two or more driver lesions (Papaemmanuil, N Engl J Med 2016;374:2209) and ' +
        '"nearly all samples" of 200 at least one (Cancer Genome Atlas, N Engl J Med 2013;368:2059).',
    test: dxCytopeniaClone,
    family: {
        mds: { for: 0, against: -2 },
        aml: { for: 0, against: -3 }
    },
    entity: {
        /* Each defined by its own lesion, which it scores itself. */
        mds5q: { for: 0, against: 0 },
        mdsSf3b1: { for: 0, against: 0 },
        mdsTp53: { for: 0, against: 0 },
        /* "Chromosomal abnormalities are detected in 25–40% of cases" and mutations "at
           lower variant allele frequencies" (docs/who/mds-h-and-mds-ib.md), so a negative
           study says less here than it does in the rest of the family. */
        mdsH: { for: 0, against: -1 },
        /* The definition of the category against a field in which a clone is found in
           something like one marrow in five. */
        ccus: { for: 2, against: 0 },
        /* The absence IS the entity: idiopathic means the sequencing was done and
           found nothing, which is exactly what separates this from CCUS.

           ONLY +1, THOUGH, AND THE OLD LOCAL CLAUSE'S +3 WAS THE DOCTRINE APPLIED
           TO THE WRONG COMPARISON. A negative panel is near-universal in ICUS — but
           it is equally near-universal in "no morphologic evidence of a myeloid
           neoplasm", which is the only other candidate still standing on a bland,
           sequenced-negative, cytopenic marrow. CCUS is gone by then, excluded on
           the same finding. So the likelihood ratio against the live field is close
           to one, and +3 was buying a four-point lead over a candidate the finding
           does not distinguish it from at all. What is left is the small, real tilt:
           ICUS is the NAMED answer for this case and noNeoplasm is the generic one. */
        icus: { for: 0, against: 1 },
        /* CHIP scores the driver-gene membership on its own clause, which is the
           narrower and better-sourced finding (Table 2.02). Silenced here so the
           two do not stack. */
        chip: { for: 0, against: 0 },
        /* A clone does not make "no morphologic evidence of a myeloid neoplasm"
           false — that absence is precisely what CHIP requires — but it makes it the
           wrong headline. */
        noNeoplasm: { for: -2, against: 0 }
    },
    /* ICUS's +3 sits on `against` by design; see the note above. */
    absenceArgues: true
};


/* ----------------------------------------------------------------------------
   RETICULIN FIBROSIS — the same finding meaning opposite things in one family

   This entry exists because the MPN rules already treat MF-2/MF-3 as a hard
   EXCLUSION for essential thrombocythemia and prefibrotic PMF, on reproducibility
   grounds (fibrosis grades at kappa >= 0.8, so a false there is a real false). The
   CML chapter then says: "Reticulin fibrosis of the bone marrow may be seen in as
   many as 30% of cases at diagnosis, often in proportion to the number of
   megakaryocytes."

   So on the entity where fibrosis is nearly a third of cases at presentation, it
   had no weight at all, while on its neighbours it was disqualifying. A reader
   looking at a fibrotic BCR::ABL1-positive marrow was getting no help from the one
   finding that most needed interpreting.

   NOT a support clause on the CML rule, deliberately: the whole point is that this
   finding's meaning differs BETWEEN entities, and that comparison is only legible
   in a table keyed by input. It is the clearest case yet for this file existing.
-------------------------------------------------------------------------- */

dxLikelihood.fibrosisMf2 = {
    label: 'reticulin fibrosis MF-2 or MF-3',
    kind: 'case',
    source: 'WHO-HAEM5 Chronic myeloid leukemia — "Reticulin fibrosis of the bone marrow may ' +
        'be seen in as many as 30% of cases at diagnosis, often in proportion to the number of ' +
        'megakaryocytes. This finding does not correlate with response to imatinib."',
    test: function (f) { return dxBandAtLeast(f.fibrosis.grade, 2); },
    family: {
        /* THE SAME CHARGE AS THE REACTIVE MARROW'S, so that the grade does not choose between
           the two. A judgment and not a published figure: the AML chapters give fibrosis to
           the megakaryoblastic types, and without this a fibrotic marrow with cytopenias and
           no blast count was led by acute leukemia. */
        aml: { for: -2, against: 0 }
    },
    entity: {
        amlRbm15: { for: 0, against: 0 },   // a megakaryoblastic type
        /* Neither for nor against: at ~30% of cases it is common enough that its
           presence is unremarkable and its absence equally so. Stated at zero
           rather than omitted, because the omission is what read as an oversight
           beside ET's and prefibrotic PMF's exclusions. */
        cml: { for: 0, against: 0 },
        /* A THIRD MEANING, from the PV chapter: "Reticulin and Masson trichrome
           stains usually show absent (MF-0) or mild (MF-1) myelofibrosis." So MF-2
           or worse is not what PV looks like — but it is precisely what post-PV
           myelofibrosis looks like, which "about 20% of PV patients develop over
           time" and where "myelofibrosis graded as MF-2 or MF-3 is present, by
           definition".

           So this argues against PV while pointing at a real successor diagnosis,
           and it must NOT exclude: the fibrotic marrow of a known polycythemic is
           the case where naming PV's own progression is the whole job. This engine
           carries no post-PV MF rule yet — see the caution on the rule.

           `against` IS 0, AND IT WAS 1. The +1 was sourced to a true sentence and
           was the registry's own copy of the granulocytic-dysplasia bug: paying
           polycythemia vera a point for every marrow that was NOT fibrotic paid it
           on nearly every case in the table, including every CCUS, ICUS, MDS-LB and
           ET. A non-fibrotic marrow is the field's default state and carries no
           information. dxLikelihoodAudit() now warns on any positive `against`. */
        pv: { for: -3, against: 0 },
        /* MDS WITH FIBROSIS, WHICH SCORED NOTHING FOR THE FINDING IT IS NAMED FOR.
           Fibrosis is the entire difference between MDS-F and MDS-IB1/IB2 — the two
           IB rules exclude on it outright — and mdsF's prior sits a tier below
           theirs, so it began every case two points down with nothing to make it up
           with. The cytopenia case from this file's header, unfixed on one more
           rule: a gate decides eligibility, a weight decides rank, and the rule that
           SURVIVES an exclusion its rivals fail is exactly where the weight belongs. */
        mdsF: { for: 4, against: 0 },
        /* A FIBROTIC MARROW IS A FINDING, AND FOR A CYTOPENIA IT IS AN EXPLANATION, as a
           missing lineage is (lineageAplasia, below). Unweighted, ICUS and CCUS led marrows
           with MF-2 and unremarkable megakaryocytes. "No morphologic evidence of a myeloid
           neoplasm" is charged less and is what such a marrow should read: with MPN and MDS
           morphology absent the fibrosis is secondary, and "autoimmune conditions" and
           metastatic tumors are the chapter's own differential for it. */
        icus: { for: -3, against: 0 },
        ccus: { for: -3, against: 0 },
        chip: { for: -3, against: 0 },
        noNeoplasm: { for: -2, against: 0 }
    }
};

/* HOW LARGE A JAK2 CLONE HAS TO BE BEFORE IT STOPS LOOKING LIKE CHIP. In a general population
   the odds of an MPN rise 1.14-fold with each percent of allele burden: about tenfold between
   the 2% that defines CHIP and 20%. So three points, on the two categories that say the marrow
   is not a neoplasm. CCUS is charged one: that population was not a cytopenic one. */
dxLikelihood.jak2Burden20 = {
    label: 'JAK2 allele burden >=20%',
    kind: 'case',
    source: 'JAK2 V617F in 613 of 19 958 adults; odds ratio for an MPN of 1.14 (95% CI 1.09-1.18) per ' +
        'percent of allele burden (Cordua, Blood 2019;134:469).',
    test: function (f) { return dxAtLeast(f.drivers.jak2Vaf, 20); },
    entity: {
        chip: { for: -3, against: 0 },
        noNeoplasm: { for: -3, against: 0 },
        ccus: { for: -1, against: 0 }
    }
};

/* WHICH CLONE A CYTOPENIA HAS. CCUS is paid for the presence of any (dxLikelihood.clone), and an
   MPN driver is not any: it is in nine of ten cases of PMF and in few age-related clones, CALR
   hardly any at all. So an anemia with a CALR mutation led with CCUS before the reticulin was
   graded. This takes back what the clone paid, and for CALR as much again. The MDS rules are
   paid for a clone in the same way and carry JAK2 as seldom. MDS-5q is exempt: its JAK2 and MPL
   mutations "do not appear to alter the disease phenotype or prognosis" (docs/who/mds-5q.md).
   CHIP is left alone: with normal counts no MPN is met, and it is the name for that case. */
const DX_DRIVER_CLONE_SOURCE = 'JAK2 V617F in "nearly 60%" and CALR in "25-35%" of PMF ' +
    '(docs/who/mpn-pmf.md); in 19 958 adults of a general population, 3.1% and 0.16% (Cordua, Blood ' +
    '2019;134:469); JAK2 V617F in under 1% of 107 cases of MDS (Delio, Hematol Rep 2023;15:73).';

dxLikelihood.driverMutation = {
    label: 'the clone carries an MPN driver mutation (JAK2, CALR or MPL)',
    kind: 'case',
    source: DX_DRIVER_CLONE_SOURCE,
    ladder: 'driverClone',
    test: function (f) { return f.drivers.anyDriver; },
    family: { mds: { for: -2, against: 0 } },
    entity: {
        ccus: { for: -2, against: 0 },
        mds5q: { for: 0, against: 0 },
        /* The two drivers together are "rare" (Naumann, Sci Rep 2025;15:26046), and in half of
           those ten cases the fusion came years after an MPN with JAK2. */
        cml: { for: -2, against: 0 }
    }
};

dxLikelihood.calrMutation = {
    label: 'the clone carries a CALR mutation',
    kind: 'case',
    source: DX_DRIVER_CLONE_SOURCE,
    ladder: 'driverClone',
    test: function (f) { return f.drivers.calr; },
    entity: { ccus: { for: -4, against: 0 } }
};


/* ----------------------------------------------------------------------------
   RING SIDEROBLASTS AND MEGALOBLASTOID CHANGE — two erythroid findings, each of which
   says which family a marrow is NOT in. What they say FOR an entity is on the SF3B1 rules.
-------------------------------------------------------------------------- */

dxLikelihood.ringSideroblasts15 = {
    label: 'ring sideroblasts ≥15% of erythroid precursors',
    kind: 'case',
    source: 'docs/who/mdsmpn-sf3b1t.md — with thrombocytosis they are an essential criterion of the ' +
        'MDS/MPN overlap. They are erythroid dysplasia (Table 2.10), and docs/who/mpn-et.md, ' +
        'mpn-pmf.md, mpn-cml.md and mpn-cnl.md each say there is none.',
    test: function (f) { return dxRingsAtLeast(f, 15); },
    family: { mpn: { for: -3, against: 0 } },
    familyWide: true
};

dxLikelihood.megaloblastoidOnly = {
    label: 'megaloblastoid change alone, which does not establish dyserythropoiesis',
    kind: 'case',
    source: 'docs/who/mds-lb.md — "Megaloblastic changes are common but by themselves are ' +
        'insufficient to establish dyserythropoiesis", and essential criterion "exclusion of ' +
        'relevant nutritional deficiencies (e.g. folic acid and vitamin B12)".',
    test: function (f) { return f.dysplasia.megaloblastoidOnly; },
    family: { mds: { for: -2, against: 0 } },
    familyWide: true
};

/* MF-1 IS A SEPARATE QUESTION FROM MF-2, not a weaker version of it, which is why
   this is its own entry rather than a rung on a ladder: the predicate below is
   grade 1 AND NOT grade 2 or worse, so the two entries can never both fire and
   there is nothing for a ladder to collapse.

   It exists because ET's two sentences about fibrosis do not say the same thing.
   The histopathology section is permissive — "Myelofibrosis is usually absent
   (MF-0) or mild (MF-1)" — while the criteria box, which is the governing text,
   allows major criterion 2 only "very rarely a minor (grade 1) increase in
   reticulin fibres". Rarely, in the criterion itself. So MF-1 is compatible with ET
   and mildly surprising in it, and the entity it is not surprising in is the one
   standing right next to it. */
dxLikelihood.fibrosisMf1 = {
    label: 'reticulin fibrosis MF-1',
    kind: 'case',
    source: 'WHO-HAEM5 Essential thrombocythemia, major criterion 2 — "very rarely a minor ' +
        '(grade 1) increase in reticulin fibers"; prefibrotic PMF is by definition the ' +
        'pre-fibrotic stage, in which grade 0-1 reticulin is the expected finding.',
    test: function (f) {
        return dxAllOf([
            dxBandAtLeast(f.fibrosis.grade, 1),
            dxNot(dxBandAtLeast(f.fibrosis.grade, 2))
        ]);
    },
    entity: {
        /* Small, and deliberately smaller than the four published ET-versus-
           prefibrotic-PMF discriminators already on the rule at -2 apiece. "Very
           rarely" in the criterion is a real statement, but reticulin grading at the
           0/1 boundary is the least reproducible end of a scale whose reliability is
           the reason fibrosis may gate at all. */
        et: { for: -1, against: 0 },
        /* The mirror, and the reason the pair is worth stating: prefibrotic PMF is
           defined as the stage BEFORE overt fibrosis, so grade 0-1 is not merely
           tolerated there — it is where the entity lives. Stated at zero rather than
           positive for exactly that reason: it is true of every prefibrotic PMF and
           so discriminates nothing on its own. The tilt comes from ET's -1. */
        prePmf: { for: 0, against: 0 }
    }
};


/* ----------------------------------------------------------------------------
   Resolution and merge
-------------------------------------------------------------------------- */

/* entity beats family beats does-not-apply. hasOwnProperty rather than
   truthiness, so an explicit { for: 0, against: 0 } SILENCES an entry for one
   entity instead of inheriting the family default — which is what a migration
   needs when a rule already scores the same finding locally. */
function dxWeightFor(entry, rule) {
    if (entry.entity && Object.prototype.hasOwnProperty.call(entry.entity, rule.id)) {
        return entry.entity[rule.id];
    }
    if (entry.family && Object.prototype.hasOwnProperty.call(entry.family, rule.family)) {
        return entry.family[rule.family];
    }
    return null;
}

/* THRESHOLD LADDERS. Registering `blasts10`, `blasts15` and `blasts20` and letting
   all three fire at 22% is continuous scoring coming back in through the side
   door — and worse, adding a fourth threshold later would silently re-score every
   case above it. Members of a ladder compete: the strongest firing one counts and
   the rest are reported as suppressed. This is how "15% blasts nearly clinches it"
   gets said while every predicate stays a plain three-valued boolean. */
function dxCollapseLadders(hits) {
    const best = {}, kept = [], suppressed = [];
    hits.forEach(function (h) {
        if (!h.ladder) { kept.push(h); return; }
        const cur = best[h.ladder];
        if (!cur || Math.abs(h.points) > Math.abs(cur.points)) {
            if (cur) suppressed.push(cur);
            best[h.ladder] = h;
        } else {
            suppressed.push(h);
        }
    });
    Object.keys(best).forEach(function (k) { kept.push(best[k]); });
    return { kept: kept, suppressed: suppressed };
}

/* What the registry says about one candidate. */
function dxRegistryEvidence(rule, f) {
    const hits = [];
    Object.keys(dxLikelihood).forEach(function (key) {
        const entry = dxLikelihood[key];
        const w = dxWeightFor(entry, rule);
        if (!w) return;

        const value = entry.test(f);
        const points = value === true ? (w.for || 0)
            : value === false ? (w.against || 0)
                : 0;
        if (!points) return;

        const detail = entry.detail ? entry.detail(f) : '';
        hits.push({
            key: key,
            ladder: entry.ladder || null,
            kind: 'case',
            points: points,
            text: entry.label + (detail ? ' (' + detail + ')' : '') +
                (value === false ? ' (absent)' : '')
        });
    });
    return dxCollapseLadders(hits);
}

/* LOCAL WINS ON A KEY COLLISION, and the loser is reported rather than dropped.

   During the migration a finding can be scored twice — once by a rule's own
   `supports` clause and once by the registry — and the result would be a number
   nobody could account for from the card. Deduping is the safety net; the audit
   below is the alarm; deleting the local clause in the same edit as adding the
   registry entry is the actual practice. A suppressed hit is kept on the result
   so the Scoring view can show it rather than leaving a silent subtraction. */
function dxMergeEvidence(local, registry) {
    const seen = {};
    local.forEach(function (e) { seen[e.key] = true; });
    const kept = [], suppressed = registry.suppressed.slice();
    registry.kept.forEach(function (h) {
        if (seen[h.key]) suppressed.push(h);
        else kept.push(h);
    });
    return { evidence: local.concat(kept), suppressed: suppressed };
}


/* ----------------------------------------------------------------------------
   A HYPOCELLULAR MARROW — the input the OTHER audit names as its worked example

   dxInputCoverageAudit's header (below) says it plainly: "the pathologist clicks
   Hypercellular, five entities list age-adjusted hypercellularity among their
   criteria, and the ranking does not move." The other end of the same chip had
   the same problem until the marrow failure family arrived and made it the
   deciding finding of four rules.

   IT IS DELIBERATELY NOT A FAMILY WEIGHT. Hypocellularity does not mean one
   thing to the mds family — it defines hMDS and is a minority finding in
   MDS-IB — so a family entry would be the between-family statement this input
   is precisely not. Entity overrides only.

   AND mdsH IS IN THE TABLE ALONGSIDE THE NEW RULES ON PURPOSE. Weighting
   aplastic anemia for the finding while leaving its one real competitor unpaid
   would be the uneven-migration bias docs/diagnosis.md warns about, arriving by
   the front door: the pair would then be separated by which rule happened to be
   written second. Both are paid, and they are separated where their chapters
   separate them — the dysplasia gate.

   THE `against` LIMBS ARE ASYMMETRIC and it is the gate question, not a
   judgement about the finding. `aplasticAnemia` GATES on hypocellularity, so a
   normocellular marrow has already left that candidate's differential and a
   negative weight would be arithmetic on a dead rule — the polycythemia vera
   precedent in the anemia entry above. `mdsH` gates on the tighter PERCENTAGE
   (< 30%, or < 20% at age ≥ 70), which is null whenever nobody typed one, so a
   normocellular CHIP genuinely does argue against it while its gate is still
   unanswered. That is the case where a weight does real work.
-------------------------------------------------------------------------- */

dxLikelihood.marrowHypocellular = {
    label: 'a hypocellular marrow for age',
    kind: 'case',
    source: 'WHO-HAEM5 MDS, hypoplastic (docs/who/mds-h-and-mds-ib.md) — "hMDS is ' +
        'characterized by significantly decreased marrow cellularity, a feature shared with ' +
        'aplastic anemia", and cellularity below 30% (below 20% at age >= 70) is its first ' +
        'essential criterion. For the marrow failure rules the finding is definitional and ' +
        'carries no criteria box at all (MarrowDxBmf.js); the single-lineage aplasias are ' +
        'described in normocellular marrows, which is what their negative weights say.',
    test: dxHypocellular,
    entity: {
        aplasticAnemia: { for: 4, against: 0 },
        mdsH: { for: 3, against: -2 },
        /* A SINGLE LINEAGE IS MISSING, NOT THE MARROW. Each of these three is
           described in a marrow of normal cellularity — the whole point of the
           word "pure" — so a hypocellular marrow is evidence that the process is
           the trilineage one instead. Negative `for`, and `against` left at 0:
           most marrows in this table are not hypocellular, so paying every one
           of them a point towards a rare aplasia is the fibrosisMf2/pv bug. */
        prca: { for: -2, against: 0 },
        amegakaryocytic: { for: -2, against: 0 },
        agranulocytosis: { for: -2, against: 0 }
    }
};


/* ----------------------------------------------------------------------------
   A MISSING LINEAGE IS AN EXPLANATION, AND THREE RULES IN THIS TABLE ASSERT
   THERE ISN'T ONE

   "Idiopathic", "of undetermined significance" and "no morphologic evidence of
   a myeloid neoplasm" are all claims that the marrow did not account for the
   blood count. A marrow with no erythroid precursors in it accounts for the
   anemia completely, and the same for the other two lines — so where an
   aplasia is demonstrated, those three rules are not merely outranked, they are
   saying something the case contradicts.

   IT WAS FOUND BY RUNNING THE VIGNETTES, not by reading the rules. Acquired
   amegakaryocytic thrombocytopenia scored 0 against ICUS's 4 on a marrow with
   an isolated thrombocytopenia and no megakaryocytes, and the missing weight on
   the marrow failure side (each rule now scores its own line, MarrowDxBmf.js) was
   only half of it: ICUS was being paid full price for an unexplained cytopenia
   that had just been explained.

   THE GRANULOCYTIC LEFT SHIFT IS DELIBERATELY NOT IN THE TEST, though the
   agranulocytosis rule scores it. A myeloid left shift is one of the commonest
   findings in marrow practice — reactive, recovering, infected — and reading it
   as an explanation for a cytopenia would penalise ICUS on half the marrows in
   the differential. The three ABSENCES are specific enough, and so is a granulocytic
   line arrested or mostly gone beside a neutropenia (dxLineageMissing).
-------------------------------------------------------------------------- */

dxLikelihood.lineageAplasia = {
    label: 'a lineage is absent or arrested in the marrow, which explains the cytopenia',
    kind: 'case',
    source: 'The essential criteria of CHIP/CCUS/ICUS (WHO-HAEM5 Clonal hematopoiesis, ' +
        'docs/who/ch-clonal-hematopoiesis.md and ccus.md) each require the cytopenia to be ' +
        'UNEXPLAINED; a demonstrated single-lineage aplasia is an explanation. No weight is ' +
        'declared for the marrow failure rules here — each scores its own lineage in its own ' +
        'supports, since which lineage is missing is the whole difference between them.',
    /* The erythroid line reads NEARLY absent: a few erythroblasts explain an anemia
       exactly as well as none at all, and are the commoner picture of pure red cell
       aplasia (see findingLineages). */
    test: function (f) { return dxLineageMissing(f); },
    entity: {
        icus: { for: -3, against: 0 },
        /* −3 LIKE ICUS, and it was −2. Both categories require the cytopenia to
           be unexplained, and a missing lineage explains it whether or not a
           clone is also present; at −2 CCUS outranked pure red cell aplasia on
           its own T-LGL presentation, paid for an anemia the aplasia accounts for. */
        ccus: { for: -3, against: 0 },
        /* A clone in a marrow with a lineage missing is clonal hematopoiesis beside a marrow
           failure, and the failure is the diagnosis. */
        chip: { for: -3, against: 0 },
        /* Smaller, and for the reason its own driver-mutation clause gives: the
           statement stays true, it is just no longer the headline. */
        noNeoplasm: { for: -2, against: 0 }
    }
};


/* THE SAME ARGUMENT FOR THE WHOLE MARROW. A marrow under 25% cellular (or
   charted markedly hypocellular) accounts for a pancytopenia as completely as a
   missing lineage accounts for one cytopenia — yet ICUS and CCUS were paid +2 per
   cytopenia on exactly that marrow and tied aplastic anemia on its own worked
   example. MARKED only, and the threshold is Camitta's cellularity limb
   (dxMarkedlyHypocellular, MarrowDxBmf.js): mild hypocellularity for age is common
   in the idiopathic and clonal cytopenias and explains nothing. */
dxLikelihood.marrowMarkedlyHypocellular = {
    label: 'a markedly hypocellular marrow, which explains the cytopenia',
    kind: 'case',
    source: 'As lineageAplasia above: CCUS and ICUS require the cytopenia to be UNEXPLAINED ' +
        '(docs/who/ccus.md). Marked hypocellularity is read at Camitta\'s < 25% cellularity ' +
        'limb, the one aplastic anemia severity uses.',
    test: dxMarkedlyHypocellular,
    entity: {
        icus: { for: -3, against: 0 },
        ccus: { for: -2, against: 0 },
        chip: { for: -2, against: 0 },
        noNeoplasm: { for: -2, against: 0 }
    }
};


/* THE THIRD WAY A CYTOPENIA IS EXPLAINED: another process in the same marrow. A lymphoid
   infiltrate (dxLymphoidExplains) is on the sections; the others are shown by a stain ordered
   to find them. These reached no rule, so a marrow replaced by carcinoma went
   on ranking as an idiopathic cytopenia. "No morphologic evidence of a MYELOID neoplasm"
   stays true of such a marrow and is not weighted. Mast cell aggregates are not in the
   test: they are a myeloid neoplasm, and are an exclusion on all four boundary rules. */
dxLikelihood.otherProcess = {
    label: 'another process in the marrow (lymphoid infiltrate, carcinoma, amyloid or organisms)',
    kind: 'case',
    source: 'As lineageAplasia above: CCUS and ICUS require the cytopenia to be UNEXPLAINED — ' +
        'docs/who/ccus.md, "one or more persistent cytopenias that are otherwise unexplained by ' +
        'haematological or non-haematological conditions".',
    test: function (f) {
        return dxAnyOf([dxLymphoidExplains(f), f.otherProcess.metastasis, f.otherProcess.amyloid,
            f.otherProcess.organisms]);
    },
    entity: {
        icus: { for: -3, against: 0 },
        ccus: { for: -3, against: 0 }
    }
};

/* AND THE COMMONEST OF THEM. Anemia was present in 73% of 1027 myelomas at diagnosis, so beside
   10% or more plasma cells a cytopenia is not unexplained, unless they are polytypic. */
dxLikelihood.plasmaCells10 = {
    label: 'plasma cells at or above 10%, which can explain the cytopenia',
    kind: 'case',
    source: 'As lineageAplasia above: CCUS and ICUS require the cytopenia to be UNEXPLAINED. ' +
        'Kyle et al., Mayo Clin Proc 2003;78:21 - anemia in 73% of 1027 newly diagnosed myelomas.',
    test: dxPlasmaExplains,
    entity: {
        icus: { for: -3, against: 0 },
        ccus: { for: -3, against: 0 }
    }
};


/* ----------------------------------------------------------------------------
   The audit

   Runs once at load and warns to the console. Everything it checks is a mistake
   that is otherwise SILENT FOREVER — a typo'd rule id simply never fires, and no
   case will ever look wrong enough to prompt anyone to go looking for it.
-------------------------------------------------------------------------- */

function dxLikelihoodAudit() {
    const problems = [], coverage = {};
    if (typeof dxRules === 'undefined') return { problems: ['dxRules not loaded'], coverage: coverage };

    const ids = {}, families = {};
    dxRules.forEach(function (r) { ids[r.id] = r; families[r.family] = true; coverage[r.id] = 0; });

    Object.keys(dxLikelihood).forEach(function (key) {
        const entry = dxLikelihood[key];

        if (!entry.source) problems.push(key + ': no source. A weight that cannot be traced is not auditable.');
        if (typeof entry.test !== 'function') problems.push(key + ': no test function.');

        Object.keys(entry.entity || {}).forEach(function (id) {
            if (!ids[id]) problems.push(key + ': entity "' + id + '" names no rule.');
        });
        Object.keys(entry.family || {}).forEach(function (fam) {
            if (!families[fam]) problems.push(key + ': family "' + fam + '" names no rule.');
        });

        /* A weight identical across every member of a family cannot order that
           family — and within-family is where the hard calls are. Family weights
           are for BETWEEN-family statements; the entity map is where the
           discrimination lives. An entry with no overrides is not yet doing the
           job it was added for. */
        if (Object.keys(entry.family || {}).length && !Object.keys(entry.entity || {}).length &&
                !entry.familyWide) {
            problems.push(key + ': family weights but no entity overrides — cannot discriminate within a family.');
        }

        dxRules.forEach(function (r) { if (dxWeightFor(entry, r)) coverage[r.id]++; });
    });

    /* PRIORS. Every rule states one, since an unstated prior is 0, which on this
       scale is the frequency of CCUS. A function is read across the ages it can
       branch on, with nothing sequenced: this used to skip functions, which is where
       the age tiers live. */
    dxRules.forEach(function (r) {
        if (r.prior === undefined) {
            problems.push(r.id + ': no prior. Left out it is 0, as common as CCUS.');
            return;
        }
        if (!r.priorReason) problems.push(r.id + ': a prior with no priorReason.');
        [null, 5, 30, 45, 55, 70, 85].forEach(function (age) {
            let p;
            try {
                p = typeof r.prior === 'function'
                    ? r.prior({ age: age, genetics: { anySomatic: null, chDrivers: { present: null },
                        abnormalities: [], karyotypeStatus: null } })
                    : r.prior;
            } catch (e) {
                problems.push(r.id + ': prior reads something other than the age and the clone: ' + e.message);
                return;
            }
            if (typeof p !== 'number' || p < DX_PRIOR_BAND[0] || p > DX_PRIOR_BAND[1]) {
                problems.push(r.id + ': prior ' + p + ' at age ' + age + ' outside the band ' +
                    DX_PRIOR_BAND.join(' .. '));
            }
        });
    });

    /* AN ABSENCE MAY NOT SCORE POSITIVE, checked here because it is the one
       weighting mistake that looks completely reasonable on the line it is
       written on. `['granulocytic dysplasia absent', 1, -3, …]` states a true fact
       about chronic myeloid leukemia and reads as a modest, well-behaved soft
       criterion; what it actually did was pay a point towards CML to every
       non-dysplastic marrow in the world, which is nearly all of them. The whole
       weight of an absence belongs on the `against` side. See the point-ladder
       note in MarrowDxKernel.js.

       BY LABEL, WHICH IS A HEURISTIC AND IS THE RIGHT ONE HERE. The predicate is a
       closure and cannot be inspected for a negation; the label is the author's own
       statement of what the clause means, and an author who writes "absent" or "no
       dysplasia" has told us the polarity. A clause that dodges the pattern while
       still testing an absence is a real gap — but the same author would have had
       to phrase it positively to do it, which is the change we want anyway.

       IT CHECKS `supports` AS WELL AS `expects`, AND THE FIRST VERSION DID NOT.
       That gap was not academic: it read `r.expects` only, and a full audit of every
       rule against its source chapter then found the same defect sitting untouched
       in FOUR `supports` clauses — 'all assessed lineages unremarkable' +3 and 'no
       excess blasts' +2 on noNeoplasm, and the label-laundered 'a clonal marker with
       intact counts and no morphologic evidence of a neoplasm' +4 on chip. An audit
       that checks one of the two places a weight can live reports zero problems and
       means nothing. */
    /* THE NEGATION MUST GOVERN THE WHOLE LABEL, which is why this is anchored at
       both ends rather than being a bare word search. A loose /\b(no|non|without)\b/
       flagged three clauses that are positive findings with a negative-looking word
       inside them: MDS-5q's "non-lobated / hypolobated megakaryocytes" (a
       morphologic finding, and the entity's hallmark), and MPN-NOS's "a
       myeloproliferative driver mutation without features of a specific subtype"
       (the driver is the finding; the "without" qualifies which rule claims it).

       A leading "no/not/absent/without" or a trailing "absent/unremarkable" is the
       author saying the clause IS an absence. Anything mid-label is a qualifier, and
       treating it as polarity produces warnings that get ignored — which is worse
       than no warning, because the next real one gets ignored with them. */
    const absencePattern = /^(no|not|absent|absence of|without|lack of)\b|\b(absent|unremarkable|not present)$/i;
    dxRules.forEach(function (r) {
        (r.expects || []).forEach(function (clause) {
            if (absencePattern.test(clause[0]) && clause[1] > 0) {
                problems.push(r.id + ': soft criterion "' + clause[0] + '" is phrased as an ' +
                    'absence but scores +' + clause[1] + ' for being met. An absence discriminates ' +
                    'nothing against a field that mostly lacks the finding too; set `for` to 0 ' +
                    'and put the weight on `against`.');
            }
        });
        (r.supports || []).forEach(function (clause) {
            if (absencePattern.test(clause[0]) && clause[1] > 0) {
                problems.push(r.id + ': support "' + clause[0] + '" is phrased as an absence but ' +
                    'scores +' + clause[1] + '. Either the weight belongs on the presence of the ' +
                    'contrary finding, or the gates have already answered and it should be 0.');
            }
        });
    });

    /* A POSITIVE `against` IS THE SAME MISTAKE WEARING THE REGISTRY'S CLOTHES, and
       it is worth its own check because it does not look like an absence at all —
       the label reads as a positive finding and only the sign of the second number
       says otherwise.

       `dxLikelihood.fibrosisMf2` carried `pv: { for: -3, against: 1 }`, sourced to a
       true sentence: "Reticulin and Masson trichrome stains usually show absent
       (MF-0) or mild (MF-1) myelofibrosis." So every marrow in the table that was
       not fibrotic — which is nearly all of them, including every CCUS, ICUS, CHIP,
       MDS-LB and ET — was paying polycythemia vera a point. Identical in effect to
       'granulocytic dysplasia absent, +1', and it sat in the one file the first
       version of this audit did not inspect.

       Not forbidden outright: an absence CAN be evidence for an entity, if the
       finding is common in the field and this entity is where it is missing. That is
       rare enough to be worth stating at the entry, so the audit asks for the note
       rather than the silence. */
    Object.keys(dxLikelihood).forEach(function (key) {
        const entry = dxLikelihood[key];
        if (entry.absenceArgues) return;
        Object.keys(entry.entity || {}).forEach(function (id) {
            if ((entry.entity[id].against || 0) > 0) {
                problems.push(key + '/' + id + ': positive `against` (' + entry.entity[id].against +
                    '), so every case LACKING this finding is paid for lacking it. Legitimate only ' +
                    'where the finding is common in the field and this entity is where it is ' +
                    'missing; set `absenceArgues: true` with the reason if so.');
            }
        });
        Object.keys(entry.family || {}).forEach(function (fam) {
            if ((entry.family[fam].against || 0) > 0) {
                problems.push(key + '/' + fam + ': positive `against` on a whole family. See above.');
            }
        });
    });

    if (problems.length) {
        console.warn('dxLikelihoodAudit: ' + problems.length + ' problem(s)\n  ' + problems.join('\n  '));
    }
    return { problems: problems, coverage: coverage };
}

/* Run once at load. This file sits after the family files precisely so that
   `dxRules` is complete here — an entity key naming no rule is otherwise a typo
   that never fires and never complains. */
dxLikelihoodAudit();


/* ============================================================================
   THE INPUT COVERAGE AUDIT — the other direction

   dxLikelihoodAudit() asks "does this weight name a real rule?". It cannot ask
   the question that actually goes wrong, because that question is not about the
   weights that exist: it is about the ones nobody wrote.

   THE FAILURE IT EXISTS TO CATCH. The rules were authored ENTITY-FIRST — open a
   criteria box, extract its clauses — which is the right unit of work and has one
   structural blind spot: an input that no one happened to name while reading a box
   is scored by nothing, and nothing anywhere complains. It is invisible from the
   entity side by construction, because each rule looks complete against its own
   chapter. `cellularity.quality` is the worked example: the pathologist clicks
   Hypercellular, five entities list age-adjusted hypercellularity among their
   criteria, and the ranking does not move. That is not a missing weight in a table
   somebody would think to open. It is a finding the engine cannot see.

   SO THE AUDIT IS INPUT-FIRST. Every leaf of marrowFindings() is something the
   app lets a pathologist record. Any leaf that no rule predicate and no registry
   test mentions is a control whose clicks change nothing — either a gap to fill or
   plumbing to declare. There is no third possibility, which is what makes this
   mechanical rather than a matter of judgement.

   BY RUNNING THE RULES, NOT BY READING THEM. The first cut matched path names
   against the stringified predicates and it had to be thrown away: a rule that
   consumes a whole sub-object — `f.dysplasia.myeloid`, passed to a helper — makes
   every leaf under it look unread, and the audit reported thirty-odd phantoms
   around the one real gap. An audit whose output has to be triaged by hand is not
   a check, it is a chore, and the real warnings drown in it.

   So the findings object is wrapped in a recording Proxy and every rule is
   evaluated against it. What a rule READS is then observed rather than inferred,
   which is exact — the same technique the repo already uses to verify comments by
   rendering them.

   THE SWEEP RUNS FOUR TIMES because predicates short-circuit. `a && b` never
   touches `b` when `a` is false, so a single pass under-reports: the leaf is read
   by real code that this case did not reach. Three of the passes therefore lie to
   the rules — forcing every primitive to true, to false, and to null — so both
   sides of every branch get walked. The fourth uses the real values. Coverage is
   the union, and predicates that throw on the substituted type are caught and
   ignored, since a throw still records the reads that preceded it.
-------------------------------------------------------------------------- */

/* NOT EVIDENCE, and each of these says why. A leaf on this list is not a gap: it
   is provenance the Scoring view prints, a raw value some other leaf has already
   reduced to the question the criteria ask, or plumbing the engine reads outside
   any rule. Adding a path here is a claim, so it carries its reason — the list is
   the place a future reader argues with, and an unexplained entry would just be a
   silenced warning. */
const DX_INPUT_NOT_EVIDENCE = {
    'specimen.aspirate': 'which parts were received; gates the report header, not a diagnosis',
    'specimen.touchPrep': 'as above',
    'specimen.clot': 'as above',
    'specimen.core': 'as above',
    'blasts.counted': 'how many cells the differential counted — confidence in blasts.pct, not a finding',
    'blasts.bloodBasis': 'whether the blood was counted here or by the laboratory; provenance',
    'dysplasia.erythroid.basis': 'which specimen the dysplasia was seen in; provenance for the Scoring view',
    'dysplasia.erythroid.specimen': 'as above',
    'dysplasia.myeloid.basis': 'as above',
    'dysplasia.myeloid.specimen': 'as above',
    'dysplasia.megakaryocytic.basis': 'as above',
    'dysplasia.megakaryocytic.specimen': 'as above',
    'genetics.karyotypeText': 'the free-text ISCN string, for the report; the abnormality keys are the finding',
    'plasma.pctBasis': 'where plasma.marrowPct came from (counted vs CD138); comment wording, not a finding',
    'genetics.explicitlyPending': 'study status, read by the engine for comment wording rather than by a rule',
    'cellularity.expectedBand': 'the age band hyperForAge/hypoForAge are computed against',
    /* The lymphoid row's own bookkeeping: `assessed` is what turns "no aggregate
       descriptor named" into a real negative rather than silence, so every
       tri-state below it already carries its answer and a rule reading it
       directly would be asking whether somebody typed something. */
    'lymphoid.assessed': 'whether the lymphocyte row was answered at all; the tri-states below it carry it',
    /* The count is QUOTED by the involvement comment and SCORED as
       counts.lymphocytosis, which is the laboratory's own flag — this app
       publishes no threshold for it, because the 5 ×10⁹/L that matters is
       chronic lymphocytic leukemia's and this family names no entity. The same
       split plasma.pctBasis is declared under: the comment reads it, no rule
       does, and the audit only ever runs the rules. */
    'counts.lymphocyteAbs': 'the number the involvement comment quotes; counts.lymphocytosis is the scored form',
    /* THE CHIP ITSELF IS STILL NOT READ BY A RULE, AND THAT IS NOW CORRECT — but
       it was not before, and the difference is the whole point of this audit.
       Rules ask the age-adjusted question, and marrowFindings() answers it from
       the chip when no number and no age exist to answer it better. So the finding
       reaches the engine through hyperForAge/hypoForAge, and a rule reading
       `quality` directly would be reading the un-adjusted word. */
    'cellularity.quality': 'the raw chip; hyperForAge/hypoForAge are its age-adjusted reading, which is what the criteria ask',
    'drivers.bcrAblStatus': 'the raw four-state chip; drivers.bcrAbl is the tri-state every rule asks for',
    'megakaryocytes.pmfPattern': 'the descriptor-key set behind megakaryocytes.pmf',
    'megakaryocytes.etPattern': 'as above, behind megakaryocytes.et',
    'megakaryocytes.hypolobatedPattern': 'as above, behind megakaryocytes.hypolobated',
    /* The numbers behind the three scored bands (few / increased / myelocytePeak),
       kept for the summary table and so the thresholds can be read against them. */
    'immatureGranulocytes.pct': 'the percentage behind immatureGranulocytes.few/increased',
    'immatureGranulocytes.promyelocytePct': 'a stage count behind immatureGranulocytes.pct',
    'immatureGranulocytes.myelocytePct': 'as above; myelocytePeak is the scored comparison',
    'immatureGranulocytes.metamyelocytePct': 'as above',
    'immatureGranulocytes.basis': 'counted differential or analyzer IG%; provenance for the summary table'
};

function dxLeafValue(root, path) {
    return path.split('.').reduce(function (node, key) {
        return node === null || node === undefined ? undefined : node[key];
    }, root);
}

function dxInputPaths(findings) {
    const paths = [];
    (function walk(node, prefix) {
        Object.keys(node).forEach(function (key) {
            const value = node[key];
            const path = prefix ? prefix + '.' + key : key;
            if (value && typeof value === 'object' && !Array.isArray(value)) walk(value, path);
            else paths.push(path);
        });
    })(findings, '');
    return paths;
}

/* The recording proxy. Every property read is logged by full path; objects and
   arrays are wrapped on the way out so the recording follows the rule down.

   `force` substitutes every primitive when it is not undefined, which is what
   drives both sides of a short-circuit. Reading a leaf is recorded BEFORE the
   substitution, so what is measured is the access and never the answer. */
function dxRecordSeen(value, seen, prefix, force) {
    if (!value || typeof value !== 'object') return value;
    return new Proxy(value, {
        get: function (target, key) {
            if (typeof key !== 'string') return target[key];
            const path = prefix ? prefix + '.' + key : key;
            const raw = target[key];
            if (raw && typeof raw === 'object') return dxRecordSeen(raw, seen, path, force);
            if (typeof raw === 'function') return raw.bind(target);
            seen[path] = true;
            return force === undefined ? raw : force;
        }
    });
}

function dxInputCoverageAudit(findings) {
    if (typeof dxRules === 'undefined' || !findings) return { unread: [] };

    /* TWO SWEEPS, because "unread" has two useful meanings and only their
       intersection is a defect. `dxEvaluate` is what SCORES a case; the comment
       builders are what SAY it. A gene-name array read only by a comment ("TET2
       and ASXL1 were identified") is doing its job — it is not a control whose
       clicks do nothing, which is what this audit is for. Sweeping only the
       predicates flagged thirty of those and buried the one real gap.

       A path missed by BOTH is recorded by the form, printed nowhere, and scored
       by nothing. */
    const seen = {};
    [undefined, true, false, null].forEach(function (force) {
        const probe = dxRecordSeen(findings, seen, '', force);
        dxRules.forEach(function (rule) {
            try {
                const result = dxEvaluate(rule, probe);
                ['who', 'icc'].forEach(function (mode) {
                    try { dxComment(result, probe, mode); } catch (e) { /* as below */ }
                });
            } catch (e) { /* a throw still recorded the reads that preceded it */ }
        });
    });

    const unread = dxInputPaths(findings).filter(function (path) {
        if (seen[path] || DX_INPUT_NOT_EVIDENCE[path]) return false;
        /* ARRAY LEAVES ARE NAME LISTS, not findings, and every one in this object
           is the same shape: `mrWHO.genes` beside `mrWHO.present`, `amlDefining
           .keys` beside `amlDefining.present`. The scored form is the sibling; the
           array exists so a comment can say WHICH. They cannot be covered by this
           sweep in any case — the probe substitutes primitives, so an empty array
           stays empty and every `if (genes.length)` branch is unreachable.

           If the assumption ever breaks — an array with no scored sibling — the
           SIBLING is what goes missing, and the sibling is what this audit
           reports. So excluding these loses no coverage of the thing it checks. */
        return !Array.isArray(dxLeafValue(findings, path));
    });

    if (unread.length) {
        console.warn('dxInputCoverageAudit: ' + unread.length + ' recorded finding(s) no rule reads. ' +
            'Each is a control whose clicks cannot move the ranking — fill the gap, or declare it in ' +
            'DX_INPUT_NOT_EVIDENCE with the reason.\n  ' + unread.join('\n  '));
    }
    return { unread: unread };
}
