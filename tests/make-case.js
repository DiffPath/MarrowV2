'use strict';
const { blank } = require('./engine.js');

/* mk(options) turns a short description into a case for engine.js, e.g. mk({ age: 70, cbc: { hgb: 9 }, asp: asp({ blast: 7 }) }).
   Lineage morphology: 'none' = the unremarkable chip, an array = named descriptors, left out = row untouched. */
const RET = { '0': 'No increase in fibrosis', '0-1': 'Focal, mildly increased (MF-0 to MF-1)', '1': 'Mildly increased (MF-1)', '1-2': 'Mild to moderately increased (MF-1 to MF-2)', '2': 'Moderately increased (MF-2)', '2-3': 'Moderate to severely increased (MF-2 to MF-3)', '3': 'Severely increased (MF-3)' };
const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;

function cbc(o) {
    const c = {};
    const put = (k, v) => {
        if (v !== undefined && v !== null)
            c[k] = v;
    };
    put('WBC', o.wbc);
    put('HGB', o.hgb);
    put('HCT', o.hct !== undefined ? o.hct : (o.hgb !== undefined ? r1(o.hgb * 3) : undefined));
    put('MCV', o.mcv);
    put('PLT', o.plt);
    put('NRBCs', o.nrbc);
    const w = o.wbc;
    const pair = (abs, pct, A, P) => {
        if (abs === undefined && pct === undefined)
            return;
        if (abs === undefined)
            abs = r2(w * pct / 100);
        if (pct === undefined)
            pct = r1(100 * abs / w);
        put(A, abs);
        put(P, pct);
    };
    pair(o.anc, o.neut, 'Absolute Neutrophils', 'Neutrophils');
    pair(o.alc, o.lymph, 'Absolute Lymphocytes', 'Lymphocytes');
    pair(o.amc, o.mono, 'Absolute Monocytes', 'Monocytes');
    pair(o.aec, o.eos, 'Absolute Eosinophils', 'Eosinophils');
    pair(o.abc, o.baso, 'Absolute Basophils', 'Basophils');
    put('Immature Granulocytes', o.ig);
    for (const k of ['Blasts', 'Promyelocytes', 'Myelocytes', 'Metamyelocytes'])
        put(k, o[k]);
    return c;
}

function counts(p, n) {
    if (!p)
        return null;
    const o = {};
    for (const k in p)
        o[k] = Math.round(p[k] * n / 100);
    return o;
}

/* a normal 500-cell marrow differential, adjusted by overrides (percent); neutrophils absorb the remainder */
function asp(over) {
    const d = Object.assign({ blast: 1, nrbc: 22, eos: 3, baso: 0.2, lymph: 12, mono: 1, plasma: 0.6, promyelo: 3, myelo: 12, meta: 14 }, over || {});
    if (d.neut === undefined) {
        const s = Object.values(d).reduce((a, b) => a + b, 0);
        d.neut = Math.max(0, 100 - s);
    }
    return d;
}

function lineage(c, group, v) {
    if (v === undefined || v === null)
        return;
    if (v === 'none')
        c.chk[group + 'Unremarkable'] = true;
    else
        c.desc[group] = (c.desc[group] || []).concat(v);
}

function mk(o) {
    const c = blank();
    c.template = o.template || 'general';
    c.age = o.age === undefined ? null : o.age;
    c.sex = o.sex || null;
    if (o.cbc)
        c.cbc = cbc(o.cbc);
    for (const k of ['specPB', 'specAsp', 'specCB', 'specTP', 'specPC'])
        c.chk[k] = true;
    lineage(c, 'aspErythDesc', o.eryth);
    lineage(c, 'aspMyeloidDesc', o.gran);
    lineage(c, 'aspMegDesc', o.meg);
    lineage(c, 'coreMegDesc', o.coreMeg);
    for (const [k, id] of [['erythPct', 'aspErythDysPct'], ['granPct', 'aspMyeloidDysPct'], ['megPct', 'aspMegaDysPct']])
        if (o[k] !== undefined)
            c.num[id] = o[k];
    if (o.cellRange) {
        c.num.coreCellRangeLow = o.cellRange[0];
        c.num.coreCellRangeHigh = o.cellRange[1];
    }
    if (o.cell !== undefined) {
        if (typeof o.cell === 'number')
            c.num.coreCellAbs = o.cell;
        else {
            const m = /^(mild|marked|)\s*(hypo|normo|hyper)$/.exec(o.cell.trim());
            c.t.coreCellularity = m[2] + 'cellular';
            if (m[1])
                c.t.coreCellSev = m[1] + 'ly';
        }
    }
    if (o.megCount) {
        const [v, s] = o.megCount.split(':');
        c.t.coreMeg = v;
        if (s)
            c.t.coreMegSev = s;
    }
    for (const [k, g] of [['erythCount', 'aspEryth'], ['granCount', 'aspMyeloid'], ['aspMegCount', 'aspMega'], ['lymphCount', 'aspLymph']])
        if (o[k]) {
            const [v, s] = o[k].split(':');
            c.t[g] = v;
            if (s)
                c.t[g + 'Sev'] = s;
        }
    if (o.predom)
        c.t.aspPredom = o.predom;
    if (o.mf !== undefined)
        (c.stains.coreStain = c.stains.coreStain || {}).reticulin = { result: o.mf === '' ? '' : RET[o.mf] };
    if (o.rs !== undefined) {
        const a = c.stains.aspStain = c.stains.aspStain || {};
        a.iron = { storage: 'adequate', rings: o.rs === 'absent' ? 'absent' : 'present' };
        if (typeof o.rs === 'number')
            a.iron.pctLow = o.rs;
    }
    if (o.asp)
        c.asp = counts(o.asp, 500);
    if (o.pb)
        c.pb = counts(o.pb, 200);
    if (o.karyo) {
        if (Array.isArray(o.karyo)) {
            c.karyo = 'resulted';
            c.abns = o.karyo;
        }
        else if (o.karyo === 'normal')
            c.karyo = 'resulted';
        else
            c.karyo = o.karyo;
    }
    if (o.ngs) {
        if (Array.isArray(o.ngs)) {
            c.ngs = 'resulted';
            c.variants = o.ngs.map(v => typeof v === 'string' ? { gene: v.split(':')[0], vaf: v.split(':')[1] || '', variant: v.split(':')[2] || '' } : v);
        }
        else if (o.ngs === 'negative')
            c.ngs = 'resulted';
        else
            c.ngs = o.ngs;
    }
    if (o.ihc)
        c.stains.coreIhc = Object.assign({}, o.ihc);
    if (o.core)
        Object.assign(c.t, o.core);
    if (o.t)
        Object.assign(c.t, o.t);
    if (o.desc)
        for (const g in o.desc)
            c.desc[g] = (c.desc[g] || []).concat(o.desc[g]);
    if (o.chk)
        Object.assign(c.chk, o.chk);
    if (o.bcr !== undefined)
        c.bcr = o.bcr;
    if (o.stains)
        for (const g in o.stains)
            c.stains[g] = Object.assign(c.stains[g] || {}, o.stains[g]);
    if (o.qual)
        Object.assign(c.qual, o.qual);
    if (o.num)
        Object.assign(c.num, o.num);
    return c;
}

module.exports = { mk, asp, cbc };
