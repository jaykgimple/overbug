/**
 * @overbug/core
 *
 * Zero-dependency, framework-agnostic element capture. The crown jewel of
 * Overbug: turn a single tap into a complete, stable, AI-triage-ready element
 * fingerprint (resolved interactive/identified ancestor + unique CSS selector
 * + stable fallbacks + best-effort React component name + ancestor context).
 *
 * Runs in any browser. No React, no build step, no DOM library  -  just the DOM.
 */

export {
  resolveTarget,
  isInteractive,
  isSkippable,
  hasIdentity,
  type ResolveOptions,
} from './resolve'

export {
  cssPath,
  cssPathFallbacks,
  escapeCss,
  classes,
  firstClass,
  stableClass,
  isUtilityClass,
} from './selector'

export { reactComponentName } from './component'

export {
  fingerprint,
  describe,
  elementLabel,
  type ElementFingerprint,
  type FingerprintOptions,
  type ContextNode,
} from './fingerprint'
