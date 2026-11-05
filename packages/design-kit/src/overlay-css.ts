/** In the page itself: the stub outlines. The kit's own colours, never the app's tokens. */
export const PAGE_CSS = `
html[data-design-kit-outline] [data-stub] > * {
  outline: 2px dashed #c026d3;
  outline-offset: 2px;
}
`

/** Inside the overlay's shadow root. */
export const OVERLAY_CSS = `
:host { all: initial; }
* { box-sizing: border-box; }
.dock, .toast, .hover {
  font: 12px/1.4 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  color-scheme: light dark;
  --fg: light-dark(#18181b, #f4f4f5);
  --muted: light-dark(#71717a, #a1a1aa);
  --bg: light-dark(#ffffff, #18181b);
  --line: light-dark(#e4e4e7, #3f3f46);
  --soft: light-dark(#f4f4f5, #27272a);
  --accent: #2563eb;
  --stub: #c026d3;
  color: var(--fg);
}
/*
 * The pill sits at the top centre, in the middle of the app's header: the bottom right is a
 * composer's Send, the bottom left Next's dev indicator, the bottom centre the toast, and the top
 * corners the brand and the user menu. The open panel moves to the top right, off centred content
 * such as a sign-in form. Only the pill or the panel takes clicks, never the box around them.
 */
.dock {
  position: fixed; top: 10px; inset-inline: 0; width: fit-content; margin-inline: auto;
  z-index: 2147483646; pointer-events: none;
}
.dock:has(> .panel) { inset-inline: auto 16px; }
.dock > * { pointer-events: auto; }
button, input, select { font: inherit; color: inherit; }
button { cursor: pointer; }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.pill {
  display: flex; gap: 8px; align-items: center;
  padding: 6px 12px; border-radius: 999px; border: 1px solid var(--line);
  background: var(--bg); box-shadow: 0 2px 8px rgb(0 0 0 / 0.15); font-weight: 600;
}
.count { font-weight: 400; color: var(--muted); }
.count.warn { color: var(--stub); }
.panel {
  width: min(320px, calc(100vw - 32px)); max-height: min(70vh, 560px); overflow: auto;
  background: var(--bg); border: 1px solid var(--line); border-radius: 10px;
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.18);
}
header {
  position: sticky; top: 0; display: flex; justify-content: space-between; align-items: center;
  padding: 8px 12px; background: var(--bg); border-bottom: 1px solid var(--line);
}
.group { padding: 8px 12px; border-bottom: 1px solid var(--line); }
.group-head { display: flex; justify-content: space-between; align-items: center; }
h2 { margin: 0 0 4px; font-size: 11px; font-weight: 600; color: var(--muted); }
fieldset { margin: 0 0 6px; padding: 0; border: 0; min-width: 0; }
legend { padding: 0; margin-bottom: 2px; font-weight: 600; }
.row { display: flex; align-items: center; gap: 8px; min-height: 28px; }
.row > span:first-child { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.row input[type="range"] { width: 110px; }
.row input[type="text"] { width: 140px; padding: 2px 6px; border: 1px solid var(--line); border-radius: 4px; background: var(--bg); }
.num { width: 3ch; text-align: right; font-variant-numeric: tabular-nums; }
select { padding: 2px 4px; border: 1px solid var(--line); border-radius: 4px; background: var(--bg); }
select.forced { border-color: var(--stub); color: var(--stub); font-weight: 600; }
.segments { display: flex; flex-wrap: wrap; gap: 2px; justify-content: flex-end; }
.segments button { padding: 2px 8px; border: 1px solid var(--line); border-radius: 4px; background: var(--bg); }
.segments button[aria-pressed="true"] { background: var(--fg); color: var(--bg); border-color: var(--fg); }
.ghost { padding: 2px 6px; border: 0; border-radius: 4px; background: transparent; color: var(--muted); }
.ghost:hover { background: var(--soft); color: var(--fg); }
.swatch { width: 14px; height: 14px; border-radius: 3px; border: 1px solid var(--line); }
.hint { margin: 4px 0; color: var(--muted); }
.panel > .hint { padding: 0 12px 8px; }
kbd, code { font: 11px ui-monospace, SFMono-Regular, Menlo, monospace; }
kbd { padding: 0 4px; border: 1px solid var(--line); border-radius: 3px; }
.toast:empty { display: none; }
.toast {
  position: fixed; left: 50%; bottom: 16px; translate: -50% 0; z-index: 2147483647;
  padding: 6px 12px; border-radius: 6px; background: var(--fg); color: var(--bg);
}
.text-edit {
  position: fixed; z-index: 2147483647; margin: 0; padding: 0 4px;
  border: 2px solid var(--accent); border-radius: 3px; background: var(--bg); color: var(--fg);
}
details { margin-top: 4px; }
summary { cursor: pointer; color: var(--muted); }
.filter { width: 100%; margin: 4px 0; padding: 2px 6px; border: 1px solid var(--line); border-radius: 4px; background: var(--bg); }
.token input[type="text"] { font: 11px ui-monospace, SFMono-Regular, Menlo, monospace; }
.hover {
  position: fixed; z-index: 2147483645; pointer-events: none;
  outline: 2px solid var(--accent); outline-offset: 1px;
}
.hover span {
  position: absolute; left: 0; bottom: 100%; margin-bottom: 4px; padding: 1px 6px;
  border-radius: 3px; background: var(--accent); color: #fff; white-space: nowrap;
  font: 11px ui-monospace, SFMono-Regular, Menlo, monospace;
}
@media (prefers-reduced-motion: no-preference) {
  .segments button, .ghost { transition: background-color 120ms, color 120ms; }
}
`
