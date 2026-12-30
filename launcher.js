// KuesionerAuto SIAKADU UNILA - Auto Launcher (/siakad/* except list_angket & list_khs)
// Appears automatically when SIAKADU is detected so students can jump to Kuesioner or KHS in one click.

(function () {
    'use strict';

    const HOST_ID = 'aq-launcher-root';
    const MINIMIZED_KEY = 'aq_launcher_minimized';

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
                font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
                color: var(--ink);
            }

            *, *::before, *::after {
                box-sizing: border-box;
            }

            [hidden] {
                display: none !important;
            }

            a[href],
            button:not(:disabled) {
                cursor: pointer;
            }

            a:focus-visible,
            button:focus-visible {
                outline: 2px solid var(--accent);
                outline-offset: 2px;
            }

            .la-shell {
                position: fixed;
                bottom: 16px;
                right: 16px;
                z-index: 99999;
                max-width: calc(100vw - 32px);
                font-size: 13.5px;
                line-height: 1.45;
            }

            .la-dock {
                display: inline-flex;
                align-items: center;
                gap: 8px;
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

            .la-dock[hidden] {
                display: none;
            }

            .la-dock:hover {
                background: var(--surface);
            }

            .la-card {
                width: 288px;
                max-width: 100%;
                background: var(--paper);
                border: 1px solid var(--border);
                border-radius: 6px;
                box-shadow: 0 10px 28px rgba(17, 24, 39, 0.16);
                overflow: hidden;
            }

            .la-card[hidden] {
                display: none;
            }

            .la-header {
                display: flex;
                align-items: flex-start;
                justify-content: space-between;
                gap: 8px;
                padding: 12px 14px;
                background: var(--accent);
                color: #FFFFFF;
            }

            .la-brand {
                display: flex;
                align-items: center;
                gap: 9px;
                min-width: 0;
            }

            .la-title {
                margin: 0;
                font-size: 15px;
                font-weight: 700;
                color: #FFFFFF;
                line-height: 1.2;
            }

            .la-sub {
                margin: 2px 0 0;
                font-size: 11.5px;
                color: var(--header-muted);
            }

            .la-header-actions {
                display: flex;
                gap: 2px;
                flex-shrink: 0;
            }

            .la-icon-btn {
                width: 30px;
                height: 30px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                border: 1px solid transparent;
                border-radius: 4px;
                background: transparent;
                color: var(--header-muted);
                padding: 0;
            }

            .la-icon-btn:hover {
                background: rgba(255, 255, 255, 0.14);
                border-color: rgba(219, 234, 254, 0.35);
                color: #FFFFFF;
            }

            .la-icon-btn:focus-visible {
                outline: 2px solid #FFFFFF;
                outline-offset: 2px;
            }

            .la-body {
                padding: 12px 14px 14px;
                display: flex;
                flex-direction: column;
                gap: 8px;
            }

            .la-btn {
                display: flex;
                align-items: center;
                justify-content: center;
                min-height: 44px;
                padding: 9px 12px;
                border-radius: 6px;
                font-family: inherit;
                font-size: 13px;
                font-weight: 600;
                text-decoration: none;
                border: 1px solid transparent;
                text-align: center;
            }

            .la-btn--primary {
                background: var(--accent);
                color: #FFFFFF;
            }

            .la-btn--primary:hover {
                background: var(--accent-hover);
            }

            .la-btn--primary:active {
                background: var(--accent-active);
            }

            .la-btn--secondary {
                background: var(--paper);
                color: var(--ink);
                border-color: var(--control-border);
            }

            .la-btn--secondary:hover {
                background: var(--surface);
            }

            @media (prefers-reduced-motion: no-preference) {
                .la-btn,
                .la-dock,
                .la-icon-btn {
                    transition: background-color 0.15s ease, border-color 0.15s ease;
                }
            }

            @media (max-width: 480px) {
                .la-shell {
                    left: 10px;
                    right: 10px;
                    bottom: 10px;
                    max-width: none;
                }
                .la-card {
                    width: 100%;
                }
            }
        `;
    }

    function logoSvg(size) {
        return `<svg width="${size}" height="${size}" viewBox="0 0 128 128" fill="none" aria-hidden="true" style="border-radius:4px;border:1px solid rgba(219,234,254,0.45);flex-shrink:0;">
            <rect x="6" y="6" width="116" height="116" rx="22" fill="#0B3B8C"/>
            <rect x="13" y="13" width="102" height="102" rx="16" stroke="#DBEAFE" stroke-opacity="0.32" stroke-width="2.5"/>
            <path d="M34 62C38.5 70 49.5 70 54 62" stroke="#FFFFFF" stroke-width="7.5" stroke-linecap="round"/>
            <path d="M74 62C78.5 70 89.5 70 94 62" stroke="#FFFFFF" stroke-width="7.5" stroke-linecap="round"/>
            <path d="M56 84C60 88 68 88 72 84" stroke="#FFFFFF" stroke-width="6.5" stroke-linecap="round"/>
            <path d="M84 28H99L84 44H99" stroke="#DBEAFE" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`;
    }

    function mountLauncher() {
        const existing = document.getElementById(HOST_ID);
        if (existing) existing.remove();

        const host = document.createElement('div');
        host.id = HOST_ID;
        const shadow = host.attachShadow({ mode: 'open' });

        const styleEl = document.createElement('style');
        styleEl.textContent = buildStyles();
        shadow.appendChild(styleEl);

        let startMinimized = false;
        try {
            startMinimized = sessionStorage.getItem(MINIMIZED_KEY) === '1';
        } catch (_) {
            startMinimized = false;
        }

        const shell = document.createElement('div');
        shell.className = 'la-shell';
        shell.innerHTML = `
            <button id="la-dock-btn" type="button" class="la-dock" ${startMinimized ? '' : 'hidden'}>
                ${logoSvg(20)}
                <span>KuesionerAuto</span>
            </button>
            <section id="la-card" class="la-card" aria-label="Menu cepat KuesionerAuto SIAKADU" ${startMinimized ? 'hidden' : ''}>
                <div class="la-header">
                    <div class="la-brand">
                        ${logoSvg(26)}
                        <div>
                            <h2 class="la-title">KuesionerAuto</h2>
                            <p class="la-sub">SIAKADU terdeteksi</p>
                        </div>
                    </div>
                    <div class="la-header-actions">
                        <button id="la-min-btn" type="button" class="la-icon-btn" aria-label="Perkecil panel" title="Perkecil panel">
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                                <path d="M3 8.5H13" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
                            </svg>
                        </button>
                        <button id="la-close-btn" type="button" class="la-icon-btn" aria-label="Tutup panel" title="Tutup panel">
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                                <path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
                            </svg>
                        </button>
                    </div>
                </div>
                <div class="la-body">
                    <a class="la-btn la-btn--primary" href="/siakad/list_angket">Isi Kuesioner Otomatis</a>
                    <a class="la-btn la-btn--secondary" href="/siakad/list_khs">Buka Simulasi KHS &amp; IPK</a>
                </div>
            </section>
        `;

        shadow.appendChild(shell);
        document.body.appendChild(host);

        const card = shadow.querySelector('#la-card');
        const dock = shadow.querySelector('#la-dock-btn');

        function setMinimized(flag) {
            if (card) card.hidden = flag;
            if (dock) dock.hidden = !flag;
            try {
                sessionStorage.setItem(MINIMIZED_KEY, flag ? '1' : '0');
            } catch (_) {
                // ignore storage errors
            }
        }

        shadow.querySelector('#la-min-btn')?.addEventListener('click', () => setMinimized(true));
        dock?.addEventListener('click', () => setMinimized(false));
        shadow.querySelector('#la-close-btn')?.addEventListener('click', () => host.remove());
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', mountLauncher);
    } else {
        mountLauncher();
    }
})();
