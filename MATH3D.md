# The math3d fork of MathLive

**Short version:** this is [MathLive](https://github.com/arnog/mathlive) plus a
few small fixes that are not in an upstream release yet, published to npm as
`@math3d/math-live`. The app installs it under the name `mathlive`
(`"mathlive": "npm:@math3d/math-live@<version>"`), so no import changes.

## Goal

The goal is not to customize MathLive. Each change here is a small fix that
upstream could plausibly merge, kept as its own commit with a message fit for an
upstream pull request. The fork should shrink as fixes land upstream, and
disappear if they all do.

This is a goal, not a law. If a needed change cannot be made that way, revisit
the goal rather than bend the change.

## Carried changes

| Change                                                                                                                                                   | Branch                                                               | Pull request here | Upstream         |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | ----------------- | ---------------- |
| A `)` typed after a matched pair of plain parentheses pairs with the unmatched `(` before it, not with that pair's; the same for a typed `(`             | `fix/smartfence-skip-plain-pairs`                                    | 1                 | not proposed yet |
| A `(` typed after a decimal number is a smart fence; a repeating decimal such as `1.23(456)` still gets plain parentheses, decided when its `)` is typed | `fix/smartfence-repeating-decimal-on-close`, on top of the fix above | 2                 | not proposed yet |
| `MathfieldElement.repeatingDecimalParentheses`: set to `false` to turn the repeating decimal notation off, so `0.5(3)` is fenced like `0.5(x)`           | `feat/repeating-decimal-option`, on top of the fix above             | 3                 | not proposed yet |

Pull requests to upstream are written and posted by the fork's owner.

## History, branches and versions

`math3d` is an upstream release commit with a linear series of commits on top,
and no merge commits. `git log <upstream release>..math3d` is the whole
difference: what exists only here (this file, the CI branch filter, the package
name and version), and one commit per carried change.

- **One pull request, one commit.** Pull requests into `math3d` are
  squash-merged. A carried change is one commit, and that commit, cherry-picked
  onto upstream's main branch, is what gets proposed upstream. Two fixes that
  may go upstream separately need two pull requests.
- **A new upstream release means a rebase.** Rebase `math3d` onto the new
  release commit and force-push it. Changes upstream has merged drop out, and
  the version commits fold into one that sets the new version. Run the tests
  afterwards: a rebase can apply cleanly and still change behaviour.
- **Tags keep what a rebase rewrites.** Every published version is tagged
  `v<version>`, so earlier releases stay reachable.
- A fix branch starts from `math3d`. One stacked on another fix branch needs
  `git rebase --onto math3d <the branch below>` once the branch below is
  squash-merged.
- `gh pr create` in a fork targets the parent repository by default. Always pass
  `--repo <this repository> --base math3d`.
- Versions are `<upstream version>-math3d.<n>`. The first is `0.111.4-math3d.1`,
  on upstream commit `c3f819a5` (the `gitHead` npm records for
  `mathlive@0.111.4`; upstream has no tag for it).

## Releasing

1. In a pull request into `math3d`, set `version` in `package.json` and
   `package-lock.json`. Tag the merged commit `v<version>`.
2. Build and publish:

```bash
npm ci --ignore-scripts
node scripts/patch-typedoc.mjs      # the root postinstall; without it the docs step of the build fails
bash scripts/build.sh production    # writes dist/, including dist/package.json
git checkout src/api.md             # the build rewrites this tracked file
cd dist && npm publish --access public
```

- `name` and `version` come from the root `package.json`;
  `scripts/make-publish-package.json.js` copies them into `dist/package.json`.
  Publish from `dist`, never from the root.
- `npx check-node-version`, run by the build, downloads a package the first
  time.
- A `.ts` file added to the repository root is compiled by the production build
  and can break it, leaving `dist/` empty without a clear error. Check that
  `dist/mathlive.min.mjs` exists after a build.
- `npx playwright test` starts `npm run start`, which deletes `dist/` and leaves
  a development build. Build for production again before publishing.

## Candidates for later fixes

Not built. Each needs the same test: is there a small change upstream could
merge?

- A closer typed at the end of a fraction or script inside a fence does not
  close the fence (upstream issue 3178; the app works around it in
  `packages/app/src/ui/MathLive/closers.ts`).
- Options set as properties are lost when a `<math-field>` moves in the DOM.
- `x^(0.5(a))+1` leaves the `+1` in the exponent.
- Backspace inside a function's script removes the whole function.
- Deleting and retyping one bar of `|x|` gives `\left|x|\right|`.
- Plain brackets are never taken as a partner: with `[1,2]` set as a value,
  erasing the `[` and typing it again gives `\left\lbrack1,2]\right\rbrack`.
  Parentheses are fine.
- Setting `\sin(f(x))` as a value loses the inner `(` (upstream issue 3141;
  upstream pull request 3145 proposes a fix).
