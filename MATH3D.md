# The math3d fork of MathLive

**Short version:** this is [MathLive](https://github.com/arnog/mathlive) plus a
few small fixes that are not in an upstream release yet, published to npm as
`@math3d/math-live`.
[math3d-next](https://github.com/ChristopherChudzicki/math3d-next) installs it
under the name `mathlive` (`"mathlive": "npm:@math3d/math-live@<version>"`), so
no import changes.

## Goal

The goal is not to customize MathLive. Each change here is a small fix that
upstream could plausibly merge, kept as its own commit with a message fit for an
upstream pull request. The fork should shrink as fixes land upstream, and
disappear if they all do.

This is a goal, not a law. If a needed change cannot be made that way, revisit
the goal rather than bend the change.

Pull requests to upstream are written and posted by the fork's owner.

## History, branches and versions

`math3d` is an upstream release commit with a linear series of commits on top,
and no merge commits. `git log <upstream release>..math3d` is the whole
difference: what exists only here (this file, the publish workflow, the CI
branch filter), and one commit per carried change. GitHub shows the same list in
its
[comparison with upstream](https://github.com/arnog/mathlive/compare/master...ChristopherChudzicki:mathlive:math3d).

- **One pull request, one commit.** Pull requests into `math3d` are
  squash-merged. A carried change is one commit, and that commit, cherry-picked
  onto upstream's main branch, is what gets proposed upstream. Two fixes that
  may go upstream separately need two pull requests.
- **A later fix to a carried change joins its commit.** When a merged pull
  request extends a change `math3d` already carries, and the two would be
  proposed to upstream as one, squash its commit into the earlier one (moving it
  next to it first) and force-push `math3d`. The files do not change, so nothing
  is republished. Revisit this rule if it becomes a burden: a long list of
  carried commits means more of them should be going upstream.
- **Write the commit message when squashing.** GitHub fills it with every commit
  message on the branch and adds `(#<n>)` to the title, which upstream would
  read as one of its own numbers.
- **No `CHANGELOG.md` edits.** An entry is written when a change is proposed
  upstream. This fork's changelog is its commit list.
- **A new upstream release means a rebase.** Rebase `math3d` onto the new
  release commit and force-push it. Changes upstream has merged drop out. Run
  the tests afterwards: a rebase can apply cleanly and still change behaviour.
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

On GitHub: Actions, "Publish to npm", "Run workflow", on `math3d`
(`.github/workflows/publish.yml`). It builds, publishes `dist/` to npm as
`latest`, and tags the commit `v<version>`.

- **The version is derived.** It is `version` in `package.json`, which stays
  upstream's, plus `-math3d.<n>`: one more than the highest `n` npm has for that
  upstream version, or 1.
- **Nothing is committed for a release.** The workflow sets the package's name,
  version, description and repository in its own checkout before building.
- **No token is stored.** npm trusts this repository and workflow file
  ([trusted publishing](https://docs.npmjs.com/trusted-publishers)).
- On any other branch, and on a pull request that changes the workflow file, it
  stops after a dry run.
- If a job fails after the publish, use "Re-run failed jobs". "Re-run all jobs"
  would publish the next `n`.
- npm reviews a new version before the registry lists it ("Validating" on the
  package's page). Until then the derived version is the one just published, so
  the workflow stops when that version's tag exists. Run it again once npm shows
  the version as published.

### One-time setup

- Publish the first version by hand, below. The trusted publisher is set on the
  package's own settings page.
- On npmjs.com, in the package's settings, add a trusted publisher for GitHub
  Actions: user `ChristopherChudzicki`, repository `mathlive`, workflow filename
  `publish.yml`, no environment, and allow `npm publish`. npm drops a new
  trusted publisher that has not published within 2 days.
- Make `math3d` the default branch. GitHub offers "Run workflow" only for a
  workflow file on the default branch.

### By hand

The `build` job in `publish.yml` is the reference. On a clean checkout of
`math3d`:

```bash
npm ci --ignore-scripts
node scripts/patch-typedoc.mjs      # the root postinstall; without it the docs step of the build fails
npm pkg set name=@math3d/math-live version=<version> \
  description="A fork of MathLive, a web component for math input, with fixes that are not in an upstream release yet" \
  repository.url=git+https://github.com/ChristopherChudzicki/mathlive.git
npm pkg delete bugs
bash scripts/build.sh production    # writes dist/, including dist/package.json
(cd dist && npm publish --access public --tag latest)
git checkout package.json src/api.md
git tag v<version> && git push <this repository> v<version>
```

- Set the fields before building: the build stamps `version` into its output,
  and `scripts/make-publish-package.json.js` copies the fields into
  `dist/package.json`. Publish from `dist`, never from the root.
- `--tag latest` is required: npm refuses to publish a prerelease version
  without a tag.
- The build empties `dist/` first, and type-checks every `.ts` file in the
  repository root except `playwright.config.ts`. A type error in one stops it
  with `dist/` empty.
- `npx playwright test` starts `npm run start`, which deletes `dist/` and leaves
  a development build. Build for production again before publishing.

## Candidates for later fixes

Not built. Each needs the same test: is there a small change upstream could
merge?

- Inside a `[` fence, a closer typed at the end of a fraction or script goes to
  the wrong place: `[1/2]` leaves a stray `]`, and the `)` of `[(1/2)` closes
  the `[`. `(1/2)` and `(x^2)` close correctly (upstream issue 3178; math3d-next
  works around it in `packages/app/src/ui/MathLive/closers.ts`).
- Options set as properties are lost when a `<math-field>` moves in the DOM.
- Backspace inside a function's script removes the whole function.
- With `|x|` set as a plain value, deleting and retyping the first bar gives
  `\left|x|\right|`.
- Setting `\sin(f(x))` as a value loses the inner `(` (upstream issue 3141;
  upstream pull request 3145 proposes a fix).
