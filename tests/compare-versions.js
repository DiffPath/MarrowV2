'use strict';
/* Which of the 768 combinations changed their first suggestion between two versions of the app.
   node tests/compare-versions.js <older folder> <newer folder> [examples per change] */
const { load, table } = require('./show.js');
const { grid, myeloid } = require('./combinations.js');

if (process.argv.length < 4) {
    console.log('node tests/compare-versions.js <older folder> <newer folder> [examples per change]');
    process.exit(2);
}

const A = load(process.argv[2]), B = load(process.argv[3]), examples = +(process.argv[4] || 3);
const changes = {};
let n = 0;
const top = (E, c) => myeloid(table(E, c, 6)).slice(0, 3).map(z => z.rule.id + ' ' + z.score + z.bucket[0]).join(', ');

for (const { key, make } of grid()) {
    const a = top(A, make()), z = top(B, make());
    if (a.split(' ')[0] !== z.split(' ')[0]) {
        n++;
        const k = a.split(' ')[0] + ' -> ' + z.split(' ')[0];
        (changes[k] = changes[k] || []).push(`${key} | ${a} => ${z}`);
    }
}

console.log('changed leaders ' + n);

for (const k in changes) {
    console.log('== ' + k + ' x' + changes[k].length);
    changes[k].slice(0, examples).forEach(s => console.log('   ' + s));
}
