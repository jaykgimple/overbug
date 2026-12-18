/** Shadow-DOM styles for the Overbug widget, isolated from the host page.
 *  `OVERLAY_CSS` styles the page-level overlays (annotate/crop/inspect/confirm),
 *  which are appended to document.body so they can escape the shadow; the widget
 *  injects it into document.head (see widget.ts). */

export const CSS = `
:host {
  all: initial;
  --ob-accent: #e11d48;
  --ob-accent-hover: #be123c;
  --ob-accent-soft: #ffe4e6;
  --ob-accent-contrast: #ffffff;
}
* { box-sizing: border-box; margin: 0; padding: 0; }
button { font: inherit; cursor: pointer; background: none; border: none; color: inherit; }
input, textarea, select { font: inherit; color: inherit; }
svg { display: block; }
:focus-visible { outline: 2px solid var(--ob-accent); outline-offset: 2px; }

.ob-root { font-family: system-ui, -apple-system, "Segoe UI", sans-serif; color: #18181b; }

/* Floating trigger */
.ob-pill {
  position: fixed; bottom: 20px; right: 20px; z-index: 2147483000;
  width: 52px; height: 52px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  color: var(--ob-accent-contrast); background: var(--ob-accent);
  box-shadow: 0 8px 24px rgba(0,0,0,.28);
  transition: transform .15s ease;
}
.ob-pill:hover { transform: translateY(-1px); background: var(--ob-accent-hover); }
.ob-pill:active { transform: translateY(0); }
.ob-pill svg { width: 24px; height: 24px; }
.ob-pill.pos-bottom-left { right: auto; left: 20px; }
.ob-pill.pos-top-right { bottom: auto; top: 20px; }
.ob-pill.pos-top-left { right: auto; left: 20px; bottom: auto; top: 20px; }
.ob-badge {
  position: absolute; top: -2px; right: -2px; min-width: 18px; height: 18px;
  padding: 0 5px; border-radius: 9px; background: #dc2626; color: #fff;
  font-size: 11px; font-weight: 700; display: flex; align-items: center; justify-content: center;
  border: 2px solid #fff;
}

/* Panel: bottom sheet on mobile, floating on desktop */
.ob-panel {
  position: fixed; left: 0; right: 0; bottom: 0; z-index: 2147483001;
  max-height: 90dvh; width: 100%;
  display: flex; flex-direction: column; overflow: hidden;
  background: #fff; border: 1px solid #e4e4e7; border-radius: 18px 18px 0 0;
  box-shadow: 0 -8px 40px rgba(0,0,0,.18);
}
@media (min-width: 640px) {
  .ob-panel {
    left: auto; right: 20px; bottom: 84px; width: 400px; max-width: 92vw;
    max-height: 85vh; border-radius: 18px;
    box-shadow: 0 12px 48px rgba(0,0,0,.22);
  }
  .ob-panel.pos-bottom-left, .ob-panel.pos-top-left { left: 20px; right: auto; }
  .ob-panel.pos-top-right, .ob-panel.pos-top-left { bottom: auto; top: 84px; }
}
.ob-handle { display: flex; justify-content: center; padding-top: 8px; }
.ob-handle div { width: 40px; height: 4px; border-radius: 2px; background: #d4d4d8; }
@media (min-width: 640px) { .ob-handle { display: none; } }

.ob-head { display: flex; align-items: center; justify-content: space-between; padding: 12px 16px 0; }
.ob-title { font-size: 15px; font-weight: 600; }
.ob-close { padding: 4px; border-radius: 6px; color: #71717a; }
.ob-close:hover { background: #f4f4f5; }
.ob-close svg { width: 16px; height: 16px; }

.ob-tabs { display: flex; gap: 4px; padding: 8px 16px 0; border-bottom: 1px solid #e4e4e7; }
.ob-tab {
  padding: 8px 12px; font-size: 13px; font-weight: 500; color: #71717a;
  border-bottom: 2px solid transparent; border-radius: 6px 6px 0 0;
}
.ob-tab[aria-selected="true"] { color: var(--ob-accent); border-bottom-color: var(--ob-accent); }

.ob-body { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 14px; }

.ob-label { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; color: #71717a; margin-bottom: 6px; }
.ob-chips { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.ob-chip {
  padding: 6px 12px; border-radius: 999px; font-size: 12px; color: #52525b;
  background: #f4f4f5; border: 1px solid transparent;
}
.ob-chip[aria-pressed="true"] { background: var(--ob-accent); color: var(--ob-accent-contrast); }

.ob-input, .ob-textarea {
  width: 100%; padding: 10px 12px; border-radius: 10px; border: 1px solid #d4d4d8;
  background: #fff; font-size: 16px;
}
.ob-input:focus, .ob-textarea:focus { border-color: var(--ob-accent); box-shadow: 0 0 0 3px var(--ob-accent-soft); outline: none; }
.ob-textarea { resize: none; min-height: 88px; }
.ob-hero { min-height: 96px; font-size: 15px; }
.ob-disclosure { align-self: flex-start; font-size: 12px; font-weight: 500; color: var(--ob-accent); padding: 2px 0; }
.ob-disclosure:hover { text-decoration: underline; }
.ob-label-add {
  flex: 1; min-width: 120px; padding: 6px 10px; border-radius: 999px;
  border: 1px solid #d4d4d8; background: #fff; font-size: 12px;
}
.ob-label-add:focus { border-color: var(--ob-accent); box-shadow: 0 0 0 3px var(--ob-accent-soft); outline: none; }

.ob-toolbar { display: flex; gap: 8px; }
.ob-tool {
  flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px;
  padding: 10px; border-radius: 10px; border: 1px solid #d4d4d8; background: #fafafa;
  font-size: 12px; font-weight: 500; color: #3f3f46;
}
.ob-tool:hover { background: #f4f4f5; }
.ob-tool:disabled { opacity: .5; cursor: default; }
.ob-tool svg { width: 15px; height: 15px; }

.ob-card { display: flex; align-items: center; gap: 10px; padding: 8px; border: 1px solid #e4e4e7; border-radius: 10px; background: #fafafa; }
.ob-card img { width: 72px; height: 44px; object-fit: cover; border-radius: 6px; }
.ob-card-name { font-size: 12px; font-weight: 500; color: #3f3f46; }
.ob-card-sub { font-size: 11px; color: #71717a; word-break: break-all; }
.ob-card-actions { display: flex; gap: 10px; margin-top: 4px; }
.ob-link { font-size: 12px; color: var(--ob-accent); }
.ob-link:hover { text-decoration: underline; }
.ob-remove { padding: 4px; border-radius: 6px; color: #71717a; }
.ob-remove:hover { background: #f4f4f5; color: #52525b; }
.ob-remove svg { width: 14px; height: 14px; }

.ob-submit {
  width: 100%; padding: 12px; border-radius: 12px; background: var(--ob-accent); color: var(--ob-accent-contrast);
  font-size: 14px; font-weight: 600; display: flex; align-items: center; justify-content: center; gap: 8px;
}
.ob-submit:not(:disabled):hover { background: var(--ob-accent-hover); }
.ob-submit:disabled { opacity: .5; cursor: default; }
.ob-submit svg { width: 16px; height: 16px; }
.ob-error { font-size: 12px; color: #dc2626; }

.ob-done { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 32px 16px; text-align: center; }
.ob-done-icon { width: 40px; height: 40px; color: #16a34a; }
.ob-done-title { font-size: 15px; font-weight: 600; }
.ob-done-sub { font-size: 12px; color: #71717a; }
.ob-done-actions { display: flex; gap: 8px; margin-top: 8px; }
.ob-btn {
  padding: 8px 14px; border-radius: 10px; font-size: 13px; font-weight: 500;
  border: 1px solid #d4d4d8; background: #fff; color: #3f3f46;
}
.ob-btn-primary { background: var(--ob-accent); color: var(--ob-accent-contrast); border-color: var(--ob-accent); }
.ob-btn-primary:hover { background: var(--ob-accent-hover); border-color: var(--ob-accent-hover); }

/* Threads */
.ob-thread { padding: 12px; border: 1px solid #e4e4e7; border-radius: 10px; background: #fafafa; display: flex; flex-direction: column; gap: 6px; }
.ob-thread-msg { font-size: 13px; color: #18181b; }
.ob-thread-meta { font-size: 11px; color: #71717a; }
.ob-pill-status { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 10px; font-weight: 600; text-transform: uppercase; }
.ob-reply { padding: 8px 10px; border-radius: 8px; background: #fff; border: 1px solid #e4e4e7; }
.ob-reply-body { font-size: 12px; color: #3f3f46; }
.ob-reply-meta { font-size: 11px; color: #71717a; margin-top: 2px; }
.ob-reply-box { display: flex; gap: 6px; margin-top: 6px; }
.ob-reply-box .ob-input { font-size: 13px; }
.ob-reply-send { flex-shrink: 0; padding: 8px 12px; border-radius: 8px; background: var(--ob-accent); color: var(--ob-accent-contrast); font-size: 12px; font-weight: 600; }
.ob-empty { text-align: center; padding: 32px 16px; color: #71717a; font-size: 13px; }

.ob-sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0; }

.ob-spin { animation: ob-spin 1s linear infinite; }
@keyframes ob-spin { to { transform: rotate(360deg); } }

@media (prefers-reduced-motion: reduce) {
  .ob-pill, .ob-panel { transition: none; }
  .ob-spin { animation: none; }
}

@media (prefers-color-scheme: dark) {
  .ob-panel { background: #18181b; border-color: #3f3f46; }
  .ob-handle div { background: #3f3f46; }
  .ob-tabs { border-color: #3f3f46; }
  .ob-title, .ob-thread-msg { color: #fafafa; }
  .ob-close, .ob-tab, .ob-label, .ob-thread-meta, .ob-card-sub, .ob-empty, .ob-done-sub { color: #a1a1aa; }
  .ob-input, .ob-textarea, .ob-label-add { background: #27272a; border-color: #3f3f46; color: #fafafa; }
  .ob-chip { background: #27272a; color: #d4d4d8; }
  .ob-tool, .ob-card, .ob-thread, .ob-reply, .ob-btn { background: #27272a; border-color: #3f3f46; color: #e4e4e7; }
  .ob-card-name, .ob-reply-body { color: #e4e4e7; }
  .ob-close:hover, .ob-remove:hover { background: #3f3f46; }
}
`

export const OVERLAY_CSS = `
.ob-annotate { position: fixed; inset: 0; z-index: 2147483002; background: rgba(0,0,0,.94); display: flex; flex-direction: column; }
.ob-annotate-head { display: flex; align-items: center; justify-content: space-between; padding: 12px 16px; color: #fff; }
.ob-annotate-title { font-size: 14px; font-weight: 500; }
.ob-annotate-head:focus-within, .ob-annotate:focus-within { outline: none; }
.ob-annotate-body { flex: 1; overflow: auto; padding: 0 16px 16px; }
.ob-annotate-tools { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-bottom: 10px; }
.ob-atool { padding: 6px 12px; border-radius: 8px; font-size: 12px; color: #e4e4e7; background: rgba(255,255,255,.08); }
.ob-atool[aria-pressed="true"] { background: var(--ob-accent, #e11d48); color: #fff; }
.ob-annotate-head .ob-btn { background: rgba(255,255,255,.1); color: #fff; border-color: rgba(255,255,255,.25); }
.ob-annotate-head .ob-btn-primary { background: var(--ob-accent, #e11d48); border-color: var(--ob-accent, #e11d48); color: #fff; }
.ob-aswatch { width: 22px; height: 22px; border-radius: 50%; }
.ob-aswatch[aria-pressed="true"] { outline: 2px solid #fff; outline-offset: 2px; }
.ob-annotate-stage { position: relative; display: inline-block; background: #000; border-radius: 6px; overflow: hidden; }
.ob-annotate-stage img { display: block; max-width: 100%; }
.ob-annotate-stage canvas { position: absolute; inset: 0; touch-action: none; }
.ob-text-input { position: absolute; z-index: 5; min-width: 120px; padding: 4px 8px; font: 14px system-ui; background: #fff; color: #18181b; border: 1px solid var(--ob-accent, #e11d48); border-radius: 6px; }
.ob-crop-box { position: absolute; border: 2px dashed #fff; background: rgba(255,255,255,.15); pointer-events: none; }

.ob-confirm { position: fixed; top: 16px; left: 50%; transform: translateX(-50%); z-index: 2147483002; width: min(360px, 92vw); background: #fff; color: #18181b; border: 1px solid #e4e4e7; border-radius: 14px; padding: 12px; box-shadow: 0 12px 40px rgba(0,0,0,.25); }
.ob-confirm-label { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; color: #71717a; }
.ob-confirm-el { font-family: ui-monospace, monospace; font-size: 12px; color: #18181b; margin-top: 4px; word-break: break-all; }
.ob-confirm-actions { display: flex; gap: 8px; margin-top: 10px; }
.ob-confirm-actions .ob-btn { background: #f4f4f5; border-color: #d4d4d8; color: #18181b; }
.ob-confirm-actions .ob-btn-primary { background: var(--ob-accent, #e11d48); color: #fff; border-color: var(--ob-accent, #e11d48); }

.ob-inspect { position: fixed; top: 16px; left: 50%; transform: translateX(-50%); z-index: 2147483002; padding: 8px 16px; border-radius: 999px; background: #18181b; color: #fcd34d; font-size: 13px; font-weight: 500; box-shadow: 0 8px 24px rgba(0,0,0,.3); }

@media (prefers-reduced-motion: reduce) {
  .ob-annotate, .ob-confirm, .ob-inspect { transition: none; }
}
`
