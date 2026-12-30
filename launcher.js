// KuesionerAuto SIAKADU UNILA - Compact Quick Launcher (/siakad/* except list_angket & list_khs)

(function () {
    'use strict';

    const HOST_ID = 'aq-launcher-root';
    const MINIMIZED_KEY = 'aq_launcher_minimized';

    function buildStyles() {
        return `
            :host {
                all: initial;
                --bg: #FFFFFF;
                --surface: #F4F6F9;
                --ink: #111827;
                --ink-muted: #4B5563;
                --border: #D1D5DB;
                --accent: #0B3B8C;
                --accent-hover: #082D6B;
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
                outline-offset: -2px;
            }

            .la-shell {
                position: fixed;
                bottom: 14px;
                right: 14px;
                z-index: 99999;
                max-width: calc(100vw - 28px);
                font-size: 13px;
                line-height: 1.4;
            }

            .la-dock {
                min-height: 40px;
                padding: 8px 12px;
                border-radius: 4px;
                border: 1px solid var(--accent);
                background: var(--accent);
                color: #FFFFFF;
                font-family: inherit;
                font-size: 12.5px;
                font-weight: 600;
                box-shadow: 0 4px 12px rgba(17, 24, 39, 0.16);
            }

            .la-dock:hover {
                background: var(--accent-hover);
            }

            .la-card {
                width: 220px;
                max-width: 100%;
                background: var(--bg);
                border: 1px solid var(--border);
                border-radius: 4px;
                box-shadow: 0 4px 14px rgba(17, 24, 39, 0.14);
                overflow: hidden;
            }

            .la-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding: 8px 10px 8px 12px;
                background: var(--accent);
                color: #FFFFFF;
            }

            .la-title {
                margin: 0;
                font-size: 13px;
                font-weight: 700;
                color: #FFFFFF;
            }

            .la-actions {
                display: flex;
                gap: 2px;
            }

            .la-icon-btn {
                width: 28px;
                height: 28px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                border: 1px solid transparent;
                border-radius: 3px;
                background: transparent;
                color: var(--header-muted);
                padding: 0;
            }

            .la-icon-btn:hover {
                background: rgba(255, 255, 255, 0.14);
                color: #FFFFFF;
            }

            .la-icon-btn:focus-visible {
                outline: 2px solid #FFFFFF;
                outline-offset: -2px;
            }

            .la-nav {
                display: flex;
                flex-direction: column;
            }

            .la-link {
                display: block;
                padding: 10px 12px;
                color: var(--ink);
                text-decoration: none;
                font-size: 13px;
                font-weight: 600;
                border-bottom: 1px solid var(--border);
            }

            .la-link:last-child {
                border-bottom: none;
            }

            .la-link:hover {
                background: var(--surface);
                color: var(--accent);
            }

            @media (prefers-reduced-motion: no-preference) {
                .la-link,
                .la-dock,
                .la-icon-btn {
                    transition: background-color 0.12s ease, color 0.12s ease;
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
            <button id="la-dock-btn" type="button" class="la-dock" ${startMinimized ? '' : 'hidden'}>KuesionerAuto</button>
            <section id="la-card" class="la-card" aria-label="Menu KuesionerAuto SIAKADU" ${startMinimized ? 'hidden' : ''}>
                <div class="la-header">
                    <h2 class="la-title">KuesionerAuto</h2>
                    <div class="la-actions">
                        <button id="la-min-btn" type="button" class="la-icon-btn" aria-label="Perkecil panel" title="Perkecil">
                            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                                <path d="M3 8.5H13" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"/>
                            </svg>
                        </button>
                        <button id="la-close-btn" type="button" class="la-icon-btn" aria-label="Tutup panel" title="Tutup">
                            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                                <path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"/>
                            </svg>
                        </button>
                    </div>
                </div>
                <nav class="la-nav" aria-label="Menu SIAKADU">
                    <a class="la-link" href="/siakad/list_angket">Kuesioner</a>
                    <a class="la-link" href="/siakad/list_khs">Simulasi KHS</a>
                </nav>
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
                // ignore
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
