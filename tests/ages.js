'use strict';
/* Takes every presentation that is right and changes only the age. Does the accepted diagnosis stay first?
   node tests/ages.js [folder] */
const { mk } = require('./make-case.js');
const { load, table } = require('./show.js');
const { C, stage } = require('./presentations.js');
const e = load(process.argv[2]);
let n = 0, bad = 0;
const out = {};

for (const [name, tpl, o, lead] of C)
    for (const i of [2, 3, 4]) {
        const full = stage(o, i);
        const want = lead[i - 1] || lead[lead.length - 1];
        const w = Array.isArray(want) ? want : String(want).split('/');
        const run = age => table(e, mk(Object.assign({}, full, { template: 'general', age })), 4);
        const r0 = run(full.age);
        if (!r0.live[0] || !w.includes(r0.live[0].rule.id))
            continue;
        for (const age of [20, 35, 50, 65, 75, 88]) {
            n++;
            const r = run(age);
            if (!r.live[0] || !w.includes(r.live[0].rule.id)) {
                bad++;
                (out[age] = out[age] || []).push(`s${i} ${name} (cell ${full.cell === undefined ? '-' : full.cell}, was ${full.age}): want ${w.join('/')}  got ${r.text}`);
            }
        }
    }
console.log('variants ' + n + ', leader no longer accepted ' + bad);

for (const k of Object.keys(out)) {
    console.log('## age ' + k + ' (' + out[k].length + ')');
    out[k].forEach(x => console.log('   ' + x.slice(0, 210)));
}
