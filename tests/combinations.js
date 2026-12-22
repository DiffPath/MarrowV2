'use strict';
/* 768 combinations of blood counts, dysplasia, blasts, fibrosis, monocytes, platelets and genetics (pending or negative) at age 68.
   No lesion is ever entered, so an entity defined by one should not come first, nor should one whose own finding is absent.
   node tests/combinations.js [folder] */
const { mk, asp } = require('./make-case.js');
const { load, table } = require('./show.js');

// defined by a lesion or a finding these cases never have
const RARE = ['amlDek', 'amlMecom', 'amlRbm15', 'amlNup98', 'amlRunx1t1', 'amlCbfb', 'amlApl', 'amlKmt2a', 'amlTp53', 'amlCebpa', 'amlNpm1', 'cnl', 'mpnU', 'mds5q', 'mdsTp53'];
const cy = { none: { wbc: 6, hgb: 14.5, mcv: 92, plt: 230, anc: 3.8 }, anemia: { wbc: 6, hgb: 9.5, mcv: 95, plt: 230, anc: 3.8 }, pan: { wbc: 2.8, hgb: 8.5, mcv: 98, plt: 60, anc: 1 } };
const dy = { bland: { eryth: 'none', gran: 'none', meg: 'none' }, untouched: {}, eryth: { eryth: ['nuclearBudding'], gran: 'none', meg: 'none' }, multi: { eryth: ['nuclearBudding'], gran: ['hypogranularForms'], meg: ['micromegakaryocytes'] } };

function* grid() {
    for (const c in cy)
        for (const d in dy)
            for (const b of [2, 7, 13, 30])
                for (const mf of ['0', '3'])
                    for (const mo of ['nl', 'mono'])
                        for (const pl of ['base', '620'])
                            for (const g of ['pending', 'negative']) {
                                const x = Object.assign({}, cy[c], { mono: mo === 'mono' ? 20 : 6 });
                                if (mo === 'mono')
                                    x.wbc = Math.max(x.wbc, 7);
                                if (pl === '620')
                                    x.plt = 620;
                                const make = () => mk({ age: 68, sex: 'male', cbc: x, asp: asp({ blast: b }), ...dy[d], cell: 60, megCount: 'adequate', mf, karyo: g === 'pending' ? 'pending' : 'normal', ngs: g });
                                yield { group: `cyt:${c} dys:${d} bl:${b}`, key: `cyt:${c} dys:${d} bl:${b} mf:${mf} ${mo} plt:${pl} ${g}`, make };
                            }
}

const myeloid = r => r.live.filter(z => (z.rule.axis || 'myeloid') === 'myeloid');

function run(dir) {
    const e = load(dir);
    let n = 0;
    const dead = {}, rare = {}, lead = {};
    const add = (o, k, v) => { (o[k] = o[k] || []).push(v); };
    for (const { group, key, make } of grid()) {
        const r = table(e, make(), 3), my = myeloid(r);
        n++;
        if (!my.length)
            add(dead, group, key);
        else {
            add(lead, my[0].rule.id, key);
            if (RARE.includes(my[0].rule.id))
                add(rare, my[0].rule.id + ' <- ' + group, r.text);
        }
    }
    // first with its own finding absent; written from the criteria, not from the weights
    const imp = {};
    for (const id in lead)
        for (const key of lead[id]) {
            const has = s => key.includes(s);
            let why = null;
            if (id === 'prePmf' && !has('plt:620'))
                why = 'prePmf with no thrombocytosis, atypia or driver';
            if (id === 'pmf' && !has('mf:3'))
                why = 'pmf without fibrosis';
            if (id === 'cmml' && (has('dys:bland') || has('dys:untouched')) && has('cyt:none') && has(' negative') && has(' bl:2 '))
                why = 'cmml: bland, normal counts, genetics negative';
            if (/^mdsLB|^mdsH|^mdsSf3b1/.test(id) && has('dys:bland'))
                why = id + ' with a marrow called unremarkable';
            if (/^(ccus|chip)$/.test(id) && has(' negative'))
                why = id + ' with genetics negative';
            if (/^(noNeoplasm|icus|ccus|chip)$/.test(id) && !has('bl:2 '))
                why = id + ' with increased blasts';
            if (id !== 'aml' && !/^aml/.test(id) && has('bl:30'))
                why = id + ' at 30% blasts';
            if (why)
                (imp[why] = imp[why] || []).push(key);
        }
    const I = Object.values(imp).reduce((a, b) => a + b.length, 0);
    console.log('implausible leaders ' + I);
    for (const k in imp)
        console.log('  ', k, 'x' + imp[k].length, '|', imp[k][0]);
    const D = Object.values(dead).reduce((a, b) => a + b.length, 0), R = Object.values(rare).reduce((a, b) => a + b.length, 0);
    console.log(`GRID ${n} combinations: no candidate ${D}, led by an entity whose lesion was never shown ${R}`);
    console.log(' dead ends:');
    for (const k in dead)
        console.log('  ', k, 'x' + dead[k].length);
    console.log(' unearned leaders:');
    for (const k in rare)
        console.log('  ', k, 'x' + rare[k].length, '|', rare[k][0]);
    console.log(' leaders:', Object.entries(lead).map(([k, v]) => k + ' ' + v.length).join(', '));
}

module.exports = { grid, myeloid };

if (require.main === module)
    run(process.argv[2]);
