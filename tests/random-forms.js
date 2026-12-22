'use strict';
/* Fills in random forms from the app's own vocabularies, each row filled or left blank independently, and draws every card.
   Reports errors, malformed text and forms with no candidate.
   node tests/random-forms.js [folder] [forms] [seed] */
const { mk, asp } = require('./make-case.js');
const { load } = require('./engine.js');
const dir = process.argv[2], N = +(process.argv[3] || 3000);
const e = load(dir);
let seed = +(process.argv[4] || 5);

const rnd = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const pick = a => a[Math.floor(rnd() * a.length)], maybe = p => rnd() < p, num = (a, b, d) => +(a + rnd() * (b - a)).toFixed(d || 0);
const G = e.get('typeof descriptorGroups !== "undefined" ? Object.fromEntries(Object.entries(descriptorGroups).map(function (x) { return [x[0], x[1].slice()]; })) : null');

if (!G)
    throw new Error('no descriptorGroups');
const V = e.get('stainVocabulary'), IHC = e.get('stainIhcKeys'), ABN = e.get('ancAbnOrder');
const GENES = ['TP53', 'SF3B1', 'SRSF2', 'U2AF1', 'ASXL1', 'TET2', 'DNMT3A', 'RUNX1', 'EZH2', 'BCOR', 'STAG2', 'JAK2', 'CALR', 'MPL', 'CSF3R', 'NPM1', 'FLT3', 'CEBPA', 'KRAS', 'NRAS', 'CBL', 'SETBP1', 'PPM1D', 'PIGA', 'BCORL1', 'DDX41', 'GATA2', 'MYD88'];
const PROT = ['', 'p.V617F', 'p.K700E', 'p.R175H', 'p.T618I', 'p.W288fs', 'p.L367fs', 'p.K385fs', 'p.P95H', 'p.R882H', 'p.Q61*', 'exon 12'];
const [card, score, diff, summ] = ['dxCommentCardHTML', 'dxScoreCardHTML', 'dxDifferentialHTML', 'dxSummaryHTML'].map(n => e.get(n));
const BAD = /undefined|\bnull\b|NaN|\[object|\(\s*\)|\.\.(?!\.)|,\s*\.|\s,|%%|\s\.(?=\s|$)|\(,|  (?=\S)|^\s|\s$/;
const strip = h => String(h).replace(/<[^>]+>/g, '\u0001').replace(/\u0001+/g, '\u0001');
const thrown = {}, odd = {};
const note = (o, k, v) => { (o[k] = o[k] || { n: 0, first: v }).n++; };
let cards = 0, dead = 0;
const lead = {};

function form() {
    const o = { template: pick(['general', 'ruleOutMDS', 'ruleOutMPN', 'ruleOutAcuteLeuk', 'ruleOutPlasmaCell', 'general']) };
    if (maybe(0.85))
        o.age = num(1, 92);
    if (maybe(0.85))
        o.sex = pick(['male', 'female']);
    if (maybe(0.85)) {
        const c = o.cbc = {}, wbc = pick([num(0.4, 4, 1), num(4, 11, 1), num(11, 30, 1), num(30, 250, 0)]);
        if (maybe(0.9))
            c.wbc = wbc;
        if (maybe(0.9))
            c.hgb = num(4, 20, 1);
        if (maybe(0.8))
            c.mcv = num(62, 128);
        if (maybe(0.9))
            c.plt = pick([num(2, 150), num(150, 450), num(450, 1800)]);
        if (c.wbc !== undefined) {
            if (maybe(0.8))
                c.anc = +(wbc * num(0.05, 0.9, 2)).toFixed(2);
            if (maybe(0.7))
                c.mono = num(0, 45);
            if (maybe(0.4))
                c.baso = num(0, 25);
            if (maybe(0.4))
                c.eos = num(0, 40);
            if (maybe(0.3))
                c.ig = num(0, 40);
            if (maybe(0.3))
                c.lymph = num(2, 90);
        }
    }
    if (maybe(0.7))
        o.asp = asp({ blast: pick([0, 1, 3, num(5, 19), num(20, 95)]), nrbc: pick([0, 0.4, num(1, 12), num(15, 40), num(41, 80)]), plasma: pick([0.6, num(2, 9), num(10, 90)]), mono: pick([1, num(5, 40)]), promyelo: pick([3, 3, num(10, 80)]), lymph: pick([12, num(20, 90)]) });
    if (maybe(0.35))
        o.pb = { neut: num(5, 60), lymph: num(5, 40), mono: num(0, 30), blast: pick([0, 0, 1, num(2, 90)]) };
    for (const [k, g] of [['eryth', 'aspErythDesc'], ['gran', 'aspMyeloidDesc'], ['meg', 'aspMegDesc'], ['coreMeg', 'coreMegDesc']])
        if (maybe(0.6))
            o[k] = maybe(0.4) ? 'none' : [pick(G[g]), pick(G[g])].slice(0, maybe(0.5) ? 1 : 2);
    o.desc = {};
    for (const g of Object.keys(G))
        if (!['aspErythDesc', 'aspMyeloidDesc', 'aspMegDesc', 'coreMegDesc'].includes(g) && maybe(0.15))
            o.desc[g] = [pick(G[g])];
    if (maybe(0.2))
        o.erythPct = num(1, 60);
    if (maybe(0.6)) {
        const w = pick(['n', 'n', 'r', 'c']);
        if (w === 'n')
            o.cell = num(2, 100);
        else if (w === 'r') {
            const a = num(2, 80);
            o.cellRange = [a, a + num(5, 20)];
        }
        else
            o.cell = pick(['', 'mild ', 'marked ']) + pick(['hypo', 'normo', 'hyper']);
    }
    if (maybe(0.5))
        o.megCount = pick(['decreased', 'decreased:mildly', 'decreased:markedly', 'adequate', 'increased', 'increased:markedly']);
    for (const k of ['erythCount', 'granCount'])
        if (maybe(0.3))
            o[k] = pick(['decreased', 'decreased:markedly', 'adequate', 'increased']);
    if (maybe(0.5))
        o.mf = pick(['', '0', '0-1', '1', '1-2', '2', '2-3', '3']);
    if (maybe(0.5))
        o.rs = pick(['absent', 'present', 2, 7, 18, 60]);
    if (maybe(0.7))
        o.karyo = pick(['pending', 'notPerformed', 'normal', [pick(ABN)], [pick(ABN), pick(ABN)]]);
    if (maybe(0.7))
        o.ngs = pick(['pending', 'notPerformed', 'negative', [0], [0, 0], [0, 0, 0]]);
    if (Array.isArray(o.karyo))
        o.karyo = [...new Set(o.karyo)];
    if (Array.isArray(o.ngs))
        o.ngs = o.ngs.map(() => pick(GENES) + ':' + pick(['', num(1, 95)]) + ':' + pick(PROT));
    if (maybe(0.1))
        o.bcr = maybe(0.5);
    if (maybe(0.5)) {
        o.stains = { coreIhc: {} };
        for (let i = 0; i < 3; i++) {
            const k = pick(IHC), v = V[k];
            o.stains.coreIhc[k] = v.kind === 'dual' ? { dual: pick(['positive', 'negative', '']) } : { result: pick(v.options.map(x => x.label).concat('')), ...(v.percent && maybe(0.6) ? { pctLow: num(1, 90) } : {}) };
        }
    }
    return o;
}

for (let i = 0; i < N; i++) {
    const o = form(), label = JSON.stringify(o);
    let f, ranked;
    try {
        const m = mk(o);
        ({ f, ranked } = e.run(m));
        if (o.karyo === 'normal' && i % 3 === 0) {
            m.iscn = pick(['46,XY[20]', '46,XX,t(9;22)(q34;q11.2)[18]/46,XX[2]', '45,XY,-7[12]/46,XY[8]']);
            ({ f, ranked } = e.run(m));
        }
    }
    catch (x) {
        note(thrown, 'rank: ' + x.message + ' @ ' + (x.stack.split('\n')[1] || '').trim(), label);
        continue;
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
    const live = ranked.filter(r => r.bucket !== 'excluded' && r.bucket !== 'unassessed');
    if (!live.length)
        dead++;
    else
        lead[live[0].rule.id] = (lead[live[0].rule.id] || 0) + 1;
    ranked.forEach((r, j) => {
        if (live.includes(r))
            for (const mode of ['final', 'addendum']) {
                cards++;
                const h = go('card ' + r.rule.id + ' ' + mode, () => card(r, f, mode, j)), prose = (/<div class="dxCommentPreview">([\s\S]*?)<\/div>/.exec(h) || ['', ''])[1], b = BAD.exec(strip(prose));
                if (b)
                    note(odd, r.rule.id + ' ' + mode + ' «' + b[0] + '» ' + prose.slice(Math.max(0, b.index - 60), b.index + 40), label);
                if (/undefined|NaN|\[object/.test(h))
                    note(odd, r.rule.id + ' card ' + /.{0,40}(undefined|NaN|\[object).{0,30}/.exec(h)[0], label);
            }
        go('score ' + r.rule.id, () => score(r));
    });
    go('differential', () => {
        e.get('(function (r, f) { dxResults = r; dxFindings = f; })')(ranked, f);
        const h = diff(f);
        if (/undefined|NaN|\[object/.test(h))
            note(odd, 'differential ' + /.{0,40}(undefined|NaN|\[object).{0,30}/.exec(h)[0], label);
    });
    go('summary', () => {
        const h = summ(f);
        if (/undefined|NaN|\[object/.test(h))
            note(odd, 'summary ' + /.{0,40}(undefined|NaN|\[object).{0,30}/.exec(h)[0], label);
    });
}

const T = Object.entries(thrown), O = Object.entries(odd);
console.log(`${N} random forms, ${cards} cards, no candidate in ${dead}: exceptions ${T.reduce((a, b) => a + b[1].n, 0)}, malformed ${O.reduce((a, b) => a + b[1].n, 0)}`);
T.sort((a, b) => b[1].n - a[1].n).slice(0, 15).forEach(([k, v]) => console.log(`  THROWS x${v.n} ${k}\n      ${v.first}`));
O.sort((a, b) => b[1].n - a[1].n).slice(0, 25).forEach(([k, v]) => console.log(`  ODD x${v.n} ${k}\n      ${v.first.slice(0, 260)}`));

if (process.argv[5])
    console.log(Object.entries(lead).sort((a, b) => b[1] - a[1]).map(x => x.join(' ')).join(', '));
