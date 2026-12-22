'use strict';
/* Typical cases, entered in the order a person enters them: s1 = CBC only, s2 = + aspirate, s3 = + core and stains, s4 = + genetics.
   Is an accepted diagnosis first at every stage? Each is run without a workup template and with its own.
   A row is: name, template, findings, and the diagnoses accepted at each of the four stages. Those were written from published
   frequencies, not from the weights and not from patients. On a CBC alone with a template, any diagnosis in the template's family
   is accepted; acute leukemia is not asked on a CBC alone without one.
   node tests/presentations.js [folder] [-v]     -v also lists ties. A folder is needed before -v ("." is this version).
   To add a case, add a row to C. */
const { mk, asp } = require('./make-case.js');
const { load, table } = require('./show.js');
const S2 = ['asp', 'eryth', 'gran', 'meg', 'erythPct', 'granPct', 'megPct', 'rs', 'predom', 'pb', 'desc', 'erythCount', 'granCount', 'aspMegCount', 'lymphCount', 't'];
const S3 = ['cell', 'megCount', 'coreMeg', 'mf', 'ihc', 'core', 'stains', 'qual'];
const S4 = ['karyo', 'ngs', 'bcr'];
const BL = ['icus', 'noNeoplasm'], BLC = ['icus', 'noNeoplasm', 'ccus'];
const none = { eryth: 'none', gran: 'none', meg: 'none' }, coreN = { cell: 50, megCount: 'adequate', mf: '0' };
const MLD = { eryth: ['nuclearBudding', 'multinucleation'], gran: ['hypogranularForms', 'pseudoPelgerHuet'], meg: ['micromegakaryocytes'] };
const NEG = { karyo: 'normal', ngs: 'negative' };

const C = [
    ['MDS-LB multilineage', 'ruleOutMDS', { age: 74, sex: 'male', cbc: { wbc: 3.4, hgb: 9.2, mcv: 104, plt: 95, anc: 1.4, mono: 6 }, asp: asp({ blast: 2 }), ...MLD, rs: 'absent', cell: 60, megCount: 'adequate', mf: '0', karyo: 'normal', ngs: ['TET2:35:', 'SRSF2:40:'] }, [BLC.concat('mdsLB'), ['mdsLB'], ['mdsLB'], ['mdsLB']]],
    ['MDS-LB single lineage', 'ruleOutMDS', { age: 70, sex: 'female', cbc: { wbc: 5, hgb: 9.8, mcv: 101, plt: 210, anc: 2.4, mono: 6 }, asp: asp(), eryth: ['nuclearBudding', 'multinucleation'], gran: 'none', meg: 'none', rs: 'absent', ...coreN, karyo: 'normal', ngs: ['DNMT3A:22:'] }, [BLC, ['mdsLB'], ['mdsLB'], ['mdsLB']]],
    ['MDS-SF3B1', 'ruleOutMDS', { age: 73, sex: 'male', cbc: { wbc: 5.5, hgb: 8.8, mcv: 106, plt: 290, anc: 2.8, mono: 6 }, asp: asp({ nrbc: 42 }), eryth: ['nuclearBudding'], gran: 'none', meg: 'none', rs: 35, cell: 70, megCount: 'adequate', mf: '0', karyo: 'normal', ngs: ['SF3B1:38:p.K700E', 'TET2:20:'] }, [BLC, ['mdsSf3b1'], ['mdsSf3b1'], ['mdsSf3b1']]],
    ['MDS-5q', 'ruleOutMDS', { age: 68, sex: 'female', cbc: { wbc: 4.2, hgb: 8.5, mcv: 108, plt: 420, anc: 2.2, mono: 6 }, asp: asp({ nrbc: 12 }), eryth: 'none', gran: 'none', meg: ['smallHypolobated'], rs: 'absent', cell: 60, megCount: 'increased', mf: '0', karyo: ['del5q'], ngs: 'negative' }, [BLC, ['mdsLB', 'mds5q'], ['mdsLB', 'mds5q'], ['mds5q']]],
    ['MDS-IB1', 'ruleOutMDS', { age: 72, sex: 'male', cbc: { wbc: 2.8, hgb: 8.9, mcv: 101, plt: 60, anc: 0.9, mono: 6 }, asp: asp({ blast: 7 }), ...MLD, rs: 'absent', cell: 70, megCount: 'adequate', mf: '0', karyo: 'normal', ngs: ['ASXL1:30:', 'U2AF1:35:'] }, [BLC.concat('mdsLB'), ['mdsIB1'], ['mdsIB1'], ['mdsIB1']]],
    ['MDS-IB2', 'ruleOutMDS', { age: 72, sex: 'male', cbc: { wbc: 2.5, hgb: 8.4, mcv: 101, plt: 45, anc: 0.7, mono: 6 }, asp: asp({ blast: 13 }), ...MLD, rs: 'absent', cell: 75, megCount: 'adequate', mf: '0', karyo: 'normal', ngs: ['RUNX1:30:', 'ASXL1:35:'] }, [BLC.concat('mdsLB'), ['mdsIB2'], ['mdsIB2'], ['mdsIB2']]],
    ['MDS-F', 'ruleOutMDS', { age: 70, sex: 'male', cbc: { wbc: 2.6, hgb: 8.2, mcv: 98, plt: 40, anc: 0.8, mono: 6 }, asp: asp({ blast: 8 }), ...MLD, cell: 70, megCount: 'increased', mf: '2-3', karyo: 'normal', ngs: ['ASXL1:33:', 'U2AF1:30:'] }, [BLC.concat('mdsLB'), ['mdsIB1'], ['mdsF'], ['mdsF']]],
    ['MDS hypoplastic', 'ruleOutMDS', { age: 58, sex: 'male', cbc: { wbc: 2.0, hgb: 8.6, mcv: 103, plt: 38, anc: 0.7, mono: 6 }, asp: asp({ blast: 2 }), eryth: ['nuclearBudding'], gran: ['hypogranularForms'], meg: ['micromegakaryocytes'], cell: 15, megCount: 'decreased', mf: '0', karyo: ['trisomy8'], ngs: 'negative' }, [BLC.concat('mdsLB'), ['mdsLB'], ['mdsH'], ['mdsH']]],
    ['MDS biTP53', 'ruleOutMDS', { age: 70, sex: 'male', cbc: { wbc: 2.4, hgb: 8.1, mcv: 100, plt: 35, anc: 0.8, mono: 6 }, asp: asp({ blast: 7 }), ...MLD, cell: 65, megCount: 'adequate', mf: '1', karyo: ['complex', 'del17p'], ngs: ['TP53:62:p.R248Q'] }, [BLC.concat('mdsLB'), ['mdsIB1'], ['mdsIB1'], ['mdsTp53']]],
    ['MDS-IB1, no dysplasia named', 'ruleOutMDS', { age: 71, sex: 'male', cbc: { wbc: 3, hgb: 9, mcv: 99, plt: 80, anc: 1.1, mono: 5 }, asp: asp({ blast: 8 }), ...none, cell: 60, megCount: 'adequate', mf: '0', karyo: 'normal', ngs: ['ASXL1:25:'] }, [BLC, ['mdsIB1'], ['mdsIB1'], ['mdsIB1']]],
    ['MDS-IB2, no dysplasia named', 'ruleOutMDS', { age: 71, sex: 'male', cbc: { wbc: 3, hgb: 9, mcv: 99, plt: 80, anc: 1.1, mono: 5 }, asp: asp({ blast: 14 }), ...none, cell: 60, megCount: 'adequate', mf: '0', karyo: 'normal', ngs: ['RUNX1:25:'] }, [BLC, ['mdsIB2'], ['mdsIB2'], ['mdsIB2']]],
    ['CMML, dysplastic', 'ruleOutMPN', { age: 74, sex: 'male', cbc: { wbc: 16, hgb: 10.5, mcv: 96, plt: 105, anc: 9, mono: 28 }, asp: asp({ blast: 3, mono: 9, nrbc: 12 }), eryth: 'none', gran: ['hypogranularForms'], meg: 'none', cell: 90, megCount: 'adequate', mf: '0', karyo: 'normal', ngs: ['TET2:45:', 'SRSF2:48:'] }, [['cmml'], ['cmml'], ['cmml'], ['cmml']]],
    ['CMML, oligomonocytic', 'ruleOutMDS', { age: 76, sex: 'male', cbc: { wbc: 5.2, hgb: 9.9, mcv: 99, plt: 98, anc: 2.6, mono: 17 }, asp: asp({ blast: 2, mono: 6 }), eryth: ['nuclearBudding'], gran: ['hypogranularForms'], meg: 'none', cell: 70, megCount: 'adequate', mf: '0', karyo: 'normal', ngs: ['TET2:44:', 'SRSF2:41:'] }, [BLC.concat('cmml', 'mdsLB'), ['cmml', 'mdsLB'], ['cmml', 'mdsLB'], ['cmml']]],
    ['Reactive monocytosis', 'ruleOutMPN', { age: 45, sex: 'male', cbc: { wbc: 10, hgb: 14.6, mcv: 90, plt: 290, anc: 6, mono: 13 }, asp: asp(), ...none, ...coreN, ...NEG }, [['noNeoplasm', 'cmml'], ['noNeoplasm'], ['noNeoplasm'], ['noNeoplasm']]],
    ['CML', 'ruleOutMPN', { age: 52, sex: 'male', cbc: { wbc: 95, hgb: 12, mcv: 90, plt: 510, anc: 60, mono: 2, baso: 5, eos: 4, ig: 26 }, pb: { neut: 52, band: 12, meta: 8, myelo: 15, promyelo: 2, blast: 1, baso: 5, eos: 3, lymph: 1, mono: 1 }, asp: asp({ nrbc: 5, baso: 2, eos: 6 }), eryth: 'none', gran: 'none', meg: ['smallHypolobated'], cell: 95, megCount: 'increased', mf: '1', karyo: 'normal', ngs: 'negative', bcr: true }, [['cml'], ['cml'], ['cml'], ['cml']]],
    ['PV', 'ruleOutMPN', { age: 62, sex: 'male', cbc: { wbc: 12, hgb: 19.2, hct: 57.5, mcv: 84, plt: 480, anc: 8.6, mono: 5 }, asp: asp({ nrbc: 34 }), ...none, cell: 80, megCount: 'increased', coreMeg: ['megPleomorphic'], mf: '0', karyo: 'normal', ngs: ['JAK2:42:p.V617F'] }, [['pv'], ['pv'], ['pv'], ['pv']]],
    ['Secondary erythrocytosis', 'ruleOutMPN', { age: 60, sex: 'male', cbc: { wbc: 9, hgb: 18.5, hct: 56, mcv: 90, plt: 280, anc: 6, mono: 6 }, asp: asp(), ...none, cell: 40, megCount: 'adequate', mf: '0', ...NEG }, [['pv', 'noNeoplasm'], ['pv', 'noNeoplasm'], ['noNeoplasm', 'pv'], ['noNeoplasm']]],
    ['ET', 'ruleOutMPN', { age: 58, sex: 'female', cbc: { wbc: 9, hgb: 13.8, mcv: 88, plt: 890, anc: 5.8, mono: 5 }, asp: asp(), ...none, cell: 45, megCount: 'increased', coreMeg: ['megStaghorn'], mf: '0', karyo: 'normal', ngs: ['CALR:38:p.K385fs'] }, [['et', 'noNeoplasm'], ['et', 'noNeoplasm'], ['et'], ['et']]],
    ['Reactive thrombocytosis', 'ruleOutMPN', { age: 45, sex: 'female', cbc: { wbc: 9.5, hgb: 13, mcv: 86, plt: 620, anc: 6, mono: 5 }, asp: asp(), ...none, cell: 55, megCount: 'adequate', coreMeg: 'none', mf: '0', ...NEG }, [['et', 'noNeoplasm'], ['et', 'noNeoplasm'], ['noNeoplasm'], ['noNeoplasm']]],
    ['Prefibrotic PMF', 'ruleOutMPN', { age: 66, sex: 'male', cbc: { wbc: 13.5, hgb: 11.6, mcv: 88, plt: 720, anc: 9.5, mono: 5 }, asp: asp({ nrbc: 12 }), ...none, cell: 85, megCount: 'increased:markedly', coreMeg: ['megDenseClusters', 'megHyperchromatic'], mf: '1', karyo: 'normal', ngs: ['JAK2:38:p.V617F'] }, [['et', 'noNeoplasm', 'prePmf'], ['et', 'noNeoplasm', 'prePmf'], ['prePmf'], ['prePmf']]],
    ['Overt PMF', 'ruleOutMPN', { age: 68, sex: 'male', cbc: { wbc: 15, hgb: 9.4, mcv: 90, plt: 170, anc: 9.5, mono: 5, nrbc: 4, ig: 9 }, pb: { neut: 60, band: 8, meta: 6, myelo: 6, promyelo: 1, blast: 2, baso: 1, eos: 2, lymph: 10, mono: 4 }, ...none, cell: 75, megCount: 'increased', coreMeg: ['megDenseClusters', 'megHyperchromatic'], mf: '3', karyo: 'normal', ngs: ['JAK2:46:p.V617F'] }, [BLC.concat('pmf', 'cml'), BLC.concat('pmf', 'mdsIB1', 'cml'), ['pmf'], ['pmf']]],
    ['CNL', 'ruleOutMPN', { age: 67, sex: 'male', cbc: { wbc: 42, hgb: 12.4, mcv: 90, plt: 210, anc: 38, mono: 2, ig: 2 }, asp: asp({ nrbc: 6 }), ...none, cell: 95, megCount: 'adequate', mf: '0', karyo: 'normal', ngs: ['CSF3R:45:p.T618I'], bcr: false }, [BL.concat('cml', 'cnl'), BL.concat('cml', 'cnl'), BL.concat('cml', 'cnl'), ['cnl']]],
    ['Leukemoid / infection', 'general', { age: 60, sex: 'male', cbc: { wbc: 18, hgb: 13.6, mcv: 90, plt: 390, anc: 15, mono: 5, ig: 3 }, asp: asp({ nrbc: 10, promyelo: 5, myelo: 16, meta: 18 }), eryth: 'none', gran: ['toxicChanges'], meg: 'none', cell: 70, megCount: 'adequate', mf: '0', ...NEG }, [['noNeoplasm'], ['noNeoplasm'], ['noNeoplasm'], ['noNeoplasm']]],
    ['MDS/MPN-SF3B1-T', 'ruleOutMPN', { age: 72, sex: 'female', cbc: { wbc: 8, hgb: 9, mcv: 101, plt: 640, anc: 5, mono: 5 }, asp: asp({ nrbc: 36 }), eryth: ['nuclearBudding', 'multinucleation'], gran: 'none', meg: 'none', rs: 40, cell: 80, megCount: 'increased', coreMeg: ['megStaghorn'], mf: '0', karyo: 'normal', ngs: ['SF3B1:40:p.K700E', 'JAK2:20:p.V617F'] }, [['et', 'noNeoplasm', 'icus'], ['mdsMpnSf3b1T'], ['mdsMpnSf3b1T'], ['mdsMpnSf3b1T']]],
    ['AML, NPM1', 'ruleOutAcuteLeuk', { age: 58, sex: 'female', cbc: { wbc: 60, hgb: 8.4, mcv: 94, plt: 45, anc: 2, mono: 6 }, pb: { neut: 8, lymph: 10, mono: 6, blast: 76 }, asp: asp({ blast: 76, nrbc: 5, myelo: 2, meta: 1, promyelo: 1, lymph: 6 }), desc: { aspBlastDesc: ['blastCupLike'] }, ...none, cell: 95, karyo: 'normal', ngs: ['NPM1:42:p.W288fs', 'FLT3:30:ITD'] }, [['aml'], ['aml', 'amlNpm1'], ['aml', 'amlNpm1'], ['amlNpm1']]],
    ['AML, multilineage dysplasia', 'ruleOutAcuteLeuk', { age: 72, sex: 'male', cbc: { wbc: 3, hgb: 8.4, mcv: 101, plt: 38, anc: 0.6, mono: 5 }, asp: asp({ blast: 38, nrbc: 12, promyelo: 2, myelo: 5, meta: 5, lymph: 8 }), ...MLD, cell: 80, karyo: 'normal', ngs: ['ASXL1:35:', 'SRSF2:42:'] }, [['aml', 'amlMr'], ['aml', 'amlMr'], ['aml', 'amlMr'], ['amlMr']]],
    ['AML, TP53 complex', 'ruleOutAcuteLeuk', { age: 70, sex: 'male', cbc: { wbc: 2.2, hgb: 7.9, mcv: 100, plt: 25, anc: 0.4, mono: 5 }, asp: asp({ blast: 30, nrbc: 18, promyelo: 2, myelo: 5, meta: 5, lymph: 8 }), ...MLD, cell: 70, karyo: ['complex', 'del17p', 'del5q'], ngs: ['TP53:55:p.R175H'] }, [['aml', 'amlMr'], ['aml', 'amlMr'], ['aml', 'amlMr'], ['amlTp53', 'amlMr']]],
    ['AML, no lesion', 'ruleOutAcuteLeuk', { age: 45, sex: 'male', cbc: { wbc: 14, hgb: 8.8, mcv: 92, plt: 60, anc: 1.2, mono: 5 }, asp: asp({ blast: 62, nrbc: 6, promyelo: 1, myelo: 3, meta: 2, lymph: 7 }), ...none, cell: 90, ...NEG }, [['aml'], ['aml'], ['aml'], ['aml']]],
    ['APL, hypergranular', 'ruleOutAcuteLeuk', { age: 35, sex: 'female', cbc: { wbc: 1.5, hgb: 8, mcv: 90, plt: 18, anc: 0.4 }, asp: asp({ blast: 3, promyelo: 74, myelo: 2, meta: 1, nrbc: 7, lymph: 7, eos: 1 }), desc: { aspBlastDesc: ['blastAuerBundles', 'blastHypergranular'] }, ...none, cell: 95, karyo: ['pmlRara'], ngs: 'negative' }, [['aml'], ['amlApl'], ['amlApl'], ['amlApl']]],
    ['APL counted as blasts', 'ruleOutAcuteLeuk', { age: 41, sex: 'male', cbc: { wbc: 38, hgb: 9, mcv: 90, plt: 22, anc: 1 }, asp: asp({ blast: 84, promyelo: 3, myelo: 1, meta: 1, nrbc: 4, lymph: 5, eos: 1 }), desc: { aspBlastDesc: ['blastBilobedNuclei', 'blastAuerBundles'] }, ...none, cell: 95, karyo: ['pmlRara'], ngs: 'negative' }, [['aml'], ['amlApl', 'aml'], ['amlApl', 'aml'], ['amlApl']]],
    ['AML t(8;21)', 'ruleOutAcuteLeuk', { age: 32, sex: 'male', cbc: { wbc: 9, hgb: 8.8, mcv: 92, plt: 40, anc: 1.4 }, asp: asp({ blast: 48, nrbc: 8, promyelo: 5, myelo: 8, meta: 5 }), desc: { aspBlastDesc: ['blastAuerRods'] }, ...none, cell: 90, karyo: ['runx1Runx1t1'], ngs: ['KIT:20:'] }, [['aml'], ['aml', 'amlRunx1t1'], ['aml', 'amlRunx1t1'], ['amlRunx1t1']]],
    ['AML KMT2A, child', 'ruleOutAcuteLeuk', { age: 3, sex: 'male', cbc: { wbc: 80, hgb: 8, mcv: 85, plt: 30, anc: 1 }, asp: asp({ blast: 80, nrbc: 4, promyelo: 1, myelo: 1, meta: 1, lymph: 6 }), desc: { aspBlastDesc: ['blastMonocytoid'] }, ...none, cell: 98, karyo: ['kmt2a'], ngs: 'negative' }, [['aml'], ['aml', 'amlKmt2a'], ['aml', 'amlKmt2a'], ['amlKmt2a']]],
    ['ICUS, age 40', 'ruleOutMDS', { age: 40, sex: 'female', cbc: { wbc: 5, hgb: 10.2, mcv: 88, plt: 230, anc: 3, mono: 6 }, asp: asp(), ...none, rs: 'absent', cell: 60, megCount: 'adequate', mf: '0', ...NEG }, [BL, BL, BL, BL]],
    ['CCUS, age 76', 'ruleOutMDS', { age: 76, sex: 'male', cbc: { wbc: 4, hgb: 10, mcv: 99, plt: 130, anc: 2.1, mono: 6 }, asp: asp(), ...none, rs: 'absent', cell: 35, megCount: 'adequate', mf: '0', karyo: 'normal', ngs: ['TET2:18:', 'DNMT3A:12:'] }, [BLC, BLC, BLC, ['ccus']]],
    ['CHIP', 'general', { age: 70, sex: 'male', cbc: { wbc: 6.5, hgb: 14.8, mcv: 91, plt: 240, anc: 4, mono: 6 }, asp: asp(), ...none, ...coreN, karyo: 'normal', ngs: ['DNMT3A:12:p.R882H'] }, [['noNeoplasm'], ['noNeoplasm'], ['noNeoplasm'], ['chip']]],
    ['Normal marrow', 'general', { age: 50, sex: 'male', cbc: { wbc: 7, hgb: 14.5, mcv: 90, plt: 260, anc: 4.5, mono: 6 }, asp: asp(), ...none, ...coreN, ...NEG }, [['noNeoplasm'], ['noNeoplasm'], ['noNeoplasm'], ['noNeoplasm']]],
    ['Normal, megakaryocyte row untouched', 'general', { age: 50, sex: 'male', cbc: { wbc: 7, hgb: 14.5, mcv: 90, plt: 260, anc: 4.5, mono: 6 }, asp: asp(), eryth: 'none', gran: 'none', cell: 50 }, [['noNeoplasm'], ['noNeoplasm'], ['noNeoplasm'], ['noNeoplasm']]],
    ['Aplastic anemia', 'general', { age: 24, sex: 'male', cbc: { wbc: 1.2, hgb: 6.8, mcv: 98, plt: 12, anc: 0.3, mono: 3 }, asp: asp({ blast: 0, lymph: 68, plasma: 5, nrbc: 12, promyelo: 0, myelo: 3, meta: 3 }), ...none, cell: 5, megCount: 'decreased:markedly', mf: '0', ...NEG }, [BLC.concat('aplasticAnemia'), BLC.concat('aplasticAnemia'), ['aplasticAnemia'], ['aplasticAnemia']]],
    ['Pure red cell aplasia', 'general', { age: 60, sex: 'female', cbc: { wbc: 6, hgb: 5.8, mcv: 92, plt: 260, anc: 3.8, mono: 6 }, asp: asp({ nrbc: 0.4 }), gran: 'none', meg: 'none', cell: 45, megCount: 'adequate', mf: '0', ...NEG }, [BL, ['prca'], ['prca'], ['prca']]],
    ['Agranulocytosis', 'general', { age: 55, sex: 'female', cbc: { wbc: 1.4, hgb: 13, mcv: 90, plt: 240, anc: 0.05, mono: 6 }, asp: asp({ blast: 1, promyelo: 0, myelo: 0, meta: 0, neut: 0, nrbc: 55, lymph: 36, mono: 2, plasma: 3, eos: 0.5 }), eryth: 'none', meg: 'none', cell: 45, megCount: 'adequate', mf: '0', ...NEG }, [BL, ['agranulocytosis'], ['agranulocytosis'], ['agranulocytosis']]],
    ['Myeloma with anemia', 'ruleOutPlasmaCell', { age: 66, sex: 'male', cbc: { wbc: 5, hgb: 9.5, mcv: 95, plt: 180, anc: 3, mono: 6 }, asp: asp({ plasma: 35 }), ...none, cell: 60, megCount: 'adequate', stains: { coreIhc: { kappaLambdaISH: { result: 'Kappa restriction' } } }, ...NEG }, [['plasmaNeoplasm', 'mgus', 'noPcn', 'noNeoplasm', 'icus'], ['plasmaNeoplasm'], ['plasmaNeoplasm'], ['plasmaNeoplasm']]],
    ['MGUS', 'ruleOutPlasmaCell', { age: 70, sex: 'male', cbc: { wbc: 6, hgb: 14.2, mcv: 92, plt: 230, anc: 4, mono: 6 }, asp: asp({ plasma: 5 }), ...none, cell: 40, megCount: 'adequate', stains: { coreIhc: { kappaLambdaISH: { result: 'Lambda restriction' } } }, ...NEG }, [['plasmaNeoplasm', 'mgus', 'noPcn', 'noNeoplasm'], ['mgus', 'noPcn', 'noNeoplasm'], ['mgus'], ['mgus']]],
    ['B12 deficiency', 'ruleOutMDS', { age: 60, sex: 'female', cbc: { wbc: 3.2, hgb: 6.8, mcv: 121, plt: 108, anc: 1.4, mono: 6 }, asp: asp({ nrbc: 45 }), eryth: ['megaloblastoid'], gran: 'none', meg: 'none', rs: 'absent', cell: 85, megCount: 'adequate', mf: '0', ...NEG }, [BLC.concat('mdsLB'), BL, BL, BL]],
    ['Iron deficiency', 'general', { age: 42, sex: 'female', cbc: { wbc: 6, hgb: 8.1, mcv: 68, plt: 480, anc: 4, mono: 6 }, asp: asp({ nrbc: 30 }), ...none, rs: 'absent', cell: 60, megCount: 'adequate', coreMeg: 'none', mf: '0', ...NEG }, [BL, BL, BL, BL]],
    ['Metastatic carcinoma', 'general', { age: 66, sex: 'male', cbc: { wbc: 6, hgb: 9, mcv: 90, plt: 90, anc: 4, mono: 5 }, ...none, coreMeg: 'none', cell: 40, megCount: 'adequate', mf: '3', stains: { coreIhc: { ckAE1AE3: { dual: 'positive' } } }, ...NEG }, [BLC, BLC, ['noNeoplasm'], ['noNeoplasm']]],
    ['Fibrosis, unremarkable megakaryocytes', 'general', { age: 55, sex: 'female', cbc: { wbc: 3, hgb: 9, mcv: 90, plt: 90, anc: 1.2, mono: 5 }, ...none, coreMeg: 'none', cell: 50, megCount: 'adequate', mf: '2', ...NEG }, [BLC, BLC, ['noNeoplasm'], ['noNeoplasm']]],
];

function stage(o, i) {
    const r = Object.assign({}, o);
    if (i < 4) {
        S4.forEach(k => delete r[k]);
        r.karyo = 'pending';
        r.ngs = 'pending';
    }
    if (i < 3)
        S3.forEach(k => delete r[k]);
    if (i < 2)
        S2.forEach(k => delete r[k]);
    return r;
}

function run(dir, verbose) {
    const e = load(dir);
    let ok = 0, n = 0;
    const by = [0, 0, 0, 0], tot = [0, 0, 0, 0], out = [], cells = {};
    for (const [name, tpl, o, lead] of C)
        for (const t of (tpl === 'general' ? ['general'] : ['general', tpl]))
            for (let i = 1; i <= 4; i++) {
                if (tpl === 'ruleOutAcuteLeuk' && i === 1 && t === 'general')
                    continue;
                const r = table(e, mk(Object.assign(stage(o, i), { template: t })), 5);
                const myel = r.live.filter(x => (x.rule.axis || 'myeloid') === 'myeloid');
                const l = myel[0] && myel[0].rule.id;
                const tie = myel.length > 1 && myel[1].score === myel[0].score && myel[1].bucket === myel[0].bucket && !lead[i - 1].includes(myel[1].rule.id);
                const FAM = { ruleOutMDS: ['mds'], ruleOutMPN: ['mpn', 'overlap'], ruleOutAcuteLeuk: ['aml'], ruleOutPlasmaCell: ['pcn'] };
                const pass = lead[i - 1].includes(l) || (i === 1 && t !== 'general' && myel[0] && (FAM[t] || []).includes(myel[0].rule.family));
                n++;
                tot[i - 1]++;
                if (pass) {
                    ok++;
                    by[i - 1]++;
                }
                cells[name + '|' + t + '|' + i] = { pass, l, text: r.text };
                if (!pass)
                    out.push(`  s${i} ${t === 'general' ? 'gen' : 'tpl'} ${name}: want ${lead[i - 1].join('/')}  got ${r.text || '*** NONE ***'}`);
                else if (tie && verbose)
                    out.push(`  (tie) s${i} ${name}: ${r.text}`);
            }
    return { ok, n, by, tot, out, cells };
}

module.exports = { C, stage, run };

if (require.main === module) {
    const r = run(process.argv[2], process.argv[3] === '-v');
    console.log(`PASS ${r.ok}/${r.n}  by stage ${r.by.map((b, i) => 's' + (i + 1) + ' ' + b + '/' + r.tot[i]).join('  ')}`);
    console.log(r.out.join('\n'));
}
