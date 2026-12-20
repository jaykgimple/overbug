"use strict";
var Overbug = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/index.ts
  var index_exports = {};
  __export(index_exports, {
    PALETTES: () => PALETTES,
    assembleReport: () => assembleReport,
    generateClientId: () => generateClientId,
    init: () => init,
    resolveConfig: () => resolveConfig,
    submitReport: () => submitReport,
    version: () => VERSION
  });

  // src/strings.ts
  var DEFAULT_STRINGS = {
    reportBug: "Report bug",
    sendFeedback: "Send feedback",
    myFeedback: "My feedback",
    newFeedback: "New feedback",
    whatWentWrong: "What went wrong?",
    describePlaceholder: "Describe the issue or idea...",
    screenshot: "Screenshot",
    fullPage: "Full page",
    pickElement: "Pick element",
    attach: "Attach",
    addDetails: "Add details (type, severity, title, labels)",
    hideDetails: "Hide details",
    type: "Type",
    severity: "Severity",
    title: "Title (optional)",
    labels: "Labels (optional)",
    email: "Your email (optional)",
    addLabelPlaceholder: "Add a label, press Enter",
    send: "Send feedback",
    sending: "Sending\u2026",
    feedbackReceived: "Feedback received",
    followUpdates: "You can follow updates and reply from My feedback.",
    viewReport: "View report",
    sendAnother: "Send another",
    noFeedback: "No feedback yet. Replies from our team will appear here.",
    reply: "Reply",
    replyPlaceholder: "Reply to the team...",
    capture: "Screenshot",
    crop: "Crop",
    annotate: "Annotate",
    done: "Done"
  };

  // src/config.ts
  var PALETTES = {
    rose: { name: "rose", accent: "#e11d48", accentHover: "#be123c", accentSoft: "#ffe4e6", accentContrast: "#ffffff" },
    ocean: { name: "ocean", accent: "#0369a1", accentHover: "#075985", accentSoft: "#e0f2fe", accentContrast: "#ffffff" },
    forest: { name: "forest", accent: "#15803d", accentHover: "#166534", accentSoft: "#dcfce7", accentContrast: "#ffffff" },
    amber: { name: "amber", accent: "#f59e0b", accentHover: "#d97706", accentSoft: "#fef3c7", accentContrast: "#1c1917" },
    violet: { name: "violet", accent: "#6d28d9", accentHover: "#5b21b6", accentSoft: "#ede9fe", accentContrast: "#ffffff" }
  };
  var COLOR_RE = /^(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\)|hsla?\([^)]*\))$/;
  function sanitizeColor(input, fallback) {
    const v = input.trim();
    return COLOR_RE.test(v) ? v : fallback;
  }
  function resolveTheme(raw) {
    if (raw.color != null) {
      const accent = sanitizeColor(raw.color, PALETTES.rose.accent);
      return {
        name: "custom",
        accent,
        accentHover: `color-mix(in srgb, ${accent} 85%, black)`,
        accentSoft: `color-mix(in srgb, ${accent} 12%, white)`,
        accentContrast: "#ffffff"
      };
    }
    const name = raw.palette && PALETTES[raw.palette] ? raw.palette : "rose";
    return { ...PALETTES[name] };
  }
  function resolveConfig(raw) {
    const cfg = {
      identity: raw.identity ?? {},
      position: raw.position ?? "bottom-right",
      label: raw.label?.trim() || "Report bug",
      theme: resolveTheme(raw),
      enableScreenshot: raw.enableScreenshot ?? true,
      enableNetwork: raw.enableNetwork ?? true,
      enableConsole: raw.enableConsole ?? true,
      enableSnapshot: raw.enableSnapshot ?? true,
      annotate: raw.annotate ?? true,
      form: raw.form ?? true,
      threads: raw.threads ?? true,
      token: raw.token,
      redact: raw.redact ?? [],
      fullPage: raw.fullPage ?? false,
      strings: { ...DEFAULT_STRINGS, ...raw.strings },
      endpoint: raw.endpoint,
      onReport: raw.onReport
    };
    if (!cfg.endpoint && !cfg.onReport) {
      throw new Error("[overbug] provide `endpoint` (POST URL) or `onReport` (in-page handler)");
    }
    return cfg;
  }

  // ../core/dist/index.js
  var DEFAULT_DEPTH = 8;
  var INTERACTIVE_TAGS = /* @__PURE__ */ new Set([
    "button",
    "a",
    "input",
    "select",
    "textarea",
    "label",
    "summary",
    "option",
    "audio",
    "video",
    "details",
    "iframe"
  ]);
  var INTERACTIVE_ROLES = /^(button|link|tab|menuitem|menuitemcheckbox|menuitemradio|checkbox|radio|switch|slider|textbox|searchbox|combobox|listbox|option|treeitem|spinbutton|progressbar|scrollbar)$/;
  function isSkippable(el) {
    if (el.hasAttribute("aria-hidden") && el.getAttribute("aria-hidden") !== "false") return true;
    if (el.hasAttribute("inert")) return true;
    if (el.hasAttribute("disabled")) return true;
    const style = el.style;
    if (style && style.pointerEvents === "none") return true;
    return false;
  }
  function isInteractive(el) {
    if (isSkippable(el)) return false;
    const tag = el.tagName.toLowerCase();
    if (INTERACTIVE_TAGS.has(tag)) return true;
    const role = el.getAttribute("role");
    if (role && INTERACTIVE_ROLES.test(role)) return true;
    if (el.hasAttribute("tabindex") || el.hasAttribute("contenteditable")) return true;
    if (el.hasAttribute("onclick") || el.hasAttribute("href")) return true;
    return false;
  }
  function hasIdentity(el) {
    if (el.id) return true;
    if (cssClass(el) !== null) return true;
    if (el.hasAttribute("data-testid") || el.hasAttribute("data-test") || el.hasAttribute("data-cy")) return true;
    return false;
  }
  function cssClass(el) {
    const cls = el.getAttribute("class");
    return cls && cls.trim() ? cls.trim() : null;
  }
  function resolveTarget(el, opts = {}) {
    const depth = opts.depth ?? DEFAULT_DEPTH;
    let node = el;
    let step = 0;
    while (node && node.parentElement && step < depth) {
      if (isInteractive(node) || hasIdentity(node)) return node;
      node = node.parentElement;
      step++;
    }
    return el;
  }
  function escapeCss(value) {
    try {
      const esc = globalThis.CSS?.escape;
      if (esc) return esc(value);
    } catch {
    }
    return value.replace(/[^a-zA-Z0-9_-]/g, "\\$&");
  }
  function classes(el) {
    const cls = el.getAttribute("class");
    return cls ? cls.split(/\s+/).filter(Boolean) : [];
  }
  var UTILITY_EXACT = /* @__PURE__ */ new Set([
    "flex",
    "grid",
    "block",
    "inline",
    "inline-block",
    "inline-flex",
    "hidden",
    "flow-root",
    "contents",
    "list-none",
    "relative",
    "absolute",
    "fixed",
    "sticky",
    "group",
    "peer",
    "container",
    "sr-only",
    "truncate",
    "overflow-hidden",
    "overflow-auto",
    "overflow-scroll",
    "flex-col",
    "flex-row",
    "flex-col-reverse",
    "flex-row-reverse",
    "flex-wrap",
    "flex-nowrap",
    "flex-1",
    "flex-none",
    "shrink-0",
    "shrink",
    "grow",
    "grow-0",
    "items-start",
    "items-center",
    "items-end",
    "items-baseline",
    "items-stretch",
    "justify-start",
    "justify-center",
    "justify-between",
    "justify-end",
    "justify-around",
    "text-left",
    "text-center",
    "text-right",
    "text-justify",
    "w-full",
    "h-full",
    "min-h-screen",
    "cursor-pointer",
    "pointer-events-none",
    "whitespace-nowrap",
    "uppercase",
    "lowercase",
    "capitalize"
  ]);
  var UTILITY_PREFIXES = [
    "bg-",
    "text-",
    "font-",
    "tracking-",
    "leading-",
    "p-",
    "px-",
    "py-",
    "pt-",
    "pb-",
    "pl-",
    "pr-",
    "m-",
    "mx-",
    "my-",
    "mt-",
    "mb-",
    "ml-",
    "mr-",
    "gap-",
    "space-",
    "w-",
    "h-",
    "min-w-",
    "max-w-",
    "min-h-",
    "max-h-",
    "top-",
    "right-",
    "bottom-",
    "left-",
    "inset-",
    "z-",
    "border-",
    "rounded-",
    "shadow-",
    "opacity-",
    "duration-",
    "transition-",
    "ease-",
    "scale-",
    "rotate-",
    "translate-",
    "flex-",
    "grid-",
    "col-",
    "row-",
    "order-",
    "basis-",
    "grow-",
    "shrink-",
    "object-",
    "overflow-",
    "items-",
    "justify-",
    "content-",
    "self-",
    "place-",
    "cursor-",
    "select-",
    "pointer-",
    "ring-",
    "outline-",
    "blur-",
    "backdrop-",
    "divide-",
    "fill-",
    "stroke-",
    "aspect-",
    "animate-"
  ];
  function isUtilityClass(c) {
    const base = c.includes(":") ? c.slice(c.lastIndexOf(":") + 1) : c;
    if (UTILITY_EXACT.has(c) || UTILITY_EXACT.has(base)) return true;
    return UTILITY_PREFIXES.some((p) => base.startsWith(p));
  }
  function stableClass(el) {
    return classes(el).find((c) => !isUtilityClass(c)) ?? null;
  }
  var STABLE_ATTRS = ["data-testid", "data-test", "data-cy", "name", "aria-label"];
  function nthOfType(el) {
    const parent = el.parentElement;
    if (!parent) return "";
    const siblings = Array.from(parent.children).filter((c) => c.tagName === el.tagName);
    if (siblings.length <= 1) return "";
    const idx = siblings.indexOf(el) + 1;
    return `:nth-of-type(${idx})`;
  }
  function pathParts(el) {
    const parts = [];
    let node = el;
    while (node && node.parentElement) {
      const tag = node.tagName.toLowerCase();
      const id = node.getAttribute("id");
      if (id) {
        parts.unshift(`${tag}#${escapeCss(id)}`);
        break;
      }
      const testId = STABLE_ATTRS.map((a) => node.getAttribute(a)).find((v) => v);
      if (testId) {
        parts.unshift(`${tag}[${STABLE_ATTRS[STABLE_ATTRS.map((a) => node.getAttribute(a)).indexOf(testId)]}="${escapeCss(testId)}"]`);
      } else {
        const cls = stableClass(node);
        parts.unshift(`${tag}${cls ? `.${escapeCss(cls)}` : ""}${nthOfType(node)}`);
      }
      node = node.parentElement;
    }
    return parts;
  }
  function cssPath(el) {
    if (el === globalThis.document?.documentElement) return "html";
    if (el === globalThis.document?.body) return "body";
    return pathParts(el).join(" > ");
  }
  function cssPathFallbacks(el) {
    const out = [];
    const testId = STABLE_ATTRS.map((a) => el.getAttribute(a)).find((v) => v);
    if (testId) {
      const attr2 = STABLE_ATTRS[STABLE_ATTRS.map((a) => el.getAttribute(a)).indexOf(testId)];
      out.push(`[${attr2}="${escapeCss(testId)}"]`);
    }
    const id = el.getAttribute("id");
    if (id) out.push(`#${escapeCss(id)}`);
    const cls = classes(el);
    if (cls.length) out.push(`.${cls.map(escapeCss).join(".")}`);
    if (el.tagName) out.push(el.tagName.toLowerCase());
    return [...new Set(out)];
  }
  function fiberKey(el) {
    const key = Object.keys(el).find((k) => k.startsWith("__reactFiber$"));
    return key ?? null;
  }
  function nameOfFn(fn) {
    const n = fn.displayName || fn.name;
    if (n && n !== "Unknown" && n !== "") return n;
    return null;
  }
  function typeName(type) {
    if (typeof type === "function") {
      const n = nameOfFn(type);
      if (n) return n;
      const render = type.render;
      if (typeof render === "function") return nameOfFn(render);
    }
    return null;
  }
  function fiberTypeName(fiber, depth) {
    if (!fiber || depth > 16) return null;
    const t = fiber.type;
    if (typeof t === "string") {
      return fiberTypeName(fiber.return, depth + 1);
    }
    if (t && typeof t === "object") {
      const name2 = typeName(t.type);
      if (name2) return name2;
    }
    const name = typeName(t);
    if (name) return name;
    return fiberTypeName(fiber.return, depth + 1);
  }
  function reactComponentName(el) {
    try {
      const key = fiberKey(el);
      if (!key) return null;
      const fiber = el[key];
      return fiberTypeName(fiber, 0);
    } catch {
      return null;
    }
  }
  var DEFAULTS = { resolveDepth: 8, textMax: 240, classMax: 600, contextMax: 6 };
  function attr(el, name) {
    return el.getAttribute(name);
  }
  function cappedText(el, max) {
    const raw = (el?.textContent ?? "").replace(/\s+/g, " ").trim();
    return raw.slice(0, max);
  }
  function classOf(el, max) {
    const cls = el.getAttribute("class");
    return cls && cls.trim() ? cls.trim().slice(0, max) : null;
  }
  function ancestorContext(el, max) {
    const out = [];
    let node = el.parentElement;
    let depth = 0;
    while (node && depth < max) {
      out.push({ tag: node.tagName.toLowerCase(), id: node.getAttribute("id"), className: classOf(node, 80) });
      node = node.parentElement;
      depth++;
    }
    return out;
  }
  function fingerprint(el, opts = {}) {
    const o = { ...DEFAULTS, ...opts };
    const target = isSkippable(el) ? el : resolveTarget(el, { depth: o.resolveDepth });
    return {
      tag: target.tagName.toLowerCase(),
      id: target.getAttribute("id"),
      className: classOf(target, o.classMax),
      role: attr(target, "role"),
      ariaLabel: attr(target, "aria-label"),
      title: attr(target, "title"),
      text: cappedText(target, o.textMax),
      testId: attr(target, "data-testid") ?? attr(target, "data-test") ?? attr(target, "data-cy"),
      href: attr(target, "href"),
      inputType: attr(target, "type"),
      name: attr(target, "name"),
      selector: cssPath(target),
      selectorFallbacks: cssPathFallbacks(target),
      component: reactComponentName(target),
      context: ancestorContext(target, o.contextMax),
      resolved: target !== el
    };
  }
  function elementLabel(f) {
    const cls = f.className ? classes({ getAttribute: () => f.className })[0] : null;
    const key = f.component || f.id ? f.component ? f.component : `#${f.id}` : cls ? `.${cls}` : f.tag;
    const label = (f.ariaLabel || f.text).slice(0, 60);
    return label ? `${key} "${label}"` : key;
  }

  // ../capture/dist/index.js
  function viewport() {
    const w = window;
    const de = document.documentElement;
    return {
      width: w.innerWidth || de.clientWidth || 0,
      height: w.innerHeight || de.clientHeight || 0,
      dpr: w.devicePixelRatio || 1
    };
  }
  function timezone() {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    } catch {
      return "";
    }
  }
  var SENSITIVE_KEY = /token|auth|session|secret|api_?key|pass(word)?|signature|nonce/i;
  function redactUrl(raw) {
    try {
      const u = new URL(raw);
      let changed = false;
      for (const key of Array.from(u.searchParams.keys())) {
        if (SENSITIVE_KEY.test(key)) {
          u.searchParams.set(key, "[REDACTED]");
          changed = true;
        }
      }
      if (u.hash && SENSITIVE_KEY.test(u.hash)) {
        u.hash = "";
        changed = true;
      }
      return changed ? u.toString() : raw;
    } catch {
      return raw;
    }
  }
  function pageInfo() {
    return {
      url: redactUrl(window.location.href),
      referrer: document.referrer ? redactUrl(document.referrer) : "",
      userAgent: navigator.userAgent,
      viewport: viewport(),
      lang: document.documentElement.lang || navigator.language,
      timezone: timezone(),
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  var LEVELS = ["log", "info", "warn", "error", "debug"];
  function captureConsole(opts = {}) {
    const limit = opts.limit ?? 100;
    const entries = [];
    const errors = [];
    const c = console;
    const original = {};
    const push = (level, args) => {
      const entry = { level, args, time: (/* @__PURE__ */ new Date()).toISOString() };
      entries.push(entry);
      if (entries.length > limit) entries.shift();
      if (level === "error" || level === "warn") {
        errors.push(entry);
        if (errors.length > limit) errors.shift();
      }
    };
    for (const level of LEVELS) {
      original[level] = c[level];
      c[level] = (...args) => {
        push(level, args);
        original[level]?.(...args);
      };
    }
    const onError = (e) => push("error", [e.message, e.filename, e.lineno, e.colno]);
    const onReject = (e) => push("error", [e.reason]);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onReject);
    const stop = () => {
      for (const level of LEVELS) {
        if (original[level]) c[level] = original[level];
      }
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onReject);
    };
    return { entries, errors, stop };
  }
  var toEntry = (r) => ({
    name: r.name,
    initiatorType: r.initiatorType,
    duration: r.duration,
    startTime: r.startTime
  });
  function captureNetwork(opts = {}) {
    const limit = opts.limit ?? 100;
    const entries = [];
    let observer = null;
    const push = (e) => {
      entries.push(e);
      if (entries.length > limit) entries.shift();
    };
    try {
      for (const r of performance.getEntriesByType("resource")) {
        push(toEntry(r));
      }
    } catch {
    }
    if (typeof PerformanceObserver !== "undefined") {
      try {
        observer = new PerformanceObserver((list) => {
          for (const r of list.getEntries()) push(toEntry(r));
        });
        observer.observe({ entryTypes: ["resource"] });
      } catch {
        observer = null;
      }
    }
    const stop = () => {
      observer?.disconnect();
      observer = null;
    };
    return { entries, stop };
  }
  var ON_ATTR = /^on/i;
  var URL_ATTRS = /* @__PURE__ */ new Set(["href", "src", "action", "formaction", "xlink:href", "data", "poster"]);
  var DANGEROUS_SCHEME = /^\s*(javascript|vbscript|data\s*:\s*text\/html)/i;
  function descendants(root) {
    const out = [];
    const walk = (node) => {
      for (const child of Array.from(node.children)) {
        out.push(child);
        walk(child);
        if (child.tagName.toLowerCase() === "template") {
          const tpl = child;
          if (tpl.content) walk(tpl.content);
        }
      }
    };
    walk(root);
    return out;
  }
  function domSnapshot(node, opts = {}) {
    const src = node ?? document.body ?? document.documentElement;
    const clone = src.cloneNode(true);
    const all = [clone, ...descendants(clone)];
    const redacted = opts.redact ?? [];
    const matchesRedact = (el) => {
      for (const s of redacted) {
        try {
          if (el.matches(s)) return true;
        } catch {
        }
      }
      return false;
    };
    for (const el of all) {
      if (opts.stripScripts && el.tagName.toLowerCase() === "script") {
        el.remove();
        continue;
      }
      if (matchesRedact(el)) {
        el.remove();
        continue;
      }
      if (el.tagName.toLowerCase() === "input" && el.hasAttribute("value")) {
        const type = (el.getAttribute("type") || "text").toLowerCase();
        const ac = (el.getAttribute("autocomplete") || "").toLowerCase();
        if (type === "password" || type === "email" || type === "tel" || type === "number" || ac === "email" || ac.startsWith("cc-")) {
          el.setAttribute("value", "\u2022\u2022\u2022");
        }
      }
      for (const a of Array.from(el.attributes)) {
        const name = a.name.toLowerCase();
        if (opts.stripEventHandlers && ON_ATTR.test(name)) {
          el.removeAttribute(a.name);
        } else if (opts.stripScripts && URL_ATTRS.has(name) && DANGEROUS_SCHEME.test(a.value)) {
          el.removeAttribute(a.name);
        }
      }
    }
    let html = clone.outerHTML ?? clone.textContent ?? "";
    if (opts.maxLength && html.length > opts.maxLength) {
      html = html.slice(0, opts.maxLength);
    }
    return html;
  }
  var NS_SVG = "http://www.w3.org/2000/svg";
  var NS_XHTML = "http://www.w3.org/1999/xhtml";
  function inlineComputedStyles(clone, src) {
    const win = src.ownerDocument.defaultView;
    if (!win) return;
    const srcAll = [src, ...Array.from(src.querySelectorAll("*"))];
    const cloneAll = [clone, ...Array.from(clone.querySelectorAll("*"))];
    const len = Math.max(srcAll.length, cloneAll.length);
    for (let i = 0; i < len; i++) {
      const from = srcAll[i];
      const to = cloneAll[i];
      if (!from || !to) continue;
      let cs;
      try {
        cs = win.getComputedStyle(from);
      } catch {
        continue;
      }
      const style = to.style;
      for (let k = 0; k < cs.length; k++) {
        const prop = cs.item(k);
        if (!prop) continue;
        style.setProperty(prop, cs.getPropertyValue(prop));
      }
    }
  }
  async function screenshotNode(node, opts = {}) {
    const scale = opts.scale ?? 1;
    const rect = node.getBoundingClientRect();
    const width = Math.max(1, Math.round((opts.width ?? rect.width) * scale));
    const height = Math.max(1, Math.round((opts.height ?? rect.height) * scale));
    const clone = node.cloneNode(true);
    inlineComputedStyles(clone, node);
    if (opts.redact?.length) {
      const redacted = [clone, ...Array.from(clone.querySelectorAll("*"))];
      for (const el of redacted) {
        for (const s of opts.redact) {
          try {
            if (el.matches(s)) el.style.visibility = "hidden";
          } catch {
          }
        }
      }
    }
    const svg = document.createElementNS(NS_SVG, "svg");
    svg.setAttribute("xmlns", NS_SVG);
    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(height));
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    const foreignObject = document.createElementNS(NS_SVG, "foreignObject");
    foreignObject.setAttribute("width", "100%");
    foreignObject.setAttribute("height", "100%");
    const wrapper = document.createElementNS(NS_XHTML, "div");
    if (opts.backgroundColor) wrapper.style.backgroundColor = opts.backgroundColor;
    wrapper.appendChild(clone);
    foreignObject.appendChild(wrapper);
    svg.appendChild(foreignObject);
    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svg);
    return await new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) return resolve(null);
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/png"));
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgString);
    });
  }
  function screenshotPage(opts = {}) {
    return screenshotNode(document.documentElement, opts);
  }
  function screenshotViewport(opts = {}) {
    const win = globalThis.window;
    const vw = Math.floor(win?.innerWidth || 800);
    const vh = Math.floor(win?.innerHeight || 600);
    const sx = Math.floor(win?.scrollX || 0);
    const sy = Math.floor(win?.scrollY || 0);
    return screenshotPage(opts).then((page) => {
      if (!page) return null;
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          try {
            const w = Math.max(1, Math.min(vw, img.naturalWidth - sx));
            const h2 = Math.max(1, Math.min(vh, img.naturalHeight - sy));
            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h2;
            const ctx = canvas.getContext("2d");
            if (!ctx) return resolve(null);
            ctx.drawImage(img, sx, sy, w, h2, 0, 0, w, h2);
            resolve(canvas.toDataURL("image/png"));
          } catch {
            resolve(null);
          }
        };
        img.onerror = () => resolve(null);
        img.src = page;
      });
    });
  }

  // src/version.ts
  var VERSION = "0.5.1";

  // src/report.ts
  async function assembleReport(input) {
    const { cfg, el, runtime, form } = input;
    const page = pageInfo();
    const fp = el ? fingerprint(el) : null;
    let screenshot = form.screenshot;
    let screenshotNote = null;
    if (cfg.enableScreenshot && !screenshot) {
      screenshot = el ? await screenshotNode(el) : await screenshotPage();
      if (screenshot === null) {
        screenshotNote = "screenshot unavailable: tainted canvas (cross-origin images/fonts or canvas content) or render failure";
      }
    } else if (!cfg.enableScreenshot) {
      screenshotNote = "screenshot disabled";
    }
    const payload = {
      version: VERSION,
      meta: cfg.identity,
      page,
      fingerprint: fp,
      screenshot: cfg.enableScreenshot ? screenshot : null,
      screenshotNote,
      network: cfg.enableNetwork ? runtime.network : [],
      console: cfg.enableConsole ? runtime.console : [],
      errors: cfg.enableConsole ? runtime.errors : [],
      snapshot: cfg.enableSnapshot ? domSnapshot(document.body, { stripScripts: true, stripEventHandlers: true }) : null,
      annotations: form.annotations,
      type: form.type,
      severity: form.severity,
      title: form.title,
      message: form.message,
      labels: form.labels,
      email: form.email,
      attachments: form.attachments,
      clientId: form.clientId,
      breadcrumbs: runtime.breadcrumbs,
      preInitErrors: runtime.preInitErrors
    };
    input.stopConsole?.();
    input.stopNetwork?.();
    return payload;
  }
  async function submitReport(payload, cfg) {
    if (cfg.onReport) {
      cfg.onReport(payload);
      return;
    }
    if (!cfg.endpoint) return;
    const headers = { "Content-Type": "application/json" };
    if (cfg.token) headers["x-overbug-token"] = cfg.token;
    const res = await fetch(`${cfg.endpoint}/api/reports`, {
      method: "POST",
      headers,
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error(`report rejected: ${res.status}`);
  }
  function generateClientId() {
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }

  // ../annotate/dist/index.js
  function newStroke(tool, color, size, start, text) {
    return { id: randomStrokeId(), tool, color, size, points: [start], text };
  }
  function randomStrokeId() {
    if (typeof crypto !== "undefined") {
      if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
      if (typeof crypto.getRandomValues === "function") {
        const bytes = new Uint8Array(16);
        crypto.getRandomValues(bytes);
        return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
      }
    }
    const rand = Math.floor(Math.random() * 4294967295).toString(36);
    return `stroke-${Date.now().toString(36)}-${rand}`;
  }
  function renderStroke(ctx, s) {
    ctx.save();
    ctx.strokeStyle = s.color;
    ctx.fillStyle = s.color;
    ctx.lineWidth = s.size;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const [a, b] = [s.points[0], s.points[s.points.length - 1]];
    if (!a || !b) return;
    switch (s.tool) {
      case "pen": {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        for (let i = 1; i < s.points.length; i++) ctx.lineTo(s.points[i].x, s.points[i].y);
        ctx.stroke();
        break;
      }
      case "arrow": {
        const angle = Math.atan2(b.y - a.y, b.x - a.x);
        const head = Math.max(8, s.size * 4);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x - head * Math.cos(angle - Math.PI / 6), b.y - head * Math.sin(angle - Math.PI / 6));
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x - head * Math.cos(angle + Math.PI / 6), b.y - head * Math.sin(angle + Math.PI / 6));
        ctx.stroke();
        break;
      }
      case "box": {
        const x2 = Math.min(a.x, b.x);
        const y = Math.min(a.y, b.y);
        const w = Math.abs(b.x - a.x);
        const h2 = Math.abs(b.y - a.y);
        ctx.strokeRect(x2, y, w, h2);
        break;
      }
      case "ellipse": {
        const x2 = Math.min(a.x, b.x);
        const y = Math.min(a.y, b.y);
        const w = Math.abs(b.x - a.x);
        const h2 = Math.abs(b.y - a.y);
        ctx.beginPath();
        ctx.ellipse(x2 + w / 2, y + h2 / 2, w / 2, h2 / 2, 0, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case "text": {
        ctx.font = `${Math.max(11, s.size * 4)}px system-ui, sans-serif`;
        ctx.fillText(s.text ?? "", a.x, a.y);
        break;
      }
    }
    ctx.restore();
  }
  function toLocalPoint(e, rect) {
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }
  function createAnnotator(canvas, opts = {}) {
    let tool = "pen";
    let color = opts.color ?? "#e11d48";
    let size = opts.size ?? 3;
    let strokes = [];
    let current = null;
    let drawing = false;
    const ctx = canvas.getContext("2d");
    const dpr = typeof window !== "undefined" && window.devicePixelRatio || 1;
    function resize() {
      if (!canvas.parentElement && !canvas.isConnected) return;
      const span = canvas.parentElement ?? document.body;
      const rect = span.getBoundingClientRect();
      const w = Math.max(1, Math.floor(canvas.clientWidth || rect.width || canvas.width));
      const h2 = Math.max(1, Math.floor(canvas.clientHeight || rect.height || canvas.height));
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h2 * dpr);
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function redraw() {
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const s of strokes) renderStroke(ctx, s);
      if (current) renderStroke(ctx, current);
    }
    function localPoint(e) {
      const rect = canvas.getBoundingClientRect();
      return toLocalPoint(e, rect);
    }
    function onDown(e) {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      const p = localPoint(e);
      if (tool === "text") {
        e.preventDefault();
        const label = opts.requestText ? Promise.resolve(opts.requestText(p)).then((t) => {
          if (t) {
            const s = newStroke("text", color, size, p, t);
            strokes.push(s);
            opts.onStroke?.(s);
            redraw();
          }
        }) : (() => {
          const s = newStroke("text", color, size, p, "");
          strokes.push(s);
          opts.onStroke?.(s);
          redraw();
        })();
        void label;
        return;
      }
      drawing = true;
      current = newStroke(tool, color, size, p);
      canvas.setPointerCapture?.(e.pointerId);
    }
    function onMove(e) {
      if (!drawing || !current) return;
      current.points.push(localPoint(e));
      redraw();
    }
    function onUp() {
      if (!drawing || !current) return;
      drawing = false;
      strokes.push(current);
      opts.onStroke?.(current);
      current = null;
      redraw();
    }
    canvas.style.touchAction = "none";
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    resize();
    return {
      setTool: (t) => {
        tool = t;
      },
      setColor: (c) => {
        color = c;
      },
      setSize: (n) => {
        size = n;
      },
      clear: () => {
        strokes = [];
        current = null;
        redraw();
      },
      undo: () => {
        strokes.pop();
        redraw();
      },
      strokes: () => strokes.slice(),
      setStrokes: (s) => {
        strokes = s.slice();
        redraw();
      },
      toDataURL: (type = "image/png", quality) => {
        try {
          return canvas.toDataURL(type, quality);
        } catch {
          return null;
        }
      },
      destroy: () => {
        canvas.removeEventListener("pointerdown", onDown);
        canvas.removeEventListener("pointermove", onMove);
        canvas.removeEventListener("pointerup", onUp);
        canvas.removeEventListener("pointercancel", onUp);
      }
    };
  }

  // src/styles.ts
  var CSS = `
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
`;
  var OVERLAY_CSS = `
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
`;

  // src/icons.ts
  var bug = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 2 1.88 1.88"/><path d="M14.12 3.88 16 2"/><path d="M9 7.13v-1a3.003 3.003 0 1 1 6 0v1"/><path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6"/><path d="M12 20v-9"/><path d="M6.53 9C4.6 8.8 3 7.1 3 5"/><path d="M6 13H2"/><path d="M3 21c0-2.1 1.7-3.9 3.8-4"/><path d="M20.97 5c0 2.1-1.6 3.8-3.5 4"/><path d="M22 13h-4"/><path d="M17.2 17c2.1.1 3.8 1.9 3.8 4"/></svg>`;
  var camera = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h2l1.5-2h7L17 5h2a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.5"/></svg>`;
  var crosshair = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>`;
  var paperclip = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5l-8.5 8.5a5 5 0 0 1-7-7l8.5-8.5a3.5 3.5 0 0 1 5 5L10.5 18a2 2 0 0 1-3-3l8-8"/></svg>`;
  var check = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12l5 5L20 6"/></svg>`;
  var x = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
  var trash = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M6 6l1 14a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-14"/></svg>`;
  var pen = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>`;
  var spinner = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" class="ob-spin"><path d="M12 2a10 10 0 0 1 10 10"/></svg>`;
  var send = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/></svg>`;

  // src/widget.ts
  var TYPES = ["general", "bug", "feature", "idea", "ux", "content", "other"];
  var SEVERITIES = ["low", "medium", "high", "critical"];
  var ANNOT_COLORS = ["#ef4444", "#f59e0b", "#22c55e", "#38bdf8"];
  var ANNOT_SIZES = [2, 4, 8];
  var TOOLS = [["pen", "Pen"], ["arrow", "Arrow"], ["box", "Box"], ["text", "Text"]];
  var DRAFT_KEY = "overbug-draft";
  function h(tag, props = {}, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "class") el.className = v;
      else if (k === "html") el.innerHTML = v;
      else if (k === "value") el.value = v;
      else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
      else if (v !== null && v !== void 0) el.setAttribute(k, String(v));
    }
    for (const c of children) if (c !== null && c !== void 0) el.append(c);
    return el;
  }
  var elLabel = (el) => el ? elementLabel(fingerprint(el)) : "";
  function init(config) {
    const cfg = resolveConfig(config);
    const S = cfg.strings;
    const consoleCap = cfg.enableConsole ? captureConsole() : null;
    const networkCap = cfg.enableNetwork ? captureNetwork() : null;
    const breadcrumbs = [];
    const pushBreadcrumb = (type2, label) => {
      breadcrumbs.push({ type: type2, label, time: Date.now() });
      if (breadcrumbs.length > 20) breadcrumbs.shift();
    };
    const preInitErrors = [];
    {
      const pre = globalThis.__overbugPre;
      if (Array.isArray(pre)) {
        for (const e of pre) if (e && typeof e.message === "string") preInitErrors.push(e);
        globalThis.__overbugPre = [];
      }
    }
    const runtime = { console: [], errors: [], network: [], breadcrumbs, preInitErrors };
    const refreshRuntime = () => {
      runtime.console = consoleCap ? consoleCap.entries.slice() : [];
      runtime.errors = consoleCap ? consoleCap.errors.slice() : [];
      runtime.network = networkCap ? networkCap.entries.slice() : [];
    };
    let open = false;
    let view = "form";
    let type = "bug";
    let severity = "medium";
    let title = "";
    let message = "";
    let email = cfg.identity.email ?? "";
    let labels = [];
    let attachments = [];
    let screenshot = null;
    let annotations = [];
    let element = null;
    let unread = 0;
    let threads = [];
    let busy = false;
    let inspecting = false;
    let pendingElement = null;
    let clientId = generateClientId();
    let showDetails = false;
    let labelInput = "";
    const host = document.createElement("div");
    const shadow = host.attachShadow({ mode: "open" });
    const theme = cfg.theme;
    host.style.setProperty("--ob-accent", theme.accent);
    host.style.setProperty("--ob-accent-hover", theme.accentHover);
    host.style.setProperty("--ob-accent-soft", theme.accentSoft);
    host.style.setProperty("--ob-accent-contrast", theme.accentContrast);
    const style = document.createElement("style");
    style.textContent = CSS;
    shadow.append(style);
    const overlayStyle = document.createElement("style");
    overlayStyle.dataset.overbug = "overlay";
    overlayStyle.textContent = OVERLAY_CSS;
    document.head.append(overlayStyle);
    const posCls = `pos-${cfg.position}`;
    const pill = h("button", { class: `ob-pill ${posCls}`, "aria-label": S.reportBug, title: S.reportBug, html: bug });
    const badge = h("span", { class: "ob-badge", style: "display:none" });
    pill.append(badge);
    shadow.append(pill);
    const panel = h("div", { class: `ob-panel ${posCls}`, role: "dialog", "aria-modal": "true", "aria-label": S.sendFeedback });
    panel.style.display = "none";
    shadow.append(panel);
    document.body.append(host);
    const inspectPill = h("div", { class: "ob-inspect", style: "display:none" }, "Tap or click an element to select it \xB7 Esc to cancel");
    const confirmBox = h("div", { class: "ob-confirm", style: "display:none" });
    const annotateOverlay = h("div", { class: "ob-annotate", role: "dialog", "aria-modal": "true", "aria-label": "Annotate", style: "display:none" });
    const highlight = document.createElement("div");
    highlight.style.cssText = `position:fixed;pointer-events:none;box-shadow:0 0 0 2px ${theme.accent};background:${theme.accent}14;transition:all .08s ease;display:none;z-index:2147483002;`;
    document.body.append(inspectPill, confirmBox, annotateOverlay, highlight);
    const toast = (msg) => {
      const t = h("div", { class: "ob-inspect", role: "status" }, msg);
      document.body.append(t);
      setTimeout(() => t.remove(), 2600);
    };
    const api = (path) => `${cfg.endpoint ?? ""}${path}`;
    const authHeaders = () => cfg.token ? { "x-overbug-token": cfg.token } : {};
    const loadMine = async () => {
      if (!cfg.endpoint || !cfg.identity.userId || !cfg.threads) return;
      try {
        const res = await fetch(api(`/api/mine?userId=${encodeURIComponent(cfg.identity.userId)}`), { headers: authHeaders() });
        if (!res.ok) return;
        const data = await res.json();
        threads = data.threads ?? [];
        unread = data.unread ?? 0;
        badge.style.display = unread > 0 ? "flex" : "none";
        badge.textContent = unread > 99 ? "99+" : String(unread);
        pill.setAttribute("aria-label", unread > 0 ? `${S.reportBug}, ${unread} unread replies` : S.reportBug);
        if (view === "mine") render();
      } catch {
      }
    };
    const markRead = async () => {
      if (!cfg.endpoint || !cfg.identity.userId) return;
      try {
        await fetch(api(`/api/mine/read?userId=${encodeURIComponent(cfg.identity.userId)}`), { method: "POST", headers: authHeaders() });
      } catch {
      }
      unread = 0;
      badge.style.display = "none";
    };
    const postReply = async (id, body, done) => {
      if (!cfg.endpoint) return;
      try {
        const res = await fetch(api(`/api/reports/${id}/replies`), {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeaders() },
          body: JSON.stringify({ body, userId: cfg.identity.userId })
        });
        if (!res.ok) {
          toast("Couldn't send reply");
          return;
        }
        done();
        loadMine();
      } catch {
        toast("Couldn't send reply");
      }
    };
    const saveDraft = () => {
      try {
        const d = { type, severity, title, message, labels, email };
        if (message.trim() || title.trim() || labels.length) localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
        else localStorage.removeItem(DRAFT_KEY);
      } catch {
      }
    };
    const restoreDraft = () => {
      try {
        const raw = localStorage.getItem(DRAFT_KEY);
        if (!raw) return;
        const d = JSON.parse(raw);
        if (d.message) message = d.message;
        if (d.title) title = d.title;
        if (d.type) type = d.type;
        if (d.severity) severity = d.severity;
        if (Array.isArray(d.labels)) labels = d.labels;
        if (d.email) email = d.email;
      } catch {
      }
    };
    restoreDraft();
    const capture = async () => {
      if (busy) return;
      busy = true;
      render();
      try {
        const dataUrl = cfg.fullPage ? await screenshotPage({ redact: cfg.redact }) : await screenshotViewport({ redact: cfg.redact });
        if (dataUrl) {
          screenshot = dataUrl;
          annotations = [];
          renderEditor();
        } else {
          toast("Screen capture unavailable");
        }
      } catch {
        toast("Screen capture failed");
      } finally {
        busy = false;
        render();
      }
    };
    const setHighlight = (el) => {
      if (!el) {
        highlight.style.display = "none";
        return;
      }
      const r = el.getBoundingClientRect();
      highlight.style.display = "block";
      highlight.style.left = `${r.left}px`;
      highlight.style.top = `${r.top}px`;
      highlight.style.width = `${r.width}px`;
      highlight.style.height = `${r.height}px`;
    };
    const stopInspect = () => {
      inspecting = false;
      inspectPill.style.display = "none";
      setHighlight(null);
      document.removeEventListener("pointermove", onHover, true);
      document.removeEventListener("pointerdown", onPick, true);
      document.removeEventListener("contextmenu", onPick, true);
      document.removeEventListener("keydown", onCancel, true);
    };
    const onHover = (e) => {
      const raw = e.target;
      if (!raw || raw.nodeType !== 1) return;
      if (raw.closest(".ob-pill, .ob-panel, .ob-inspect, .ob-confirm, .ob-annotate, [data-overbug-ignore]")) {
        setHighlight(null);
        return;
      }
      if (raw === document.body || raw === document.documentElement) {
        setHighlight(null);
        return;
      }
      setHighlight(raw);
    };
    const onPick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const raw = e.target;
      if (!raw || raw.nodeType !== 1) return;
      if (raw.closest(".ob-pill, .ob-panel, .ob-inspect, .ob-confirm, .ob-annotate, [data-overbug-ignore]")) return;
      stopInspect();
      pendingElement = raw;
      renderConfirm();
    };
    const onCancel = (e) => {
      if (e.key === "Escape") {
        stopInspect();
        open = true;
        panel.style.display = "flex";
        render();
      }
    };
    const startInspect = () => {
      open = false;
      panel.style.display = "none";
      inspecting = true;
      inspectPill.style.display = "block";
      document.addEventListener("pointermove", onHover, true);
      document.addEventListener("pointerdown", onPick, true);
      document.addEventListener("contextmenu", onPick, true);
      document.addEventListener("keydown", onCancel, true);
    };
    const fileInput = h("input", { type: "file", multiple: "true", accept: "image/*,.pdf,.txt,.doc,.docx,.md", style: "display:none" });
    document.body.append(fileInput);
    fileInput.addEventListener("change", () => {
      const files = fileInput.files;
      if (!files) return;
      for (const file of Array.from(files).slice(0, Math.max(0, 3 - attachments.length))) {
        if (file.size > 26e5) continue;
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = typeof reader.result === "string" ? reader.result : "";
          if (!dataUrl || !dataUrl.startsWith("data:")) return;
          attachments = [...attachments, { name: file.name, mime: file.type || "application/octet-stream", size: file.size, dataUrl }];
          render();
        };
        reader.readAsDataURL(file);
      }
      fileInput.value = "";
    });
    const submit = async () => {
      if (!message.trim() || busy) return;
      busy = true;
      render();
      try {
        refreshRuntime();
        const form = {
          type,
          severity,
          title: title.trim() || null,
          message: message.trim(),
          labels,
          email: email.trim() || null,
          attachments,
          screenshot,
          annotations,
          clientId
        };
        const payload = await assembleReport({ cfg, el: element, runtime, form, stopConsole: consoleCap?.stop, stopNetwork: networkCap?.stop });
        await submitReport(payload, cfg);
        try {
          localStorage.removeItem(DRAFT_KEY);
        } catch {
        }
        title = "";
        message = "";
        labels = [];
        attachments = [];
        screenshot = null;
        annotations = [];
        element = null;
        severity = "medium";
        clientId = generateClientId();
        labelInput = "";
        view = "done";
        render();
        loadMine();
      } catch {
        toast("Couldn't send feedback. Your draft is saved.");
      } finally {
        busy = false;
        render();
      }
    };
    const render = () => {
      panel.innerHTML = "";
      panel.append(
        h("div", { class: "ob-handle" }, h("div")),
        h(
          "div",
          { class: "ob-head" },
          h("div", { class: "ob-title" }, view === "mine" ? S.myFeedback : S.sendFeedback),
          h("button", { class: "ob-close", "aria-label": "Close", html: x, onclick: () => {
            open = false;
            panel.style.display = "none";
            pill.focus();
          } })
        )
      );
      if (cfg.threads && cfg.identity.userId) {
        panel.append(
          h(
            "div",
            { class: "ob-tabs" },
            h("button", { class: "ob-tab", "aria-selected": view !== "mine" ? "true" : "false", onclick: () => {
              view = "form";
              render();
            } }, S.newFeedback),
            h("button", { class: "ob-tab", "aria-selected": view === "mine" ? "true" : "false", onclick: () => {
              view = "mine";
              markRead();
              loadMine();
            } }, `${S.myFeedback}${unread > 0 ? ` (${unread})` : ""}`)
          )
        );
      }
      if (view === "mine") {
        panel.append(renderMine());
        return;
      }
      if (view === "done") {
        panel.append(renderDone());
        return;
      }
      panel.append(renderForm());
      panel.append(h("div", { class: "ob-sr-only", role: "status", "aria-live": "polite" }, busy ? S.sending : ""));
      if (window.matchMedia("(pointer: fine)").matches) {
        const ta = panel.querySelector("[data-autofocus]");
        ta?.focus();
      }
    };
    const renderForm = () => {
      const body = h("div", { class: "ob-body" });
      body.append(
        h(
          "div",
          {},
          h("div", { class: "ob-label" }, S.whatWentWrong),
          h("textarea", { class: "ob-textarea ob-hero", placeholder: S.describePlaceholder, maxlength: "5000", "data-autofocus": "1", oninput: (e) => {
            message = e.target.value;
            saveDraft();
          } }, message)
        )
      );
      body.append(
        h(
          "div",
          { class: "ob-toolbar" },
          h("button", { class: "ob-tool", html: camera, onclick: capture }, S.screenshot),
          h("button", { class: "ob-tool", html: crosshair, onclick: startInspect }, S.pickElement),
          h("button", { class: "ob-tool", html: paperclip, onclick: () => fileInput.click() }, S.attach)
        )
      );
      if (screenshot || element || attachments.length) {
        const cards = h("div", { style: "display:flex;flex-direction:column;gap:8px" });
        if (screenshot) {
          const actions = [h("button", { class: "ob-link", html: trash, onclick: () => {
            screenshot = null;
            annotations = [];
            render();
          } }, "Remove")];
          if (cfg.annotate) actions.unshift(h("button", { class: "ob-link", html: pen, onclick: () => renderEditor() }, S.annotate));
          cards.append(
            h(
              "div",
              { class: "ob-card" },
              h("img", { src: screenshot, alt: "Captured screenshot" }),
              h(
                "div",
                { style: "flex:1;min-width:0" },
                h("div", { class: "ob-card-name" }, S.screenshot),
                h("div", { class: "ob-card-actions" }, ...actions)
              )
            )
          );
        }
        if (element) {
          cards.append(
            h(
              "div",
              { class: "ob-card" },
              h(
                "div",
                { style: "flex:1;min-width:0" },
                h("div", { class: "ob-card-name" }, "Element"),
                h("div", { class: "ob-card-sub" }, elLabel(element))
              ),
              h("button", { class: "ob-remove", "aria-label": "Remove element", html: trash, onclick: () => {
                element = null;
                render();
              } })
            )
          );
        }
        for (const a of attachments) {
          cards.append(
            h(
              "div",
              { class: "ob-card" },
              h("div", { style: "flex:1;min-width:0" }, h("div", { class: "ob-card-name" }, a.name)),
              h("button", { class: "ob-remove", "aria-label": `Remove ${a.name}`, html: trash, onclick: () => {
                attachments = attachments.filter((x2) => x2 !== a);
                render();
              } })
            )
          );
        }
        body.append(cards);
      }
      if (cfg.form) {
        body.append(
          h(
            "button",
            { class: "ob-disclosure", "aria-expanded": showDetails ? "true" : "false", onclick: () => {
              showDetails = !showDetails;
              render();
            } },
            showDetails ? S.hideDetails : S.addDetails
          )
        );
        if (showDetails) {
          body.append(
            h(
              "div",
              {},
              h("div", { class: "ob-label" }, S.type),
              h("div", { class: "ob-chips" }, ...TYPES.map(
                (t) => h("button", { class: "ob-chip", "aria-pressed": type === t ? "true" : "false", onclick: () => {
                  type = t;
                  saveDraft();
                  render();
                } }, t)
              ))
            ),
            h(
              "div",
              {},
              h("div", { class: "ob-label" }, S.severity),
              h("div", { class: "ob-chips" }, ...SEVERITIES.map(
                (s) => h("button", { class: "ob-chip", "aria-pressed": severity === s ? "true" : "false", onclick: () => {
                  severity = s;
                  saveDraft();
                  render();
                } }, s)
              ))
            ),
            h(
              "div",
              {},
              h("div", { class: "ob-label" }, S.title),
              h("input", { class: "ob-input", placeholder: "One-line summary", maxlength: "160", value: title, oninput: (e) => {
                title = e.target.value;
                saveDraft();
              } })
            ),
            h(
              "div",
              {},
              h("div", { class: "ob-label" }, S.labels),
              h(
                "div",
                { class: "ob-chips" },
                ...labels.map(
                  (l) => h("span", { class: "ob-chip" }, l, " ", h("button", { class: "ob-remove", "aria-label": `Remove ${l}`, html: x, onclick: () => {
                    labels = labels.filter((x2) => x2 !== l);
                    saveDraft();
                    render();
                  } }))
                ),
                h("input", {
                  class: "ob-label-add",
                  type: "text",
                  placeholder: S.addLabelPlaceholder,
                  value: labelInput,
                  oninput: (e) => {
                    labelInput = e.target.value;
                  },
                  onkeydown: (e) => {
                    if (e.key === "Enter" && labelInput.trim()) {
                      const v = labelInput.trim();
                      if (!labels.includes(v)) {
                        labels = [...labels, v];
                        saveDraft();
                      }
                      labelInput = "";
                      render();
                    }
                  }
                })
              )
            ),
            h(
              "div",
              {},
              h("div", { class: "ob-label" }, S.email),
              h("input", { class: "ob-input", type: "email", placeholder: "you@example.com", value: email, oninput: (e) => {
                email = e.target.value;
                saveDraft();
              } })
            )
          );
        }
      }
      body.append(
        h("button", { class: "ob-submit", disabled: !message.trim() || busy ? "true" : null, html: busy ? spinner : send, onclick: submit }, busy ? S.sending : S.send)
      );
      return body;
    };
    const renderDone = () => h(
      "div",
      { class: "ob-done" },
      h("div", { class: "ob-done-icon", html: check }),
      h("div", { class: "ob-done-title" }, S.feedbackReceived),
      h("div", { class: "ob-done-sub" }, S.followUpdates),
      h(
        "div",
        { class: "ob-done-actions" },
        cfg.threads && cfg.identity.userId ? h("button", { class: "ob-btn", onclick: () => {
          view = "mine";
          loadMine();
        } }, S.viewReport) : null,
        h("button", { class: "ob-btn ob-btn-primary", onclick: () => {
          view = "form";
          render();
        } }, S.sendAnother)
      )
    );
    const renderMine = () => {
      if (threads.length === 0) {
        return h("div", { class: "ob-empty" }, S.noFeedback);
      }
      const list = h("div", { class: "ob-body", style: "gap:10px" });
      for (const t of threads) {
        const statusColor = t.status === "resolved" ? "#16a34a" : t.status === "reviewed" ? "#2563eb" : "#d97706";
        const thread = h(
          "div",
          { class: "ob-thread" },
          h("div", { class: "ob-thread-msg" }, t.message),
          h(
            "div",
            { class: "ob-thread-meta" },
            h("span", { class: "ob-pill-status", style: `color:${statusColor};background:${statusColor}1a` }, t.status),
            ` ${t.type} \xB7 ${new Date(t.createdAt).toLocaleDateString()}`
          )
        );
        for (const r of t.replies) {
          thread.append(h(
            "div",
            { class: "ob-reply" },
            h("div", { class: "ob-reply-body" }, r.body),
            h("div", { class: "ob-reply-meta" }, `${r.authorName} \xB7 ${new Date(r.createdAt).toLocaleString()}`)
          ));
        }
        if (!t.replies.length && t.comment) {
          thread.append(h(
            "div",
            { class: "ob-reply" },
            h("div", { class: "ob-reply-body" }, t.comment),
            h("div", { class: "ob-reply-meta" }, "Support")
          ));
        }
        const replyInput = h("input", { class: "ob-input", type: "text", placeholder: S.replyPlaceholder });
        const sendBtn = h("button", { class: "ob-reply-send" }, S.reply);
        sendBtn.addEventListener("click", () => {
          const v = replyInput.value.trim();
          if (!v) return;
          replyInput.value = "";
          postReply(t.id, v, () => render());
        });
        thread.append(h("div", { class: "ob-reply-box" }, replyInput, sendBtn));
        list.append(thread);
      }
      return list;
    };
    const renderEditor = () => {
      annotateOverlay.innerHTML = "";
      annotateOverlay.style.display = "flex";
      const doneBtn = h("button", { class: "ob-btn ob-btn-primary", html: check }, S.done);
      annotateOverlay.append(
        h("div", { class: "ob-annotate-head" }, h("div", { class: "ob-annotate-title" }, S.annotate), doneBtn)
      );
      const body = h("div", { class: "ob-annotate-body" });
      const tools = h("div", { class: "ob-annotate-tools" });
      const stage = h("div", { class: "ob-annotate-stage" });
      const img = new Image();
      const canvas = document.createElement("canvas");
      const cropBox = h("div", { class: "ob-crop-box", style: "display:none" });
      stage.append(img, canvas, cropBox);
      body.append(tools, stage);
      annotateOverlay.append(body);
      let annotator = null;
      let tool = "pen";
      let color = ANNOT_COLORS[0];
      let size = ANNOT_SIZES[0];
      let cropMode = false;
      let cropStart = null;
      const setColor = (c) => {
        color = c;
        annotator?.setColor(c);
        rebuildTools();
      };
      const setSize = (n) => {
        size = n;
        annotator?.setSize(n);
        rebuildTools();
      };
      const setTool = (t) => {
        tool = t;
        annotator?.setTool(t);
        cropMode = false;
        rebuildTools();
      };
      const rebuildTools = () => {
        tools.innerHTML = "";
        for (const [t, label] of TOOLS) {
          tools.append(h("button", { class: "ob-atool", "aria-pressed": tool === t && !cropMode ? "true" : "false", onclick: () => setTool(t) }, label));
        }
        for (const c of ANNOT_COLORS) {
          tools.append(h("button", { class: "ob-aswatch", style: `background:${c}`, "aria-label": `Color ${c}`, "aria-pressed": color === c ? "true" : "false", onclick: () => setColor(c) }));
        }
        for (const n of ANNOT_SIZES) {
          tools.append(h("button", { class: "ob-atool", "aria-pressed": size === n ? "true" : "false", onclick: () => setSize(n) }, String(n)));
        }
        tools.append(h("button", { class: "ob-atool", "aria-pressed": cropMode ? "true" : "false", onclick: () => {
          cropMode = !cropMode;
          cropStart = null;
          cropBox.style.display = "none";
          rebuildTools();
        } }, S.crop));
        tools.append(h("button", { class: "ob-atool", onclick: () => annotator?.undo() }, "Undo"));
        tools.append(h("button", { class: "ob-atool", onclick: () => annotator?.clear() }, "Clear"));
      };
      rebuildTools();
      const inlineText = (p) => new Promise((resolve) => {
        const input = h("input", { class: "ob-text-input", type: "text", placeholder: "Add text", style: `left:${p.x}px;top:${p.y}px` });
        stage.append(input);
        input.focus();
        let settled = false;
        const commit = () => {
          if (settled) return;
          settled = true;
          const t = input.value.trim();
          input.remove();
          resolve(t);
        };
        input.addEventListener("keydown", (e) => {
          if (e.key === "Enter") commit();
          else if (e.key === "Escape") {
            settled = true;
            input.remove();
            resolve("");
          }
        });
        input.addEventListener("blur", commit);
      });
      img.onload = () => {
        const maxW = Math.min(1200, (window.innerWidth || 1024) - 32);
        const maxH = Math.min(800, (window.innerHeight || 768) - 120);
        const scale = Math.min(1, maxW / img.naturalWidth, maxH / img.naturalHeight);
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const hh = Math.max(1, Math.round(img.naturalHeight * scale));
        img.style.width = `${w}px`;
        img.style.height = `${hh}px`;
        canvas.style.width = `${w}px`;
        canvas.style.height = `${hh}px`;
        stage.dataset.scale = String(scale);
        annotator = createAnnotator(canvas, { color, size, requestText: inlineText });
        annotator.setTool(tool);
      };
      img.src = screenshot ?? "";
      const stageRect = () => stage.getBoundingClientRect();
      stage.addEventListener("mousedown", (e) => {
        if (!cropMode) return;
        const r = stageRect();
        cropStart = { x: e.clientX - r.left, y: e.clientY - r.top };
        cropBox.style.display = "block";
        cropBox.style.left = `${cropStart.x}px`;
        cropBox.style.top = `${cropStart.y}px`;
        cropBox.style.width = "0px";
        cropBox.style.height = "0px";
      });
      stage.addEventListener("mousemove", (e) => {
        if (!cropMode || !cropStart) return;
        const r = stageRect();
        const x2 = e.clientX - r.left;
        const y = e.clientY - r.top;
        cropBox.style.left = `${Math.min(cropStart.x, x2)}px`;
        cropBox.style.top = `${Math.min(cropStart.y, y)}px`;
        cropBox.style.width = `${Math.abs(x2 - cropStart.x)}px`;
        cropBox.style.height = `${Math.abs(y - cropStart.y)}px`;
      });
      stage.addEventListener("mouseup", () => {
        if (!cropMode || !cropStart) return;
        const scale = Number(stage.dataset.scale || 1);
        const bx = parseFloat(cropBox.style.left || "0") / scale;
        const by = parseFloat(cropBox.style.top || "0") / scale;
        const bw = parseFloat(cropBox.style.width || "0") / scale;
        const bh = parseFloat(cropBox.style.height || "0") / scale;
        cropStart = null;
        cropBox.style.display = "none";
        cropMode = false;
        rebuildTools();
        if (bw < 4 || bh < 4) return;
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(bw));
        c.height = Math.max(1, Math.round(bh));
        const ctx = c.getContext("2d");
        if (ctx) ctx.drawImage(img, bx, by, bw, bh, 0, 0, c.width, c.height);
        screenshot = c.toDataURL("image/jpeg", 0.85);
        renderEditor();
      });
      doneBtn.addEventListener("click", () => {
        annotations = annotator?.strokes() ?? [];
        if (canvas.width) screenshot = canvas.toDataURL("image/jpeg", 0.8);
        annotateOverlay.style.display = "none";
        render();
      });
    };
    const renderConfirm = () => {
      confirmBox.innerHTML = "";
      confirmBox.style.display = "block";
      confirmBox.append(
        h("div", { class: "ob-confirm-label" }, "Selected element"),
        h("div", { class: "ob-confirm-el" }, elLabel(pendingElement)),
        h(
          "div",
          { class: "ob-confirm-actions" },
          h("button", { class: "ob-btn ob-btn-primary", html: check, onclick: () => {
            element = pendingElement;
            pendingElement = null;
            confirmBox.style.display = "none";
            open = true;
            panel.style.display = "flex";
            render();
          } }, "Use element"),
          h("button", { class: "ob-btn", onclick: () => {
            pendingElement = null;
            confirmBox.style.display = "none";
            startInspect();
          } }, "Try again"),
          h("button", { class: "ob-btn", onclick: () => {
            pendingElement = null;
            confirmBox.style.display = "none";
            open = true;
            panel.style.display = "flex";
            render();
          } }, "Cancel")
        )
      );
    };
    panel.addEventListener("keydown", (e) => {
      if (e.key !== "Tab") return;
      const focusables = Array.from(panel.querySelectorAll('button, input, textarea, select, [tabindex]:not([tabindex="-1"])')).filter((el) => !el.hasAttribute("disabled"));
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
    document.addEventListener("click", (e) => {
      const el = e.target;
      if (el) pushBreadcrumb("click", elLabel(el) || el.tagName.toLowerCase());
    }, true);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Enter") pushBreadcrumb("keydown", "Enter");
    }, true);
    pill.addEventListener("click", () => {
      open = !open;
      panel.style.display = open ? "flex" : "none";
      if (open) render();
    });
    const onEscape = (e) => {
      if (e.key !== "Escape") return;
      if (open) {
        open = false;
        panel.style.display = "none";
        pill.focus();
      } else if (annotateOverlay.style.display === "flex") {
        annotateOverlay.style.display = "none";
        open = true;
        panel.style.display = "flex";
        render();
      }
    };
    document.addEventListener("keydown", onEscape);
    loadMine();
    return {
      config: cfg,
      captureNow: startInspect,
      destroy: () => {
        host.remove();
        overlayStyle.remove();
        highlight.remove();
        inspectPill.remove();
        confirmBox.remove();
        annotateOverlay.remove();
        fileInput.remove();
        document.removeEventListener("pointermove", onHover, true);
        document.removeEventListener("pointerdown", onPick, true);
        document.removeEventListener("contextmenu", onPick, true);
        document.removeEventListener("keydown", onEscape);
        consoleCap?.stop();
        networkCap?.stop();
      }
    };
  }
  return __toCommonJS(index_exports);
})();
//# sourceMappingURL=index.global.js.map