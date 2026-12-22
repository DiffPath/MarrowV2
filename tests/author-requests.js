'use strict';
/* Every request or correction the notes record from the app's author, as a test. LOOK marks one that no longer holds.
   node tests/author-requests.js [folder] */
const { mk, asp } = require('./make-case.js');
const { load } = require('./engine.js');
const e = load(process.argv[2]);
const P = { karyo: 'pending', ngs: 'pending' };
const off = r => ['excluded', 'unassessed'].includes(r.bucket);

const run = o => {
    const x = e.run(mk(o));
    x.live = x.ranked.filter(r => !off(r));
    x.my = x.live.filter(r => (r.rule.axis || 'myeloid') === 'myeloid');
    return x;
};

const top = (l, n) => l.slice(0, n || 4).map(r => r.rule.id + '(' + r.score + ')').join(' ');

const at = (l, id) => {
    const i = l.findIndex(r => r.rule.id === id);
    return i < 0 ? '-' : '#' + (i + 1);
};

const say = (what, ok, detail) => console.log((ok ? 'ok   ' : 'LOOK ') + what.padEnd(74) + detail);

const text = (x, id, mode) => {
    const r = x.ranked.find(q => q.rule.id === id);
    try {
        return e.ctx.dxComment(r, x.f, mode || 'final') || '';
    }
    catch (err) {
        return 'ERR ' + err.message;
    }
};

const cbc = o => Object.assign({ wbc: 6.5, hgb: 14.2, mcv: 91, plt: 250, anc: 4, mono: 6 }, o);

// a workup template on a blank form puts its own family first
for (const [t, fam] of Object.entries({ ruleOutPlasmaCell: 'pcn', historyPlasmaCell: 'pcn', ruleOutMDS: 'mds', historyMDS: 'mds', ruleOutMPN: 'mpn', historyMPN: 'mpn', ruleOutAcuteLeuk: 'aml', historyAcuteLeuk: 'aml', ruleOutLymphoma: 'lymphoma', historyLymphoma: 'lymphoma' })) {
    const b = run({ template: t }), n = run({ template: t, age: 62, sex: 'male', cbc: cbc() }), a = run({ template: t, age: 62, sex: 'male', cbc: cbc({ hgb: 10.1 }), ...P });
    const f = x => x.live.length ? x.live[0].rule.family : 'none';
    say(`template only: ${t}`, f(b) === fam, `blank: ${top(b.live, 3)} | normal CBC: ${top(n.live, 2)} | anemia: ${top(a.live, 2)}`);
}

// a slight left shift is not CML
for (const ig of [0.5, 1, 3]) {
    const x = run({ age: 60, sex: 'male', template: 'general', cbc: cbc({ wbc: 13, anc: 9, ig }), cell: 60, ...P });
    say(`slight left shift, IG ${ig}%, WBC 13: CML is not first`, x.my[0].rule.id !== 'cml', `${top(x.my)}  cml ${at(x.my, 'cml')}`);
}

// leaving the genetics blank costs points and never removes the candidate
{
    const x = run({ age: 55, sex: 'male', template: 'general', cbc: cbc({ wbc: 120, anc: 80, ig: 22, plt: 520, baso: 5, hgb: 11.8 }), cell: 95 });
    say('CML-shaped marrow, BCR::ABL1 and genetics never entered: CML first', x.my[0].rule.id === 'cml', top(x.my));
    console.log('       ' + text(x, 'cml').replace(/<[^>]+>/g, ' ').slice(0, 330));
}

// a cytopenia does not rule out "no morphologic evidence of a myeloid neoplasm"
{
    const x = run({ age: 60, sex: 'male', template: 'general', cbc: cbc({ hgb: 9.8 }) });
    say('anemia alone keeps no neoplasm on the list', at(x.live, 'noNeoplasm') !== '-', top(x.my));
}

// the hypercellular chip means hypercellular for age, whether or not an age was entered
{
    const b = { sex: 'male', template: 'general', cbc: cbc({ hgb: 9.8 }), gran: ['hypogranularForms'], ...P };
    const x = run(b), y = run({ ...b, cell: 'hyper' });
    const s = (z, i) => (z.ranked.find(r => r.rule.id === i) || {}).score;
    say('hypercellular chip without an age moves the ranking', ['mdsLB', 'mdsIB1', 'cmml', 'prePmf', 'cml'].some(i => s(x, i) !== s(y, i)), ['mdsLB', 'mdsIB1', 'cmml', 'aplasticAnemia', 'mdsH'].map(i => `${i} ${s(x, i)}>${s(y, i)}`).join(', '));
}

// pure red cell aplasia with a few erythroblasts and a very high M:E ratio
for (const v of [0.4, 2, 4, 6]) {
    const x = run({ age: 66, sex: 'female', template: 'general', cbc: cbc({ hgb: 6.8 }), asp: asp({ nrbc: v }), gran: 'none', meg: 'none', ...P });
    say(`erythroid ${v}%, very high M:E: PRCA first`, x.my[0].rule.id === 'prca', top(x.my, 3));
}

// CMML does not head an ordinary differential
{
    const x = run({ age: 60, sex: 'male', template: 'general', pb: { neut: 60, lymph: 30, mono: 7, eos: 2, baso: 1 } });
    say('an ordinary blood differential alone: CMML is not first', !x.my.length || x.my[0].rule.id !== 'cmml', top(x.my) || '(nothing offered)');
}

// a comment does not state a study that has not resulted
{
    const pend = { age: 68, sex: 'female', template: 'ruleOutMDS', cbc: cbc({ hgb: 8.6, mcv: 106, plt: 420 }), meg: ['monolobatedForms'], asp: asp({ blast: 2 }), ...P };
    const x = run(pend), t = text(x, 'mds5q').replace(/<[^>]+>/g, ' ');
    say('del(5q) not known: the comment does not assert it', !/(show|demonstrate|identif)\w* (an? )?(isolated )?del\(5q\)/i.test(t.replace(/If [^.]+\./g, '')), t.slice(0, 260));
    const y = run({ age: 40, sex: 'male', template: 'ruleOutAcuteLeuk', cbc: cbc({ wbc: 1.4, hgb: 8, plt: 22 }), asp: asp({ blast: 5, promyelo: 70 }), ...P }), u = text(y, 'amlApl').replace(/<[^>]+>/g, ' ');
    say('t(15;17) not known: the comment does not assert it', !/studies (show|demonstrate|identif)\w* t\(15/i.test(u.replace(/If [^.]+\./g, '')), u.slice(0, 260));
}

// a missing or negative criterion does not silently remove a candidate
{
    const x = run({ age: 70, sex: 'male', template: 'general', cbc: cbc({ hgb: 9.4, mcv: 104 }), gran: 'none', meg: 'none', eryth: ['nuclearBudding'], asp: asp({ blast: 1 }), karyo: 'normal', ngs: 'negative' });
    say('dysplastic anemia with clean genetics: MDS-LB stays on the list', at(x.live, 'mdsLB') !== '-', top(x.my));
}

{
    const x = run({ age: 70, sex: 'male', template: 'general', cbc: cbc(), gran: ['hypogranularForms'], asp: asp({ blast: 7 }), ...P });
    say('7% blasts, dysplasia, normal counts: an MDS name is offered', x.live.some(r => r.rule.family === 'mds'), top(x.my));
}

// 10% plasma cells is a plasma cell neoplasm before any light chain result
{
    const x = run({ age: 66, sex: 'male', template: 'general', cbc: cbc({ hgb: 10 }), asp: asp({ plasma: 14 }), cell: 50 });
    say('14% plasma cells, no light chain result: plasma cell neoplasm first', x.my[0].rule.id === 'plasmaNeoplasm', top(x.my, 3));
}

// an MPN workup lifts no MDS rule, and an MDS workup no MPN rule
{
    const x = run({ template: 'ruleOutMPN' }), y = run({ template: 'ruleOutMDS' });
    say('an MPN workup lifts no MDS rule, and an MDS workup no MPN rule', !x.live.some(r => r.rule.family === 'mds') && !y.live.some(r => r.rule.family === 'mpn'), '');
}
