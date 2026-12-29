// KuesionerAuto SIAKADU UNILA (/siakad/list_angket)
// Adapted from https://github.com/dafahan/AutoKuesioner (MIT)
// Dynamically detects NPM, skips already-validated rows, parses #form_data,
// supports fixed and per-question randomized ratings, and verifies server responses.

(function () {
    'use strict';

    const CONFIG = {
        DELAY_BETWEEN_QUESTIONNAIRES: 1500, // ms between requests
        DEFAULT_RATING: '4',                // '1'..'4', 'random_3_4', 'random_2_4', 'random_1_4', or 'random:min-max'
        VALIDATE_ON_SUBMIT: true,           // sets isvalid=1
        NPM_OVERRIDE: null                  // optional manual NPM string if auto-detection fails
    };

    const BASE_PATH = '/siakad/data_angket';
    const HOST_ID = 'aq-extension-root';

    const state = {
        running: false,
        cancelRequested: false,
        minimized: false,
        pendingAction: null, // { mode: 'all' | 'single', count, rating }
        shadow: null
    };

    function detectNpm() {
        if (CONFIG.NPM_OVERRIDE) {
            return String(CONFIG.NPM_OVERRIDE).trim();
        }

        const scripts = Array.from(document.querySelectorAll('script:not([src])'));
        for (const script of scripts) {
            const match = script.textContent.match(/\/add\/(\d{6,15})\//);
            if (match) {
                return match[1];
            }
        }

        const candidates = document.querySelectorAll('label, .col-md-2, .col-md-3, .col-md-4, td, th, div');
        for (const el of candidates) {
            if (el.children.length === 0 && el.textContent.trim() === 'NPM') {
                const siblingText = el.nextElementSibling?.textContent?.trim() || '';
                if (/^\d{6,15}$/.test(siblingText)) {
                    return siblingText;
                }
            }
        }

        return null;
    }

    function getRowStatus(button) {
        const row = button.closest('tr');
        const dataId = (button.getAttribute('data-id') || '').trim();
        const diisiCell = row?.querySelector('td:nth-child(5)');
        const validCell = row?.querySelector('td:nth-child(6)');
        const isFilled = Boolean(dataId) || Boolean(diisiCell?.querySelector('.fa-check'));
        const isValidated = Boolean(validCell?.querySelector('.fa-check'));

        return { dataId, isFilled, isValidated };
    }

    function getAllQuestionnaireButtons() {
        return Array.from(document.querySelectorAll("[data-type='cedit']"));
    }

    function getPendingQuestionnaireButtons() {
        return getAllQuestionnaireButtons().filter((btn) => !getRowStatus(btn).isValidated);
    }

    function parseRandomRange(ratingMode) {
        if (typeof ratingMode === 'object' && ratingMode !== null && ratingMode.min != null && ratingMode.max != null) {
            const min = Math.min(Number(ratingMode.min), Number(ratingMode.max));
            const max = Math.max(Number(ratingMode.min), Number(ratingMode.max));
            return Number.isFinite(min) && Number.isFinite(max) ? { min, max } : null;
        }
        const str = String(ratingMode || '');
        const match = str.match(/^random[_:](\d+)[_-](\d+)$/i);
        if (!match) return null;
        const a = Number(match[1]);
        const b = Number(match[2]);
        return { min: Math.min(a, b), max: Math.max(a, b) };
    }

    function pickRatingForGroup(availableValues, ratingMode) {
        const range = parseRandomRange(ratingMode);
        if (range) {
            const pool = availableValues.filter((v) => {
                const n = Number(v);
                return Number.isFinite(n) && n >= range.min && n <= range.max;
            });
            if (pool.length > 0) {
                return pool[Math.floor(Math.random() * pool.length)];
            }
        }

        if (availableValues.includes(String(ratingMode))) {
            return String(ratingMode);
        }

        const sorted = [...availableValues].sort((a, b) => Number(b) - Number(a));
        return sorted[0];
    }

    function formatRatingLabel(ratingMode) {
        const range = parseRandomRange(ratingMode);
        if (range) {
            return `Acak per soal (${range.min} s.d. ${range.max})`;
        }
        const labels = {
            '4': '4 (Sangat Baik)',
            '3': '3 (Baik)',
            '2': '2 (Cukup)',
            '1': '1 (Kurang)'
        };
        return labels[String(ratingMode)] || String(ratingMode);
    }

    function parseHtml(html) {
        return new DOMParser().parseFromString(html, 'text/html');
    }

    function extractErrorReason(doc, responseUrl) {
        if (responseUrl.includes('/gate/')) {
            return 'Sesi login habis (diarahkan ke halaman login).';
        }
        const dangerAlert = doc.querySelector('.alert-danger, .alert-error');
        if (dangerAlert && dangerAlert.textContent.trim()) {
            return dangerAlert.textContent.trim().replace(/\s+/g, ' ');
        }
        if (/error/i.test(doc.title)) {
            const heading = doc.querySelector('.error-content, h1, h2, h3')?.textContent?.trim();
            return heading ? heading.replace(/\s+/g, ' ') : doc.title;
        }
        return null;
    }

    async function submitQuestionnaire(nip, kelas, options = {}) {
        const npm = options.npm || detectNpm();
        const dataId = (options.dataId || '').trim();
        const ratingMode = options.rating || CONFIG.DEFAULT_RATING;

        if (!npm) {
            return {
                success: false,
                error: 'NPM tidak terdeteksi otomatis. Muat ulang halaman atau isi CONFIG.NPM_OVERRIDE.'
            };
        }

        const formUrl = dataId
            ? `${location.origin}${BASE_PATH}/detail/${encodeURIComponent(dataId)}`
            : `${location.origin}${BASE_PATH}/add/${encodeURIComponent(npm)}/${encodeURIComponent(nip)}/${encodeURIComponent(kelas)}`;

        try {
            const getResponse = await fetch(formUrl, {
                method: 'GET',
                credentials: 'same-origin'
            });

            if (!getResponse.ok) {
                throw new Error(`GET form gagal (HTTP ${getResponse.status})`);
            }

            const formHtml = await getResponse.text();
            const formDoc = parseHtml(formHtml);
            const getError = extractErrorReason(formDoc, getResponse.url);
            if (getError) {
                throw new Error(getError);
            }

            const infoAlert = formDoc.querySelector('.alert-info')?.textContent || '';
            if (/sudah divalidasi/i.test(infoAlert)) {
                return { success: true, skipped: true, reason: 'Sudah divalidasi di server' };
            }

            const form = formDoc.querySelector('#form_data');
            if (!form) {
                throw new Error('Elemen #form_data tidak ditemukan pada halaman kuesioner');
            }

            const formData = new URLSearchParams();
            const hiddenInputs = form.querySelectorAll('input[type="hidden"]');
            for (const input of hiddenInputs) {
                if (input.name && input.name !== 'act') {
                    formData.set(input.name, input.value || '');
                }
            }

            const radioGroups = new Map();
            const radios = form.querySelectorAll('input[type="radio"]');
            for (const radio of radios) {
                if (!radio.name) continue;
                if (!radioGroups.has(radio.name)) {
                    radioGroups.set(radio.name, []);
                }
                radioGroups.get(radio.name).push(radio.value);
            }

            if (radioGroups.size === 0) {
                throw new Error('Tidak ada pertanyaan radio button di #form_data (mungkin sudah terkunci)');
            }

            const pickedRatings = [];
            for (const [name, values] of radioGroups.entries()) {
                const picked = pickRatingForGroup(values, ratingMode);
                formData.set(name, picked);
                pickedRatings.push(picked);
            }

            const textareas = form.querySelectorAll('textarea');
            for (const ta of textareas) {
                if (ta.name && !formData.has(ta.name)) {
                    formData.set(ta.name, ta.value || '-');
                }
            }

            if (CONFIG.VALIDATE_ON_SUBMIT) {
                formData.set('isvalid', '1');
            }
            if (!formData.has('key')) {
                formData.set('key', dataId);
            }
            formData.set('act', 'save');

            const actionAttr = form.getAttribute('action');
            const postUrl = actionAttr ? new URL(actionAttr, getResponse.url).href : getResponse.url;

            console.log(`Submitting questionnaire (${radioGroups.size} questions, ratings=[${pickedRatings.join(',')}]): ${postUrl}`);

            const postResponse = await fetch(postUrl, {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded'
                },
                body: formData.toString()
            });

            if (!postResponse.ok) {
                throw new Error(`POST gagal (HTTP ${postResponse.status})`);
            }

            const postHtml = await postResponse.text();
            const postDoc = parseHtml(postHtml);
            const postError = extractErrorReason(postDoc, postResponse.url);
            if (postError) {
                throw new Error(postError);
            }

            const alertsText = Array.from(postDoc.querySelectorAll('.alert'))
                .map((el) => el.textContent.trim())
                .join(' | ');
            const redirectedToDetail = /\/data_angket\/detail\/\d+/.test(postResponse.url);
            const hasSuccessSignal =
                redirectedToDetail ||
                Boolean(postDoc.querySelector('.alert-success')) ||
                /berhasil|sudah divalidasi/i.test(alertsText);

            if (!hasSuccessSignal) {
                throw new Error(
                    `Server merespons HTTP 200 tanpa konfirmasi simpan (URL: ${postResponse.url}, alert: "${alertsText || 'none'}")`
                );
            }

            const savedIdMatch = postResponse.url.match(/\/data_angket\/detail\/(\d+)/);
            return {
                success: true,
                status: postResponse.status,
                savedId: savedIdMatch ? savedIdMatch[1] : dataId || null,
                questionsFilled: radioGroups.size,
                ratings: pickedRatings,
                alert: alertsText
            };
        } catch (error) {
            console.error('Error submitting questionnaire:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    function markQuestionnaireAsCompleted(button) {
        const row = button.closest('tr');
        if (row) {
            row.style.backgroundColor = '#ECFDF5';
            const diisiCell = row.querySelector('td:nth-child(5)');
            const validCell = row.querySelector('td:nth-child(6)');
            if (diisiCell) diisiCell.innerHTML = '<i class="fa fa-check" style="color:#14532D" title="Diisi"></i>';
            if (validCell && CONFIG.VALIDATE_ON_SUBMIT) {
                validCell.innerHTML = '<i class="fa fa-check" style="color:#14532D" title="Valid"></i>';
            }
        }
        button.classList.remove('btn-info', 'btn-danger');
        button.classList.add('btn-success');
        button.title = 'Selesai';
    }

    function markQuestionnaireAsError(button, reason) {
        const row = button.closest('tr');
        if (row) {
            row.style.backgroundColor = '#FEF2F2';
        }
        button.classList.remove('btn-info', 'btn-success');
        button.classList.add('btn-danger');
        button.title = reason || 'Terjadi kesalahan';
    }

    function q(selector) {
        return state.shadow ? state.shadow.querySelector(selector) : null;
    }

    function getSelectedRating() {
        const select = q('#aq-rating-select');
        if (!select) return CONFIG.DEFAULT_RATING;
        if (select.value === 'random_custom') {
            const minVal = q('#aq-rating-min')?.value || '1';
            const maxVal = q('#aq-rating-max')?.value || '4';
            const lo = Math.min(Number(minVal), Number(maxVal));
            const hi = Math.max(Number(minVal), Number(maxVal));
            return `random:${lo}-${hi}`;
        }
        return select.value;
    }

    function setFeedback(kind, title, detail, showReload = false) {
        const box = q('#aq-feedback');
        if (!box) return;
        if (!kind) {
            box.hidden = true;
            box.className = 'aq-feedback';
            box.innerHTML = '';
            return;
        }
        box.hidden = false;
        box.className = `aq-feedback aq-feedback--${kind}`;
        box.innerHTML = '';

        const strong = document.createElement('strong');
        strong.textContent = title;
        box.appendChild(strong);

        if (detail) {
            const p = document.createElement('p');
            p.textContent = detail;
            box.appendChild(p);
        }

        if (showReload) {
            const reloadBtn = document.createElement('button');
            reloadBtn.type = 'button';
            reloadBtn.className = 'aq-link-btn';
            reloadBtn.textContent = 'Muat ulang halaman';
            reloadBtn.addEventListener('click', () => location.reload());
            box.appendChild(reloadBtn);
        }
    }

    function updateHeaderMetrics() {
        const allButtons = getAllQuestionnaireButtons();
        const pendingButtons = getPendingQuestionnaireButtons();
        const completedCount = allButtons.length - pendingButtons.length;
        const npm = detectNpm();

        const npmEl = q('#aq-npm-value');
        const countEl = q('#aq-count-value');
        const summaryBar = q('#aq-summary-fill');
        const startBtn = q('#aq-start-btn');
        const testBtn = q('#aq-test-btn');
        const dockBtn = q('#aq-dock-btn');
        const formArea = q('#aq-form-area');
        const emptyBox = q('#aq-empty-state');
        const errorBox = q('#aq-error-state');

        if (npmEl) npmEl.textContent = npm || 'Tidak terbaca';
        if (countEl) countEl.textContent = `${completedCount} / ${allButtons.length} valid`;
        if (summaryBar) {
            const pct = allButtons.length > 0 ? Math.round((completedCount / allButtons.length) * 100) : 0;
            summaryBar.style.width = `${pct}%`;
        }
        if (dockBtn) {
            dockBtn.textContent = `KuesionerAuto (${pendingButtons.length} tersisa)`;
        }

        if (!npm) {
            if (errorBox) errorBox.hidden = false;
            if (emptyBox) emptyBox.hidden = true;
            if (formArea) formArea.hidden = true;
            return;
        }

        if (errorBox) errorBox.hidden = true;

        if (pendingButtons.length === 0 && !state.running) {
            if (emptyBox) emptyBox.hidden = false;
            if (formArea) formArea.hidden = true;
            return;
        }

        if (emptyBox) emptyBox.hidden = true;
        if (formArea) formArea.hidden = false;

        if (startBtn) {
            startBtn.textContent = `Isi Semua (${pendingButtons.length})`;
            startBtn.disabled = state.running || pendingButtons.length === 0;
        }
        if (testBtn) {
            testBtn.disabled = state.running || pendingButtons.length === 0;
        }
    }

    function showConfirmBox(mode) {
        const pendingButtons = getPendingQuestionnaireButtons();
        const npm = detectNpm();
        if (!npm || pendingButtons.length === 0 || state.running) return;

        const rating = getSelectedRating();
        const count = mode === 'single' ? 1 : pendingButtons.length;
        const estSeconds = Math.max(1, Math.ceil((count * CONFIG.DELAY_BETWEEN_QUESTIONNAIRES) / 1000));

        state.pendingAction = { mode, count, rating, npm };

        const confirmBox = q('#aq-confirm-box');
        const confirmText = q('#aq-confirm-text');
        if (!confirmBox || !confirmText) return;

        confirmText.textContent =
            mode === 'single'
                ? `Kirim 1 kuesioner pertama dengan nilai ${formatRatingLabel(rating)} dan langsung validasi (isvalid=1)?`
                : `Kirim ${count} kuesioner belum valid dengan nilai ${formatRatingLabel(rating)} (estimasi ~${estSeconds} detik) dan langsung validasi?`;

        setFeedback(null);
        confirmBox.hidden = false;
        q('#aq-confirm-ok')?.focus();
    }

    function hideConfirmBox() {
        state.pendingAction = null;
        const confirmBox = q('#aq-confirm-box');
        if (confirmBox) confirmBox.hidden = true;
    }

    function updateProgressView(current, total, courseLabel, successCount, errorCount, startTime) {
        const progressArea = q('#aq-progress-area');
        const bar = q('#aq-progress-bar');
        const fill = q('#aq-progress-fill');
        const statusText = q('#aq-progress-status');
        const courseText = q('#aq-progress-course');
        const statsText = q('#aq-progress-stats');

        if (!progressArea) return;
        progressArea.hidden = false;

        const pct = total > 0 ? Math.round((current / total) * 100) : 100;
        if (bar) {
            bar.setAttribute('aria-valuenow', String(current));
            bar.setAttribute('aria-valuemax', String(total));
        }
        if (fill) fill.style.width = `${pct}%`;
        if (statusText) statusText.textContent = `Memproses ${current} dari ${total} (${pct}%)`;
        if (courseText) courseText.textContent = courseLabel;

        const elapsed = Math.max(0, Math.round((Date.now() - startTime) / 1000));
        if (statsText) {
            statsText.textContent = `Berhasil: ${successCount} | Gagal: ${errorCount} | Waktu: ${elapsed} dtk`;
        }
    }

    async function processSingleQuestionnaire(button, index, total, options = {}) {
        const row = button.closest('tr');
        const nip = button.getAttribute('data-nip');
        const kelas = button.getAttribute('data-kelas');
        const { dataId, isValidated } = getRowStatus(button);
        const courseName = row?.querySelector('td:nth-child(3)')?.textContent?.trim() || 'Mata kuliah tidak dikenal';
        const teacherCell = row?.querySelector('td:nth-child(4)')?.textContent?.trim() || '';
        const teacherName = teacherCell.includes(' - ') ? teacherCell.split(' - ').slice(1).join(' - ') : teacherCell || 'Dosen';

        if (isValidated) {
            return { success: true, skipped: true };
        }

        const result = await submitQuestionnaire(nip, kelas, {
            npm: options.npm,
            dataId,
            rating: options.rating
        });

        if (result.success) {
            if (result.savedId) {
                button.setAttribute('data-id', result.savedId);
            }
            markQuestionnaireAsCompleted(button);
            return result;
        }

        markQuestionnaireAsError(button, result.error);
        return result;
    }

    async function runBatch(buttons, options = {}) {
        const npm = options.npm || detectNpm();
        const rating = options.rating || getSelectedRating();

        if (!npm || buttons.length === 0) {
            updateHeaderMetrics();
            return { successCount: 0, errorCount: 0 };
        }

        state.running = true;
        state.cancelRequested = false;
        hideConfirmBox();
        setFeedback(null);

        const startBtn = q('#aq-start-btn');
        const testBtn = q('#aq-test-btn');
        const stopBtn = q('#aq-stop-btn');
        const ratingSelect = q('#aq-rating-select');
        const minSelect = q('#aq-rating-min');
        const maxSelect = q('#aq-rating-max');

        if (startBtn) startBtn.disabled = true;
        if (testBtn) testBtn.disabled = true;
        if (ratingSelect) ratingSelect.disabled = true;
        if (minSelect) minSelect.disabled = true;
        if (maxSelect) maxSelect.disabled = true;
        if (stopBtn) {
            stopBtn.hidden = false;
            stopBtn.disabled = false;
        }

        const startTime = Date.now();
        let successCount = 0;
        let errorCount = 0;
        const errors = [];

        for (let i = 0; i < buttons.length; i++) {
            if (state.cancelRequested) break;

            const row = buttons[i].closest('tr');
            const courseName = row?.querySelector('td:nth-child(3)')?.textContent?.trim() || `Kuesioner #${i + 1}`;
            const teacherCell = row?.querySelector('td:nth-child(4)')?.textContent?.trim() || '';
            const teacherName = teacherCell.includes(' - ') ? teacherCell.split(' - ').slice(1).join(' - ') : teacherCell;
            const label = teacherName ? `${courseName} (${teacherName})` : courseName;

            updateProgressView(i + 1, buttons.length, label, successCount, errorCount, startTime);

            const result = await processSingleQuestionnaire(buttons[i], i, buttons.length, { npm, rating });
            if (result.success) {
                successCount++;
            } else {
                errorCount++;
                errors.push(`${courseName}: ${result.error}`);
            }

            updateProgressView(i + 1, buttons.length, label, successCount, errorCount, startTime);

            if (i < buttons.length - 1 && !state.cancelRequested) {
                await new Promise((resolve) => setTimeout(resolve, CONFIG.DELAY_BETWEEN_QUESTIONNAIRES));
            }
        }

        state.running = false;
        if (stopBtn) stopBtn.hidden = true;
        if (ratingSelect) ratingSelect.disabled = false;
        if (minSelect) minSelect.disabled = false;
        if (maxSelect) maxSelect.disabled = false;

        const totalTime = Math.max(1, Math.round((Date.now() - startTime) / 1000));
        if (state.cancelRequested) {
            setFeedback(
                'warn',
                `Dihentikan (${successCount} berhasil, ${errorCount} gagal dalam ${totalTime} dtk)`,
                'Kuesioner yang sudah dikirim tetap tersimpan di server. Muat ulang halaman untuk sinkronisasi tabel.',
                true
            );
        } else if (errorCount === 0) {
            setFeedback(
                'success',
                `Selesai: ${successCount} dari ${buttons.length} kuesioner tersimpan (${totalTime} dtk)`,
                'Muat ulang halaman untuk memastikan status Diisi dan Valid tercatat di server.',
                true
            );
        } else {
            setFeedback(
                'error',
                `Selesai dengan ${errorCount} kegagalan (${successCount} berhasil)`,
                errors.slice(0, 2).join(' | '),
                true
            );
        }

        updateHeaderMetrics();
        return { successCount, errorCount, errors };
    }

    function setMinimized(minimized) {
        state.minimized = minimized;
        const card = q('#aq-control-panel');
        const dock = q('#aq-dock-btn');
        if (card) card.hidden = minimized;
        if (dock) dock.hidden = !minimized;
    }

    function buildStyles() {
        return `
            :host {
                all: initial;
                --paper: #FAF7F2;
                --surface: #F1EBE0;
                --ink: #1C1917;
                --ink-muted: #57534E;
                --border: #D6CFC2;
                --control-border: #78716C;
                --accent: #14532D;
                --accent-hover: #0F3F22;
                --accent-active: #0B2E19;
                --success-bg: #ECFDF5;
                --error-ink: #991B1B;
                --error-bg: #FEF2F2;
                --warn-ink: #92400E;
                --warn-bg: #FFFBEB;
                font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
                color: var(--ink);
            }

            *, *::before, *::after {
                box-sizing: border-box;
            }

            button:not(:disabled),
            select:not(:disabled),
            label[for] {
                cursor: pointer;
            }

            button:disabled,
            select:disabled {
                cursor: not-allowed;
                opacity: 0.55;
            }

            button:focus-visible,
            select:focus-visible {
                outline: 2px solid var(--accent);
                outline-offset: 2px;
            }

            .aq-shell {
                position: fixed;
                top: 14px;
                right: 14px;
                z-index: 99999;
                max-width: calc(100vw - 28px);
                font-size: 14px;
                line-height: 1.45;
            }

            .aq-dock {
                min-height: 44px;
                padding: 8px 14px;
                border-radius: 8px;
                border: 1px solid var(--control-border);
                border-top: 3px solid var(--accent);
                background: var(--paper);
                color: var(--ink);
                font-family: "Segoe UI", system-ui, sans-serif;
                font-size: 13px;
                font-weight: 600;
                box-shadow: 0 8px 20px rgba(28, 25, 23, 0.14);
            }

            .aq-dock:hover {
                background: var(--surface);
            }

            .aq-card {
                width: 324px;
                max-width: 100%;
                background: var(--paper);
                border: 1px solid var(--border);
                border-top: 3px solid var(--accent);
                border-radius: 8px;
                box-shadow: 0 10px 28px rgba(28, 25, 23, 0.14);
                color: var(--ink);
                overflow: hidden;
            }

            .aq-header {
                display: flex;
                align-items: flex-start;
                justify-content: space-between;
                gap: 10px;
                padding: 14px 16px 12px;
                border-bottom: 1px solid var(--border);
            }

            .aq-brand {
                display: flex;
                align-items: center;
                gap: 9px;
                min-width: 0;
            }

            .aq-brand-mark {
                width: 28px;
                height: 28px;
                flex-shrink: 0;
                display: block;
            }

            .aq-title {
                margin: 0;
                font-family: Georgia, Cambria, "Times New Roman", serif;
                font-size: 17px;
                font-weight: 700;
                letter-spacing: -0.01em;
                color: var(--ink);
                line-height: 1.25;
            }

            .aq-subtitle {
                margin: 2px 0 0;
                font-size: 12px;
                color: var(--ink-muted);
            }

            .aq-header-actions {
                display: flex;
                gap: 4px;
                flex-shrink: 0;
            }

            .aq-icon-btn {
                width: 32px;
                height: 32px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                border: 1px solid transparent;
                border-radius: 6px;
                background: transparent;
                color: var(--ink-muted);
                padding: 0;
            }

            .aq-icon-btn:hover {
                background: var(--surface);
                border-color: var(--border);
                color: var(--ink);
            }

            .aq-meta {
                padding: 10px 16px 12px;
                background: var(--surface);
                border-bottom: 1px solid var(--border);
            }

            .aq-meta-row {
                display: flex;
                justify-content: space-between;
                align-items: baseline;
                gap: 8px;
                font-size: 12.5px;
            }

            .aq-meta-label {
                color: var(--ink-muted);
            }

            .aq-meta-val {
                font-weight: 600;
                font-variant-numeric: tabular-nums;
                color: var(--ink);
            }

            .aq-summary-track {
                margin-top: 8px;
                height: 6px;
                border-radius: 3px;
                background: var(--border);
                overflow: hidden;
            }

            .aq-summary-fill {
                height: 100%;
                width: 0%;
                background: var(--accent);
            }

            .aq-body {
                padding: 14px 16px 16px;
                display: flex;
                flex-direction: column;
                gap: 12px;
            }

            .aq-field {
                display: flex;
                flex-direction: column;
                gap: 5px;
            }

            .aq-label {
                font-size: 12.5px;
                font-weight: 600;
                color: var(--ink);
            }

            .aq-select {
                width: 100%;
                min-height: 40px;
                padding: 7px 10px;
                border: 1px solid var(--control-border);
                border-radius: 6px;
                background: #FFFFFF;
                color: var(--ink);
                font-family: inherit;
                font-size: 13px;
            }

            .aq-select:hover:not(:disabled) {
                border-color: var(--ink);
            }

            .aq-custom-range {
                display: flex;
                align-items: center;
                gap: 8px;
                margin-top: 4px;
            }

            .aq-custom-range[hidden] {
                display: none;
            }

            .aq-range-pair {
                flex: 1;
                display: flex;
                flex-direction: column;
                gap: 3px;
            }

            .aq-range-label {
                font-size: 11.5px;
                color: var(--ink-muted);
                font-weight: 600;
            }

            .aq-actions {
                display: flex;
                gap: 8px;
                margin-top: 2px;
            }

            .aq-btn {
                min-height: 44px;
                padding: 9px 12px;
                border-radius: 6px;
                font-family: inherit;
                font-size: 13px;
                font-weight: 600;
                border: 1px solid transparent;
                text-align: center;
            }

            .aq-btn--primary {
                flex: 1.4;
                background: var(--accent);
                color: #FFFFFF;
            }

            .aq-btn--primary:hover:not(:disabled) {
                background: var(--accent-hover);
            }

            .aq-btn--primary:active:not(:disabled) {
                background: var(--accent-active);
            }

            .aq-btn--secondary {
                flex: 1;
                background: var(--paper);
                color: var(--ink);
                border-color: var(--control-border);
            }

            .aq-btn--secondary:hover:not(:disabled) {
                background: var(--surface);
            }

            .aq-btn--danger {
                width: 100%;
                background: var(--error-bg);
                color: var(--error-ink);
                border-color: var(--error-ink);
            }

            .aq-btn--danger:hover:not(:disabled) {
                background: #FEE2E2;
            }

            .aq-confirm {
                background: var(--surface);
                border: 1px solid var(--control-border);
                border-radius: 6px;
                padding: 11px 12px;
                display: flex;
                flex-direction: column;
                gap: 10px;
            }

            .aq-confirm[hidden] {
                display: none;
            }

            .aq-confirm p {
                margin: 0;
                font-size: 12.5px;
                color: var(--ink);
            }

            .aq-confirm-actions {
                display: flex;
                gap: 8px;
            }

            .aq-progress {
                border-top: 1px solid var(--border);
                padding-top: 12px;
                display: flex;
                flex-direction: column;
                gap: 6px;
            }

            .aq-progress[hidden] {
                display: none;
            }

            .aq-progress-status {
                font-size: 12.5px;
                font-weight: 600;
                color: var(--ink);
            }

            .aq-progress-course {
                font-size: 12px;
                color: var(--ink-muted);
                word-break: break-word;
            }

            .aq-progress-track {
                height: 8px;
                border-radius: 4px;
                background: var(--border);
                overflow: hidden;
            }

            .aq-progress-fill {
                height: 100%;
                width: 0%;
                background: var(--accent);
            }

            .aq-progress-stats {
                font-size: 12px;
                font-variant-numeric: tabular-nums;
                color: var(--ink-muted);
            }

            .aq-state-box {
                padding: 12px;
                border-radius: 6px;
                border: 1px solid var(--border);
                background: var(--surface);
                display: flex;
                flex-direction: column;
                gap: 8px;
                font-size: 12.5px;
            }

            .aq-state-box[hidden] {
                display: none;
            }

            .aq-state-box--error {
                background: var(--error-bg);
                border-color: var(--error-ink);
                color: var(--error-ink);
            }

            .aq-state-box p {
                margin: 0;
            }

            .aq-feedback {
                padding: 10px 12px;
                border-radius: 6px;
                border: 1px solid var(--border);
                font-size: 12.5px;
                display: flex;
                flex-direction: column;
                gap: 4px;
            }

            .aq-feedback[hidden] {
                display: none;
            }

            .aq-feedback p {
                margin: 0;
                font-size: 12px;
            }

            .aq-feedback--success {
                background: var(--success-bg);
                border-color: var(--accent);
                color: var(--accent);
            }

            .aq-feedback--error {
                background: var(--error-bg);
                border-color: var(--error-ink);
                color: var(--error-ink);
            }

            .aq-feedback--warn {
                background: var(--warn-bg);
                border-color: var(--warn-ink);
                color: var(--warn-ink);
            }

            .aq-link-btn {
                align-self: flex-start;
                margin-top: 4px;
                padding: 4px 0;
                border: none;
                background: transparent;
                color: inherit;
                font-family: inherit;
                font-size: 12px;
                font-weight: 700;
                text-decoration: underline;
            }

            @media (prefers-reduced-motion: no-preference) {
                .aq-btn,
                .aq-dock,
                .aq-icon-btn {
                    transition: background-color 0.15s ease, border-color 0.15s ease;
                }
                .aq-summary-fill,
                .aq-progress-fill {
                    transition: width 0.25s ease;
                }
            }

            @media (max-width: 480px) {
                .aq-shell {
                    top: auto;
                    bottom: 10px;
                    right: 10px;
                    left: 10px;
                    max-width: none;
                }
                .aq-card {
                    width: 100%;
                }
            }
        `;
    }

    function addUIControls() {
        const existingHost = document.getElementById(HOST_ID);
        if (existingHost) existingHost.remove();

        const allButtons = getAllQuestionnaireButtons();
        if (allButtons.length === 0) {
            console.log('KuesionerAuto: tidak ada tombol kuesioner ([data-type="cedit"]) di halaman ini.');
            return;
        }

        const host = document.createElement('div');
        host.id = HOST_ID;
        const shadow = host.attachShadow({ mode: 'open' });
        state.shadow = shadow;
        state.minimized = false;
        state.pendingAction = null;

        const styleEl = document.createElement('style');
        styleEl.textContent = buildStyles();
        shadow.appendChild(styleEl);

        const shell = document.createElement('div');
        shell.className = 'aq-shell';
        shell.innerHTML = `
            <button id="aq-dock-btn" type="button" class="aq-dock" hidden>KuesionerAuto</button>
            <section id="aq-control-panel" class="aq-card" aria-label="Panel KuesionerAuto SIAKADU">
                <div class="aq-header">
                    <div class="aq-brand">
                        <svg class="aq-brand-mark" viewBox="0 0 128 128" width="28" height="28" fill="none" aria-hidden="true">
                            <rect x="6" y="6" width="116" height="116" rx="26" fill="#14532D"/>
                            <rect x="13" y="13" width="102" height="102" rx="20" stroke="#FAF7F2" stroke-opacity="0.22" stroke-width="2.5"/>
                            <path d="M34 62C38.5 70 49.5 70 54 62" stroke="#FAF7F2" stroke-width="7.5" stroke-linecap="round"/>
                            <path d="M74 62C78.5 70 89.5 70 94 62" stroke="#FAF7F2" stroke-width="7.5" stroke-linecap="round"/>
                            <path d="M56 84C60 88 68 88 72 84" stroke="#FAF7F2" stroke-width="6.5" stroke-linecap="round"/>
                            <path d="M84 28H99L84 44H99" stroke="#FAF7F2" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                        <div>
                            <h2 class="aq-title">KuesionerAuto</h2>
                            <p class="aq-subtitle">SIAKADU Universitas Lampung</p>
                        </div>
                    </div>
                    <div class="aq-header-actions">
                        <button id="aq-min-btn" type="button" class="aq-icon-btn" aria-label="Perkecil panel" title="Perkecil panel">
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                                <path d="M3 8.5H13" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
                            </svg>
                        </button>
                        <button id="aq-close-btn" type="button" class="aq-icon-btn" aria-label="Tutup panel" title="Tutup panel">
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                                <path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
                            </svg>
                        </button>
                    </div>
                </div>

                <div class="aq-meta">
                    <div class="aq-meta-row">
                        <span class="aq-meta-label">NPM</span>
                        <span id="aq-npm-value" class="aq-meta-val">-</span>
                    </div>
                    <div class="aq-meta-row" style="margin-top:4px;">
                        <span class="aq-meta-label">Status periode ini</span>
                        <span id="aq-count-value" class="aq-meta-val">0 / 0 valid</span>
                    </div>
                    <div class="aq-summary-track" aria-hidden="true">
                        <div id="aq-summary-fill" class="aq-summary-fill"></div>
                    </div>
                </div>

                <div class="aq-body">
                    <div id="aq-error-state" class="aq-state-box aq-state-box--error" hidden>
                        <strong>NPM tidak terdeteksi</strong>
                        <p>Pastikan halaman Kuesioner sudah termuat penuh, lalu muat ulang halaman.</p>
                        <button id="aq-error-reload" type="button" class="aq-btn aq-btn--secondary">Muat Ulang Halaman</button>
                    </div>

                    <div id="aq-empty-state" class="aq-state-box" hidden>
                        <strong>Semua kuesioner sudah valid</strong>
                        <p>Seluruh baris pada periode ini sudah terisi dan tervalidasi. Tidak ada yang perlu dikirim lagi.</p>
                        <button id="aq-empty-reload" type="button" class="aq-btn aq-btn--secondary">Muat Ulang Halaman</button>
                    </div>

                    <div id="aq-form-area">
                        <div class="aq-field">
                            <label class="aq-label" for="aq-rating-select">Pilihan Nilai</label>
                            <select id="aq-rating-select" class="aq-select">
                                <option value="4" ${CONFIG.DEFAULT_RATING === '4' ? 'selected' : ''}>4 - Sangat Baik (Excellent)</option>
                                <option value="3" ${CONFIG.DEFAULT_RATING === '3' ? 'selected' : ''}>3 - Baik (Good)</option>
                                <option value="2" ${CONFIG.DEFAULT_RATING === '2' ? 'selected' : ''}>2 - Cukup (Average)</option>
                                <option value="1" ${CONFIG.DEFAULT_RATING === '1' ? 'selected' : ''}>1 - Kurang (Poor)</option>
                                <option value="random_3_4" ${CONFIG.DEFAULT_RATING === 'random_3_4' ? 'selected' : ''}>Acak per soal: 3 s.d. 4</option>
                                <option value="random_2_4" ${CONFIG.DEFAULT_RATING === 'random_2_4' ? 'selected' : ''}>Acak per soal: 2 s.d. 4</option>
                                <option value="random_1_4" ${CONFIG.DEFAULT_RATING === 'random_1_4' ? 'selected' : ''}>Acak per soal: 1 s.d. 4</option>
                                <option value="random_custom">Acak rentang custom (Min s.d. Max)</option>
                            </select>

                            <div id="aq-custom-range" class="aq-custom-range" hidden>
                                <div class="aq-range-pair">
                                    <label class="aq-range-label" for="aq-rating-min">Min</label>
                                    <select id="aq-rating-min" class="aq-select">
                                        <option value="1">1</option>
                                        <option value="2">2</option>
                                        <option value="3" selected>3</option>
                                        <option value="4">4</option>
                                    </select>
                                </div>
                                <div class="aq-range-pair">
                                    <label class="aq-range-label" for="aq-rating-max">Max</label>
                                    <select id="aq-rating-max" class="aq-select">
                                        <option value="1">1</option>
                                        <option value="2">2</option>
                                        <option value="3">3</option>
                                        <option value="4" selected>4</option>
                                    </select>
                                </div>
                            </div>
                        </div>

                        <div class="aq-actions" style="margin-top:12px;">
                            <button id="aq-test-btn" type="button" class="aq-btn aq-btn--secondary">Uji 1</button>
                            <button id="aq-start-btn" type="button" class="aq-btn aq-btn--primary">Isi Semua</button>
                        </div>
                    </div>

                    <div id="aq-confirm-box" class="aq-confirm" role="alertdialog" aria-labelledby="aq-confirm-text" hidden>
                        <p id="aq-confirm-text"></p>
                        <div class="aq-confirm-actions">
                            <button id="aq-confirm-cancel" type="button" class="aq-btn aq-btn--secondary">Batal</button>
                            <button id="aq-confirm-ok" type="button" class="aq-btn aq-btn--primary">Lanjutkan</button>
                        </div>
                    </div>

                    <div id="aq-progress-area" class="aq-progress" aria-live="polite" hidden>
                        <div id="aq-progress-status" class="aq-progress-status">Menyiapkan...</div>
                        <div id="aq-progress-course" class="aq-progress-course"></div>
                        <div id="aq-progress-bar" class="aq-progress-track" role="progressbar" aria-valuemin="0" aria-valuenow="0" aria-valuemax="1">
                            <div id="aq-progress-fill" class="aq-progress-fill"></div>
                        </div>
                        <div id="aq-progress-stats" class="aq-progress-stats"></div>
                        <button id="aq-stop-btn" type="button" class="aq-btn aq-btn--danger" hidden>Hentikan Proses</button>
                    </div>

                    <div id="aq-feedback" class="aq-feedback" role="status" aria-live="polite" hidden></div>
                </div>
            </section>
        `;

        shadow.appendChild(shell);
        document.body.appendChild(host);

        const ratingSelect = q('#aq-rating-select');
        const customRangeRow = q('#aq-custom-range');
        ratingSelect?.addEventListener('change', () => {
            if (customRangeRow) {
                customRangeRow.hidden = ratingSelect.value !== 'random_custom';
            }
            hideConfirmBox();
        });

        q('#aq-min-btn')?.addEventListener('click', () => setMinimized(true));
        q('#aq-dock-btn')?.addEventListener('click', () => setMinimized(false));
        q('#aq-close-btn')?.addEventListener('click', () => {
            state.cancelRequested = true;
            host.remove();
            state.shadow = null;
        });

        q('#aq-error-reload')?.addEventListener('click', () => location.reload());
        q('#aq-empty-reload')?.addEventListener('click', () => location.reload());

        q('#aq-test-btn')?.addEventListener('click', () => showConfirmBox('single'));
        q('#aq-start-btn')?.addEventListener('click', () => showConfirmBox('all'));
        q('#aq-confirm-cancel')?.addEventListener('click', () => hideConfirmBox());

        q('#aq-confirm-ok')?.addEventListener('click', () => {
            const action = state.pendingAction;
            if (!action) return;
            const pending = getPendingQuestionnaireButtons();
            const targetButtons = action.mode === 'single' ? pending.slice(0, 1) : pending;
            runBatch(targetButtons, { npm: action.npm, rating: action.rating });
        });

        q('#aq-stop-btn')?.addEventListener('click', () => {
            state.cancelRequested = true;
            const stopBtn = q('#aq-stop-btn');
            if (stopBtn) {
                stopBtn.disabled = true;
                stopBtn.textContent = 'Menghentikan...';
            }
        });

        shadow.addEventListener('keydown', (ev) => {
            if (ev.key === 'Escape' && state.pendingAction) {
                hideConfirmBox();
            }
        });

        updateHeaderMetrics();
        console.log(`KuesionerAuto SIAKADU loaded: NPM=${detectNpm()}, pending=${getPendingQuestionnaireButtons().length}/${allButtons.length}`);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', addUIControls);
    } else {
        addUIControls();
    }

    window.autoQuestionnaire = {
        config: CONFIG,
        detectNpm,
        getPendingButtons: getPendingQuestionnaireButtons,
        processAll: (opts = {}) => runBatch(getPendingQuestionnaireButtons(), opts),
        testFirst: (opts = {}) => {
            const pending = getPendingQuestionnaireButtons();
            return pending[0] ? runBatch([pending[0]], opts) : null;
        },
        submit: submitQuestionnaire
    };
})();
