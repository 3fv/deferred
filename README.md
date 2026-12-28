# `@3fv/deferred`

A `Deferred<T>`: a promise (`deferred.promise`) that is resolved, rejected or
canceled from outside, with its status, value and error readable once it has
settled. It depends on `@3fv/guard`, which is a peer dependency.

```sh
pnpm add @3fv/deferred @3fv/guard
```

## API

Everything is exported from the root, `@3fv/deferred`: `Deferred` and
`DeferredStatus` (`PENDING`, `FULFILLED`, `REJECTED`, `CANCELED`).

```ts
import { Deferred } from "@3fv/deferred"

const deferred = new Deferred<number>()
setTimeout(() => deferred.resolve(42), 100)
await deferred.promise // 42

// Turn a callback, event, worker or timer source into a promise
const value = await Deferred.useCallback<number>(deferred =>
  source(value => deferred.resolve(value))
).promise

await Deferred.delay(250)
```

| Member                                      | What it does                                                                                             |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `new Deferred<T>(promise?)`                 | A pending deferred; with a promise, it settles as that promise does                                      |
| `Deferred.resolve(value?)`                  | A deferred that is already resolved                                                                      |
| `Deferred.delay(millis)`                    | Resolves after `millis` milliseconds                                                                     |
| `Deferred.useCallback(callback)`            | Hands the new deferred to `callback` at once; a throw or an async rejection rejects it unless it settled |
| `resolve(value?)`, `reject(error)`          | Settle the promise; the first call wins and a later one does nothing                                     |
| `cancel()`                                  | Rejects the promise with an `Error` and marks the deferred canceled; nothing happens once it has settled |
| `status()`                                  | The `DeferredStatus`                                                                                     |
| `isSettled()`, `isFulfilled()`              | Whether it settled; whether it was resolved                                                              |
| `isRejected()`, `isCancelled()`             | Whether it was rejected; whether it was canceled                                                         |
| `value`/`getResult()`, `error`/`getError()` | The value or the error; they throw until the deferred has settled                                        |

## Layout

| Path                 | Contents                                                            |
| -------------------- | ------------------------------------------------------------------- |
| `src/`               | The sources; `src/index.ts` is the root entry point                 |
| `tests/`             | Jest tests, which import the package by name                        |
| `lib/cjs`, `lib/esm` | The build: CommonJS and ES modules with declarations (ignored)      |
| `scripts/`           | Build, clean, the lockfile check and this repository's ESLint rules |

`STYLE.md` is the code style, and `AGENTS.md` describes the repository for
contributors and coding agents, including every command.

## Commands

[pnpm](https://pnpm.io) is the package manager, at the version pinned by the
`packageManager` field of `package.json`.

| Command              | What it does                                                    |
| -------------------- | --------------------------------------------------------------- |
| `pnpm build`         | Compiles `src/` to `lib/cjs` and `lib/esm`                      |
| `pnpm test`          | Cleans, builds and runs the tests                               |
| `pnpm test:coverage` | The same, with the 100% coverage threshold on the unit tests    |
| `pnpm lint`          | ESLint, including this repository's own rules                   |
| `pnpm check`         | Everything CI runs: format, lint, build, typecheck and coverage |
| `pnpm dev`           | Rebuilds and reruns the tests on change                         |

`pnpm install` installs a [husky](https://typicode.github.io/husky/) pre-commit
hook (`.husky/pre-commit`) that runs `lockfile:verify`, `lint` and `test`, and
ends the commit at the first failure. `lockfile:verify` is the gate `pnpm check`
does not run: it reads the **staged** lockfile, so a `link:` or `file:`
reference to a local checkout cannot reach a commit. Pass `--no-verify` to skip
the hook once.

To use a local checkout from another project, run `pnpm link /path/to/deferred`
in that project after `pnpm build` here.

## Releasing

Releases run in GitHub Actions (`.github/workflows/release.yml`). `pnpm release`
starts a patch release; `pnpm release:minor` and `pnpm release:major` start the
others. The same is available as
`gh workflow run release.yml --ref master -f bump=<patch|minor|major>`, adding
`-f dist-tag=<tag>` to publish under a tag other than `latest`.

1. The version job installs from the lockfile, checks that the lockfile holds no
   link outside the repository, runs `pnpm check`, then bumps the version,
   commits, tags `vX.Y.Z` and pushes to `master`.
2. The publish job checks out that tag, builds it and runs `npm publish` through
   npm trusted publishing, so no npm token or two-factor prompt is involved. If
   it fails, re-run that job alone: it publishes the same tag.

Trusted publishing needs a one-time registration of the workflow on npm:

    npm trust github @3fv/deferred --repo 3fv/deferred --file release.yml --allow-publish
