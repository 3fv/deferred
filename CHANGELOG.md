# Changelog

## Unreleased

### Changed (breaking)

- Requires `@3fv/guard` 2: the peer dependency range is `^2.0.0`.
- **`Deferred.cancel()`** now rejects `promise` with an `Error` and keeps the
  deferred canceled (`status()` is `DeferredStatus.CANCELED`, `error` is that
  error). It previously marked the deferred settled and canceled but never
  settled the promise, so an awaiting caller waited forever. It does nothing
  once the deferred has settled (it used to turn a fulfilled deferred into a
  canceled one). Migration: catch the rejection where a canceled deferred is
  awaited, or check `isCancelled()` first.

### Changed

- **Build.** The package is compiled to ES2022 with `useDefineForClassFields`,
  so class fields use define semantics. No behavior of `Deferred` depends on it.
  Each `exports` condition has its own types, so CommonJS consumers under
  `node16` resolution get the CommonJS declarations. The published files are
  `lib/cjs`, `lib/esm`, `src`, the README and this changelog.
- **Peer dependencies.** The `assert` peer dependency is removed; nothing used
  it. `@3fv/guard` stays.
- **Declarations.** `Deferred.delay` returns `Promise<void>`, and `getError()`
  and `error` are typed `Error`. The `Deferred` constructor takes
  `promise?: Promise<T>`.

### Added

- The package root exports `Deferred` as its default:
  `import Deferred from "@3fv/deferred"`.

### Fixed

- A deferred built from a promise (`new Deferred(promise)`) now records the
  outcome: it was left `PENDING` and not settled after the promise fulfilled or
  rejected, so `value`, `error` and `status()` did not follow it.
