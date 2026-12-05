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
    assembleReport: () => assembleReport,
    init: () => init,
    resolveConfig: () => resolveConfig,
    submitReport: () => submitReport
  });

  // src/config.ts
  var DEFAULTS = {
    identity: {},
    mode: "qc",
    position: "bottom-right",
    label: "Report bug",
    color: "#e11d48",
    enableScreenshot: true,
    enableNetwork: true,
    enableConsole: true,
    enableSnapshot: true,
    annotate: true
  };
  var COLOR_RE = /^(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\)|hsla?\([^)]*\))$/;
  function sanitizeColor(input, fallback) {
    const v = input.trim();
    return COLOR_RE.test(v) ? v : fallback;
  }
  function resolveConfig(raw) {
    const cfg = { ...DEFAULTS, ...raw, identity: raw.identity ?? {} };
    if (!cfg.endpoint && !cfg.onReport) {
      throw new Error("[overbug] provide `endpoint` (POST URL) or `onReport` (in-page handler)");
    }
    if (!cfg.label || !cfg.label.trim()) cfg.label = DEFAULTS.label;
    cfg.color = sanitizeColor(cfg.color, DEFAULTS.color);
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
  var DEFAULTS2 = { resolveDepth: 8, textMax: 240, classMax: 600, contextMax: 6 };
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
    const o = { ...DEFAULTS2, ...opts };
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
    for (const el of all) {
      if (opts.stripScripts && el.tagName.toLowerCase() === "script") {
        el.remove();
        continue;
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
            const h = Math.max(1, Math.min(vh, img.naturalHeight - sy));
            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext("2d");
            if (!ctx) return resolve(null);
            ctx.drawImage(img, sx, sy, w, h, 0, 0, w, h);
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

  // src/report.ts
  async function assembleReport(input) {
    const { cfg, el, runtime } = input;
    const page = pageInfo();
    const fp = el ? fingerprint(el) : null;
    let screenshot = null;
    let screenshotNote = null;
    if (cfg.enableScreenshot) {
      screenshot = el ? await screenshotNode(el) : await screenshotPage();
      if (screenshot === null) {
        screenshotNote = "screenshot unavailable: tainted canvas (cross-origin images/fonts or canvas content) or render failure";
      }
    } else {
      screenshotNote = "screenshot disabled";
    }
    const payload = {
      version: "0.1.0",
      meta: cfg.identity,
      page,
      fingerprint: fp,
      screenshot: cfg.enableScreenshot ? screenshot : null,
      screenshotNote,
      network: cfg.enableNetwork ? runtime.network : [],
      console: cfg.enableConsole ? runtime.console : [],
      errors: cfg.enableConsole ? runtime.errors : [],
      snapshot: cfg.enableSnapshot ? domSnapshot(document.body, { stripScripts: true, stripEventHandlers: true }) : null,
      annotations: []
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
    await fetch(cfg.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
  }

  // ../annotate/dist/index.js
  var counter = 0;
  function newStroke(tool, color, size, start, text) {
    counter += 1;
    return { id: `stroke-${counter}-${Date.now()}`, tool, color, size, points: [start], text };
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
        const x = Math.min(a.x, b.x);
        const y = Math.min(a.y, b.y);
        const w = Math.abs(b.x - a.x);
        const h = Math.abs(b.y - a.y);
        ctx.strokeRect(x, y, w, h);
        break;
      }
      case "ellipse": {
        const x = Math.min(a.x, b.x);
        const y = Math.min(a.y, b.y);
        const w = Math.abs(b.x - a.x);
        const h = Math.abs(b.y - a.y);
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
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
      const h = Math.max(1, Math.floor(canvas.clientHeight || rect.height || canvas.height));
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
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

  // src/widget.ts
  var Z_INDEX = "2147483000";
  var PILL_CSS = `
  :host { all: initial; }
  button {
    font-family: system-ui, -apple-system, sans-serif;
    font-size: 14px; font-weight: 600;
    color: #fff; background: VAR;
    border: none; border-radius: 999px;
    padding: 10px 16px; cursor: pointer;
    box-shadow: 0 4px 14px rgba(0,0,0,.28);
    transition: transform .1s ease;
  }
  button:hover { transform: translateY(-1px); }
  button:active { transform: translateY(0); }
`;
  function init(config) {
    const cfg = resolveConfig(config);
    const consoleCap = cfg.enableConsole ? captureConsole() : null;
    const networkCap = cfg.enableNetwork ? captureNetwork() : null;
    const runtime = { console: [], errors: [], network: [] };
    const refreshRuntime = () => {
      runtime.console = consoleCap ? consoleCap.entries.slice() : [];
      runtime.errors = consoleCap ? consoleCap.errors.slice() : [];
      runtime.network = networkCap ? networkCap.entries.slice() : [];
    };
    const host = document.createElement("div");
    host.style.cssText = `position:fixed;${positionToCss(cfg.position)}z-index:${Z_INDEX};`;
    const shadow = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = PILL_CSS.replace("VAR", cfg.color);
    const btn = document.createElement("button");
    btn.textContent = cfg.label;
    shadow.append(style, btn);
    const highlight = document.createElement("div");
    highlight.style.cssText = `position:fixed;pointer-events:none;box-shadow:0 0 0 2px ${cfg.color};background:${cfg.color}14;transition:all .08s ease;display:none;z-index:${Z_INDEX};`;
    document.body.appendChild(highlight);
    let armed = false;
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
    const finish = (el) => {
      if (armed) {
        armed = false;
        document.removeEventListener("mousemove", onMove);
        document.removeEventListener("click", onClick, true);
      }
      setHighlight(null);
      refreshRuntime();
      void submit(el);
    };
    const openAnnotator = (screenshot) => new Promise((resolve) => {
      const Z = "2147483001";
      const toolbarBtn = (text, onClick2) => {
        const b = document.createElement("button");
        b.textContent = text;
        b.style.cssText = "font-family:system-ui;font-size:13px;padding:6px 11px;border-radius:6px;border:1px solid #ccc;background:#fff;cursor:pointer;";
        b.addEventListener("click", onClick2);
        return b;
      };
      const overlay = document.createElement("div");
      overlay.style.cssText = `position:fixed;inset:0;background:rgba(0,0,0,.65);z-index:${Z};display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px;`;
      const stage = document.createElement("div");
      stage.style.cssText = "position:relative;display:inline-block;background:#fff;box-shadow:0 8px 40px rgba(0,0,0,.4);border-radius:4px;overflow:hidden;";
      const img = new Image();
      img.style.cssText = "display:block;";
      const canvas = document.createElement("canvas");
      canvas.style.cssText = "position:absolute;inset:0;touch-action:none;";
      stage.append(img, canvas);
      let annotator = null;
      img.onload = () => {
        const maxW = Math.min(900, (window.innerWidth || 1024) - 48);
        const maxH = Math.min(640, (window.innerHeight || 768) - 180);
        const scale = Math.min(1, maxW / img.naturalWidth, maxH / img.naturalHeight);
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        img.style.width = `${w}px`;
        img.style.height = `${h}px`;
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
        annotator = createAnnotator(canvas, {
          requestText: () => window.prompt?.("Annotation label") || ""
        });
      };
      img.src = screenshot;
      const bar = document.createElement("div");
      bar.style.cssText = "display:flex;gap:6px;margin-bottom:10px;flex-wrap:wrap;";
      bar.append(
        toolbarBtn("Pen", () => annotator?.setTool("pen")),
        toolbarBtn("Arrow", () => annotator?.setTool("arrow")),
        toolbarBtn("Box", () => annotator?.setTool("box")),
        toolbarBtn("Text", () => annotator?.setTool("text")),
        toolbarBtn("Undo", () => annotator?.undo()),
        toolbarBtn("Clear", () => annotator?.clear())
      );
      const actions = document.createElement("div");
      actions.style.cssText = "display:flex;gap:10px;margin-top:10px;";
      const submitBtn = toolbarBtn("Submit report", () => {
        overlay.remove();
        resolve({ submitted: true, strokes: annotator?.strokes() ?? [] });
      });
      submitBtn.style.background = cfg.color;
      submitBtn.style.color = "#fff";
      submitBtn.style.borderColor = cfg.color;
      const cancelBtn = toolbarBtn("Cancel", () => {
        overlay.remove();
        resolve({ submitted: false, strokes: [] });
      });
      actions.append(submitBtn, cancelBtn);
      overlay.append(bar, stage, actions);
      document.body.appendChild(overlay);
    });
    async function submit(el) {
      let payload;
      try {
        payload = await assembleReport({
          cfg,
          el,
          runtime,
          stopConsole: consoleCap?.stop,
          stopNetwork: networkCap?.stop
        });
      } catch {
        return;
      }
      if (cfg.annotate) {
        const annotateImg = await screenshotViewport() ?? payload.screenshot;
        if (annotateImg) {
          const { submitted, strokes } = await openAnnotator(annotateImg);
          if (!submitted) {
            toast("Report cancelled");
            return;
          }
          payload.annotations = strokes;
        }
      }
      try {
        await submitReport(payload, cfg);
        toast("Report sent");
      } catch {
        toast("Could not send report");
      }
    }
    const onMove = (e) => setHighlight(e.target instanceof Element ? e.target : null);
    const onClick = (e) => {
      if (!armed) return;
      e.preventDefault();
      e.stopPropagation();
      const el = e.target instanceof Element ? e.target : null;
      finish(el);
    };
    const arm = () => {
      if (cfg.mode === "simple") {
        finish(null);
        return;
      }
      armed = true;
      document.addEventListener("mousemove", onMove);
      document.addEventListener("click", onClick, true);
      toast("Click the element you want to report");
    };
    if (cfg.mode === "simple") {
      btn.addEventListener("click", () => finish(null));
    } else {
      btn.addEventListener("click", arm);
    }
    const toast = (msg) => {
      const t = document.createElement("div");
      t.textContent = msg;
      t.style.cssText = "position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:" + Z_INDEX + ";background:#111;color:#fff;padding:10px 18px;border-radius:8px;font-family:system-ui;font-size:14px;opacity:.95;";
      document.body.appendChild(t);
      setTimeout(() => t.remove(), 2600);
    };
    document.body.appendChild(host);
    return {
      config: cfg,
      captureNow: arm,
      destroy: () => {
        host.remove();
        highlight.remove();
        consoleCap?.stop();
        networkCap?.stop();
        document.removeEventListener("mousemove", onMove);
        document.removeEventListener("click", onClick, true);
      }
    };
  }
  function positionToCss(pos) {
    switch (pos) {
      case "bottom-left":
        return "bottom:20px;left:20px;";
      case "top-right":
        return "top:20px;right:20px;";
      case "top-left":
        return "top:20px;left:20px;";
      case "bottom-right":
      default:
        return "bottom:20px;right:20px;";
    }
  }
  return __toCommonJS(index_exports);
})();
//# sourceMappingURL=index.global.js.map