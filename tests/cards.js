'use strict';
/* Draws everything the Diagnosis tab draws (each candidate's comment in both modes, the Scoring cards, the Differential view and the summary)
   for the presentations: whole, partly entered, and with inputs left out at random. Reports errors and malformed text.
   node tests/cards.js [folder] [seed] */
const { mk, asp } = require('./make-case.js');
const { load } = require('./engine.js');
const { C, stage } = require('./presentations.js');
const dir = process.argv[2];
const e = load(dir);
let seed = +(process.argv[3] || 7);

const rnd = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const fns = ['dxCommentCardHTML', 'dxScoreCardHTML', 'dxDifferentialHTML', 'dxSummaryHTML'].map(n => {
    const g = e.get('typeof ' + n + ' === "function" ? ' + n + ' : null');
    if (!g)
        throw new Error('no ' + n);
    return g;
});
const [card, score, diff, summ] = fns;
const thrown = {}, odd = {};
let cases = 0, cards = 0;
const BAD = /undefined|\bnull\b|NaN|\[object|\(\s*\)|\.\.(?!\.)|,\s*\.|\s,|%%|\s\.(?=\s|$)|\(,|  (?=\S)|^\s|\s$/;
const strip = h => String(h).replace(/<[^>]+>/g, '\u0001').replace(/\u0001+/g, '\u0001');

function note(o, k, v) { (o[k] = o[k] || { n: 0, first: v }).n++; }

function draw(o, label) {
    cases++;
    let m;
    try {
        m = mk(o);
    }
    catch (x) {
        note(thrown, 'mk ' + x.message, label);
        return;
    }
    let f, ranked;
    try {
        ({ f, ranked } = e.run(m));
    }
    catch (x) {
        note(thrown, 'rank: ' + x.message + ' @ ' + (x.stack.split('\n')[1] || '').trim(), label);
        return;
    }
    const go = (what, fn) => {
        try {
            return fn();
        }
        catch (x) {
            note(thrown, what + ': ' + x.message + ' @ ' + (x.stack.split('\n')[1] || '').trim(), label);
            return '';
        }
    };
    ranked.forEach((r, i) => {
        if (r.bucket !== 'excluded' && r.bucket !== 'unassessed')
            for (const mode of ['final', 'addendum']) {
                cards++;
                const h = go('card ' + r.rule.id + ' ' + mode, () => card(r, f, mode, i));
                const prose = (/<div class="dxCommentPreview">([\s\S]*?)<\/div>/.exec(h) || ['', ''])[1];
                const b = BAD.exec(strip(prose));
                if (b)
                    note(odd, r.rule.id + ' ' + mode + ' «' + b[0] + '» ' + prose.slice(Math.max(0, b.index - 50), b.index + 40), label);
                if (/undefined|NaN|\[object/.test(h))
                    note(odd, r.rule.id + ' card html ' + /.{0,40}(undefined|NaN|\[object).{0,30}/.exec(h)[0], label);
            }
        go('score ' + r.rule.id, () => score(r));
    });
    if (typeof e.ctx.dxResults !== 'undefined')
        e.ctx.dxResults = ranked;
    go('differential', () => {
        e.get('(function (r, f) { dxResults = r; dxFindings = f; })')(ranked, f);
        const h = diff(f);
        if (/undefined|NaN|\[object/.test(h))
            note(odd, 'differential html ' + /.{0,40}(undefined|NaN|\[object).{0,30}/.exec(h)[0], label);
    });
    go('summary', () => {
        const h = summ(f);
        if (/undefined|NaN|\[object/.test(h))
            note(odd, 'summary html ' + /.{0,40}(undefined|NaN|\[object).{0,30}/.exec(h)[0], label);
    });
}

const ORDER = ['cbc', 'pb', 'asp', 'eryth', 'gran', 'meg', 'rs', 'cell', 'cellRange', 'coreMeg', 'megCount', 'mf', 'stains', 'karyo', 'ngs', 'bcr'];

for (const [name, tpl, o] of C) {
    for (let i = 1; i <= 4; i++)
        draw(Object.assign(stage(o, i), { template: tpl }), name + ' s' + i);
    const base = { age: o.age, sex: o.sex, template: 'general', karyo: 'pending', ngs: 'pending' }, keys = ORDER.filter(k => k in o).concat(Object.keys(o).filter(k => !ORDER.includes(k) && !['age', 'sex', 'template'].includes(k)));
    let c = { ...base };
    for (const k of keys) {
        c = { ...c, [k]: o[k] };
        draw(c, name + ' as entered, up to ' + k);
    } // the order a person fills the form in
    for (let j = 0; j < 40; j++) {
        const v = {};
        for (const k of Object.keys(o))
            if (rnd() < 0.55)
                v[k] = o[k];
        if (v.cbc) {
            v.cbc = { ...v.cbc };
            for (const k of Object.keys(v.cbc))
                if (rnd() < 0.25)
                    delete v.cbc[k];
        }
        v.template = 'general';
        draw(v, name + ' with only ' + Object.keys(v).join(','));
    }
}

const T = Object.entries(thrown), O = Object.entries(odd);
console.log(`${cases} cases, ${cards} cards: exceptions in ${T.reduce((a, b) => a + b[1].n, 0)}, malformed text in ${O.reduce((a, b) => a + b[1].n, 0)}`);
T.sort((a, b) => b[1].n - a[1].n).forEach(([k, v]) => console.log(`  THROWS x${v.n} ${k}\n      first: ${v.first}`));
O.sort((a, b) => b[1].n - a[1].n).slice(0, 30).forEach(([k, v]) => console.log(`  ODD x${v.n} ${k}\n      first: ${v.first}`));
