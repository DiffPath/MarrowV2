'use strict';
/* Takes every presentation that is right and enters it another way: no sex, cellularity as a range, cellularity as a chip.
   Does the accepted diagnosis stay first?
   node tests/entry-variants.js [folder] */
const { mk } = require('./make-case.js');
const { load, table } = require('./show.js');
const { C, stage } = require('./presentations.js');
const e = load(process.argv[2]);

const V = { 'sex missing': f => {
        const g = { ...f };
        delete g.sex;
        return g;
    }, 'cell range': f => {
        if (f.cell === undefined || typeof f.cell !== 'number')
            return null;
        const g = { ...f };
        delete g.cell;
        const lo = Math.max(1, f.cell - 5), hi = f.cell + (f.cell < 20 ? 4 : 5);
        g.cellRange = [lo, hi];
        return g;
    },
    'cell chip': f => {
        if (typeof f.cell !== 'number')
            return null;
        const g = { ...f };
        const x = 100 - f.age - f.cell;
        g.cell = x >= 30 ? 'marked hypo' : x >= 10 ? 'hypo' : x > -10 ? 'normo' : 'hyper';
        return g;
    } };

for (const v in V) {
    let n = 0;
    const out = [];
    for (const [name, tpl, o, lead] of C)
        for (const i of [1, 2, 3, 4]) {
            const full = stage(o, i);
            const want = lead[i - 1] || lead[lead.length - 1];
            const w = Array.isArray(want) ? want : String(want).split('/');
            const T = g => table(e, mk(Object.assign({}, g, { template: 'general' })), 4);
            const r0 = T(full);
            if (!r0.live[0] || !w.includes(r0.live[0].rule.id))
                continue;
            const g = V[v](full);
            if (!g)
                continue;
            n++;
            const r = T(g);
            if (!r.live[0] || !w.includes(r.live[0].rule.id))
                out.push(`   s${i} ${name} (age ${full.age}, cell ${full.cell}): want ${w.join('/')}  got ${r.text}`);
        }
    console.log(`## ${v}: ${n} variants, ${out.length} change`);
    out.forEach(x => console.log(x.slice(0, 220)));
}
