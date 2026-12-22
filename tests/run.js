'use strict';
/* Every check that has a right answer, run side by side. Each count is compared with the one recorded when the ranking was last
   reviewed (2026-12-22); lower is better.
   node tests/run.js [folder]     exit code 1 if any is worse than recorded or did not run */
const { spawn } = require('child_process'), path = require('path');
const folder = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const pair = re => out => { const m = re.exec(out); return [+m[1], +m[2]]; };
const total = (out, re) => [...out.matchAll(re)].reduce((n, m) => n + Number(m[1]), 0);

// script, what its count means, how to read [count, out of] from its output, and what was recorded
const CHECKS = [
    ['presentations.js', 'typical cases without an accepted diagnosis first', out => { const [ok, n] = pair(/PASS (\d+)\/(\d+)/)(out); return [n - ok, n]; }, [3, 320]],
    ['combinations.js', 'combinations led by nothing, or by an entity whose features are not there', out => [total(out, /(?:implausible leaders|no candidate|never shown) (\d+)/g), total(out, /GRID (\d+)/g)], [0, 768]],
    ['leave-one-out.js', 'right cases lost when one input is blank', out => { const [n, bad] = pair(/variants (\d+), leader no longer accepted (\d+)/)(out); return [bad, n]; }, [71, 1584]],
    ['ages.js', 'right cases lost at another age', out => { const [n, bad] = pair(/variants (\d+), leader no longer accepted (\d+)/)(out); return [bad, n]; }, [8, 828]],
    ['entry-variants.js', 'right cases lost when entered another way', out => [total(out, /variants, (\d+) change/g), total(out, /: (\d+) variants/g)], [2, 362]],
    ['no-suggestion.js', 'lesion and blood count combinations nothing fits', out => { const [n, bad] = pair(/cases (\d+)\s+with no suggestion (\d+)/)(out); return [bad, n]; }, [262, 7632]],
    ['author-requests.js', "requests from the app's author that no longer hold", out => [(out.match(/^LOOK/gm) || []).length, (out.match(/^(LOOK|ok) /gm) || []).length], [0, 27]],
    ['cards.js', 'cards with an error or malformed text', out => { const m = /(\d+) cards: exceptions in (\d+), malformed text in (\d+)/.exec(out); return [+m[2] + +m[3], +m[1]]; }, [0, 45230]],
    ['random-forms.js', 'random forms with an error, malformed text or no candidate', out => { const m = /(\d+) random forms.*no candidate in (\d+): exceptions (\d+), malformed (\d+)/.exec(out); return [+m[2] + +m[3] + +m[4], +m[1]]; }, [0, 3000]],
    ['grammar.js', 'comments with a plural subject and a singular verb', out => [total(out, /(\d+) suspicious/g), null], [0, null]],
    ['audits.js', 'problems in the weight table, and entered values no rule reads', out => [total(out, /: (\d+)$/gm), null], [26, null]]
];

function run([script, what, read, recorded]) {
    return new Promise(done => {
        const child = spawn(process.execPath, [path.join(__dirname, script), folder]);
        let out = '';
        child.stdout.on('data', d => { out += d; });
        child.stderr.on('data', d => { out += d; });
        child.on('close', code => {
            let got = null;
            if (code === 0) try { got = read(out); } catch (e) { got = null; }
            done({ script, what, recorded, got: got && Number.isFinite(got[0]) && (got[1] === null || got[1] > 0) ? got : null, out });
        });
    });
}

Promise.all(CHECKS.map(run)).then(results => {
    const show = ([n, of]) => n + (of ? ' of ' + of : ''), rate = ([n, of]) => n / (of || 1);
    let failed = 0;
    for (const r of results) {
        const state = !r.got ? 'DID NOT RUN' : rate(r.got) > rate(r.recorded) + 1e-9 ? 'WORSE' : rate(r.got) < rate(r.recorded) - 1e-9 ? 'better' : 'same';
        if (!r.got || state === 'WORSE') failed++;
        console.log(state.padEnd(12) + r.script.padEnd(20) + (r.got ? show(r.got) : '-').padEnd(13) + r.what + (state === 'WORSE' || state === 'better' ? ' (was ' + show(r.recorded) + ')' : ''));
        if (!r.got) console.log(r.out.trim().split('\n').slice(0, 6).map(l => '    ' + l).join('\n'));
    }
    console.log(failed ? '\n' + failed + ' worse or not run. Run that script by itself to see the cases.' : '\nNothing is worse than recorded.');
    process.exitCode = failed ? 1 : 0;
});
