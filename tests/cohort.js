'use strict';
/* Made-up patients for the marrow failure rules and the marrows they are confused with. Prints how often the named diagnosis is first; the
   NOT rows are other marrows, so low is right there. The spreads come from the published descriptions (Means 2016,
   Balasubramanian 2018, Curtis 2017) and the rows' own ranges, not from the weights. Rows are left blank at random, as on real forms.
   node tests/cohort.js [folder] [patients per row] */
const { mk, asp } = require('./make-case.js');
const { load } = require('./engine.js');
const e = load(process.argv[2]), N = +(process.argv[3] || 400);
let seed = 42;

const rnd = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const U = (a, b) => a + rnd() * (b - a), G = (m, s, lo, hi) => {
    for (;;) {
        const x = m + s * Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
        if (x >= lo && x <= hi)
            return x;
    }
}, p = q => rnd() < q, r1 = x => Math.round(x * 10) / 10, pick = a => a[Math.floor(rnd() * a.length)];
const mean = a => a < 20 ? 65 : a < 40 ? 55 : a < 60 ? 50 : 45;
const gen = () => pick([{ karyo: 'pending', ngs: 'pending' }, { karyo: 'normal', ngs: 'negative' }, { karyo: 'pending', ngs: 'pending' }, { karyo: 'normal', ngs: 'negative' }, {}]);

const rows = (o, miss) => {
    const q = 1 - (miss === undefined ? 0.2 : miss);
    if (p(q))
        o.eryth = o.eryth || 'none';
    if (p(q))
        o.gran = o.gran || 'none';
    if (p(q))
        o.meg = o.meg || 'none';
    if (p(q))
        o.megCount = o.megCount || 'adequate';
    if (!p(q))
        delete o.cell;
    if (p(0.5))
        o.rs = 'absent';
    return Object.assign(o, gen());
};

const base = () => {
    const age = Math.round(G(62, 16, 18, 90));
    return { age, sex: pick(['male', 'female']), template: 'general', cell: Math.round(G(mean(age), 11, 15, 90)) };
};

const cbc = (o) => Object.assign({ wbc: r1(G(6.5, 1.8, 3.9, 11)), hgb: 14, mcv: Math.round(G(92, 6, 72, 118)), plt: Math.round(G(250, 60, 151, 440)), mono: r1(G(7, 2, 1, 12)) }, o);

const fin = c => {
    if (c.anc === undefined)
        c.anc = r1(c.wbc * U(0.5, 0.7));
    return c;
};

const diff = (o) => asp(Object.assign({ lymph: r1(G(13, 5, 4, 30)), plasma: r1(U(0.2, 2)), mono: r1(U(0.5, 2)), promyelo: 3, myelo: 12, meta: 14, blast: r1(U(0.2, 2)) }, o));

const prcaPt = (lo, hi) => {
    const o = base();
    const c = cbc({ hgb: r1(U(4.5, 9)) });
    if (p(0.15)) {
        c.wbc = r1(U(2.2, 3.8));
        c.anc = r1(U(0.8, 1.7));
    }
    if (p(0.1))
        c.plt = Math.round(U(90, 149));
    if (p(0.06))
        c.wbc = r1(U(11.1, 14));
    o.cbc = fin(c);
    o.asp = diff({ nrbc: r1(U(lo, hi)), lymph: p(0.22) ? r1(U(18, 45)) : r1(G(13, 5, 4, 30)) });
    return rows(o);
};

const C = {
    'PRCA, erythroid 0-1%': [() => prcaPt(0, 0.9), ['prca']], 'PRCA, erythroid 1-5%': [() => prcaPt(1, 4.9), ['prca']], 'erythroid 5-7%, M:E 10+': [() => prcaPt(5, 7), ['prca']],
    'PRCA by chip, no count': [() => {
            const o = prcaPt(0, 5);
            delete o.asp;
            o.erythCount = 'decreased:markedly';
            return o;
        }, ['prca']],
    'amegakaryocytic, core': [() => {
            const o = base();
            o.cbc = fin(cbc({ plt: Math.round(U(3, 40)) }));
            o.asp = diff({ nrbc: r1(G(21, 4, 12, 32)) });
            o.megCount = 'decreased:markedly';
            return rows(o, 0.2);
        }, ['amegakaryocytic']],
    'agranulocytosis, counted': [() => {
            const o = base();
            o.cbc = fin(cbc({ wbc: r1(U(0.8, 2.4)), anc: r1(U(0, 0.4)) }));
            const g = U(1, 14);
            o.asp = asp({ nrbc: r1(U(25, 45)), lymph: r1(U(25, 45)), plasma: r1(U(1, 4)), blast: r1(U(0, 2)), mono: r1(U(1, 4)), promyelo: r1(g * 0.5), myelo: r1(g * 0.3), meta: r1(g * 0.1), neut: r1(g * 0.1) });
            return rows(o);
        }, ['agranulocytosis']],
    'agranulocytosis, by chip': [() => {
            const o = base();
            o.cbc = fin(cbc({ wbc: r1(U(0.8, 2.4)), anc: r1(U(0, 0.4)) }));
            o.granCount = 'decreased:markedly';
            return rows(o);
        }, ['agranulocytosis']],
    'NOT: chronic disease or renal anemia': [() => {
            const o = base();
            o.cbc = fin(cbc({ hgb: r1(U(7, 11)) }));
            o.asp = diff({ nrbc: r1(G(19, 6, 3, 40)) });
            return rows(o);
        }, ['prca'], 1],
    'NOT: infection, WBC 12-40': [() => {
            const o = base();
            const w = r1(U(12, 40));
            o.cell = Math.round(U(55, 90));
            o.cbc = cbc({ hgb: r1(U(7, 12)), wbc: w, anc: r1(w * 0.88), ig: r1(U(1, 6)), mono: 4 });
            o.asp = diff({ nrbc: r1(G(9, 3.5, 2, 20)), lymph: r1(U(3, 10)) });
            return rows(o);
        }, ['prca'], 1],
    'NOT: CLL, lymphocytes 50-90%': [() => {
            const o = base();
            const L = U(50, 88), rest = 100 - L;
            o.cbc = fin(cbc({ hgb: r1(U(7, 11)), wbc: r1(U(15, 120)), lymph: 85, anc: 3 }));
            o.asp = diff({ lymph: r1(L), nrbc: r1(rest * U(0.12, 0.35)), promyelo: r1(rest * 0.04), myelo: r1(rest * 0.12), meta: r1(rest * 0.14) });
            return rows(o);
        }, ['prca'], 1],
    'NOT: CLL marrow, normal WBC': [() => {
            const o = base();
            const L = U(50, 88), rest = 100 - L;
            o.cbc = fin(cbc({ hgb: r1(U(7, 11)) }));
            o.asp = diff({ lymph: r1(L), nrbc: r1(rest * U(0.12, 0.35)), promyelo: r1(rest * 0.04), myelo: r1(rest * 0.12), meta: r1(rest * 0.14) });
            return rows(o);
        }, ['prca'], 1],
    'NOT: myeloma, plasma cells 20-85%': [() => {
            const o = base();
            const L = U(20, 85), rest = 100 - L - 8;
            o.cbc = fin(cbc({ hgb: r1(U(7, 11)) }));
            o.asp = diff({ plasma: r1(L), lymph: 6, nrbc: r1(rest * U(0.12, 0.35)), promyelo: r1(rest * 0.04), myelo: r1(rest * 0.12), meta: r1(rest * 0.14) });
            return rows(o);
        }, ['prca'], 1],
    'NOT: hemodilute, isolated anemia': [() => {
            const o = base();
            o.cbc = fin(cbc({ hgb: r1(U(7, 11)) }));
            const d = U(0.3, 0.7), E = G(20, 5, 10, 32);
            o.asp = asp({ blast: r1(1 - d), nrbc: r1(E * (1 - d)), eos: 3, lymph: r1(13 * (1 - d) + 30 * d), mono: r1(1 + 5 * d), plasma: 0.5, promyelo: r1(3 * (1 - d)), myelo: r1(12 * (1 - d)), meta: r1(14 * (1 - d)) });
            if (p(0.6))
                o.desc = { aspAdequacyDesc: ['hemodilute'] };
            return rows(o);
        }, ['prca'], 1],
    'NOT: MDS-LB, erythroid dysplasia, erythroid 1-7%': [() => {
            const o = prcaPt(1, 7);
            o.eryth = ['nuclearBudding'];
            o.cbc.mcv = Math.round(U(94, 112));
            const x = rows(o);
            x.eryth = ['nuclearBudding'];
            return x;
        }, ['prca'], 1],
    'NOT: neutropenia 0.8-1.7, normal marrow': [() => {
            const o = base();
            o.cbc = cbc({ wbc: r1(U(2.4, 3.9)), anc: r1(U(0.8, 1.7)) });
            o.asp = diff({ nrbc: r1(G(21, 4, 12, 32)) });
            return rows(o);
        }, ['agranulocytosis'], 1]
};

for (const [k, [f, want, neg]] of Object.entries(C)) {
    seed = 42;
    let hit = 0;
    const lead = {};
    for (let i = 0; i < N; i++) {
        const { ranked } = e.run(mk(f()));
        const L = ranked.filter(r => !['excluded', 'unassessed'].includes(r.bucket) && (r.rule.axis || 'myeloid') === 'myeloid');
        const id = L.length ? L[0].rule.id : 'none';
        if (want.includes(id))
            hit++;
        lead[id] = (lead[id] || 0) + 1;
    }
    console.log(k.padEnd(42) + (neg ? want[0] + ' leads ' : 'leads ') + (100 * hit / N).toFixed(1).padStart(5) + '%   ' + Object.entries(lead).sort((a, b) => b[1] - a[1]).slice(0, 5).map(x => x[0] + ' ' + Math.round(100 * x[1] / N)).join(', '));
}
