// KuesionerAuto SIAKADU UNILA - KHS IPS/IPK Simulator & CSV Export (/siakad/list_khs)
// Reads the live KHS table, lets students simulate grade changes (e.g. T -> A/B+),
// projects cumulative IPK when prior SKS is provided, and exports to CSV.

(function () {
    'use strict';

    const HOST_ID = 'aq-khs-root';

    // UNILA grade scale (verified A=4.00, B+=3.50 on SIAKADU list_khs)
    const GRADE_OPTIONS = [
        { letter: 'A', mutu: 4.0 },
        { letter: 'B+', mutu: 3.5 },
        { letter: 'B', mutu: 3.0 },
        { letter: 'C+', mutu: 2.5 },
        { letter: 'C', mutu: 2.0 },
        { letter: 'D', mutu: 1.0 },
        { letter: 'E', mutu: 0.0 },
        { letter: 'T', mutu: 0.0 }
    ];

    const GRADE_MAP = new Map(GRADE_OPTIONS.map((g) => [g.letter, g.mutu]));

    const state = {
        shadow: null,
        minimized: false,
        npm: null,
        periodeLabel: '',
        existingIpk: null,
        courses: [] // { idx, kode, nama, sks, origLetter, origMutu, simLetter }
    };

    function detectStudentMeta() {
        let npm = null;
        let existingIpk = null;

        const cells = document.querySelectorAll('label, .col-md-2, .col-md-3, .col-md-4, td, th, div');
        for (const el of cells) {
            if (el.children.length !== 0) continue;
            const text = el.textContent.trim();
            if (text === 'NPM' && !npm) {
                const val = el.nextElementSibling?.textContent?.trim() || '';
                if (/^\d{6,15}$/.test(val)) npm = val;
            }
            if (text === 'Semester / IPK Lulus' && existingIpk === null) {
                const val = el.nextElementSibling?.textContent?.trim() || '';
                const m = val.match(/\/\s*(\d+(?:[.,]\d+)?)/);
                if (m) existingIpk = Number(m[1].replace(',', '.'));
            }
        }

        const periodeSelect = document.querySelector('#periode, select[name="periode"]');
        const periodeLabel = periodeSelect?.selectedOptions?.[0]?.textContent?.trim() || 'Periode Aktif';

        return { npm, existingIpk, periodeLabel };
    }

    function parseKhsCourses() {
        const tables = Array.from(document.querySelectorAll('table.dataTable, table.table-bordered'));
        const courses = [];

        for (const table of tables) {
            const rows = Array.from(table.querySelectorAll('tbody tr, tr'));
            for (const tr of rows) {
                const tds = Array.from(tr.querySelectorAll('td'));
                if (tds.length < 7) continue;

                const noText = tds[0].textContent.trim();
                const kode = tds[1].textContent.trim();
                const nama = tds[2].textContent.trim();
                const sks = Number(tds[3].textContent.trim().replace(',', '.'));
                const mutuRaw = tds[4].textContent.trim().replace(',', '.');
                const letterRaw = tds[6].textContent.trim().toUpperCase();

                if (!/^\d+$/.test(noText) || !Number.isFinite(sks) || sks <= 0) continue;

                const letter = GRADE_MAP.has(letterRaw) ? letterRaw : (letterRaw || 'T');
                const origMutu = mutuRaw !== '' && Number.isFinite(Number(mutuRaw))
                    ? Number(mutuRaw)
                    : (GRADE_MAP.get(letter) ?? 0);

                courses.push({
                    idx: courses.length,
                    kode,
                    nama,
                    sks,
                    origLetter: letter,
                    origMutu,
                    simLetter: letter
                });
            }
        }

        return courses;
    }

    function computeStats(courses, useSimulated) {
        let totalSks = 0;
        let totalBobot = 0;
        let pendingCount = 0;

        for (const c of courses) {
            const letter = useSimulated ? c.simLetter : c.origLetter;
            const mutu = useSimulated ? (GRADE_MAP.get(letter) ?? c.origMutu) : c.origMutu;
            totalSks += c.sks;
            totalBobot += c.sks * mutu;
            if (letter === 'T') pendingCount++;
        }

        const ips = totalSks > 0 ? totalBobot / totalSks : 0;
        return { totalSks, totalBobot, ips, pendingCount };
    }

    function q(selector) {
        return state.shadow ? state.shadow.querySelector(selector) : null;
    }

    function htmlEscape(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function hasSimulationChanges() {
        return state.courses.some((c) => c.simLetter !== c.origLetter);
    }

    function csvEscape(value) {
        const str = String(value ?? '');
        if (/[",\r\n]/.test(str)) {
            return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
    }

    function formatCsvRow(cells) {
        return cells.map((cell) => csvEscape(cell)).join(',');
    }

    function getCumulativeIpkProjection(simStats) {
        const priorSksInput = q('#khs-prior-sks');
        const priorIpkInput = q('#khs-prior-ipk');
        if (!priorSksInput || !priorIpkInput) return null;

        const priorSks = Number(priorSksInput.value);
        const priorIpk = Number(priorIpkInput.value.replace(',', '.'));
        if (
            priorSksInput.value.trim() !== '' &&
            priorIpkInput.value.trim() !== '' &&
            Number.isFinite(priorSks) &&
            priorSks > 0 &&
            Number.isFinite(priorIpk) &&
            priorIpk >= 0 &&
            priorIpk <= 4
        ) {
            const newTotalSks = priorSks + simStats.totalSks;
            const newTotalBobot = priorSks * priorIpk + simStats.totalBobot;
            const projIpk = newTotalSks > 0 ? newTotalBobot / newTotalSks : 0;
            return { newTotalSks, projIpk };
        }
        return null;
    }

    function triggerDownload(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setStatusNote(`File ${filename} berhasil diunduh.`);
    }

    function exportCsv() {
        if (state.courses.length === 0) return;

        const isSim = hasSimulationChanges();
        const modeLabel = isSim ? 'Simulasi' : 'Nilai Asli';
        const lines = ['sep=,'];

        lines.push(formatCsvRow(['Periode', state.periodeLabel, '', '', '', '', '']));
        lines.push(formatCsvRow(['NPM', state.npm || '-', '', '', '', '', '']));
        lines.push(formatCsvRow(['Mode', modeLabel, '', '', '', '', '']));
        lines.push(formatCsvRow(['', '', '', '', '', '', '']));
        lines.push(formatCsvRow(['No', 'Kode', 'Nama Mata Kuliah', 'SKS', 'Nilai Huruf', 'Nilai Mutu', 'Bobot']));

        state.courses.forEach((c, i) => {
            const letter = c.simLetter;
            const mutu = GRADE_MAP.get(letter) ?? c.origMutu;
            const bobot = c.sks * mutu;
            lines.push(formatCsvRow([
                i + 1,
                c.kode,
                c.nama,
                c.sks,
                letter,
                mutu.toFixed(2),
                bobot.toFixed(2)
            ]));
        });

        const stats = computeStats(state.courses, true);
        lines.push(formatCsvRow(['', '', 'Total', stats.totalSks, '', '', stats.totalBobot.toFixed(2)]));
        lines.push(formatCsvRow(['', '', 'Indeks Prestasi Semester (IPS)', '', '', stats.ips.toFixed(2), '']));

        const proj = getCumulativeIpkProjection(stats);
        if (proj) {
            lines.push(formatCsvRow(['', '', 'Proyeksi IPK Kumulatif', proj.newTotalSks, '', proj.projIpk.toFixed(2), '']));
        }

        const safePeriod = state.periodeLabel.replace(/[^a-zA-Z0-9_-]+/g, '_');
        const modeTag = isSim ? 'simulasi' : 'asli';
        const filename = `KHS_${state.npm || 'UNILA'}_${safePeriod}_${modeTag}.csv`;
        const blob = new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8;' });
        triggerDownload(blob, filename);
    }

    function exportExcel() {
        if (state.courses.length === 0) return;

        const isSim = hasSimulationChanges();
        const modeLabel = isSim ? 'Simulasi' : 'Nilai Asli';
        const stats = computeStats(state.courses, true);
        const proj = getCumulativeIpkProjection(stats);

        const bodyRows = state.courses.map((c, i) => {
            const letter = c.simLetter;
            const mutu = GRADE_MAP.get(letter) ?? c.origMutu;
            const bobot = c.sks * mutu;
            const bg = i % 2 === 1 ? '#F4F6F9' : '#FFFFFF';
            return `<tr style="background:${bg};">
                <td style="text-align:center;">${i + 1}</td>
                <td>${htmlEscape(c.kode)}</td>
                <td>${htmlEscape(c.nama)}</td>
                <td style="text-align:center;">${c.sks}</td>
                <td style="text-align:center;font-weight:bold;">${htmlEscape(letter)}</td>
                <td style="text-align:right;mso-number-format:'0.00';">${mutu.toFixed(2)}</td>
                <td style="text-align:right;mso-number-format:'0.00';">${bobot.toFixed(2)}</td>
            </tr>`;
        }).join('');

        const projRow = proj ? `
            <tr style="background:#EFF6FF;font-weight:bold;">
                <td colspan="3" style="text-align:right;">Proyeksi IPK Kumulatif</td>
                <td style="text-align:center;">${proj.newTotalSks}</td>
                <td></td>
                <td style="text-align:right;mso-number-format:'0.00';">${proj.projIpk.toFixed(2)}</td>
                <td></td>
            </tr>` : '';

        const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" lang="id">
<head>
<meta charset="UTF-8">
<style>
  body { font-family: Arial, sans-serif; font-size: 11pt; }
  table { border-collapse: collapse; }
  th, td { border: 1px solid #CBD5E1; padding: 6px 8px; }
  .meta td { border: none; padding: 3px 6px; }
</style>
</head>
<body>
  <table class="meta">
    <tr><td><strong>Kartu Hasil Studi (KHS)</strong></td><td></td></tr>
    <tr><td>Periode</td><td>${htmlEscape(state.periodeLabel)}</td></tr>
    <tr><td>NPM</td><td style="mso-number-format:'\\@';">${htmlEscape(state.npm || '-')}</td></tr>
    <tr><td>Mode</td><td>${htmlEscape(modeLabel)}</td></tr>
  </table>
  <br>
  <table>
    <thead>
      <tr style="background:#0B3B8C;color:#FFFFFF;font-weight:bold;">
        <th style="width:42px;">No</th>
        <th style="width:110px;">Kode</th>
        <th style="width:310px;">Nama Mata Kuliah</th>
        <th style="width:55px;">SKS</th>
        <th style="width:90px;">Nilai Huruf</th>
        <th style="width:90px;">Nilai Mutu</th>
        <th style="width:80px;">Bobot</th>
      </tr>
    </thead>
    <tbody>
      ${bodyRows}
      <tr style="background:#F1F5F9;font-weight:bold;">
        <td colspan="3" style="text-align:right;">Total</td>
        <td style="text-align:center;">${stats.totalSks}</td>
        <td></td>
        <td></td>
        <td style="text-align:right;mso-number-format:'0.00';">${stats.totalBobot.toFixed(2)}</td>
      </tr>
      <tr style="background:#EFF6FF;font-weight:bold;">
        <td colspan="3" style="text-align:right;">Indeks Prestasi Semester (IPS)</td>
        <td></td>
        <td></td>
        <td style="text-align:right;mso-number-format:'0.00';">${stats.ips.toFixed(2)}</td>
        <td></td>
      </tr>
      ${projRow}
    </tbody>
  </table>
</body>
</html>`;

        const safePeriod = state.periodeLabel.replace(/[^a-zA-Z0-9_-]+/g, '_');
        const modeTag = isSim ? 'simulasi' : 'asli';
        const filename = `KHS_${state.npm || 'UNILA'}_${safePeriod}_${modeTag}.xls`;
        const blob = new Blob(['\uFEFF' + html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
        triggerDownload(blob, filename);
    }

    function setStatusNote(text) {
        const el = q('#khs-status-note');
        if (!el) return;
        if (!text) {
            el.hidden = true;
            el.textContent = '';
            return;
        }
        el.hidden = false;
        el.textContent = text;
    }

    function updateSummary() {
        const orig = computeStats(state.courses, false);
        const sim = computeStats(state.courses, true);
        const delta = sim.ips - orig.ips;

        const origIpsEl = q('#khs-orig-ips');
        const simIpsEl = q('#khs-sim-ips');
        const deltaEl = q('#khs-ips-delta');
        const sksEl = q('#khs-total-sks');
        const bobotEl = q('#khs-total-bobot');
        const dockBtn = q('#khs-dock-btn');

        if (origIpsEl) origIpsEl.textContent = orig.ips.toFixed(2);
        if (simIpsEl) simIpsEl.textContent = sim.ips.toFixed(2);
        if (sksEl) sksEl.textContent = `${sim.totalSks} SKS`;
        if (bobotEl) bobotEl.textContent = sim.totalBobot.toFixed(2);
        if (dockBtn) dockBtn.textContent = `Simulasi KHS (IPS ${sim.ips.toFixed(2)})`;

        if (deltaEl) {
            if (Math.abs(delta) < 0.005) {
                deltaEl.textContent = 'Sama dengan nilai asli';
                deltaEl.className = 'khs-delta';
            } else if (delta > 0) {
                deltaEl.textContent = `+${delta.toFixed(2)} dari nilai asli`;
                deltaEl.className = 'khs-delta khs-delta--up';
            } else {
                deltaEl.textContent = `${delta.toFixed(2)} dari nilai asli`;
                deltaEl.className = 'khs-delta khs-delta--down';
            }
        }

        // Cumulative IPK projection (only computed when user supplies prior SKS)
        const priorSksInput = q('#khs-prior-sks');
        const priorIpkInput = q('#khs-prior-ipk');
        const ipkResult = q('#khs-ipk-result');
        if (priorSksInput && priorIpkInput && ipkResult) {
            const priorSks = Number(priorSksInput.value);
            const priorIpk = Number(priorIpkInput.value.replace(',', '.'));
            if (
                priorSksInput.value.trim() !== '' &&
                priorIpkInput.value.trim() !== '' &&
                Number.isFinite(priorSks) &&
                priorSks > 0 &&
                Number.isFinite(priorIpk) &&
                priorIpk >= 0 &&
                priorIpk <= 4
            ) {
                const newTotalSks = priorSks + sim.totalSks;
                const newTotalBobot = priorSks * priorIpk + sim.totalBobot;
                const projIpk = newTotalSks > 0 ? newTotalBobot / newTotalSks : 0;
                ipkResult.textContent = `Proyeksi IPK: ${projIpk.toFixed(2)} (${newTotalSks} SKS total)`;
            } else {
                ipkResult.textContent = 'Isi SKS lulus sebelumnya untuk menghitung proyeksi IPK.';
            }
        }
    }

    function renderCourseList() {
        const listEl = q('#khs-course-list');
        if (!listEl) return;
        listEl.innerHTML = '';

        for (const course of state.courses) {
            const row = document.createElement('div');
            row.className = 'khs-course-row';

            const info = document.createElement('div');
            info.className = 'khs-course-info';

            const name = document.createElement('div');
            name.className = 'khs-course-name';
            name.textContent = course.nama;

            const sub = document.createElement('div');
            sub.className = 'khs-course-sub';
            sub.textContent = `${course.kode} | ${course.sks} SKS | Asli: ${course.origLetter}`;

            info.appendChild(name);
            info.appendChild(sub);

            const select = document.createElement('select');
            select.className = 'khs-grade-select';
            select.setAttribute('aria-label', `Nilai simulasi untuk ${course.nama}`);

            for (const opt of GRADE_OPTIONS) {
                const option = document.createElement('option');
                option.value = opt.letter;
                option.textContent = `${opt.letter} (${opt.mutu.toFixed(1)})`;
                if (opt.letter === course.simLetter) option.selected = true;
                select.appendChild(option);
            }

            select.addEventListener('change', () => {
                course.simLetter = select.value;
                setStatusNote('');
                updateSummary();
            });

            row.appendChild(info);
            row.appendChild(select);
            listEl.appendChild(row);
        }
    }

    function setMinimized(minimized) {
        state.minimized = minimized;
        const card = q('#khs-panel');
        const dock = q('#khs-dock-btn');
        if (card) card.hidden = minimized;
        if (dock) dock.hidden = !minimized;
    }

    function buildStyles() {
        return `
            :host {
                all: initial;
                --paper: #FFFFFF;
                --surface: #F4F6F9;
                --ink: #111827;
                --ink-muted: #4B5563;
                --border: #D1D5DB;
                --control-border: #6B7280;
                --accent: #0B3B8C;
                --accent-hover: #082D6B;
                --accent-active: #062152;
                --header-muted: #DBEAFE;
                --success-bg: #ECFDF5;
                --success-ink: #14532D;
                --error-ink: #991B1B;
                --error-bg: #FEF2F2;
                font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
                color: var(--ink);
            }

            *, *::before, *::after {
                box-sizing: border-box;
            }

            [hidden] {
                display: none !important;
            }

            button:not(:disabled),
            select:not(:disabled),
            label[for] {
                cursor: pointer;
            }

            button:disabled {
                cursor: not-allowed;
                opacity: 0.55;
            }

            button:focus-visible,
            select:focus-visible,
            input:focus-visible {
                outline: 2px solid var(--accent);
                outline-offset: 2px;
            }

            .khs-shell {
                position: fixed;
                top: 14px;
                right: 14px;
                z-index: 99999;
                max-width: calc(100vw - 28px);
                font-size: 13.5px;
                line-height: 1.45;
            }

            .khs-dock {
                min-height: 44px;
                padding: 8px 14px;
                border-radius: 8px;
                border: 1px solid var(--control-border);
                border-top: 3px solid var(--accent);
                background: var(--paper);
                color: var(--ink);
                font-family: inherit;
                font-size: 13px;
                font-weight: 600;
                box-shadow: 0 8px 20px rgba(28, 25, 23, 0.14);
            }

            .khs-dock:hover {
                background: var(--surface);
            }

            .khs-card {
                width: 360px;
                max-width: 100%;
                max-height: calc(100vh - 28px);
                display: flex;
                flex-direction: column;
                background: var(--paper);
                border: 1px solid var(--border);
                border-radius: 6px;
                box-shadow: 0 10px 28px rgba(17, 24, 39, 0.16);
                overflow: hidden;
            }

            .khs-header {
                display: flex;
                align-items: flex-start;
                justify-content: space-between;
                gap: 10px;
                padding: 12px 16px;
                background: var(--accent);
                color: #FFFFFF;
                flex-shrink: 0;
            }

            .khs-brand {
                display: flex;
                align-items: center;
                gap: 9px;
                min-width: 0;
            }

            .khs-title {
                margin: 0;
                font-size: 15.5px;
                font-weight: 700;
                color: #FFFFFF;
                line-height: 1.25;
            }

            .khs-subtitle {
                margin: 2px 0 0;
                font-size: 12px;
                color: var(--header-muted);
            }

            .khs-header-actions {
                display: flex;
                gap: 4px;
                flex-shrink: 0;
            }

            .khs-icon-btn {
                width: 32px;
                height: 32px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                border: 1px solid transparent;
                border-radius: 4px;
                background: transparent;
                color: var(--header-muted);
                padding: 0;
            }

            .khs-icon-btn:hover {
                background: rgba(255, 255, 255, 0.14);
                border-color: rgba(219, 234, 254, 0.35);
                color: #FFFFFF;
            }

            .khs-icon-btn:focus-visible {
                outline: 2px solid #FFFFFF;
                outline-offset: 2px;
            }

            .khs-summary {
                padding: 12px 16px;
                background: var(--surface);
                border-bottom: 1px solid var(--border);
                flex-shrink: 0;
            }

            .khs-nav {
                display: flex;
                background: var(--surface);
                border-bottom: 1px solid var(--border);
                font-size: 12px;
                flex-shrink: 0;
            }

            .khs-nav-link {
                flex: 1;
                text-align: center;
                color: var(--ink-muted);
                text-decoration: none;
                font-weight: 500;
                padding: 7px 6px;
                border-bottom: 2px solid transparent;
                cursor: pointer;
            }

            .khs-nav-link:hover {
                color: var(--accent);
                background: var(--paper);
            }

            .khs-nav-link--active {
                color: var(--accent);
                font-weight: 700;
                background: var(--paper);
                border-bottom-color: var(--accent);
                cursor: default;
            }

            .khs-nav-link:focus-visible {
                outline: 2px solid var(--accent);
                outline-offset: -2px;
            }

            .khs-ips-grid {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 10px;
            }

            .khs-metric-label {
                font-size: 11.5px;
                color: var(--ink-muted);
            }

            .khs-metric-val {
                font-size: 20px;
                font-weight: 700;
                font-variant-numeric: tabular-nums;
                color: var(--ink);
                line-height: 1.2;
            }

            .khs-metric-val--accent {
                color: var(--accent);
            }

            .khs-meta-line {
                margin-top: 8px;
                display: flex;
                justify-content: space-between;
                font-size: 12px;
                color: var(--ink-muted);
                font-variant-numeric: tabular-nums;
            }

            .khs-delta {
                margin-top: 4px;
                font-size: 12px;
                color: var(--ink-muted);
                font-variant-numeric: tabular-nums;
            }

            .khs-delta--up {
                color: var(--accent);
                font-weight: 600;
            }

            .khs-delta--down {
                color: var(--error-ink);
                font-weight: 600;
            }

            .khs-body {
                padding: 12px 16px 14px;
                display: flex;
                flex-direction: column;
                gap: 12px;
                overflow-y: auto;
            }

            .khs-quick-row {
                display: flex;
                flex-wrap: wrap;
                gap: 6px;
            }

            .khs-chip-btn {
                min-height: 34px;
                padding: 5px 10px;
                border-radius: 6px;
                border: 1px solid var(--control-border);
                background: var(--paper);
                color: var(--ink);
                font-family: inherit;
                font-size: 12px;
                font-weight: 600;
            }

            .khs-chip-btn:hover {
                background: var(--surface);
            }

            .khs-course-list {
                display: flex;
                flex-direction: column;
                gap: 8px;
                max-height: 220px;
                overflow-y: auto;
                padding-right: 2px;
            }

            .khs-course-row {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding: 8px 10px;
                border-radius: 6px;
                border: 1px solid var(--border);
                background: #FFFFFF;
            }

            .khs-course-info {
                min-width: 0;
                flex: 1;
            }

            .khs-course-name {
                font-size: 12.5px;
                font-weight: 600;
                color: var(--ink);
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }

            .khs-course-sub {
                font-size: 11.5px;
                color: var(--ink-muted);
                font-variant-numeric: tabular-nums;
            }

            .khs-grade-select {
                min-height: 34px;
                padding: 4px 6px;
                border: 1px solid var(--control-border);
                border-radius: 5px;
                background: var(--paper);
                color: var(--ink);
                font-family: inherit;
                font-size: 12px;
                font-weight: 600;
                flex-shrink: 0;
            }

            .khs-ipk-box {
                padding: 10px 12px;
                border-radius: 6px;
                border: 1px solid var(--border);
                background: var(--surface);
                display: flex;
                flex-direction: column;
                gap: 8px;
            }

            .khs-ipk-title {
                margin: 0;
                font-size: 12.5px;
                font-weight: 700;
                color: var(--ink);
            }

            .khs-ipk-inputs {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 8px;
            }

            .khs-field {
                display: flex;
                flex-direction: column;
                gap: 3px;
            }

            .khs-field label {
                font-size: 11.5px;
                font-weight: 600;
                color: var(--ink-muted);
            }

            .khs-field input {
                min-height: 36px;
                padding: 6px 8px;
                border: 1px solid var(--control-border);
                border-radius: 5px;
                background: #FFFFFF;
                color: var(--ink);
                font-family: inherit;
                font-size: 12.5px;
                font-variant-numeric: tabular-nums;
                width: 100%;
            }

            .khs-ipk-result {
                margin: 0;
                font-size: 12px;
                font-weight: 600;
                color: var(--accent);
                font-variant-numeric: tabular-nums;
            }

            .khs-export-row {
                display: flex;
                gap: 8px;
            }

            .khs-btn {
                min-height: 44px;
                padding: 9px 12px;
                border-radius: 6px;
                font-family: inherit;
                font-size: 12.5px;
                font-weight: 600;
                border: 1px solid transparent;
                text-align: center;
                flex: 1;
            }

            .khs-btn--primary {
                background: var(--accent);
                color: #FFFFFF;
            }

            .khs-btn--primary:hover:not(:disabled) {
                background: var(--accent-hover);
            }

            .khs-btn--primary:active:not(:disabled) {
                background: var(--accent-active);
            }

            .khs-btn--secondary {
                background: var(--paper);
                color: var(--ink);
                border-color: var(--control-border);
            }

            .khs-btn--secondary:hover:not(:disabled) {
                background: var(--surface);
            }

            .khs-note {
                margin: 0;
                padding: 8px 10px;
                border-radius: 6px;
                background: var(--success-bg);
                border: 1px solid var(--success-ink);
                color: var(--success-ink);
                font-size: 12px;
            }

            .khs-note[hidden] {
                display: none;
            }

            .khs-empty {
                padding: 12px;
                border-radius: 6px;
                border: 1px solid var(--border);
                background: var(--surface);
                font-size: 12.5px;
                color: var(--ink-muted);
            }

            @media (prefers-reduced-motion: no-preference) {
                .khs-btn,
                .khs-chip-btn,
                .khs-dock,
                .khs-icon-btn {
                    transition: background-color 0.15s ease, border-color 0.15s ease;
                }
            }

            @media (max-width: 480px) {
                .khs-shell {
                    top: auto;
                    bottom: 10px;
                    right: 10px;
                    left: 10px;
                    max-width: none;
                }
                .khs-card {
                    width: 100%;
                    max-height: 75vh;
                }
            }
        `;
    }

    function mountKhsPanel() {
        const existing = document.getElementById(HOST_ID);
        if (existing) existing.remove();

        const meta = detectStudentMeta();
        state.npm = meta.npm;
        state.existingIpk = meta.existingIpk;
        state.periodeLabel = meta.periodeLabel;
        state.courses = parseKhsCourses();

        const host = document.createElement('div');
        host.id = HOST_ID;
        const shadow = host.attachShadow({ mode: 'open' });
        state.shadow = shadow;
        state.minimized = false;

        const styleEl = document.createElement('style');
        styleEl.textContent = buildStyles();
        shadow.appendChild(styleEl);

        const shell = document.createElement('div');
        shell.className = 'khs-shell';
        shell.innerHTML = `
            <button id="khs-dock-btn" type="button" class="khs-dock" hidden>Simulasi KHS</button>
            <section id="khs-panel" class="khs-card" aria-label="Panel Simulasi KHS SIAKADU">
                <div class="khs-header">
                    <div class="khs-brand">
                        <svg width="26" height="26" viewBox="0 0 128 128" fill="none" aria-hidden="true" style="border-radius:5px;border:1px solid rgba(219,234,254,0.45);flex-shrink:0;">
                            <rect x="6" y="6" width="116" height="116" rx="22" fill="#0B3B8C"/>
                            <rect x="13" y="13" width="102" height="102" rx="16" stroke="#DBEAFE" stroke-opacity="0.32" stroke-width="2.5"/>
                            <path d="M34 62C38.5 70 49.5 70 54 62" stroke="#FFFFFF" stroke-width="7.5" stroke-linecap="round"/>
                            <path d="M74 62C78.5 70 89.5 70 94 62" stroke="#FFFFFF" stroke-width="7.5" stroke-linecap="round"/>
                            <path d="M56 84C60 88 68 88 72 84" stroke="#FFFFFF" stroke-width="6.5" stroke-linecap="round"/>
                            <path d="M84 28H99L84 44H99" stroke="#DBEAFE" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                        <div>
                            <h2 class="khs-title">Simulasi KHS</h2>
                            <p class="khs-subtitle">${state.periodeLabel}${state.npm ? ` | NPM ${state.npm}` : ''}</p>
                        </div>
                    </div>
                    <div class="khs-header-actions">
                        <button id="khs-min-btn" type="button" class="khs-icon-btn" aria-label="Perkecil panel" title="Perkecil panel">
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                                <path d="M3 8.5H13" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
                            </svg>
                        </button>
                        <button id="khs-close-btn" type="button" class="khs-icon-btn" aria-label="Tutup panel" title="Tutup panel">
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                                <path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
                            </svg>
                        </button>
                    </div>
                </div>

                <nav class="khs-nav" aria-label="Navigasi SIAKADU">
                    <a class="khs-nav-link" href="/siakad/home">Beranda</a>
                    <a class="khs-nav-link" href="/siakad/list_angket">Kuesioner</a>
                    <span class="khs-nav-link khs-nav-link--active" aria-current="page">KHS</span>
                </nav>

                <div class="khs-summary">
                    <div class="khs-ips-grid">
                        <div>
                            <div class="khs-metric-label">IPS Asli</div>
                            <div id="khs-orig-ips" class="khs-metric-val">0.00</div>
                        </div>
                        <div>
                            <div class="khs-metric-label">IPS Simulasi</div>
                            <div id="khs-sim-ips" class="khs-metric-val khs-metric-val--accent">0.00</div>
                        </div>
                    </div>
                    <div id="khs-ips-delta" class="khs-delta">Sama dengan nilai asli</div>
                    <div class="khs-meta-line">
                        <span id="khs-total-sks">0 SKS</span>
                        <span>Total Bobot: <strong id="khs-total-bobot">0.00</strong></span>
                    </div>
                </div>

                <div class="khs-body">
                    ${state.courses.length === 0 ? `
                        <div class="khs-empty">
                            Belum ada baris mata kuliah yang terbaca di tabel KHS periode ini. Pilih periode lain pada filter di atas untuk memulai simulasi.
                        </div>
                    ` : `
                        <div class="khs-quick-row">
                            <button id="khs-fill-t-a" type="button" class="khs-chip-btn">Isi T jadi A</button>
                            <button id="khs-fill-t-bp" type="button" class="khs-chip-btn">Isi T jadi B+</button>
                            <button id="khs-reset-btn" type="button" class="khs-chip-btn">Reset Asli</button>
                        </div>

                        <div id="khs-course-list" class="khs-course-list" aria-label="Daftar mata kuliah untuk simulasi"></div>

                        <div class="khs-ipk-box">
                            <p class="khs-ipk-title">Proyeksi IPK Kumulatif (Opsional)</p>
                            <div class="khs-ipk-inputs">
                                <div class="khs-field">
                                    <label for="khs-prior-ipk">IPK Sebelumnya</label>
                                    <input id="khs-prior-ipk" type="number" step="0.01" min="0" max="4" placeholder="Contoh: 3.69" value="${state.existingIpk !== null ? state.existingIpk.toFixed(2) : ''}">
                                </div>
                                <div class="khs-field">
                                    <label for="khs-prior-sks">SKS Lulus Sebelumnya</label>
                                    <input id="khs-prior-sks" type="number" step="1" min="1" max="200" placeholder="Contoh: 89">
                                </div>
                            </div>
                            <p id="khs-ipk-result" class="khs-ipk-result">Isi SKS lulus sebelumnya untuk menghitung proyeksi IPK.</p>
                        </div>

                        <div class="khs-export-row">
                            <button id="khs-export-csv" type="button" class="khs-btn khs-btn--secondary">Export CSV</button>
                            <button id="khs-export-xls" type="button" class="khs-btn khs-btn--primary">Export Excel (.xls)</button>
                        </div>

                        <p id="khs-status-note" class="khs-note" role="status" aria-live="polite" hidden></p>
                    `}
                </div>
            </section>
        `;

        shadow.appendChild(shell);
        document.body.appendChild(host);

        q('#khs-min-btn')?.addEventListener('click', () => setMinimized(true));
        q('#khs-dock-btn')?.addEventListener('click', () => setMinimized(false));
        q('#khs-close-btn')?.addEventListener('click', () => {
            host.remove();
            state.shadow = null;
        });

        if (state.courses.length > 0) {
            renderCourseList();
            updateSummary();

            q('#khs-fill-t-a')?.addEventListener('click', () => {
                for (const c of state.courses) {
                    if (c.origLetter === 'T') c.simLetter = 'A';
                }
                renderCourseList();
                updateSummary();
            });

            q('#khs-fill-t-bp')?.addEventListener('click', () => {
                for (const c of state.courses) {
                    if (c.origLetter === 'T') c.simLetter = 'B+';
                }
                renderCourseList();
                updateSummary();
            });

            q('#khs-reset-btn')?.addEventListener('click', () => {
                for (const c of state.courses) {
                    c.simLetter = c.origLetter;
                }
                renderCourseList();
                updateSummary();
                setStatusNote('');
            });

            q('#khs-prior-ipk')?.addEventListener('input', updateSummary);
            q('#khs-prior-sks')?.addEventListener('input', updateSummary);

            q('#khs-export-csv')?.addEventListener('click', () => exportCsv());
            q('#khs-export-xls')?.addEventListener('click', () => exportExcel());
        }

        console.log(`KuesionerAuto KHS Simulator loaded: ${state.courses.length} courses (${state.periodeLabel})`);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', mountKhsPanel);
    } else {
        mountKhsPanel();
    }
})();
