/* ============================================================================
   MarrowDxPcn.js — the plasma cell family: the three answers a marrow sent to
   "rule out plasma cell neoplasm" can give.

   NOT A MYELOMA ENGINE, by design. The classifications separate MGUS from
   plasma cell myeloma on serum M-protein concentration and myeloma-defining
   events (CRAB/SLiM), none of which this app collects — so the neoplasm rule
   names the umbrella, and every comment in this family says what still has to
   be correlated. The marrow's own two questions ARE answerable from the inputs
   (f.plasma, MarrowFindings.js): how many plasma cells (the higher of the
   aspirate count and CD138) and whether they are clonal (kappa/lambda
   ISH). The 10% line is the one number the family gates on, because it is the
   one number the classifications put on the marrow itself; how far above it the
   count is, only scores.

   The family exists because the workup selector on the Specimen tab reaches it
   (dxWorkupBonus in MarrowDxEngine.js): choosing "Rule out plasma cell
   neoplasm" surfaces these three candidates even on an otherwise blank form —
   the author's instruction. No criteria box for MGUS or plasma cell myeloma
   has been pasted into docs/who yet; these rules were written from the
   marrow-side criteria only and deliberately assert nothing the marrow cannot
   show. When the chapters are pasted, read the rules against them.
   ========================================================================= */


/* The one threshold that gates, on whichever percentage f.plasma.marrowPct carries (see
   findingPlasma). */
function dxPlasmaAtLeast10(f) { return dxAtLeast(f.plasma.marrowPct, 10); }

function dxPlasmaBetween(f, low, below) {
    return dxAllOf([dxAtLeast(f.plasma.marrowPct, low), dxBelow(f.plasma.marrowPct, below)]);
}

/* Enough plasma cells to account for a cytopenia: 10% or more, unless they are polytypic. */
function dxPlasmaExplains(f) {
    return f.plasma.clonal === false ? false : dxPlasmaAtLeast10(f);
}

/* "a clonal (kappa-restricted) plasma cell population comprising approximately
   12% of marrow cells" — the shared fragment, built from whatever is in hand
   so a missing piece shrinks the phrase instead of leaving a hole. */
function dxPlasmaPhrase(f) {
    const p = f.plasma;
    let phrase = p.clonal === true
        ? (p.restriction ? 'a ' + p.restriction + '-restricted' : 'a clonal')
        : 'a';
    phrase += ' plasma cell population';
    // The reading short of restriction, in the author's words: "a kappa
    // predominance". Only when there is no frank restriction to state instead.
    if (p.clonal !== true && p.predominance) {
        phrase += ' with a ' + p.predominance + ' predominance';
    }
    if (p.marrowPct !== null) {
        phrase += ' (about ' + dxPct(p.marrowPct) + '% of marrow cells' +
            (p.pctBasis === 'cd138' || p.pctBasis === 'cd138Range' ? ' by CD138)' : ')');
    }
    return phrase;
}

const DX_PLASMA_CORRELATE = 'Correlation with serum protein studies, free light chains and ' +
    'imaging is recommended.';

dxRules.push(
    {
        id: 'plasmaNeoplasm',
        family: 'pcn',
        who: 'Plasma cell neoplasm',
        icc: null,
        // "2% were younger than 40 years" of 1027 (Kyle, Mayo Clin Proc 2003;78:21).
        prior: function (f) { return f.age !== null && f.age < 40 ? -2 : 0; },
        priorReason: 'plasma cell myeloma incidence is roughly 4-5 per 100 000 person-years; rare under 40',
        requires: [
            ['a clonal plasma cell population', function (f) { return f.plasma.clonal; }],
            ['plasma cells at or above 10% of marrow cells', dxPlasmaAtLeast10]
        ],
        supports: [
            /* +4, AND IT WAS +3. The defining count is rare in the field this rule
               competes in, and at +3 a plasma-cell-rich marrow whose ISH had not
               been done lost to ICUS on an anemia and a prior (synthetic-cohort run,
               genetics resulted: 28 points of plasma cell neoplasm cases recovered,
               no other presentation moved, including relative plasmacytosis in
               aplastic anemia).

               THREE RUNGS, BECAUSE THE PERCENTAGE IS THE EVIDENCE. Flat at +4, a marrow with
               65% plasma cells and an anemia tied with an idiopathic cytopenia. Just over 10%,
               77 of 147 marrows taken for suspected myeloma were reactive (CD138; Warnnissorn,
               Hematology 2020;25:292), so that rung stays where it was. Well above it reactive
               cases are individual reports: a systematic review found 146 patients in 87
               articles (Munoz de Toro, J Clin Pathol 2024;77:802). No series gives a rate by
               percentage, so +6 from 20% is a judgment. A clonal 60% defines myeloma by itself
               (Rajkumar, Lancet Oncol 2014;15:e538). */
            ['plasma cells 10-19% of marrow cells', 4, function (f) { return dxPlasmaBetween(f, 10, 20); }],
            ['plasma cells 20-59% of marrow cells', 6, function (f) { return dxPlasmaBetween(f, 20, 60); }],
            ['plasma cells 60% or more of marrow cells', 8, function (f) {
                return dxAtLeast(f.plasma.marrowPct, 60);
            }],
            ['light-chain restriction', 3, function (f) { return f.plasma.clonal; }],
            /* The reading short of restriction: suggestive, so it scores a
               point and moves no gate - the clonality question stays open
               (clonal is null on a predominance; see findingPlasma). */
            ['a light-chain predominance by in situ hybridization', 1, function (f) {
                return f.plasma.predominance !== null ? true : null;
            }],
            ['plasma cells increased on sections', 1, function (f) { return f.plasma.increased; }]
        ],
        /* Always, while the rule is live: nothing in this app can tell myeloma
           from a smoldering process or an amyloidosis-associated clone. */
        check: function () {
            return 'Myeloma versus smoldering myeloma needs the serum studies and clinical data ' +
                '(myeloma-defining events).';
        },
        comment: function (f) {
            const parts = ['There is ' + dxPlasmaPhrase(f) + '.'];
            parts.push('The findings are consistent with a plasma cell neoplasm.');
            parts.push(DX_PLASMA_CORRELATE);
            return parts.join(' ');
        }
    },
    {
        id: 'mgus',
        family: 'pcn',
        who: 'Monoclonal gammopathy of undetermined significance (MGUS)',
        icc: null,
        prior: 1,
        priorReason: 'MGUS is present in roughly 3% of adults over 50, far commoner than myeloma',
        requires: [
            ['a clonal plasma cell population', function (f) { return f.plasma.clonal; }],
            ['clonal plasma cells below 10% of marrow cells', function (f) {
                return dxNot(dxPlasmaAtLeast10(f));
            }]
        ],
        supports: [
            ['light-chain restriction', 2, function (f) { return f.plasma.clonal; }],
            ['a light-chain predominance by in situ hybridization', 1, function (f) {
                return f.plasma.predominance !== null ? true : null;
            }]
        ],
        check: function () {
            return 'MGUS also requires a serum M-protein below 3 g/dL and no myeloma-defining events.';
        },
        /* THE CLONE IS BELOW 10%, which is what this rule gates on — not "plasma
           cells not increased", which the old sentence said on cases that had
           just recorded them as increased. */
        comment: function (f) {
            const parts = ['There is ' + dxPlasmaPhrase(f) + '.'];
            parts.push('With clonal plasma cells below 10%, the findings are compatible with a ' +
                'monoclonal gammopathy of undetermined significance (MGUS), pending serum protein ' +
                'studies and clinical evaluation.');
            return parts.join(' ');
        }
    },
    {
        id: 'noPcn',
        family: 'pcn',
        who: 'No evidence of a plasma cell neoplasm',
        icc: null,
        /* The floor of this family's differential, ranked by its prior exactly
           as noNeoplasm is (see MarrowDxCh.js): no positive weights for
           absences — it leads when nothing else fits and yields the moment
           anything does. */
        prior: 2,
        priorReason: 'most marrows sent to rule out a plasma cell neoplasm do not show one',
        requires: [
            ['plasma cells not increased', function (f) { return dxNot(f.plasma.increased); }],
            ['no light-chain restriction', function (f) { return dxNot(f.plasma.clonal); }]
        ],
        comment: function (f) {
            const parts = [];
            if (f.plasma.clonal === false) {
                parts.push('Plasma cells are not increased and are polytypic by kappa/lambda ' +
                    'in situ hybridization.');
            } else {
                parts.push('Plasma cells are not increased.');
            }
            parts.push('There is no evidence of a plasma cell neoplasm.');
            return parts.join(' ');
        }
    }
);
