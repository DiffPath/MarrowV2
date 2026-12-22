'use strict';
/* Looks for a plural subject with a singular verb ("precursors is") in every comment a few thousand mixed cases can draw.
   node tests/grammar.js [folder] */
const { load } = require('./engine.js');
const e = load(process.argv[2]);
const seen = {};
const { mk, asp } = require('./make-case.js');
let s = 9;

const rnd = () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const pick = a => a[Math.floor(rnd() * a.length)];

for (let i = 0; i < 2500; i++) {
    const o = { age: pick([22, 45, 66, 80]), sex: pick(['male', 'female']), template: 'general', cbc: { wbc: pick([1.2, 6, 14]), hgb: pick([7, 10, 14.5]), mcv: pick([80, 92, 106]), plt: pick([12, 90, 250, 700]), anc: pick([0.1, 1.2, 4]), mono: 6 }, asp: asp({ nrbc: pick([1, 6, 14, 22]), blast: pick([1, 7]) }), eryth: pick(['none', undefined, ['nuclearBudding']]), gran: pick(['none', undefined, ['hypogranularForms']]), megCount: pick(['adequate', 'decreased:markedly', undefined]), granCount: pick([undefined, 'decreased:markedly']), cell: pick([10, 40, 80, undefined]), coreMeg: pick(['none', undefined]), karyo: pick(['normal', 'pending', ['del5q'], ['minus7', 'del5q']]), ngs: pick(['negative', 'pending']) };
    let x;
    try {
        x = e.run(mk(o));
    }
    catch (err) {
        continue;
    }
    for (const r of x.ranked) {
        if (['excluded', 'unassessed'].includes(r.bucket))
            continue;
        for (const m of ['final', 'addendum']) {
            const t = String(e.ctx.dxComment(r, x.f, m) || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
            for (const q of t.match(/[^.]*\b(precursors|megakaryocytes|blasts|lines|mutations|cells|studies|sideroblasts|abnormalities) (is|was|has) [^.]*\./gi) || []) {
                if (/\b(proportion|number|percentage|population|share|one|none|each|increase|dysplasia|maturation) of [^.]*(precursors|megakaryocytes|blasts|cells) (is|was|has)/i.test(q))
                    continue;
                seen[r.rule.id + ': ' + q.trim().slice(0, 150)] = 1;
            }
        }
    }
}

console.log(Object.keys(seen).length + ' suspicious');
Object.keys(seen).slice(0, 12).forEach(k => console.log('  ' + k));
