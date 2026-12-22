'use strict';
/* The engine's own two audits: problems in the weight table (a weight that names no rule or has no source, a rule with no prior),
   and entered values that no rule reads.
   node tests/audits.js [folder] */
const { load, blank } = require('./engine.js');
const e = load(process.argv[2]);

const list = (what, items) => {
    console.log(what + ' ' + items.length);
    items.forEach(x => console.log('   ' + (typeof x === 'string' ? x : JSON.stringify(x))));
};

list('problems in the weight table:', e.ctx.dxLikelihoodAudit().problems);
e.S.c = blank();
list('entered values no rule reads:', e.ctx.dxInputCoverageAudit(e.ctx.marrowFindings()).unread);
