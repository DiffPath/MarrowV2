'use strict';
/* Every abnormality and gene against every blood count pattern, dysplasia pattern and blast band. Lists the cases nothing fits, where the best
   candidate is at -5 or lower: usually an exclusion that reads another entity's lesion instead of its criteria.
   node tests/no-suggestion.js [folder] [abnormalities, comma separated] */
const { mk, asp } = require('./make-case.js');
const { load, table } = require('./show.js');
const e = load(process.argv[2]);
const nl = { wbc: 6, hgb: 14.5, hct: 43, mcv: 90, plt: 250, anc: 3.6, mono: 5 };
const CB = { normal: nl, anemia: { ...nl, hgb: 9, hct: 27, mcv: 100 }, 'plt only': { ...nl, plt: 90 }, 'anc only': { ...nl, wbc: 2.8, anc: 1 }, pan: { ...nl, wbc: 2.5, hgb: 8.5, hct: 25, plt: 60, anc: 0.9 }, thrombocytosis: { ...nl, plt: 700 }, neutrophilia: { ...nl, wbc: 30, anc: 25, mono: 3 }, monocytosis: { ...nl, wbc: 9, mono: 20 }, erythrocytosis: { ...nl, hgb: 19, hct: 57 } };
const DY = { bland: { eryth: 'none', gran: 'none', meg: 'none' }, untouched: {}, eryth: { eryth: ['nuclearBudding'], gran: 'none', meg: 'none' }, multi: { eryth: ['nuclearBudding'], gran: ['hypogranularForms'], meg: ['micromegakaryocytes'] } };
const AB = (process.argv[3] || 'del5q,minus7,trisomy8,del20q,del11q,del12p,minus13,del17p,i17q,idicX,complex,mecom,runx1Runx1t1,cbfbMyh11,pmlRara,dekNup214,kmt2a,nup98,rbm15Mrtfa').split(',');
const GE = ['NPM1:35:p.W288fs', 'CEBPA:40:p.H24fs', 'CEBPA:45:p.K313dup', 'TP53:20:p.R175H', 'TP53:60:p.R175H', 'SF3B1:30:p.K700E', 'SF3B1:3:p.K700E', 'JAK2:30:p.V617F', 'JAK2:1:p.V617F', 'CALR:35:p.L367fs', 'MPL:20:p.W515L', 'TET2:20:p.R1516*', 'TET2:1:p.R1516*', 'DNMT3A:10:p.R882H', 'SRSF2:35:p.P95H', 'ASXL1:25:p.G646fs', 'RUNX1:30:p.R201*', 'FLT3:30:ITD', 'IDH1:30:p.R132C', 'CSF3R:40:p.T618I', 'SETBP1:40:p.D868N', 'PIGA:10:p.R1*', 'UBA1:60:p.M41T', 'KIT:12:p.D816V', 'BRCA2:50:p.K3326*'];
const G = [...AB.map(a => ['kt ' + a, { karyo: [a], ngs: 'negative' }]), ...GE.map(g => ['ngs ' + g, { karyo: 'normal', ngs: [g] }]), ['TP53 x2', { karyo: 'normal', ngs: ['TP53:30:p.R175H', 'TP53:25:p.R248Q'] }], ['TP53+17p', { karyo: ['del17p'], ngs: ['TP53:60:p.R175H'] }], ['5q+7', { karyo: ['del5q', 'minus7'], ngs: 'negative' }], ['5q+TET2', { karyo: ['del5q'], ngs: ['TET2:20:p.R1516*'] }], ['5q+TP53', { karyo: ['del5q'], ngs: ['TP53:20:p.R175H'] }], ['SF3B1+5q', { karyo: ['del5q'], ngs: ['SF3B1:30:p.K700E'] }], ['SF3B1+-7', { karyo: ['minus7'], ngs: ['SF3B1:30:p.K700E'] }], ['BCR neg', { karyo: 'normal', ngs: 'negative', bcr: false }], ['BCR pos', { karyo: 'normal', ngs: 'negative', bcr: true }]];
const dead = {};
let n = 0;

for (const [g, go] of G)
    for (const c in CB)
        for (const d in DY)
            for (const b of [1, 7, 13, 30]) {
                n++;
                const r = table(e, mk({ age: 68, sex: 'male', cbc: CB[c], asp: asp({ blast: b }), ...DY[d], cell: 50, megCount: 'adequate', mf: '0', ...go }), 3);
                const my = r.live.filter(z => (z.rule.axis || 'myeloid') === 'myeloid' && z.rule.family !== 'pcn');
                const top = my[0], sc = top ? top.score : -99;
                if (sc <= -5)
                    (dead[g] = dead[g] || []).push(`${c}/${d}/${b}=${top ? top.rule.id + top.score : 'NONE'}`);
            }
let k = 0;

for (const g in dead) {
    k += dead[g].length;
    console.log(g.padEnd(18) + dead[g].length + '  ' + dead[g].slice(0, 14).join('  '));
}

console.log('cases ' + n + '  with no suggestion ' + k);
