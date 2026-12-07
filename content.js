/* AlcoGym — rebrands algogym.ru in place. */

(() => {
  "use strict";
  
  const BEER = "🍺";
  const STYLE_ID = "alcogym-style";

  // Cat patrol: the engine lives in js/cat.js and is toggled via
  // window.alcogymCatPatrol. This flag remembers the stored preference.
  let catEnabled = true;

  const AUTH_EYEBROW = "ПОНЯТЬ. ПРОПИТЬ. ЗАБЫТЬ.";
  const HANGOVER_ICON =
    '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M5 4h11v14a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3Z"/><path d="M16 8h2a3 3 0 0 1 0 6h-2"/><path d="M9 8v6m4-6v6"/></svg>';

  // Text nodes inside these are user content or code; leave them alone.
  const SKIP_TAGS = new Set([
    "SCRIPT",
    "STYLE",
    "NOSCRIPT",
    "TEXTAREA",
    "INPUT",
    "CODE",
    "PRE",
  ]);

  const ATTRS = ["aria-label", "title", "alt", "placeholder"];

  let enabled = false;
  let started = false;

  /* ---------------------------------------------------------------- */
  /* Text helpers                                                      */
  /* ---------------------------------------------------------------- */

  // "algogym" -> "alcogym", "AlgoGym" -> "AlcoGym", "ALGOGYM" -> "ALCOGYM".
  // The first "g" becomes "c" and keeps its case.
  function rebrand(value) {
    return value.replace(/algogym/gi, (match) =>
      match.replace(/g/i, (letter) => (letter === "G" ? "C" : "c"))
    );
  }

  function fixTextNode(node) {
    const value = node.nodeValue;
    if (!value || !/algogym/i.test(value)) return;
    const next = rebrand(value);
    if (next !== value) node.nodeValue = next;
  }

  function fixAttribute(el, name) {
    const value = el.getAttribute(name);
    if (!value || !/algogym/i.test(value)) return;
    el.setAttribute(name, rebrand(value));
  }

  /* ---------------------------------------------------------------- */
  /* Logo                                                              */
  /* ---------------------------------------------------------------- */

  // The wordmark is split as .brand-name > "Algo" + <span>"Gym"</span>,
  // so plain text-node replacement can't see it. Rebuild it instead.
  function fixBrandName(el) {
    if (el.dataset.alcogymName === "1" && !/algogym/i.test(el.textContent || "")) {
      return;
    }
    const original = el.textContent || "";
    if (!/algogym/i.test(original)) return;

    el.dataset.alcogymName = "1";
    const label = rebrand(original);

    if (/gym$/i.test(label)) {
      const accent = document.createElement("span");
      accent.textContent = label.slice(-3);
      el.replaceChildren(document.createTextNode(label.slice(0, -3)), accent);
    } else {
      el.textContent = label;
    }
  }

  // The mark itself is a purple tile with an SVG (code brackets).
  function fixBrandMark(el) {
    if (el.dataset.alcogymMark === "1" && el.textContent === BEER) return;
    el.dataset.alcogymMark = "1";
    el.textContent = BEER;
    el.setAttribute("aria-hidden", "true");
  }

  function fixIcons() {
    let iconUrl;
    try {
      iconUrl = browser.runtime.getURL("icons/icon.svg");
    } catch {
      iconUrl = chrome.runtime.getURL("icons/icon.svg");
    }

    for (const link of document.querySelectorAll('link[rel~="icon"]')) {
      if (link.href !== iconUrl) link.href = iconUrl;
    }

    const description = document.querySelector('meta[name="description"]');
    if (description) fixAttribute(description, "content");
  }

  // Extra jokes for the login/register screen (the SPA re-renders it often).
  function fixAuthIntro() {
    const intro = document.querySelector(".auth-intro");
    if (!intro) return;

    // The current login screen dropped the original eyebrow, so put it back
    // above the heading. Wait for the heading if the intro is still empty.
    let eyebrow = intro.querySelector(".eyebrow");
    if (!eyebrow) {
      const heading = intro.querySelector("h1");
      if (heading) {
        eyebrow = document.createElement("div");
        eyebrow.className = "eyebrow";
        intro.insertBefore(eyebrow, heading);
      }
    }
    if (eyebrow && eyebrow.textContent !== AUTH_EYEBROW) {
      eyebrow.textContent = AUTH_EYEBROW;
    }

    // The heading used to be "Алгоритмы, которые остаются в памяти."; it is
    // now "Тренажёр алгоритмов". Match either form (and any future wording
    // that still mentions algorithms) without depending on the exact phrase.
    const heading = intro.querySelector("h1");
    if (heading && /алгоритм/i.test(heading.textContent || "")) {
      // Keep spaces around the <br>s: the site hides them on narrow screens.
      heading.replaceChildren(
        "Алкоголь, ",
        document.createElement("br"),
        "который остаётся ",
        document.createElement("br"),
        "в почках."
      );
    }

    const features = intro.querySelector(".auth-features");
    if (features && !features.querySelector("[data-alcogym-hangover]")) {
      const item = document.createElement("span");
      item.dataset.alcogymHangover = "1";
      item.innerHTML = HANGOVER_ICON + "Жёсткий отходняк";
      features.append(item);
    }
  }

  /* ---------------------------------------------------------------- */
  /* DOM walk                                                          */
  /* ---------------------------------------------------------------- */

  function processNode(node) {
    if (!node) return;

    if (node.nodeType === Node.TEXT_NODE) {
      fixTextNode(node);
      return;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) return;
    if (SKIP_TAGS.has(node.tagName)) return;

    if (node.classList) {
      if (node.classList.contains("brand-name")) fixBrandName(node);
      if (node.classList.contains("brand-mark")) fixBrandMark(node);
    }

    for (const name of ATTRS) fixAttribute(node, name);

    // Meta tags (description, og:*, twitter:*) live in attributes.
    if (node.tagName === "META") fixAttribute(node, "content");
  }

  function walk(root) {
    if (!root) return;

    const start =
      root.nodeType === Node.DOCUMENT_NODE ? root.documentElement : root;
    if (!start) return;
    if (start.nodeType === Node.ELEMENT_NODE && SKIP_TAGS.has(start.tagName)) {
      return;
    }

    processNode(start);

    const walker = document.createTreeWalker(
      start,
      NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
      {
        acceptNode(node) {
          if (
            node.nodeType === Node.ELEMENT_NODE &&
            SKIP_TAGS.has(node.tagName)
          ) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        },
      }
    );

    let node;
    while ((node = walker.nextNode())) processNode(node);
  }

  /* ---------------------------------------------------------------- */
  /* Styling                                                           */
  /* ---------------------------------------------------------------- */

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      .brand-mark[data-alcogym-mark="1"] {
        font-size: 21px;
        line-height: 1;
        font-family: "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif;
      }
      .auth-brand .brand-mark[data-alcogym-mark="1"] {
        font-size: 26px;
      }
      .brand-mark[data-alcogym-mark="1"] svg {
        display: none;
      }
      .catalog-stats {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        margin: 9px 0 0;
        font-size: 9px;
        color: var(--ink, #2a2f45);
      }
      .catalog-stats span {
        display: inline-flex;
        align-items: baseline;
        gap: 5px;
      }
      .catalog-stats b {
        font-weight: 600;
        color: var(--ink, #2a2f45);
      }

      /* Double the code editor height. The site uses
         max(480px, 60vh) / max(960px, 90vh) on desktop and
         max(380px, 45vh) / max(750px, 80vh) on narrow screens. */
      .editor-body,
      .code-input {
        min-height: max(960px, 120vh) !important;
      }
      .code-input {
        max-height: max(1920px, 180vh) !important;
      }
      @media (max-width: 760px) {
        .editor-body,
        .code-input {
          min-height: max(760px, 90vh) !important;
        }
        .code-input {
          max-height: max(1500px, 160vh) !important;
        }
      }

      /* Pin the training timer to the top of the screen. The vertical
         padding is removed and the timer label/value share a row, which
         halves the card height while fonts and buttons keep their size. */
      .card.timer-bar {
        position: fixed !important;
        top: 0;
        right: 0;
        /* Start after the fixed sidebar so the two never overlap. */
        left: 224px;
        z-index: 70;
        margin: 0 !important;
        padding: 0 20px !important;
        border-radius: 0;
        border-top: 0;
        border-left: 0;
        border-right: 0;
        box-shadow: 0 6px 18px #22243a1f;
        height: 45px !important;
      }
      .card.timer-bar > div:first-child {
        display: flex;
        align-items: baseline;
        gap: 10px;
      }
      .card.timer-bar .timer-value {
        margin-top: 0;
      }
      @media (max-width: 1250px) {
        .card.timer-bar {
          left: 210px;
        }
      }
      @media (max-width: 760px) {
        .card.timer-bar {
          left: 0;
          padding: 0 14px !important;
        }
        .card.timer-bar > div:first-child {
          gap: 7px;
        }
      }
    `;
    (document.head || document.documentElement).append(style);
  }

  /* ---------------------------------------------------------------- */
  /* Cringe mode: Ridiculous Coding + red VS Code-like theme           */
  /* ---------------------------------------------------------------- */

  const RED_ATTR = "data-alcogym-theme";
  const THEME_TOGGLE_ATTR = "data-alcogym-theme-toggle";
  const THEME_STORAGE_KEY = "algogym.theme.v1";
  const THEME_STYLE_ID = "alcogym-theme-style";
  const CRINGE_STYLE_ID = "alcogym-cringe-style";
  const CRINGE_BASE_XP = 50;

  let cringeEnabled = false;
  let cringeDesired = false;
  let cringeObserver = null;
  let cringeSetupTimer = 0;
  let cringeSaveTimer = 0;
  let cringePagehideBound = false;
  let cringeProgressLoaded = false;
  let cringeXp = 0;
  let cringeLevel = 1;
  let cringeXpNext = 2 * CRINGE_BASE_XP;
  let cringeXpLevelStart = 0;
  let cringeAudio = null;
  let cringePitch = 0;
  let cringePitchTimer = 0;
  let cringeLastBlip = 0;
  let cringeLastBoom = 0;

  const cringeAttachedEditors = new WeakSet();
  const cringeEditorStates = new WeakMap();
  const cringeShakes = new WeakMap();

  const RED_THEME_CSS = `
    /* A VS Code "dark red" inspired palette. */
    :root[${RED_ATTR}="red"] {
      color-scheme: dark !important;
      --bg: #0d0808 !important;
      --paper: #171010 !important;
      --ink: #ffdede !important;
      --muted: #c78f8f !important;
      --line: #3c1e1e !important;
      --purple: #ff4b4b !important;
      --purple-light: #331111 !important;
      --green: #7ce0a0 !important;
      --orange: #ffa45c !important;
      --primary: #d62828 !important;
      --surface-2: #241313 !important;
      --accent-fill: #c62828 !important;
      --shadow: 0 5px 24px #00000080 !important;
      --border: #4a2222 !important;
      --surface: #171010 !important;
    }
    :root[${RED_ATTR}="red"] body {
      background: var(--bg) !important;
      color: var(--ink) !important;
    }
    :root[${RED_ATTR}="red"] a,
    :root[${RED_ATTR}="red"] .text-link {
      color: #ff6b6b !important;
    }
    :root[${RED_ATTR}="red"] :is(.sidebar, .topbar, dialog) {
      background: var(--paper) !important;
      border-color: var(--line) !important;
      color: var(--ink) !important;
    }
    :root[${RED_ATTR}="red"] .topbar {
      background: #171010dd !important;
    }
    :root[${RED_ATTR}="red"] :is(.card, .stat-card, .topic-card, .sidebar-top-five,
      .editor-clipboard-panel, .no-results, .personal-record-card) {
      background: var(--paper) !important;
      border-color: var(--line) !important;
    }
    :root[${RED_ATTR}="red"] :is(.hero, .active-banner, .notice.purple) {
      background: #2a0f0f !important;
      border-color: #4a1c1c !important;
      color: #ffb3b3 !important;
    }
    :root[${RED_ATTR}="red"] .hero p,
    :root[${RED_ATTR}="red"] .hero .eyebrow {
      color: #d99a9a !important;
    }
    :root[${RED_ATTR}="red"] :is(.eyebrow, .brand-name span, .topic-actions .button,
      .nav-item.active) {
      color: #ff6b6b !important;
    }
    :root[${RED_ATTR}="red"] .brand-mark,
    :root[${RED_ATTR}="red"] .button.primary,
    :root[${RED_ATTR}="red"] .week-day.done {
      background: var(--primary) !important;
      color: #fff !important;
      border-color: var(--primary) !important;
      box-shadow: 0 4px 10px #d6282833 !important;
    }
    :root[${RED_ATTR}="red"] .button.secondary {
      background: #3a1414 !important;
      color: #ff8a8a !important;
    }
    :root[${RED_ATTR}="red"] .button.outline {
      background: #211313 !important;
      border-color: #5a2b2b !important;
      color: #ffb3b3 !important;
    }
    :root[${RED_ATTR}="red"] :is(.nav-item, .breadcrumbs, .breadcrumbs b) {
      color: var(--muted) !important;
    }
    :root[${RED_ATTR}="red"] .nav-item.active {
      background: #3a1414 !important;
    }
    :root[${RED_ATTR}="red"] .nav-item:not(.active):hover {
      background: #241414 !important;
    }
    :root[${RED_ATTR}="red"] :is(.field input, .search-box input, select,
      .admin-filters input, .admin-filters select, .admin-revoke textarea,
      .social-compose textarea, .editor-clipboard-text,
      .custom-test-panel textarea) {
      background: #1c1111 !important;
      color: var(--ink) !important;
      border-color: #4a2626 !important;
    }
    :root[${RED_ATTR}="red"] :is(input, textarea)::placeholder {
      color: #8c5f5f !important;
      opacity: 1 !important;
    }
    :root[${RED_ATTR}="red"] :is(.badge, .segmented, .week-day, .interval-note,
      .example-box, .lesson-summary, .sidebar-tip) {
      background: var(--surface-2) !important;
      border-color: var(--line) !important;
    }
    :root[${RED_ATTR}="red"] .badge {
      color: #d99a9a !important;
    }
    :root[${RED_ATTR}="red"] :is(.badge.learned, .week-day.protected) {
      background: #12301f !important;
      color: #a7efc4 !important;
    }
    :root[${RED_ATTR}="red"] .week-day.today {
      background: var(--purple-light) !important;
      border-color: #ff6b6b !important;
      color: #ff8a8a !important;
    }
    :root[${RED_ATTR}="red"] :is(.notice, .prototype-pill, .due-badge,
      #custom-run-stale, #custom-run-truncated) {
      background: #2f1b0f !important;
      border-color: #6b4420 !important;
      color: #ffcf9a !important;
    }
    :root[${RED_ATTR}="red"] .notice.neutral {
      background: var(--surface-2) !important;
      border-color: var(--line) !important;
      color: var(--muted) !important;
    }
    :root[${RED_ATTR}="red"] .notice.success {
      background: #12301f !important;
      border-color: #2d6b45 !important;
      color: #a7efc4 !important;
    }
    :root[${RED_ATTR}="red"] :is(.topic-symbol.purple, .topic-symbol.blue,
      .topic-symbol.green, .topic-symbol.orange, .topic-symbol.pink,
      .topic-symbol.cyan) {
      background: #331616 !important;
      color: #ff8a8a !important;
    }
    :root[${RED_ATTR}="red"] .topic-card:hover {
      border-color: #7a3030 !important;
    }
    :root[${RED_ATTR}="red"] .topic-card.is-learned {
      background: #3a1a1a !important;
      border-color: #6b2a2a !important;
      color: var(--ink) !important;
    }
    :root[${RED_ATTR}="red"] :is(.record-rank, .round-rank, .record-next-place) {
      background: #3a1414 !important;
      color: #ff8a8a !important;
    }
    :root[${RED_ATTR}="red"] :is(.avatar, .flame) {
      background: #4a1f1f !important;
      color: #ffb3b3 !important;
    }
    :root[${RED_ATTR}="red"] :is(.stat-value small, .stat-caption, .streak-sub,
      .week-label, .shield-note, .topic-description, .topic-meta, .footer,
      .footer button, .interval-note p, .interval-dots, .dialog-points li,
      .auth-features) {
      color: var(--muted) !important;
    }
    :root[${RED_ATTR}="red"] .filter-tab.active {
      background: #241414 !important;
      border-color: #5a2a2a !important;
      color: #ff6b6b !important;
    }
    :root[${RED_ATTR}="red"] .segmented button.active {
      background: #331111 !important;
      color: #ffb3b3 !important;
    }
    :root[${RED_ATTR}="red"] .review-table th {
      background: #211313 !important;
      color: #ffc9c9 !important;
    }
    :root[${RED_ATTR}="red"] .review-table tbody tr:nth-child(even) {
      background: #1c1111 !important;
    }
    :root[${RED_ATTR}="red"] .review-table tbody :is(tr.my-rank, tr.highlight) {
      background: #331111 !important;
    }
    :root[${RED_ATTR}="red"] #toast {
      background: #3a1414 !important;
      color: #ffe0e0 !important;
      border: 1px solid #6b2a2a !important;
    }
    :root[${RED_ATTR}="red"] dialog::backdrop {
      background: #000000aa !important;
    }
    :root[${RED_ATTR}="red"] :is(button, a, input, select, textarea):focus-visible {
      outline-color: #ff6b6b !important;
    }

    /* Editor: monospace, dark crimson, red caret. */
    :root[${RED_ATTR}="red"] .editor-panel {
      background: #100a0a !important;
      border-color: #4a1f1f !important;
    }
    :root[${RED_ATTR}="red"] .editor-toolbar {
      background: #1a0e0e !important;
      border-color: #4a1f1f !important;
    }
    :root[${RED_ATTR}="red"] .file-tab {
      color: #ffb3b3 !important;
    }
    :root[${RED_ATTR}="red"] .file-tab .dot {
      color: #ff3b30 !important;
    }
    :root[${RED_ATTR}="red"] .editor-toolbar select {
      background: #2a1414 !important;
      border-color: #5a2a2a !important;
      color: #ffc2c2 !important;
    }
    :root[${RED_ATTR}="red"] .line-numbers {
      color: #8e4d4d !important;
    }
    :root[${RED_ATTR}="red"] .code-input {
      color: #ffbdbd !important;
      caret-color: #ff3b30 !important;
    }
    :root[${RED_ATTR}="red"] .code-highlight {
      color: #ffbdbd !important;
    }
    :root[${RED_ATTR}="red"] .code-input::placeholder {
      color: #8e5c5c !important;
    }
    :root[${RED_ATTR}="red"] .code-input.has-syntax-highlight {
      color: transparent !important;
      -webkit-text-fill-color: transparent !important;
      caret-color: #ff3b30 !important;
    }
    :root[${RED_ATTR}="red"] .code-input.has-syntax-highlight::selection {
      background: #7a2020aa !important;
      color: transparent !important;
      -webkit-text-fill-color: transparent !important;
    }
    :root[${RED_ATTR}="red"] .syntax-keyword { color: #ff7b7b !important; }
    :root[${RED_ATTR}="red"] .syntax-string { color: #ffb86b !important; }
    :root[${RED_ATTR}="red"] .syntax-comment { color: #a66a6a !important; }
    :root[${RED_ATTR}="red"] .syntax-number { color: #ffd166 !important; }
    :root[${RED_ATTR}="red"] .syntax-operator { color: #ff9e9e !important; }
    :root[${RED_ATTR}="red"] .syntax-builtin { color: #ff8fab !important; }
    :root[${RED_ATTR}="red"] .syntax-preprocessor { color: #ffa94d !important; }
    :root[${RED_ATTR}="red"] .editor-status {
      background: #1a0e0e !important;
      border-color: #4a1f1f !important;
      color: #cf9a9a !important;
    }

    /* Three-position theme switch: light (left), dark (middle), red (right). */
    .theme-switch[data-alcogym-theme-toggle] .theme-switch-track {
      display: flex;
      align-items: center;
      border-color: #a09ab0 !important;
      background: linear-gradient(
        90deg,
        #e7e3ef 0 33.33%,
        #8061cf 33.33% 66.66%,
        #c62828 66.66% 100%
      ) !important;
    }
    .theme-switch[data-alcogym-theme-toggle] .theme-switch-thumb {
      width: 8px;
      height: 8px;
      flex: none;
      background: #fff !important;
      transition: transform 0.18s, background-color 0.18s;
    }
    .theme-switch[data-alcogym-theme-toggle][data-alcogym-theme="light"] .theme-switch-thumb {
      transform: translateX(0) !important;
    }
    .theme-switch[data-alcogym-theme-toggle][data-alcogym-theme="dark"] .theme-switch-thumb {
      background: #d9ccff !important;
      transform: translateX(9px) !important;
    }
    .theme-switch[data-alcogym-theme-toggle][data-alcogym-theme="red"] .theme-switch-thumb {
      background: #ff6b6b !important;
      transform: translateX(18px) !important;
    }
  `;

  const CRINGE_FX_CSS = `
    /* Ridiculous Coding XP status bar. */
    .alcogym-cringe-hud {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 17px;
      background: #1a0e0e;
      border-top: 1px solid #4a1f1f;
      color: #ffb3b3;
      font: 10px/1.2 "JetBrains Mono", Consolas, monospace;
      user-select: none;
    }
    .alcogym-cringe-hud .alcogym-cringe-rocket {
      font-size: 13px;
      line-height: 1;
    }
    .alcogym-cringe-hud .alcogym-cringe-level {
      white-space: nowrap;
      color: #ff6b6b;
      font-weight: 700;
    }
    .alcogym-cringe-hud .alcogym-cringe-bar {
      flex: 1;
      min-width: 40px;
      height: 7px;
      border-radius: 999px;
      background: #2a1414;
      overflow: hidden;
    }
    .alcogym-cringe-hud .alcogym-cringe-bar i {
      display: block;
      width: 0;
      height: 100%;
      border-radius: inherit;
      background: linear-gradient(90deg, #ff8a00, #ff00e5);
      transition: width 0.15s linear;
    }
    .alcogym-cringe-hud .alcogym-cringe-xp {
      white-space: nowrap;
      color: #c78f8f;
    }
    .alcogym-cringe-hud .alcogym-cringe-reset {
      flex: none;
      width: 20px;
      height: 20px;
      padding: 0;
      border: 1px solid #5a2a2a;
      border-radius: 5px;
      background: #241313;
      color: #ff8a8a;
      font: 12px/1 monospace;
      cursor: pointer;
    }
    .alcogym-cringe-hud .alcogym-cringe-reset:hover {
      background: #3a1414;
    }

    /* Transient effects above the textarea. */
    .alcogym-cringe-fx-layer {
      position: absolute;
      inset: 0;
      overflow: hidden;
      pointer-events: none;
      z-index: 5;
    }
    .alcogym-cringe-fx {
      position: absolute;
      pointer-events: none;
      user-select: none;
      will-change: transform, opacity;
    }
    .alcogym-cringe-fx-blip {
      font: 700 13px/1 "JetBrains Mono", Consolas, monospace;
      color: #fff;
      /* A dark near-outline keeps the bright letter readable on light
         backgrounds; the colored glow still reads on dark ones. */
      text-shadow:
        0 0 1px #000,
        0 0 3px #000,
        0 0 8px var(--fx-color, #f0f),
        0 0 14px var(--fx-color, #f0f);
      transform: translate(-50%, -100%);
    }
    .alcogym-cringe-fx-blip::before {
      content: "";
      position: absolute;
      left: 50%;
      top: 50%;
      width: 15px;
      height: 15px;
      border-radius: 50%;
      background: radial-gradient(circle, #fff 0%, var(--fx-color, #f0f) 45%, transparent 72%);
      transform: translate(-50%, -50%);
      z-index: -1;
      opacity: 0.9;
    }
    .alcogym-cringe-fx-boom {
      width: 24px;
      height: 24px;
      transform: translate(-50%, -50%);
    }
    .alcogym-cringe-fx-boom::before {
      content: "";
      display: block;
      width: 100%;
      height: 100%;
      background: #ff3b30;
      clip-path: polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%,
        50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%);
      filter: drop-shadow(0 0 7px #ff3b30);
    }
    .alcogym-cringe-fx-label {
      position: absolute;
      left: 50%;
      top: -1.2em;
      transform: translateX(-50%);
      white-space: nowrap;
      font: 700 10px/1 "JetBrains Mono", Consolas, monospace;
      color: var(--fx-color, #ff5252);
      text-shadow: 0 0 6px #000;
    }
    .alcogym-cringe-fx-newline {
      font: 700 16px/1 "JetBrains Mono", Consolas, monospace;
      color: #5fe3ff;
      text-shadow: 0 0 8px #5fe3ff;
      transform: translate(-50%, -100%);
    }
    .alcogym-cringe-fireworks {
      position: fixed;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: 99999;
    }
  `;

  function injectThemeStyle() {
    if (document.getElementById(THEME_STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = THEME_STYLE_ID;
    style.textContent = RED_THEME_CSS;
    (document.head || document.documentElement).append(style);
  }

  function injectCringeStyle() {
    if (document.getElementById(CRINGE_STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = CRINGE_STYLE_ID;
    style.textContent = CRINGE_FX_CSS;
    (document.head || document.documentElement).append(style);
  }

  /* ---------------------------------------------------------------- */
  /* Theme switcher: light -> dark -> red -> light                     */
  /* ---------------------------------------------------------------- */

  let desiredTheme = "light";
  let themeGuardObserver = null;
  let themeControlObserver = null;
  let themeSyncQueued = false;

  function normalizeTheme(value) {
    return value === "dark" || value === "red" ? value : "light";
  }

  function readStoredTheme() {
    try {
      return normalizeTheme(localStorage.getItem(THEME_STORAGE_KEY));
    } catch {
      return "light";
    }
  }

  function currentTheme() {
    const root = document.documentElement;
    if (!root) return desiredTheme;
    if (root.getAttribute(RED_ATTR) === "red") return "red";
    return root.getAttribute("data-theme") === "dark" ? "dark" : "light";
  }

  function setAttributeIfChanged(element, name, value) {
    if (element.getAttribute(name) !== value) element.setAttribute(name, value);
  }

  function syncThemeControls(theme = currentTheme()) {
    const red = theme === "red";
    const dark = theme === "dark" || red;
    const controls = document.querySelectorAll(
      `[data-theme-toggle], [${THEME_TOGGLE_ATTR}]`
    );
    for (const control of controls) {
      // The site handles [data-theme-toggle] clicks itself and only knows two
      // themes. Move the hook to our own attribute so we own the cycle.
      if (control.hasAttribute("data-theme-toggle")) {
        control.removeAttribute("data-theme-toggle");
        control.setAttribute(THEME_TOGGLE_ATTR, "");
      }
      setAttributeIfChanged(control, "aria-checked", String(dark));
      setAttributeIfChanged(control, RED_ATTR, theme);
      if (red) {
        setAttributeIfChanged(control, "aria-label", "Тема: красная");
        setAttributeIfChanged(
          control,
          "title",
          "Переключить на светлую тему"
        );
      } else {
        setAttributeIfChanged(
          control,
          "aria-label",
          dark ? "Тема: тёмная" : "Тема: светлая"
        );
        setAttributeIfChanged(
          control,
          "title",
          dark ? "Переключить на красную тему" : "Переключить на тёмную тему"
        );
      }
    }
  }

  function applyThemeState(value, { persist = false } = {}) {
    const theme = normalizeTheme(value);
    desiredTheme = theme;
    const root = document.documentElement;
    if (!root) return theme;

    // Red reuses the site's dark palette as a base so every dark-mode rule
    // keeps working; RED_ATTR then layers the red palette on top.
    const base = theme === "light" ? "light" : "dark";
    if (root.dataset.theme !== base) root.dataset.theme = base;
    if (theme === "red") {
      if (root.getAttribute(RED_ATTR) !== "red") {
        root.setAttribute(RED_ATTR, "red");
      }
    } else if (root.hasAttribute(RED_ATTR)) {
      root.removeAttribute(RED_ATTR);
    }
    if (root.style.colorScheme !== base) root.style.colorScheme = base;

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute(
        "content",
        theme === "red" ? "#1a0e0e" : theme === "dark" ? "#11131b" : "#f6f7fb"
      );
    }

    syncThemeControls(theme);

    if (persist) {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, theme);
      } catch {}
    }
    return theme;
  }

  function cycleTheme() {
    const theme = currentTheme();
    applyThemeState(
      theme === "light" ? "dark" : theme === "dark" ? "red" : "light",
      { persist: true }
    );
  }

  function handleThemeClick(event) {
    const control = event.target?.closest?.(`[${THEME_TOGGLE_ATTR}]`);
    if (!control || control.disabled) return;
    event.preventDefault();
    cycleTheme();
  }

  function themeMatches(root, theme) {
    const base = theme === "light" ? "light" : "dark";
    const red = theme === "red";
    return (
      root.getAttribute("data-theme") === base &&
      (root.getAttribute(RED_ATTR) === "red") === red
    );
  }

  function enforceTheme() {
    const root = document.documentElement;
    if (!root) return;
    if (!themeMatches(root, desiredTheme)) {
      // The site's bootstrap and storage handler only understand light/dark
      // and can overwrite "red". Keep our selection and persist it again.
      applyThemeState(desiredTheme, { persist: true });
      return;
    }
    const scheme = desiredTheme === "light" ? "light" : "dark";
    if (root.style.colorScheme !== scheme) root.style.colorScheme = scheme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      const color =
        desiredTheme === "red"
          ? "#1a0e0e"
          : desiredTheme === "dark"
          ? "#11131b"
          : "#f6f7fb";
      if (meta.getAttribute("content") !== color) {
        meta.setAttribute("content", color);
      }
    }
    syncThemeControls(desiredTheme);
  }

  function scheduleThemeControlSync() {
    if (themeSyncQueued) return;
    themeSyncQueued = true;
    queueMicrotask(() => {
      themeSyncQueued = false;
      syncThemeControls();
    });
  }

  function startThemeObservers() {
    const root = document.documentElement;
    if (!root) return;
    if (!themeGuardObserver) {
      themeGuardObserver = new MutationObserver(enforceTheme);
      themeGuardObserver.observe(root, {
        attributes: true,
        attributeFilter: ["data-theme", "style", RED_ATTR],
      });
    }
    if (!themeControlObserver) {
      themeControlObserver = new MutationObserver(scheduleThemeControlSync);
      themeControlObserver.observe(root, { childList: true, subtree: true });
    }
  }

  function initTheme() {
    if (!document.documentElement) {
      document.addEventListener("DOMContentLoaded", initTheme, { once: true });
      return;
    }
    injectThemeStyle();
    applyThemeState(readStoredTheme());
    startThemeObservers();
    document.addEventListener("click", handleThemeClick, true);

    window.addEventListener("storage", (event) => {
      if (event.key !== THEME_STORAGE_KEY) return;
      applyThemeState(event.newValue);
    });

    // The site's theme bootstrap is a classic head script and may run after
    // this content script. Re-apply once it (and the head) exist.
    document.addEventListener(
      "DOMContentLoaded",
      () => applyThemeState(desiredTheme),
      { once: true }
    );
  }

  function loadCringeProgress() {
    if (cringeProgressLoaded) return;
    cringeProgressLoaded = true;
    api.storage.local
      .get({
        cringeXp: 0,
        cringeLevel: 1,
        cringeXpNext: 2 * CRINGE_BASE_XP,
        cringeXpLevelStart: 0,
      })
      .then((stored) => {
        cringeXp = Math.max(0, Math.floor(Number(stored.cringeXp) || 0));
        cringeLevel = Math.max(1, Math.floor(Number(stored.cringeLevel) || 1));
        cringeXpNext = Math.max(
          cringeXp + 1,
          Math.floor(Number(stored.cringeXpNext) || 2 * CRINGE_BASE_XP)
        );
        cringeXpLevelStart = Math.max(
          0,
          Math.min(cringeXp, Math.floor(Number(stored.cringeXpLevelStart) || 0))
        );
        updateCringeHud();
      })
      .catch(() => {});
  }

  function scheduleCringeSave() {
    if (cringeSaveTimer) clearTimeout(cringeSaveTimer);
    cringeSaveTimer = setTimeout(saveCringeProgress, 400);
  }

  function saveCringeProgress() {
    if (cringeSaveTimer) {
      clearTimeout(cringeSaveTimer);
      cringeSaveTimer = 0;
    }
    api.storage.local
      .set({
        cringeXp,
        cringeLevel,
        cringeXpNext,
        cringeXpLevelStart,
      })
      .catch(() => {});
  }

  function updateCringeHud() {
    const hud = document.querySelector(".alcogym-cringe-hud");
    if (!hud) return;
    const level = hud.querySelector("[data-cringe-level]");
    const xp = hud.querySelector("[data-cringe-xp]");
    const bar = hud.querySelector("[data-cringe-bar]");
    const current = Math.max(0, cringeXp - cringeXpLevelStart);
    const max = Math.max(1, cringeXpNext - cringeXpLevelStart);
    const levelText = String(cringeLevel);
    const xpText = `${cringeXp} / ${cringeXpNext} XP`;
    const widthText = `${Math.max(0, Math.min(100, (current / max) * 100))}%`;
    if (level && level.textContent !== levelText) level.textContent = levelText;
    if (xp && xp.textContent !== xpText) xp.textContent = xpText;
    if (bar && bar.style.width !== widthText) bar.style.width = widthText;
  }

  function resetCringeProgress() {
    cringeXp = 0;
    cringeLevel = 1;
    cringeXpNext = 2 * CRINGE_BASE_XP;
    cringeXpLevelStart = 0;
    saveCringeProgress();
    updateCringeHud();
    showCringeFireworks();
    playCringeFireworks();
  }

  function ensureCringeHud(panel) {
    let hud = panel.querySelector(":scope > .alcogym-cringe-hud");
    if (!hud) {
      hud = document.createElement("div");
      hud.className = "alcogym-cringe-hud";
      hud.innerHTML =
        '<span class="alcogym-cringe-rocket" aria-hidden="true">🚀</span>' +
        '<span class="alcogym-cringe-level">RC Lv <b data-cringe-level>1</b></span>' +
        '<span class="alcogym-cringe-bar"><i data-cringe-bar></i></span>' +
        '<span class="alcogym-cringe-xp" data-cringe-xp>0 / 100 XP</span>' +
        '<button type="button" class="alcogym-cringe-reset" title="Сбросить XP" aria-label="Сбросить XP">↺</button>';
      panel.append(hud);
    }
    if (hud.dataset.alcogymBound !== "1") {
      hud.dataset.alcogymBound = "1";
      hud.querySelector(".alcogym-cringe-reset")?.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        resetCringeProgress();
      });
    }
    return hud;
  }

  function ensureCringeOverlay(container) {
    let layer = null;
    for (const child of container.children) {
      if (child.classList && child.classList.contains("alcogym-cringe-fx-layer")) {
        layer = child;
        break;
      }
    }
    if (!layer) {
      layer = document.createElement("div");
      layer.className = "alcogym-cringe-fx-layer";
      layer.setAttribute("aria-hidden", "true");
      container.append(layer);
    }
    return layer;
  }

  function cringeEditorLayer(editor) {
    const container =
      editor.closest(".code-viewport") ||
      editor.closest(".editor-body") ||
      editor.parentElement;
    return container ? ensureCringeOverlay(container) : null;
  }

  function cringeCaretPosition(editor) {
    try {
      const position = editor.selectionStart ?? editor.value.length;
      const computed = getComputedStyle(editor);
      const mirror = document.createElement("div");
      const style = mirror.style;
      style.position = "absolute";
      style.visibility = "hidden";
      style.pointerEvents = "none";
      style.top = "0";
      style.left = "0";
      style.width = computed.width;
      style.height = "auto";
      style.boxSizing = computed.boxSizing;
      style.padding = computed.padding;
      style.border = computed.border;
      style.margin = "0";
      style.fontFamily = computed.fontFamily;
      style.fontSize = computed.fontSize;
      style.fontWeight = computed.fontWeight;
      style.fontStyle = computed.fontStyle;
      style.letterSpacing = computed.letterSpacing;
      style.lineHeight = computed.lineHeight;
      style.tabSize = computed.tabSize;
      style.whiteSpace = "pre";
      style.overflowWrap = "normal";
      style.wordBreak = "normal";
      style.direction = computed.direction;
      style.textAlign = computed.textAlign;
      style.textIndent = computed.textIndent;
      style.textTransform = computed.textTransform;
      mirror.textContent = editor.value.slice(0, position);
      const marker = document.createElement("span");
      marker.textContent = "\u200b";
      mirror.append(marker);
      document.body.append(mirror);
      const mirrorRect = mirror.getBoundingClientRect();
      const markerRect = marker.getBoundingClientRect();
      const editorRect = editor.getBoundingClientRect();
      mirror.remove();
      return {
        x: editorRect.left + markerRect.left - mirrorRect.left - editor.scrollLeft,
        y: editorRect.top + markerRect.top - mirrorRect.top - editor.scrollTop,
      };
    } catch {
      const rect = editor.getBoundingClientRect();
      return { x: rect.left + 18, y: rect.top + 24 };
    }
  }

  function cringePoint(editor, layer) {
    const position = cringeCaretPosition(editor);
    const rect = layer.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const x = position.x - rect.left;
    const y = position.y - rect.top;
    if (x < -24 || y < -24 || x > rect.width + 24 || y > rect.height + 24) {
      return null;
    }
    return { x, y };
  }

  function randomCringeColor() {
    // Keep the effect neon-bright instead of letting dark/muddy random RGB
    // values make the letters fade into a light editor background.
    const hue = Math.round(Math.random() * 360);
    const lightness = 62 + Math.round(Math.random() * 10);
    return `hsl(${hue}, 100%, ${lightness}%)`;
  }

  function animateCringeElement(element, keyframes, options) {
    if (typeof element.animate !== "function") {
      setTimeout(() => element.remove(), options.duration || 400);
      return;
    }
    const animation = element.animate(keyframes, options);
    const remove = () => element.remove();
    animation.onfinish = remove;
    animation.oncancel = remove;
  }

  function showCringeBlip(editor, label) {
    const layer = cringeEditorLayer(editor);
    if (!layer) return;
    const point = cringePoint(editor, layer);
    if (!point) return;
    const color = randomCringeColor();
    const element = document.createElement("span");
    element.className = "alcogym-cringe-fx alcogym-cringe-fx-blip";
    element.textContent = label;
    element.style.left = `${point.x}px`;
    element.style.top = `${point.y}px`;
    element.style.setProperty("--fx-color", color);
    layer.append(element);
    animateCringeElement(
      element,
      [
        { transform: "translate(-50%, -100%) scale(1.15)", opacity: 1 },
        { transform: "translate(-50%, -235%) scale(1.9)", opacity: 0 },
      ],
      { duration: 520, easing: "cubic-bezier(.15,.6,.3,1)" }
    );
  }

  function showCringeBoom(editor, label) {
    const layer = cringeEditorLayer(editor);
    if (!layer) return;
    const point = cringePoint(editor, layer);
    if (!point) return;
    const color = randomCringeColor();
    const element = document.createElement("span");
    element.className = "alcogym-cringe-fx alcogym-cringe-fx-boom";
    element.style.left = `${point.x}px`;
    element.style.top = `${point.y}px`;
    element.style.setProperty("--fx-color", color);
    if (label) {
      const text = document.createElement("span");
      text.className = "alcogym-cringe-fx-label";
      text.textContent = label;
      element.append(text);
    }
    layer.append(element);
    animateCringeElement(
      element,
      [
        { transform: "translate(-50%, -50%) scale(.25) rotate(0deg)", opacity: 1 },
        { transform: "translate(-50%, -50%) scale(1.75) rotate(24deg)", opacity: 0 },
      ],
      { duration: 650, easing: "cubic-bezier(.2,.8,.3,1)" }
    );
  }

  function showCringeNewline(editor) {
    const layer = cringeEditorLayer(editor);
    if (!layer) return;
    const point = cringePoint(editor, layer);
    if (!point) return;
    const element = document.createElement("span");
    element.className = "alcogym-cringe-fx alcogym-cringe-fx-newline";
    element.textContent = "↵";
    element.style.left = `${point.x}px`;
    element.style.top = `${point.y}px`;
    layer.append(element);
    animateCringeElement(
      element,
      [
        { transform: "translate(-50%, -100%) scale(.8)", opacity: 1 },
        { transform: "translate(-50%, -190%) scale(1.45)", opacity: 0 },
      ],
      { duration: 360, easing: "ease-out" }
    );
  }

  function shakeCringeEditor(editor, duration) {
    const target =
      editor.closest(".editor-panel") ||
      editor.closest(".editor-body") ||
      editor;
    if (typeof target.animate !== "function") return;
    cringeShakes.get(target)?.cancel();
    const amplitude = 5;
    const frames = [{ transform: "translate(0, 0)" }];
    for (let i = 0; i < 5; i++) {
      const dx = (Math.random() * 2 - 1) * amplitude;
      const dy = (Math.random() * 2 - 1) * amplitude;
      frames.push({ transform: `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)` });
    }
    frames.push({ transform: "translate(0, 0)" });
    const animation = target.animate(frames, {
      duration,
      easing: "linear",
    });
    cringeShakes.set(target, animation);
    animation.onfinish = () => {
      if (cringeShakes.get(target) === animation) cringeShakes.delete(target);
    };
  }

  function showCringeFireworks() {
    if (document.querySelector(".alcogym-cringe-fireworks")) return;
    const canvas = document.createElement("canvas");
    canvas.className = "alcogym-cringe-fireworks";
    document.documentElement.append(canvas);
    const context = canvas.getContext("2d");
    if (!context) {
      canvas.remove();
      return;
    }
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    context.scale(dpr, dpr);
    const palette = ["#ff3b30", "#ffd166", "#ff8a00", "#ff00e5", "#ffffff"];
    const particles = [];
    for (let burst = 0; burst < 4; burst++) {
      const cx = width * (0.2 + Math.random() * 0.6);
      const cy = height * (0.18 + Math.random() * 0.4);
      const color = palette[Math.floor(Math.random() * palette.length)];
      for (let i = 0; i < 70; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1 + Math.random() * 5;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 60 + Math.random() * 40,
          color,
        });
      }
    }
    let frame = 0;
    const tick = () => {
      context.clearRect(0, 0, width, height);
      for (const particle of particles) {
        particle.vx *= 0.985;
        particle.vy = particle.vy * 0.985 + 0.06;
        particle.x += particle.vx;
        particle.y += particle.vy;
        particle.life -= 1;
        if (particle.life > 0) {
          context.globalAlpha = Math.max(0, Math.min(1, particle.life / 80));
          context.fillStyle = particle.color;
          context.fillRect(particle.x, particle.y, 2.5, 2.5);
        }
      }
      context.globalAlpha = 1;
      if (particles.some((particle) => particle.life > 0)) {
        frame = requestAnimationFrame(tick);
      } else {
        canvas.remove();
      }
    };
    tick();
    setTimeout(() => {
      if (!canvas.isConnected) return;
      cancelAnimationFrame(frame);
      canvas.remove();
    }, 2600);
  }

  function cringeAudioContext() {
    if (!cringeAudio) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        cringeAudio = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (cringeAudio.state === "suspended") {
      cringeAudio.resume().catch(() => {});
    }
    return cringeAudio;
  }

  function playCringeBlip() {
    const context = cringeAudioContext();
    if (!context) return;
    cringePitch += 1;
    if (cringePitchTimer) clearTimeout(cringePitchTimer);
    cringePitchTimer = setTimeout(() => {
      cringePitch = 0;
    }, 180);
    const rate = 1 + Math.min(20, cringePitch) * 0.05;
    try {
      const now = context.currentTime;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "triangle";
      oscillator.frequency.setValueAtTime(520 * rate, now);
      oscillator.frequency.exponentialRampToValueAtTime(1040 * rate, now + 0.04);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.05, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(now);
      oscillator.stop(now + 0.08);
    } catch {
      // Audio is a nice-to-have; never break typing because of it.
    }
  }

  function playCringeBoom() {
    const context = cringeAudioContext();
    if (!context) return;
    try {
      const duration = 0.28;
      const buffer = context.createBuffer(
        1,
        Math.floor(context.sampleRate * duration),
        context.sampleRate
      );
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        const progress = i / data.length;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - progress, 2);
      }
      const source = context.createBufferSource();
      source.buffer = buffer;
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(900, context.currentTime);
      filter.frequency.exponentialRampToValueAtTime(120, context.currentTime + duration);
      const gain = context.createGain();
      gain.gain.value = 0.22;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(context.destination);
      source.start();
    } catch {
      // Ignore audio failures.
    }
  }

  function playCringeFireworks() {
    const context = cringeAudioContext();
    if (!context) return;
    try {
      for (let i = 0; i < 9; i++) {
        const when = context.currentTime + 0.05 + i * 0.09 + Math.random() * 0.04;
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = "square";
        oscillator.frequency.setValueAtTime(900 + Math.random() * 1400, when);
        gain.gain.setValueAtTime(0.0001, when);
        gain.gain.exponentialRampToValueAtTime(0.028, when + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.06);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start(when);
        oscillator.stop(when + 0.07);
      }
    } catch {
      // Ignore audio failures.
    }
  }

  function addCringeXp(amount) {
    cringeXp += amount;
    let leveled = false;
    while (cringeXp >= cringeXpNext) {
      cringeLevel += 1;
      cringeXpLevelStart = cringeXp;
      cringeXpNext =
        cringeXp + Math.round((CRINGE_BASE_XP * cringeLevel) / 10) * 10;
      leveled = true;
    }
    scheduleCringeSave();
    updateCringeHud();
    if (leveled) {
      showCringeFireworks();
      playCringeFireworks();
    }
  }

  function cringeLabel(data, isNewline) {
    if (isNewline || !data) return "";
    const first = Array.from(data)[0] || "";
    if (first === "\t") return "↹";
    if (first.trim() === "") return "SPACE";
    return first;
  }

  function cringeTextDelta(before, after) {
    let prefix = 0;
    const prefixLimit = Math.min(before.length, after.length);
    while (prefix < prefixLimit && before[prefix] === after[prefix]) prefix++;
    let suffix = 0;
    const suffixLimit = Math.min(
      before.length - prefix,
      after.length - prefix
    );
    while (
      suffix < suffixLimit &&
      before[before.length - 1 - suffix] === after[after.length - 1 - suffix]
    ) {
      suffix++;
    }
    return {
      inserted: after.slice(prefix, after.length - suffix),
      removed: before.slice(prefix, before.length - suffix),
    };
  }

  function cringeHandleEditorChange(event) {
    if (!cringeEnabled) return;
    const editor = event.currentTarget;
    if (!editor || editor.id !== "code-input") return;
    // The site's input guard emits one custom event per accepted edit and a
    // native input event may also arrive. Comparing values dedupes both paths.
    if (
      event.type === "input" &&
      (event.isComposing ||
        event.inputType === "insertCompositionText" ||
        event.inputType === "insertFromComposition")
    ) {
      return;
    }
    const nextText = String(editor.value || "");
    let state = cringeEditorStates.get(editor);
    if (!state) {
      cringeEditorStates.set(editor, { text: nextText });
      return;
    }
    if (nextText === state.text) return;
    const before = state.text;
    state.text = nextText;
    const { inserted, removed } = cringeTextDelta(before, nextText);
    if (!inserted && !removed) return;

    const now = performance.now();
    if (inserted) {
      const isNewline = inserted.includes("\n");
      const label = cringeLabel(inserted, isNewline);
      addCringeXp(1);
      if (now - cringeLastBlip >= 20) {
        cringeLastBlip = now;
        showCringeBlip(editor, label);
      }
      if (isNewline) showCringeNewline(editor);
      shakeCringeEditor(editor, 120);
      playCringeBlip();
    } else if (removed) {
      if (now - cringeLastBoom >= 100) {
        cringeLastBoom = now;
        showCringeBoom(editor, "BACKSPACE");
      }
      shakeCringeEditor(editor, 180);
      playCringeBoom();
    }
  }

  function attachCringeEditor(editor) {
    if (!editor || cringeAttachedEditors.has(editor)) return;
    cringeAttachedEditors.add(editor);
    cringeEditorStates.set(editor, { text: String(editor.value || "") });
    // algogym-editor-change is the site's private event for accepted edits;
    // input is a fallback for renderers where the guard is not installed.
    editor.addEventListener("algogym-editor-change", cringeHandleEditorChange);
    editor.addEventListener("input", cringeHandleEditorChange);
    // Let the site's guard apply its final composition edit before comparing.
    editor.addEventListener("compositionend", () => {
      if (!editor.isConnected) return;
      queueMicrotask(() => {
        if (!cringeEnabled || !editor.isConnected) return;
        cringeHandleEditorChange({ currentTarget: editor, type: "compositionend" });
      });
    });
  }

  function setupCringeChrome() {
    if (!cringeEnabled || !document.documentElement) return;
    if (!document.getElementById(CRINGE_STYLE_ID)) injectCringeStyle();
    const editor = document.querySelector("#code-input");
    if (!editor) return;
    attachCringeEditor(editor);
    cringeEditorLayer(editor);
    const panel = editor.closest(".editor-panel");
    if (panel) ensureCringeHud(panel);
    updateCringeHud();
  }

  function scheduleCringeSetup() {
    if (!cringeEnabled || cringeSetupTimer) return;
    cringeSetupTimer = setTimeout(() => {
      cringeSetupTimer = 0;
      if (cringeEnabled) setupCringeChrome();
    }, 120);
  }

  function startCringeObserver() {
    if (cringeObserver || !document.documentElement) return;
    cringeObserver = new MutationObserver(scheduleCringeSetup);
    cringeObserver.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });
  }

  function enableCringe() {
    cringeDesired = true;
    if (cringeEnabled) return;
    if (!document.documentElement) {
      document.addEventListener(
        "DOMContentLoaded",
        () => {
          if (cringeDesired) enableCringe();
        },
        { once: true }
      );
      return;
    }
    cringeEnabled = true;
    injectCringeStyle();
    loadCringeProgress();
    startCringeObserver();
    setupCringeChrome();
    if (!cringePagehideBound) {
      cringePagehideBound = true;
      window.addEventListener("pagehide", () => {
        if (cringeEnabled) saveCringeProgress();
      });
    }
  }

  function disableCringe() {
    cringeDesired = false;
    cringeEnabled = false;
    document.getElementById(CRINGE_STYLE_ID)?.remove();
    if (cringeObserver) {
      cringeObserver.disconnect();
      cringeObserver = null;
    }
    if (cringeSetupTimer) {
      clearTimeout(cringeSetupTimer);
      cringeSetupTimer = 0;
    }
    document
      .querySelectorAll(
        ".alcogym-cringe-hud, .alcogym-cringe-fx-layer, .alcogym-cringe-fireworks"
      )
      .forEach((element) => element.remove());
  }

  /* ---------------------------------------------------------------- */
  /* Catalog: personal record, place, and people solved per theme      */
  /* ---------------------------------------------------------------- */

  function fetchJson(path) {
    return fetch(path, { credentials: "same-origin", cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null);
  }

  let catalogStatsPromise = null;
  let catalogStatsMap = null;
  let catalogStatsCheckedAt = 0;

  // One lazy fetch: the account, then the user's public profile records —
  // {topicId: record} with bestMs, rank and totalEntries per theme.
  // While logged out, retry at most every few seconds (late logins).
  function fetchCatalogStats() {
    if (catalogStatsMap && catalogStatsPromise) return catalogStatsPromise;
    const now = Date.now();
    if (catalogStatsPromise && now - catalogStatsCheckedAt < 5000) return catalogStatsPromise;
    catalogStatsCheckedAt = now;
    catalogStatsPromise = (async () => {
      const me = await fetchJson("/api/auth/me");
      const id = me?.user?.id;
      if (!id) return null;
      const profile = await fetchJson("/api/users/" + encodeURIComponent(id));
      const map = new Map();
      for (const record of profile?.topics || []) {
        if (typeof record?.topic === "string") map.set(record.topic, record);
      }
      return map;
    })();
    return catalogStatsPromise;
  }

  // Same time text the site shows for topic leaderboards.
  function formatRankTime(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor(total / 60) % 60;
    const s = total % 60;
    const msPart = String(Math.floor(ms % 1000)).padStart(3, "0");
    return `${h ? `${String(h).padStart(2, "0")}:` : ""}${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${msPart}`;
  }

  // Same place text the site's profile uses ("12", "12–15").
  function displayRank(record) {
    if (typeof record.rankLabel === "string" && record.rankLabel) return record.rankLabel;
    if (Number.isSafeInteger(record.rankEnd) && record.rankEnd > record.rank) {
      return `${record.rank}–${record.rankEnd}`;
    }
    if (Number.isSafeInteger(record.rank)) return String(record.rank);
    return null;
  }

  function catalogStat(label, value) {
    const stat = document.createElement("span");
    const labelEl = document.createElement("span");
    labelEl.className = "catalog-stat-label";
    labelEl.textContent = label;
    const valueEl = document.createElement("b");
    valueEl.textContent = value;
    stat.append(labelEl, valueEl);
    return stat;
  }

  function applyCatalogStats(card) {
    if (card.dataset.alcogymStats === "1") return;
    const id = card.querySelector("[data-id]")?.dataset?.id;
    if (!id) {
      card.dataset.alcogymStats = "1";
      return;
    }
    if (catalogStatsMap === null) return; // still loading (or logged out)

    const record = catalogStatsMap.get(id);
    if (!record) {
      card.dataset.alcogymStats = "1";
      return;
    }

    const stats = [];
    if (Number.isSafeInteger(record.bestMs) && record.bestMs >= 0) {
      stats.push(catalogStat("Ваш рекорд", formatRankTime(record.bestMs)));
    }
    if (record.isCurrent !== false) {
      const place = displayRank(record);
      if (place) stats.push(catalogStat("Место", place));
    }
    if (Number.isSafeInteger(record.totalEntries) && record.totalEntries > 0) {
      stats.push(catalogStat("Решили", String(record.totalEntries)));
    }
    if (!stats.length) {
      card.dataset.alcogymStats = "1";
      return;
    }

    card.dataset.alcogymStats = "1";
    const row = document.createElement("div");
    row.className = "catalog-stats";
    row.append(...stats);
    const meta = card.querySelector(".topic-meta");
    if (meta) meta.after(row);
    else card.append(row);
  }

  function enrichCatalog(root) {
    if (!enabled || !document.querySelector(".catalog")) return;
    const cards = root && root.querySelectorAll ? Array.from(root.querySelectorAll(".topic-card")) : [];
    if (root && root.nodeType === Node.ELEMENT_NODE && root.classList.contains("topic-card")) cards.push(root);
    fetchCatalogStats().then((map) => {
      catalogStatsMap = map;
      for (const card of cards) applyCatalogStats(card);
      // Cards can re-render while the profile was loading.
      for (const card of document.querySelectorAll(".topic-card")) applyCatalogStats(card);
    });
  }

  /* ---------------------------------------------------------------- */
  /* Observation                                                       */
  /* ---------------------------------------------------------------- */

  const observer = new MutationObserver((mutations) => {
    if (!enabled) return;

    let structural = false;

    for (const mutation of mutations) {
      if (mutation.type === "characterData") {
        fixTextNode(mutation.target);
      } else if (mutation.type === "childList") {
        structural = true;
        for (const node of mutation.addedNodes) {
          walk(node);
          enrichCatalog(node);
        }
      } else if (mutation.type === "attributes") {
        structural = true;
        processNode(mutation.target);
      }
    }

    if (structural) fixAuthIntro();
  });

  function start() {
    if (started) return;

    // Should not happen at document_start, but be safe.
    if (!document.documentElement) {
      document.addEventListener("DOMContentLoaded", start, { once: true });
      return;
    }

    started = true;

    injectStyle();
    fixIcons();
    walk(document);
    fixAuthIntro();
    enrichCatalog(document);

    if (catEnabled && window.alcogymCatPatrol) window.alcogymCatPatrol.start();

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS.concat("content"),
    });

    // Late logins / re-entries: re-check the profile when the route changes.
    window.addEventListener("hashchange", () => {
      catalogStatsPromise = null;
      catalogStatsCheckedAt = 0;
      enrichCatalog(document);
    });
  }

  /* ---------------------------------------------------------------- */
  /* Boot                                                              */
  /* ---------------------------------------------------------------- */

  const api = typeof browser !== "undefined" ? browser : chrome;

  // The theme switcher is independent of the rebrand and cringe switches.
  initTheme();

  api.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;

    if (changes.cringe) {
      if (changes.cringe.newValue === true) enableCringe();
      else disableCringe();
    }

    if (changes.cat) {
      catEnabled = changes.cat.newValue === true;
      if (catEnabled && window.alcogymCatPatrol) window.alcogymCatPatrol.start();
      if (!catEnabled) window.alcogymCatPatrol?.stop();
    }

    if (!changes.enabled) return;

    if (changes.enabled.newValue !== false) {
      enabled = true;
      start();
    } else {
      enabled = false;
      if (started) location.reload();
    }
  });

  api.storage.local
    .get({ enabled: true, cringe: false, cat: true })
    .then(({ enabled: stored, cringe: cringeStored, cat: catStored }) => {
      enabled = stored !== false;
      catEnabled = catStored !== false;
      if (enabled) start();
      if (cringeStored === true) enableCringe();
    })
    .catch(() => {
      enabled = true;
      catEnabled = true;
      start();
    });
})();
