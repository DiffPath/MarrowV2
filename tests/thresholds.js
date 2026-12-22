'use strict';
/* Moves one value at a time and prints which diagnosis is first over which range, with the runner-up and the margin where each range starts.
   This is the table to read after changing a weight.
   node tests/thresholds.js [folder] */
const { mk, asp } = require('./make-case.js');
const { load, table } = require('./show.js');
const e = load(process.argv[2]);
const none = { eryth: 'none', gran: 'none', meg: 'none' }, MLD = { eryth: ['nuclearBudding'], gran: ['hypogranularForms'], meg: ['micromegakaryocytes'] };
const P = { karyo: 'pending', ngs: 'pending' }, N = { karyo: 'normal', ngs: 'negative' };
const cyt = { wbc: 3, hgb: 9, mcv: 98, plt: 80, anc: 1.2, mono: 5 }, nl = { wbc: 7, hgb: 14.5, mcv: 90, plt: 250, anc: 4.5, mono: 6 };

const R = (a, b, s) => {
    const o = [];
    for (let x = a; x <= b + 1e-9; x += s)
        o.push(Math.round(x * 100) / 100);
    return o;
};

function sweep(name, vals, f) {
    const seg = [];
    let prev = null;
    for (const v of vals) {
        const r = table(e, mk(f(v)), 4);
        const my = r.live.filter(z => (z.rule.axis || 'myeloid') === 'myeloid');
        const l = my[0] ? my[0].rule.id : 'NONE';
        const g = my[1] ? my[1].rule.id + ' -' + Math.round((my[0].score - my[1].score) * 10) / 10 : '';
        if (l !== prev) {
            seg.push({ l, a: v, b: v, g });
            prev = l;
        }
        else
            seg[seg.length - 1].b = v;
    }
    console.log(name.padEnd(58) + seg.map(s => `${s.a}${s.b !== s.a ? '-' + s.b : ''} ${s.l} (${s.g})`).join(' | '));
}

const base = { age: 70, sex: 'male', asp: asp(), ...none, cell: 40, megCount: 'adequate', mf: '0' };
sweep('marrow blast %, cytopenia + dysplasia', R(0, 40, 1), v => ({ age: 70, sex: 'male', cbc: cyt, asp: asp({ blast: v }), ...MLD, cell: 65, megCount: 'adequate', mf: '0', ...P }));
sweep('marrow blast %, cytopenia, no dysplasia', R(0, 40, 1), v => ({ age: 70, sex: 'male', cbc: cyt, asp: asp({ blast: v }), ...none, cell: 65, megCount: 'adequate', mf: '0', ...P }));
sweep('marrow blast %, normal counts, no dysplasia', R(0, 40, 1), v => ({ age: 50, sex: 'male', cbc: nl, asp: asp({ blast: v }), ...none, cell: 50, megCount: 'adequate', mf: '0', ...P }));
sweep('ring sideroblast %, anemia + erythroid dysplasia', R(1, 40, 1), v => ({ age: 72, sex: 'male', cbc: { ...nl, hgb: 9 }, asp: asp(), eryth: ['nuclearBudding'], gran: 'none', meg: 'none', rs: v, cell: 60, megCount: 'adequate', mf: '0', ...P }));
sweep('ring sideroblast %, anemia, bland', R(1, 40, 1), v => ({ age: 72, sex: 'male', cbc: { ...nl, hgb: 9 }, asp: asp(), ...none, rs: v, cell: 60, megCount: 'adequate', mf: '0', ...P }));
sweep('monocyte %, WBC 9, counts normal, bland', R(4, 40, 1), v => ({ age: 60, sex: 'male', cbc: { ...nl, wbc: 9, mono: v }, asp: asp(), ...none, cell: 50, megCount: 'adequate', mf: '0', ...P }));
sweep('monocyte %, WBC 9, anemia + dysgranulopoiesis', R(4, 40, 1), v => ({ age: 72, sex: 'male', cbc: { ...nl, wbc: 9, hgb: 9.8, mono: v }, asp: asp(), eryth: 'none', gran: ['hypogranularForms'], meg: 'none', cell: 70, megCount: 'adequate', mf: '0', ...P }));
sweep('platelets, bland megakaryocytes', R(150, 1500, 50), v => ({ age: 50, sex: 'female', cbc: { ...nl, hgb: 13, plt: v }, asp: asp(), ...none, coreMeg: 'none', cell: 50, megCount: 'adequate', mf: '0', ...P }));
sweep('platelets, ET megakaryocytes', R(150, 1500, 50), v => ({ age: 50, sex: 'female', cbc: { ...nl, hgb: 13, plt: v }, asp: asp(), ...none, coreMeg: ['megStaghorn'], cell: 50, megCount: 'increased', mf: '0', ...P }));
sweep('hemoglobin, CBC only', R(7, 21, 0.5), v => ({ age: 60, sex: 'male', cbc: { ...nl, hgb: v }, ...P }));
sweep('hemoglobin, bland normocellular marrow', R(7, 21, 0.5), v => ({ age: 60, sex: 'male', cbc: { ...nl, hgb: v }, asp: asp(), ...none, cell: 45, megCount: 'adequate', mf: '0', ...P }));
sweep('WBC, neutrophilia, no immature count', [5, 8, 11, 13, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200], v => ({ age: 55, sex: 'male', cbc: { ...nl, wbc: v, anc: v * 0.8, mono: 3 }, ...P }));
sweep('age, bland marrow with anemia, unsequenced', R(5, 90, 5), v => ({ age: v, sex: 'male', cbc: { ...nl, hgb: 10 }, asp: asp(), ...none, cell: Math.max(20, 100 - v), megCount: 'adequate', mf: '0', ...P }));
sweep('cellularity, pancytopenia, dysplastic, age 58', R(5, 95, 5), v => ({ age: 58, sex: 'male', cbc: cyt, asp: asp(), ...MLD, cell: v, megCount: 'adequate', mf: '0', ...P }));
sweep('cellularity, pancytopenia, bland, age 30', R(5, 95, 5), v => ({ age: 30, sex: 'male', cbc: { ...cyt, anc: 0.4, plt: 15, hgb: 7 }, asp: asp(), ...none, cell: v, megCount: 'adequate', mf: '0', ...N }));
sweep('plasma cell %, kappa restricted', R(1, 60, 1), v => ({ age: 66, sex: 'male', cbc: nl, asp: asp({ plasma: v }), ...none, cell: 50, megCount: 'adequate', stains: { coreIhc: { kappaLambdaISH: { result: 'Kappa restriction' } } }, ...P }));
sweep('promyelocyte %, pancytopenia', R(2, 90, 4), v => ({ age: 35, sex: 'female', cbc: { ...cyt, plt: 20, wbc: 1.5, anc: 0.4 }, asp: asp({ blast: 2, promyelo: v, myelo: v > 40 ? 2 : 10, meta: v > 40 ? 1 : 8, nrbc: v > 40 ? 6 : 20, lymph: v > 40 ? 5 : 12 }), ...none, cell: 80, megCount: 'adequate', mf: '0', ...P }));
sweep('TET2 VAF, anemia, bland', [0.5, 1, 1.9, 2, 5, 10, 20, 40], v => ({ age: 70, sex: 'male', cbc: { ...nl, hgb: 10 }, asp: asp(), ...none, cell: 40, megCount: 'adequate', mf: '0', karyo: 'normal', ngs: ['TET2:' + v + ':'] }));
sweep('MCV, anemia, CBC only', R(70, 125, 5), v => ({ age: 70, sex: 'male', cbc: { ...nl, hgb: 9.5, mcv: v }, ...P }));
sweep('MCV, anemia, bland marrow, pending', R(70, 125, 5), v => ({ ...base, cbc: { ...nl, hgb: 9.5, mcv: v }, ...P }));
sweep('number of cytopenias, CBC only', [0, 1, 2, 3], v => ({ age: 70, sex: 'male', cbc: { ...nl, hgb: v > 0 ? 9 : 14.5, plt: v > 1 ? 70 : 250, anc: v > 2 ? 0.9 : 4.5, wbc: v > 2 ? 2.5 : 7 }, ...P }));
sweep('number of cytopenias, bland marrow, pending', [0, 1, 2, 3], v => ({ ...base, cbc: { ...nl, hgb: v > 0 ? 9 : 14.5, plt: v > 1 ? 70 : 250, anc: v > 2 ? 0.9 : 4.5, wbc: v > 2 ? 2.5 : 7 }, ...P }));
sweep('dysplastic lineages 0-3, pancytopenia, pending', [0, 1, 2, 3], v => ({ ...base, cbc: cyt, eryth: v > 0 ? ['nuclearBudding'] : 'none', gran: v > 1 ? ['hypogranularForms'] : 'none', meg: v > 2 ? ['micromegakaryocytes'] : 'none', ...P }));
sweep('dysplastic lineages 0-3, normal counts, pending', [0, 1, 2, 3], v => ({ ...base, cbc: nl, eryth: v > 0 ? ['nuclearBudding'] : 'none', gran: v > 1 ? ['hypogranularForms'] : 'none', meg: v > 2 ? ['micromegakaryocytes'] : 'none', ...P }));
sweep('erythroid dysplasia %, anemia, pending', [2, 5, 8, 10, 15, 20, 30, 50], v => ({ ...base, cbc: { ...nl, hgb: 9 }, eryth: ['nuclearBudding'], erythPct: v, ...P }));
sweep('TP53 VAF, dysplastic cytopenia, blasts 3', [1, 5, 9, 10, 20, 40, 49, 50, 60, 80], v => ({ ...base, cbc: cyt, ...MLD, asp: asp({ blast: 3 }), karyo: 'normal', ngs: ['TP53:' + v + ':'] }));
sweep('blast %, TP53 60 + complex', R(0, 40, 1), v => ({ ...base, cbc: cyt, ...MLD, asp: asp({ blast: v }), karyo: ['complex', 'del17p'], ngs: ['TP53:60:'] }));
sweep('blast %, NPM1', R(0, 40, 1), v => ({ ...base, cbc: cyt, asp: asp({ blast: v }), karyo: 'normal', ngs: ['NPM1:40:'] }));
sweep('blast %, RUNX1::RUNX1T1', R(0, 40, 1), v => ({ ...base, age: 35, cbc: cyt, asp: asp({ blast: v }), karyo: ['runx1Runx1t1'], ngs: 'negative' }));
sweep('blast %, SRSF2+ASXL1, dysplastic', R(0, 40, 1), v => ({ ...base, cbc: cyt, ...MLD, asp: asp({ blast: v }), karyo: 'normal', ngs: ['SRSF2:40:', 'ASXL1:30:'] }));
sweep('blast %, PMF with JAK2, MF-2', R(0, 40, 1), v => ({ ...base, cbc: { wbc: 14, hgb: 9.5, mcv: 90, plt: 300, anc: 9, mono: 5 }, cell: 80, asp: asp({ blast: v }), coreMeg: ['megDenseClusters', 'megHyperchromatic'], megCount: 'increased', mf: '2', karyo: 'normal', ngs: ['JAK2:40:p.V617F'], bcr: false }));
sweep('blast %, CMML', R(0, 40, 1), v => ({ ...base, cbc: { wbc: 12, hgb: 10, mcv: 98, plt: 110, anc: 6, mono: 25 }, gran: ['hypogranularForms'], cell: 80, asp: asp({ blast: v, mono: 12 }), karyo: 'normal', ngs: ['TET2:45:', 'SRSF2:45:'], bcr: false }));
sweep('monocyte %, WBC 9, TET2+SRSF2, bland, Hgb 12', R(4, 40, 1), v => ({ ...base, cbc: { ...nl, wbc: 9, hgb: 12, mono: v }, karyo: 'normal', ngs: ['TET2:45:', 'SRSF2:45:'] }));
sweep('monocyte %, WBC 9, negative genetics, bland', R(4, 60, 2), v => ({ ...base, cbc: { ...nl, wbc: 9, mono: v }, ...N }));
sweep('monocyte %, WBC 9, CBC only', R(4, 60, 2), v => ({ age: 70, sex: 'male', cbc: { ...nl, wbc: 9, mono: v }, ...P }));
sweep('monocyte %, WBC 9, Hgb 10, CBC only', R(4, 60, 2), v => ({ age: 70, sex: 'male', cbc: { ...nl, wbc: 9, hgb: 10, mono: v }, ...P }));
sweep('basophil %, WBC 20, CBC only', [0, 1, 2, 3, 5, 8, 12, 20], v => ({ age: 50, sex: 'male', cbc: { ...nl, wbc: 20, anc: 15, mono: 3, baso: v }, ...P }));
sweep('immature granulocyte %, WBC 30, CBC only', [0, 1, 3, 5, 8, 10, 15, 20, 30], v => ({ age: 50, sex: 'male', cbc: { ...nl, wbc: 30, anc: 24, mono: 3, ig: v }, ...P }));
sweep('WBC, IG 15%', [8, 11, 13, 15, 20, 25, 30, 50, 100], v => ({ age: 50, sex: 'male', cbc: { ...nl, wbc: v, anc: v * 0.75, mono: 3, ig: 15 }, ...P }));
sweep('WBC, no differential, Hgb 9 Plt 60', [1, 3, 7, 11, 15, 25, 50, 75, 100, 200], v => ({ age: 60, sex: 'male', cbc: { wbc: v, hgb: 9, mcv: 92, plt: 60 }, ...P }));
sweep('WBC, no differential, Hgb 13.5 Plt 350', [1, 3, 7, 11, 15, 25, 50, 75, 100, 200], v => ({ age: 60, sex: 'male', cbc: { wbc: v, hgb: 13.5, mcv: 92, plt: 350 }, ...P }));
sweep('hemoglobin female, JAK2 V617F', R(11, 20, 0.5), v => ({ age: 60, sex: 'female', cbc: { ...nl, hgb: v }, karyo: 'pending', ngs: ['JAK2:30:p.V617F'] }));
sweep('hemoglobin male, JAK2 V617F, panmyelosis', R(12, 20, 0.5), v => ({ age: 60, sex: 'male', cbc: { ...nl, hgb: v, wbc: 11, plt: 420 }, asp: asp(), ...none, cell: 80, megCount: 'increased', mf: '0', karyo: 'normal', ngs: ['JAK2:30:p.V617F'] }));
sweep('hemoglobin male, JAK2 negative, normal marrow', R(12, 21, 0.5), v => ({ age: 60, sex: 'male', cbc: { ...nl, hgb: v }, asp: asp(), ...none, cell: 45, megCount: 'adequate', mf: '0', ...N }));
sweep('platelets, CBC only', R(150, 1500, 75), v => ({ age: 60, sex: 'female', cbc: { ...nl, hgb: 13, plt: v }, ...P }));
sweep('platelets, CALR, CBC only', R(150, 1500, 75), v => ({ age: 60, sex: 'female', cbc: { ...nl, hgb: 13, plt: v }, karyo: 'pending', ngs: ['CALR:35:'] }));
sweep('cellularity, plt 800, ET megakaryocytes, JAK2', R(20, 100, 10), v => ({ age: 60, sex: 'female', cbc: { ...nl, hgb: 13, plt: 800 }, asp: asp(), ...none, coreMeg: ['megStaghorn'], cell: v, megCount: 'increased', mf: '0', karyo: 'normal', ngs: ['JAK2:20:p.V617F'] }));
sweep('cellularity, plt 800, PMF megakaryocytes, JAK2', R(20, 100, 10), v => ({ age: 60, sex: 'female', cbc: { ...nl, hgb: 13, plt: 800 }, asp: asp(), ...none, coreMeg: ['megDenseClusters', 'megHyperchromatic'], cell: v, megCount: 'increased', mf: '0', karyo: 'normal', ngs: ['JAK2:20:p.V617F'] }));
sweep('fibrosis grade, plt 800, ET megakaryocytes, CALR', ['0', '1', '2', '3'], v => ({ age: 60, sex: 'female', cbc: { ...nl, hgb: 13, plt: 800 }, asp: asp(), ...none, coreMeg: ['megStaghorn'], cell: 45, megCount: 'increased', mf: v, karyo: 'normal', ngs: ['CALR:35:'] }));
sweep('fibrosis grade, plt 500, PMF megakaryocytes, CALR', ['0', '1', '2', '3'], v => ({ age: 60, sex: 'female', cbc: { ...nl, wbc: 13, hgb: 11, plt: 500 }, asp: asp(), ...none, coreMeg: ['megDenseClusters', 'megHyperchromatic'], cell: 75, megCount: 'increased', mf: v, karyo: 'normal', ngs: ['CALR:35:'] }));
sweep('fibrosis grade, pancytopenia, dysplastic, pending', ['0', '1', '2', '3'], v => ({ ...base, cbc: cyt, ...MLD, mf: v, ...P }));
sweep('erythroid %, anemia only, bland', [0, 0.5, 1, 2, 4, 6, 10, 15, 25, 40, 55], v => ({ ...base, age: 60, cbc: { ...nl, hgb: 7 }, asp: asp({ nrbc: v }), ...N }));
sweep('DNMT3A VAF, normal counts, bland', [0.5, 1, 2, 5, 10, 20, 40], v => ({ ...base, cbc: nl, karyo: 'normal', ngs: ['DNMT3A:' + v + ':'] }));
sweep('hemoglobin, TET2 10%, bland', R(8, 16, 0.5), v => ({ ...base, cbc: { ...nl, hgb: v }, karyo: 'normal', ngs: ['TET2:10:'] }));
sweep('ring sideroblast %, SF3B1, anemia, erythroid dysplasia', [0, 1, 4, 5, 10, 14, 15, 30], v => ({ ...base, cbc: { ...nl, hgb: 9 }, eryth: ['nuclearBudding'], rs: v || 'absent', karyo: 'normal', ngs: ['SF3B1:30:p.K700E'] }));
sweep('platelets, SF3B1 + RS 40, anemia', R(100, 900, 50), v => ({ ...base, cbc: { ...nl, hgb: 9, plt: v }, eryth: ['nuclearBudding'], rs: 40, karyo: 'normal', ngs: ['SF3B1:30:p.K700E'] }));
sweep('platelets, del(5q), anemia, hypolobated megakaryocytes', R(50, 700, 50), v => ({ ...base, sex: 'female', cbc: { ...nl, hgb: 9, plt: v }, eryth: 'none', gran: 'none', meg: ['hypolobatedForms'], karyo: ['del5q'], ngs: 'negative' }));
sweep('age, blasts 30% + pancytopenia, pending', [2, 5, 10, 18, 25, 40, 60, 80], v => ({ age: v, sex: 'male', cbc: cyt, asp: asp({ blast: 30 }), ...none, cell: 80, ...P }));
sweep('age, blasts 7%, dysplastic, pancytopenia, pending', [2, 10, 17, 18, 30, 40, 50, 70, 85], v => ({ ...base, age: v, cbc: cyt, ...MLD, asp: asp({ blast: 7 }), cell: 70, ...P }));
sweep('blood blast %, marrow 3% counted, dysplastic', [0, 1, 2, 4, 5, 10, 19, 20, 40], v => ({ ...base, cbc: cyt, ...MLD, asp: asp({ blast: 3 }), pb: { neut: 60 - v, lymph: 35, mono: 5, blast: v }, ...P }));
sweep('plasma cell %, no light chain study, anemia', [1, 3, 5, 9, 10, 20, 40, 60], v => ({ ...base, cbc: { ...nl, hgb: 9.5 }, asp: asp({ plasma: v }), ...P }));
sweep('WBC, CSF3R T618I, neutrophilia, BCR::ABL1 neg', [8, 11, 13, 20, 25, 40, 60], v => ({ ...base, cbc: { ...nl, wbc: v, anc: v * 0.88, neut: 88, mono: 2, ig: 3 }, cell: 90, karyo: 'normal', ngs: ['CSF3R:45:p.T618I'], bcr: false }));
sweep('WBC, all drivers negative, neutrophilia', [8, 11, 13, 20, 25, 40, 60, 100], v => ({ ...base, cbc: { ...nl, wbc: v, anc: v * 0.88, neut: 88, mono: 2, ig: 3 }, cell: 90, ...N, bcr: false }));
