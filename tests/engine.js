'use strict';
/* Loads the app's own input-tab, findings and Dx files into Node. Only the form is replaced: a case is plain data
   (see blank()), and every reader the findings layer calls is answered from it. run(case) mirrors the page's autofills, then ranks. */
const fs = require('fs'), path = require('path'), vm = require('vm');

// a do-nothing DOM node, for code that touches the page while it loads
function permissive() {
    const fn = function () { return node; };
    const node = new Proxy(fn, {
        get(t, k) {
            if (k === Symbol.toPrimitive)
                return () => '';
            if (k === Symbol.iterator)
                return function* () { };
            if (k === 'value' || k === 'innerHTML' || k === 'textContent' || k === 'id' || k === 'className')
                return '';
            if (k === 'length' || k === 'offsetWidth' || k === 'offsetHeight' || k === 'clientHeight' || k === 'scrollHeight')
                return 0;
            if (k === 'checked' || k === 'disabled')
                return false;
            if (k === 'forEach' || k === 'map' || k === 'filter' || k === 'find' || k === 'some' || k === 'every')
                return () => (k === 'map' || k === 'filter' ? [] : undefined);
            if (k === 'then')
                return undefined;
            return node;
        },
        set() { return true; }, has() { return true; }
    });
    return node;
}

const FILES = ['MarrowForm.js', 'MarrowDescriptors.js', 'MarrowCounter.js', 'MarrowSpec.js', 'MarrowCBC.js', 'MarrowBlood.js',
    'MarrowAsp.js', 'MarrowCore.js', 'MarrowStains.js', 'MarrowAncillary.js', 'MarrowFindings.js',
    'MarrowDxKernel.js', 'MarrowDxMds.js', 'MarrowDxMpn.js', 'MarrowDxMdsMpn.js', 'MarrowDxAml.js', 'MarrowDxPcn.js',
    'MarrowDxCh.js', 'MarrowDxBmf.js', 'MarrowDxLymphoid.js', 'MarrowDxLikelihood.js', 'MarrowDxEngine.js', 'MarrowDxSteps.js', 'MarrowDxPanel.js'];

function blank() {
    return { template: 'general', age: null, sex: null, cbc: null, t: {}, desc: {}, qual: {}, chk: {}, num: {}, stains: {},
        ngs: '', karyo: '', variants: [], abns: [], iscn: '', bcr: null, clin: {}, asp: null, pb: null, manual: {} };
}

function load(dir = path.join(__dirname, '..')) {
    const node = permissive();
    const S = { c: blank(), loading: true };
    const el = (id) => {
        const c = S.c;
        if (S.loading)
            return node;
        if (Object.prototype.hasOwnProperty.call(c.num, id))
            return { value: String(c.num[id]), checked: false, dataset: {} };
        if (Object.prototype.hasOwnProperty.call(c.chk, id))
            return { value: '', checked: !!c.chk[id], dataset: {} };
        return null;
    };
    const doc = { getElementById: el, querySelector: () => (S.loading ? node : null), querySelectorAll: () => [],
        addEventListener() { }, createElement: () => node, body: node, activeElement: null, documentElement: node };
    const errors = [];
    const ctx = vm.createContext({ document: doc, console: { log() { }, warn: (...a) => errors.push(a.join(' ')), error: (...a) => errors.push(a.join(' ')), info() { }, debug() { }, group() { }, groupEnd() { }, table() { } },
        setTimeout: () => 0, clearTimeout() { }, setInterval: () => 0, clearInterval() { }, requestAnimationFrame: () => 0,
        localStorage: { getItem: () => null, setItem() { }, removeItem() { } }, navigator: {}, location: {}, getComputedStyle: () => node,
        MutationObserver: class {
            observe() { }
            disconnect() { }
        }, ResizeObserver: class {
            observe() { }
            disconnect() { }
        },
        AudioContext: class {
        }, CustomEvent: class {
        }, Event: class {
        }, BroadcastChannel: class {
            postMessage() { }
            close() { }
            addEventListener() { }
        } });
    ctx.window = ctx;
    ctx.self = ctx;
    ctx.globalThis = ctx;
    ctx.addEventListener = () => { };
    vm.runInContext(`
        function getSetting(id, fb) { return fb; } function applySettings() {} function registerReportSection() {} function registerCaseState() {}
        function fillReport() {} function showAlert() {} function refRuleLinkHTML() { return ''; } function refLinkHTML() { return ''; } function refQuickLinkHTML() { return ''; }
        function openReference() {} var REPORT_PARAGRAPH = 'p'; var REPORT_HEADING = 'h'; var templateConfig = {}; var headerObject = {};
        var COUNTER_TABLE = ''; var MARROW_SETTINGS_KEY = 'x'; function templateHighlightKeys() { return []; } function syncTemplateHighlights() {}
    `, ctx);
    for (const f of FILES) {
        const src = fs.readFileSync(path.join(dir, f), 'utf8');
        try {
            vm.runInContext(src, ctx, { filename: f });
        }
        catch (e) {
            throw new Error('load ' + f + ': ' + e.stack.split('\n').slice(0, 4).join(' | '));
        }
        if (f === 'MarrowCounter.js') {
            ctx.__fake = (config) => {
                const which = config.id === 'asp' ? 'asp' : 'pb';
                const read = () => {
                    const tally = S.c[which] || {};
                    let den = 0;
                    config.cells.forEach(c => {
                        if (c.inDenom)
                            den += tally[c.id] || 0;
                    });
                    const target = S.c[which + 'Target'] || config.defaultTarget;
                    const alloc = ctx.counterAllocate(config.cells, tally, den, target);
                    const percents = {};
                    config.cells.forEach(c => { percents[c.id] = den > 0 ? (alloc[c.id] || 0) * 100 / target : null; });
                    let me = null;
                    if (config.meRatio) {
                        let m = 0, e = 0;
                        config.cells.forEach(c => {
                            const p = percents[c.id];
                            if (p === null)
                                return;
                            if (c.lineage === 'erythroid')
                                e += p;
                            else if (c.lineage === 'myeloid')
                                m += p;
                        });
                        me = { myeloid: m, erythroid: e, value: e > 0 ? Math.round(m / e * 10) / 10 : null };
                    }
                    return { total: den, denominator: den, percents, target, complete: den >= target, me };
                };
                const real = { readStats: read, counts: () => Object.assign({}, S.c[which] || {}), config };
                return new Proxy(real, { get(t, k) { return k in t ? t[k] : () => node; } });
            };
            vm.runInContext('createCounter = function (config) { return __fake(config); };', ctx);
        }
    }
    S.loading = false;
    // ---- the seam: every reader the findings layer calls, answered from the case ----
    const over = {
        toggleGroupValue: g => {
            const c = S.c;
            if (g in c.t)
                return c.t[g] || '';
            if (g in c.qual)
                return c.qual[g] || '';
            if (g in c.clin)
                return c.clin[g] || '';
            return '';
        },
        descriptorSelected: g => (S.c.desc[g] || []).slice(),
        stainNamed: g => Object.keys(S.c.stains[g] || {}),
        stainValue: (g, k, part) => {
            const s = (S.c.stains[g] || {})[k];
            return s && s[part] !== undefined ? String(s[part]) : '';
        },
        ancStudyStatus: g => g === 'ancNgsStatus' ? S.c.ngs : g === 'ancKaryotypeStatus' ? S.c.karyo : '',
        ngsVariants: () => S.c.variants.map(v => Object.assign({}, v)),
        ancAbnNamed: () => S.c.abns.slice(),
        ancKaryotypeText: () => S.c.iscn || '',
        ancBcrAbl: () => S.c.bcr,
        ancClinical: g => S.c.clin[g] || '',
        cbcResult: n => {
            const r = S.c.cbc && S.c.cbc[n];
            if (r === undefined || r === null)
                return null;
            return typeof r === 'object' ? { name: n, value: String(r.value), flag: r.flag || '' } : { name: n, value: String(r), flag: flagOf(n, r, S.c.sex) };
        },
        cbcPatientAge: () => S.c.age, cbcPatientSex: () => S.c.sex, currentTemplateType: () => S.c.template
    };
    for (const k in over) {
        if (typeof ctx[k] !== 'function')
            throw new Error('seam missing: ' + k);
        ctx[k] = over[k];
    }
    // stain toggles are read by some rows through toggle groups named by stainId
    const realToggle = over.toggleGroupValue;
    ctx.toggleGroupValue = g => {
        const v = realToggle(g);
        if (v)
            return v;
        const m = /^(aspStain|coreStain|clotStain|coreIhc|clotIhc)_([A-Za-z0-9]+)_(\w+)$/.exec(g);
        return m ? over.stainValue(m[1], m[2], m[3]) : '';
    };
    // the page's autofills, mirrored: CBC -> blood chips, cellularity % -> chips, M:E -> predominance
    function autofill(c) {
        S.c = c;
        if (c.cbc) {
            for (const rule of vm.runInContext('bloodCbcRules', ctx)) {
                const r = ctx.cbcResult(rule.component);
                if (!r)
                    continue;
                const v = parseFloat(r.value);
                if (rule.ignoreBetween && v >= rule.ignoreBetween[0] && v <= rule.ignoreBetween[1])
                    continue;
                const dirn = /high/i.test(r.flag) ? 'high' : /low/i.test(r.flag) ? 'low' : 'normal';
                if (!rule[dirn])
                    continue;
                if (!(rule.group in c.manual))
                    c.t[rule.group] = rule[dirn];
            }
            const ig = ctx.cbcValue('Immature Granulocytes');
            if (ig > 1 && !(c.desc.pbNeutDesc || []).includes('shiftToImmaturity'))
                (c.desc.pbNeutDesc = c.desc.pbNeutDesc || []).push('shiftToImmaturity');
        }
        if (c.asp) {
            const me = vm.runInContext('aspCounter', ctx).readStats().me.value;
            if (me !== null) {
                if (me <= 1)
                    c.t.aspPredom = 'erythroid';
                else if (me >= 4)
                    c.t.aspPredom = 'myeloid';
                else
                    delete c.t.aspPredom;
            }
        }
        const a = parseFloat(c.num.coreCellAbs), b = parseFloat(c.num.coreCellRangeHigh), lo = parseFloat(c.num.coreCellRangeLow);
        if ((!isNaN(a) || !isNaN(b) || !isNaN(lo)) && c.age !== null) {
            const r = ctx.coreCellDerive(a, b, lo, c.age);
            if (r) {
                if (r.value)
                    c.t.coreCellularity = r.value;
                else
                    delete c.t.coreCellularity;
                if (r.grade)
                    c.t.coreCellSev = r.grade;
                else
                    delete c.t.coreCellSev;
            }
        }
        return c;
    }
    const api = {
        ctx, errors, S,
        get(expr) { return vm.runInContext(expr, ctx); },
        findings(c) {
            autofill(c);
            S.c = c;
            return ctx.marrowFindings();
        },
        rank(c) {
            const f = api.findings(c);
            return ctx.dxRank(f);
        },
        run(c) {
            const f = api.findings(c);
            const ranked = ctx.dxRank(f);
            return { f, ranked };
        }
    };
    return api;
}

// lab flags, adult reference ranges as in MarrowBlood.js's own comment block
const REF = { WBC: [4, 11], HGB: [12, 17.5], HCT: [36, 52], MCV: [80, 100], PLT: [150, 450], 'Absolute Neutrophils': [1.8, 7.7], 'Absolute Lymphocytes': [1, 4], 'Absolute Monocytes': [0.2, 1.0], 'Absolute Eosinophils': [0, 0.5], 'Absolute Basophils': [0, 0.2], 'Immature Granulocytes': [0, 1] };

function flagOf(n, v, sex) {
    let r = REF[n];
    if (!r)
        return '';
    r = r.slice();
    if (n === 'HGB')
        r = sex === 'male' ? [13, 17.5] : sex === 'female' ? [12, 16] : [12, 17.5];
    return v < r[0] ? 'Low' : v > r[1] ? 'High' : '';
}

module.exports = { load, blank, REF, flagOf };
