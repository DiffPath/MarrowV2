/* ============================================================================
   MarrowCBC.js — parse a pasted Epic CBC and render its most recent result set
   as a table in the report panel.

   The Epic Hyperspace copy is a grid: one row per component, one column per
   prior draw (newest first). We take only the newest column. Two delimiters
   are in play — columns are tab-separated, but a cell's value and its flag are
   space-separated ("8.2 Low") — so we split on "tab OR 2+ spaces", which keeps
   "8.2 Low" and "Absolute Neutrophils" intact while separating columns.

   Only whitelisted component names are read, so surrounding noise (order
   numbers, the IG comment, the narrative, demographics) can never be mistaken
   for a result. No parsing beyond this: no reference ranges, no persistence.

   PHI: this only READS #pbCBC and renders to the DOM. Nothing here is saved.
   ========================================================================= */

/* Canonical order + units + display group. A line is a CBC result only if its
   name is here. `group` splits the result into two tables, CBC and
   Differential, which is the clinical grouping. */
const cbcComponents = [
    { name: 'WBC',                            unit: 'K/uL',     group: 'cbc' },
    { name: 'RBC',                            unit: 'M/uL',     group: 'cbc' },
    { name: 'HGB',                            unit: 'g/dL',     group: 'cbc' },
    { name: 'HCT',                            unit: '%',        group: 'cbc' },
    { name: 'MCV',                            unit: 'fL',       group: 'cbc' },
    { name: 'MCH',                            unit: 'pg',       group: 'cbc' },
    { name: 'MCHC',                           unit: 'g/dL',     group: 'cbc' },
    { name: 'RDW',                            unit: '%',        group: 'cbc' },
    { name: 'PLT',                            unit: 'K/uL',     group: 'cbc' },
    { name: 'MPV',                            unit: 'fL',       group: 'cbc' },
    { name: 'NRBCs',                          unit: '/100 WBC', group: 'cbc' },
    { name: 'Absolute NRBCs',                 unit: 'K/uL',     group: 'cbc' },
    { name: 'Neutrophils',                    unit: '%',        group: 'diff' },
    { name: 'Lymphocytes',                    unit: '%',        group: 'diff' },
    { name: 'Monocytes',                      unit: '%',        group: 'diff' },
    { name: 'Eosinophils',                    unit: '%',        group: 'diff' },
    { name: 'Basophils',                      unit: '%',        group: 'diff' },
    { name: 'Bands',                          unit: '%',        group: 'diff' },
    { name: 'Metamyelocytes',                 unit: '%',        group: 'diff' },
    { name: 'Myelocytes',                     unit: '%',        group: 'diff' },
    { name: 'Promyelocytes',                  unit: '%',        group: 'diff' },
    { name: 'Blasts',                         unit: '%',        group: 'diff' },
    { name: 'Immature Granulocytes',          unit: '%',        group: 'diff' },
    { name: 'Absolute Neutrophils',           unit: 'K/uL',     group: 'diff' },
    { name: 'Absolute Lymphocytes',           unit: 'K/uL',     group: 'diff' },
    { name: 'Absolute Monocytes',             unit: 'K/uL',     group: 'diff' },
    { name: 'Absolute Eosinophils',           unit: 'K/uL',     group: 'diff' },
    { name: 'Absolute Basophils',             unit: 'K/uL',     group: 'diff' },
    { name: 'Absolute Bands',                 unit: 'K/uL',     group: 'diff' },
    { name: 'Absolute Metamyelocytes',        unit: 'K/uL',     group: 'diff' },
    { name: 'Absolute Myelocytes',            unit: 'K/uL',     group: 'diff' },
    { name: 'Absolute Promyelocytes',         unit: 'K/uL',     group: 'diff' },
    { name: 'Absolute Blasts',                unit: 'K/uL',     group: 'diff' },
    { name: 'Absolute Immature Granulocytes', unit: 'K/uL',     group: 'diff' }
];

/* Rendered top to bottom; a group with nothing parsed is omitted. */
const cbcGroups = [
    { key: 'cbc',  label: 'CBC' },
    { key: 'diff', label: 'Differential' }
];

const cbcUnits = {};
cbcComponents.forEach(function (c) { cbcUnits[c.name] = c.unit; });

/* The most recent parse, shared between the input handler and the report
   section's fill(). null until something is pasted. */
let cbcData = null;

/* Whether the CBC area is minimized: one flag, so a click on either table
   minimizes both and frees the space in one go. Screen-only: the rows are still
   rendered (hidden by .tableCollapsed), and copyPayload() expands and strips
   it, so a minimized table still copies whole. Held here, not in the DOM,
   because fillReport() rebuilds #cbcDiv on every keystroke; kept across
   re-parses, since a new paste shouldn't silently undo the user's choice. */
let cbcCollapsed = false;

/* Patient age, in whole years, or null. Derived from the paste's DOB the way the
   original was (../Marrow/Marrow.js:798-805), and used only by the core
   cellularity autofill, which needs "100 minus age".

   PHI DISCIPLINE: DOB is PHI and must never persist. It is held nowhere — read
   from the raw paste, reduced to an INTEGER age on the spot, and dropped. Age is
   kept OUT of cbcData (the parsed structure other code reads and a future
   case-save might serialize) precisely so a save can never carry it out through
   here; the paste box itself is already class="noSave". A save that later wants
   age must make that decision on its own, in the open. */
let cbcAge = null;

function parseAge(raw) {
    // "DOB: M/D/YYYY" in a demographics line; tolerant of 1- or 2-digit m/d and
    // 2- or 4-digit years, which is the shape Epic pastes.
    const m = raw.match(/DOB:\s*(\d{1,2}\/\d{1,2}\/\d{2,4})/);
    if (!m) return null;
    const dob = new Date(m[1]);
    if (isNaN(dob.getTime())) return null;

    const now = new Date();
    let age = now.getFullYear() - dob.getFullYear();
    // Back off a year if this year's birthday has not happened yet — completed
    // years, which is what "age" means and what the cellularity math assumes.
    const beforeBirthday = now.getMonth() < dob.getMonth() ||
        (now.getMonth() === dob.getMonth() && now.getDate() < dob.getDate());
    if (beforeBirthday) age -= 1;

    return age >= 0 && age < 130 ? age : null;
}

/* null when no DOB has been pasted — the cellularity autofill treats that as "no
   opinion" and leaves the choice manual, exactly as the original did for
   patientAge === -1. */
function cbcPatientAge() {
    return cbcAge;
}

/* Sex, from the same demographics line ("Legal Sex: F"), as the findings'
   vocabulary - 'male' / 'female' - or null. It decides the anemia threshold
   (13 vs 12 g/dL), PV's hemoglobin and hematocrit thresholds, and the X-linked
   VAF floor for clonal hematopoiesis, all of which were answering
   "sex unknown" on every case because the Ancillary tab's sex chip is not on
   screen. That chip, when it is, still wins (MarrowFindings.js). */
let cbcSex = null;

function parseSex(raw) {
    const m = raw.match(/\b(?:Legal\s+)?Sex:\s*(male|female|m|f)\b/i);
    if (!m) return null;
    return /^m/i.test(m[1]) ? 'male' : 'female';
}

function cbcPatientSex() {
    return cbcSex;
}


/* THE NEWEST DRAW'S COLUMN, NOT THE FIRST NUMBER ON THE LINE.

   A component the newest draw did not measure has an EMPTY first cell, and the
   paste shows that only as a wider gap: "Neutrophils        48.8 R" is the 8/3
   value sitting in the second column, behind an empty 9/23 cell. Reading the
   first number on the line therefore took last month's automated differential
   for a draw that had none (the author's report). So the gap after the name is
   measured: two or more tabs, or a run of spaces at least twice the paste's own
   column separator, means the newest cell is empty and the component was not
   part of that draw.

   A paste can hold several result tables (the CBC, then a reflexed "Manual
   Differential"), each under its own "Component" header with its own date
   columns. A table counts only when its first column is the newest date in the
   paste, so a table whose latest draw is older can never stand in for today's.
   Where today's draw has a manual differential, it supplies the WHOLE
   differential: the reviewed count is the one reported, and mixing its rows
   with the analyzer's would give a differential that is neither. */
const CBC_NAME_PATTERN = new RegExp('^(' + cbcComponents
    .map(function (c) { return c.name; })
    .sort(function (a, b) { return b.length - a.length; })   // "Absolute Neutrophils" before "Neutrophils"
    .map(function (n) { return n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); })
    .join('|') + ')(?=\\s|$)');

const CBC_HEADER_DATE = /\((\d{1,2})\/(\d{1,2})\/(\d{2,4})\)/g;

/* "9/23/26" → a sortable number, or null. Two-digit years are 20xx. */
function cbcDateKey(m, d, y) {
    let year = parseInt(y, 10);
    if (year < 100) year += 2000;
    return year * 10000 + parseInt(m, 10) * 100 + parseInt(d, 10);
}

/* One table per "Component" header: its lines, the date of its newest column
   (null when the header carries no dates — a paste without the header still
   parses, as before), and whether it is a manual differential, read from the
   order title in the few lines above the header. A paste with no header at all
   is one undated table. */
function cbcTables(lines) {
    const tables = [];
    let current = null;
    let since = [];
    lines.forEach(function (line) {
        if (/^\s*Component\s*$/.test(line)) {
            const title = since.filter(function (l) { return l.trim(); }).slice(-10).join('\n');
            current = { lines: [], date: null, inHeader: true, manual: /manual diff/i.test(title) };
            tables.push(current);
            since = [];
            return;
        }
        since.push(line);
        if (!current) return;
        if (current.inHeader) {
            if (CBC_NAME_PATTERN.test(line.trim())) {
                current.inHeader = false;
            } else {
                const m = CBC_HEADER_DATE.exec(line);
                CBC_HEADER_DATE.lastIndex = 0;
                if (m && current.date === null) current.date = cbcDateKey(m[1], m[2], m[3]);
                return;
            }
        }
        current.lines.push(line);
    });
    if (!tables.length) tables.push({ lines: lines, date: null, manual: false });
    return tables;
}

/* A component line split into name, the gap after it, and the text after that.
   `lead` is the indent before the name, so a cell's offset from the start of the
   line can be measured as well as its offset from the end of the name. */
function cbcRowParts(line) {
    const lead = line.match(/^\s*/)[0].length;
    const trimmed = line.slice(lead);
    const m = trimmed.match(CBC_NAME_PATTERN);
    if (!m) return null;
    const rest = trimmed.slice(m[1].length);
    const gap = rest.match(/^[ \t]*/)[0];
    return { name: m[1], gap: gap, text: rest.slice(gap.length), lead: lead };
}

/* The first cell's span, measured two ways: from the end of the name (`rel`) and
   from the start of the line (`abs`). Which one is the grid's depends on whether
   the paste padded the name column; cbcPaddedFilled() decides. */
function cbcCellSpan(p) {
    const width = p.text.split(/\t| {2,}/)[0].trim().length;
    const rel = p.gap.length;
    const abs = p.lead + p.name.length + rel;
    return { rel: [rel, rel + width], abs: [abs, abs + width] };
}

/* A SPACE-PADDED GRID: WHICH ROWS' FIRST CELL IS THE NEWEST COLUMN.

   When the paste pads its columns, the gap after a name is not a constant
   separator: it shrinks as the cell widens, so a flagged "9.8 (L)" sits closer
   to its name than a plain "7.2". Taking the narrowest gap as the separator then
   read every unflagged value as an empty newest cell, and the table came out as
   the abnormal results only (the author's report).

   Column geometry answers it instead. Every cell in the newest column ends
   before any cell in the next column starts, so the earliest-ending first cell
   is certainly a newest one, and a row is filled exactly when its first cell
   starts before that end. Measured in whichever frame the grid is aligned in:
   the one where most first cells share a start (left-aligned) or an end
   (right-aligned). Returns the set of filled row indexes. */
function cbcPaddedFilled(spans) {
    function cluster(frame) {
        const counts = {};
        let best = 0;
        spans.forEach(function (s) {
            ['s' + s[frame][0], 'e' + s[frame][1]].forEach(function (k) {
                counts[k] = (counts[k] || 0) + 1;
                best = Math.max(best, counts[k]);
            });
        });
        return best;
    }
    const frame = cluster('abs') >= cluster('rel') ? 'abs' : 'rel';
    const end = Math.min.apply(null, spans.map(function (s) { return s[frame][1]; }));
    const filled = new Set();
    spans.forEach(function (s, i) { if (s[frame][0] < end) filled.add(i); });
    return filled;
}

function parseCBC(raw) {
    const collectedMatch = raw.match(/Collected:\s*([0-9/]+\s+[0-9:]+)/);
    const collected = collectedMatch ? collectedMatch[1] : null;

    const lines = raw.split(/\r?\n/);

    // The paste's column separator: the narrowest all-space gap after a name
    // that is followed by a value. An empty first cell is at least twice that.
    // That holds only where every gap IS a whole number of separators (tabs
    // turned into runs of spaces); a gap that is not one means the paste padded
    // its columns, and the grid's geometry decides instead (cbcPaddedFilled).
    const spaceGaps = [];
    lines.forEach(function (line) {
        const p = cbcRowParts(line);
        if (p && p.text && !p.gap.includes('\t') && p.gap.length) spaceGaps.push(p.gap.length);
    });
    const separator = spaceGaps.length ? Math.min.apply(null, spaceGaps) : Infinity;
    const padded = spaceGaps.some(function (g) { return separator < 2 || g % separator !== 0; });

    function newestCell(p, emptyBySpaces) {
        if (!p.text) return null;
        const tabs = (p.gap.match(/\t/g) || []).length;
        const empty = tabs ? tabs >= 2 : emptyBySpaces;
        if (empty) return null;
        const first = p.text.split(/\t| {2,}/)[0].trim();
        const m = first.match(/^(-?\d+(?:\.\d+)?)\s*(.*)$/);
        return m ? { value: m[1], flag: (m[2] || '').trim() } : null;
    }

    const tables = cbcTables(lines);
    const dated = tables.filter(function (t) { return t.date !== null; });
    const newest = dated.length ? Math.max.apply(null, dated.map(function (t) { return t.date; })) : null;

    const current = tables
        .filter(function (t) { return t.date === null || t.date === newest; })
        .map(function (t) {
            const parts = t.lines.map(cbcRowParts).filter(function (p) { return p && p.text; });
            const spaced = parts.filter(function (p) { return !p.gap.includes('\t'); });
            const filled = padded && spaced.length ? cbcPaddedFilled(spaced.map(cbcCellSpan)) : null;

            const found = {};
            parts.forEach(function (p) {
                if (p.name in found) return;
                const emptyBySpaces = filled
                    ? !filled.has(spaced.indexOf(p))
                    : p.gap.length >= 2 * separator;
                const cell = newestCell(p, emptyBySpaces);
                if (cell) found[p.name] = cell;
            });
            return { manual: t.manual, found: found };
        });

    const isDiff = function (name) {
        return cbcComponents.some(function (c) { return c.name === name && c.group === 'diff'; });
    };
    const manualDiff = current.some(function (t) {
        return t.manual && Object.keys(t.found).some(isDiff);
    });

    const found = {};
    current.forEach(function (t) {
        Object.keys(t.found).forEach(function (name) {
            if (name in found) return;
            if (manualDiff && isDiff(name) && !t.manual) return;
            found[name] = t.found[name];
        });
    });

    const rows = cbcComponents
        .filter(function (c) { return c.name in found; })
        .map(function (c) {
            return {
                name: c.name,
                unit: c.unit,
                group: c.group,
                value: found[c.name].value,
                flag: found[c.name].flag
            };
        });

    return { collected: collected, rows: rows };
}


/* THE CBC IS THE SAME TABLE AS THE DIFFERENTIAL COUNTS BELOW IT: the old app's
   inline-styled 440px grid (COUNTER_TABLE_*, MarrowReport.js), caption cell,
   Result, then a third column — Units here, where the counts have a reference
   range. It used to be a screen-styled block (dark header bar, tinted H/L rows,
   two tables side by side, a collapse button), which matched nothing else in
   the report and lost all of it on the way into Epic.

   An abnormal value keeps its analyser flag as a letter and is bolded — both
   inline, so both survive the clipboard; the row tints did not. The red/blue
   is a class, screen-only: copyPayload() strips it (see .reportHigh). */
function cbcRowHTML(r) {
    const high = /high/i.test(r.flag);
    const low = /low/i.test(r.flag);
    const value = high ? `<b>${r.value} H</b>` : low ? `<b>${r.value} L</b>` : r.value;
    const cls = high ? ' class="reportHigh"' : low ? ' class="reportLow"' : '';

    return `<tr${cls}>
        <td style="${COUNTER_TD_STYLE}">${r.name}</td>
        <td style="${COUNTER_TD_STYLE}">${value}</td>
        <td style="${COUNTER_TD_STYLE}">${r.unit}</td>
    </tr>`;
}

/* One table per group, stacked, each with the trailing <br> the differential
   tables carry — the blank line between it and whatever follows in a copied
   report. The collected date goes in the caption, so a CBC-only draw paired
   with an older differential is still visible per table. */
function cbcGroupHTML(group) {
    const rows = cbcData.rows.filter(function (r) { return r.group === group.key; });
    if (rows.length === 0) return '';

    const caption = cbcData.collected ? `${group.label} (${cbcData.collected})` : group.label;
    const collapsed = cbcCollapsed;

    return `<table class="tableToggle${collapsed ? ' tableCollapsed' : ''}" data-cbc-group="${group.key}" style="${COUNTER_TABLE_STYLE}">
            ${COUNTER_TABLE_COLS}
            <tr>
                <th tabindex="0" role="button" aria-expanded="${!collapsed}" style="${COUNTER_TH_STYLE}">${caption}</th>
                <th style="${COUNTER_TH_STYLE}">Result</th>
                <th style="${COUNTER_TH_STYLE}">Units</th>
            </tr>
            ${rows.map(cbcRowHTML).join('')}
        </table><br>`;
}

function cbcTableHTML() {
    if (!cbcData || cbcData.rows.length === 0) return '';
    // .cbcPair sets the two tables side by side ON SCREEN only: it carries no
    // inline style, so a copy pastes them stacked, exactly as before.
    return `<div class="cbcPair">${cbcGroups.map(cbcGroupHTML).join('')}</div>`;
}


/* One parsed result, or null. The canonical reader for anything downstream of
   the paste — callers ask by component name and never reach into cbcData. */
function cbcResult(name) {
    if (!cbcData) return null;
    return cbcData.rows.find(function (r) { return r.name === name; }) || null;
}

/* A result's number, or NaN when it is missing — which is what every threshold
   comparison downstream wants, since NaN fails them all and a missing value
   should decide nothing. */
function cbcValue(name) {
    const result = cbcResult(name);
    return result ? parseFloat(result.value) : NaN;
}

function cbcFlagged(name, flag) {
    const result = cbcResult(name);
    return result ? new RegExp(flag, 'i').test(result.flag) : false;
}


registerReportSection({ id: 'cbc', fill: cbcTableHTML });


/* ----------------------------------------------------------------------------
   Case state

   THE PARSED VALUES ARE SAVED; the paste they came from is not, and neither is
   anything derived from it that identifies a person.

   `#pbCBC` is class="noSave", so the raw text — which carries the name, the MRN
   and the DOB — is already outside every capture. What is left in `cbcData` is a
   whitelist of numeric components, which is report content: without it a
   restored case loses its clinical table.

   THE COLLECTION TIMESTAMP IS THE ONE JUDGEMENT CALL. A date tied to an
   individual is an identifier under HIPAA's own Safe Harbor list, and it is not
   a result — the marrow reads the same whichever draw it was. So it is dropped,
   in the same spirit as reducing DOB to an integer age and then not saving that
   either (see cbcAge above). A restored case shows the values without the
   "Collected" line; re-pasting the CBC brings it back.

   Flip SAVE_CBC_COLLECTED to keep it. It is a constant rather than an inline
   `delete` because the decision belongs to whoever is deploying this, and it
   should be one word to change and impossible to change by accident.

   AGE IS NEVER SAVED. `cbcAge` stays out on purpose: the only thing that reads
   it is the core cellularity autofill, and a restored case already carries the
   cellularity that autofill produced.

   SEX IS SAVED. It is not a Safe Harbor identifier, and unlike age it decides
   thresholds the Diagnosis tab reads on every render (anemia, PV, the X-linked
   VAF floor) - so dropping it would quietly change a restored case's
   differential from the one that was saved. */
const SAVE_CBC_COLLECTED = false;

registerCaseState({
    id: 'cbc',
    capture: function () {
        if (!cbcData) return null;
        return {
            collected: SAVE_CBC_COLLECTED ? cbcData.collected : null,
            rows: cbcData.rows,
            collapsed: cbcCollapsed,
            sex: cbcSex
        };
    },
    restore: function (saved) {
        cbcData = saved && saved.rows
            ? { collected: saved.collected || null, rows: saved.rows }
            : null;
        cbcCollapsed = !!(saved && saved.collapsed);
        // Deliberately no cbcParsed event: the tabs that listen for one autofill
        // their forms from it, and a restored case already holds the answers
        // those autofills produced — including any the user overrode since.
        cbcAge = null;
        cbcSex = saved && (saved.sex === 'male' || saved.sex === 'female') ? saved.sex : null;
    }
});

/* Live: reparse and re-render on every edit/paste of the CBC box.

   The event between the two is how a CBC reaches the Blood tab's findings
   without this file knowing there is one: it announces that it parsed, and
   whoever cares fills their own controls in. Dispatched BEFORE fillReport() on
   purpose — a listener that answers a question on the form has to have answered
   it before the report is built from the form, or the report trails the paste
   by one keystroke. */
document.getElementById('pbCBC')?.addEventListener('input', function () {
    cbcData = parseCBC(this.value);
    cbcAge = parseAge(this.value);   // before cbcParsed, so the core sees fresh age
    cbcSex = parseSex(this.value);
    document.dispatchEvent(new CustomEvent('cbcParsed'));
    fillReport();
});

/* Minimize / restore both tables. Delegated from #rightPanelFinal, which is static
   markup: the tables are rebuilt by every fillReport(), so a listener bound to
   them would not survive. A click anywhere on either table toggles both; the caption
   cell takes Enter/Space too. A click that ends a text selection is not one. */
function cbcToggleFrom(target, refocus) {
    const table = target.closest('table[data-cbc-group]');
    if (!table) return false;
    const key = table.getAttribute('data-cbc-group');
    cbcCollapsed = !cbcCollapsed;
    fillReport();
    const th = document.querySelector(`table[data-cbc-group="${key}"] th[tabindex]`);
    if (refocus && th) th.focus();   // keyboard only: rebuilt, so focus is lost
    return true;
}

const cbcPanel = document.getElementById('rightPanelFinal');
cbcPanel?.addEventListener('click', function (e) {
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed && sel.toString().trim()) return;
    cbcToggleFrom(e.target);
});
cbcPanel?.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (!e.target.matches('table[data-cbc-group] th[tabindex]')) return;
    if (cbcToggleFrom(e.target, true)) e.preventDefault();
});
