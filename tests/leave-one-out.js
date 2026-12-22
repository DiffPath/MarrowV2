'use strict';
/* Takes every presentation that is right on the core or the genetics stage and leaves one input blank. Does the accepted diagnosis stay first?
   Most that lose it lost the input that decides the case.
   node tests/leave-one-out.js [folder] */
const { mk } = require('./make-case.js');
const { load, table } = require('./show.js');
const { C, stage } = require('./presentations.js');
const e = load(process.argv[2]);

const okTop = (r, want) => {
    const top = r.live[0];
    return top && want.includes(top.rule.id);
};

let n = 0, bad = 0;
const out = {};

for (const [name, tpl, o, lead] of C)
    for (const i of [3, 4]) {
        const full = stage(o, i);
        const want = lead[i - 1] || lead[lead.length - 1];
        const w = Array.isArray(want) ? want : String(want).split('/');
        const r0 = table(e, mk(Object.assign({}, full, { template: 'general' })), 5);
        if (!okTop(r0, w))
            continue;
        for (const k of Object.keys(full)) {
            if (['template', 'sex'].includes(k))
                continue;
            const v = Object.assign({}, full);
            delete v[k];
            n++;
            const r = table(e, mk(Object.assign(v, { template: 'general' })), 4);
            if (!okTop(r, w)) {
                bad++;
                const key = k;
                (out[key] = out[key] || []).push(`s${i} ${name}: want ${w.join('/')}  got ${r.text}`);
            }
        }
        // single CBC parameters
        if (full.cbc)
            for (const k of Object.keys(full.cbc)) {
                const v = Object.assign({}, full, { cbc: Object.assign({}, full.cbc) });
                delete v.cbc[k];
                n++;
                const r = table(e, mk(Object.assign(v, { template: 'general' })), 4);
                if (!okTop(r, w)) {
                    bad++;
                    const key = 'cbc.' + k;
                    (out[key] = out[key] || []).push(`s${i} ${name}: want ${w.join('/')}  got ${r.text}`);
                }
            }
    }
console.log('variants ' + n + ', leader no longer accepted ' + bad);

for (const k of Object.keys(out)) {
    console.log('## without ' + k + ' (' + out[k].length + ')');
    out[k].forEach(x => console.log('   ' + x));
}
