'use strict';
/* table() gives the ranking on one line; why() gives one candidate's points, failed gates and open questions. */
const { load } = require('./engine.js');

function table(e, c, n) {
    const { f, ranked } = e.run(c);
    const live = ranked.filter(r => r.bucket !== 'excluded' && r.bucket !== 'unassessed');
    return { f, ranked, live, text: live.slice(0, n || 6).map(r => `${r.rule.id}(${r.score}${r.bucket === 'supported' ? '' : ' ' + r.bucket[0]})`).join('  ') };
}

function why(e, c, id) {
    const { ranked } = e.run(c);
    const r = ranked.find(x => x.rule.id === id);
    return `${id}: ${r.bucket} score ${r.score}\n   ev: ${r.evidence.map(x => x.text + ' ' + (x.points > 0 ? '+' : '') + x.points).join('; ')}\n   failed: ${r.failed.join('; ')}\n   unknown: ${r.unknown.join('; ')}`;
}

module.exports = { load, table, why };
