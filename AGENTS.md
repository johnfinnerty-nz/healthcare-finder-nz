# Project rules

## Hosting policy

- Host Care Finder Aotearoa on the existing finnerty.me hosting service at
  https://finnerty.me/care-finder/.
- GitHub is for source control, issues, pull requests and validation only.
  Do not enable GitHub Pages, deploy to github.io, add a Pages publishing
  workflow or use GitHub Pages behind a custom domain.
- A request to push code or publish a repository does not authorise website
  hosting on GitHub. Keep GitHub Pages disabled unless the user explicitly
  changes this policy.
- Build only the public allowlisted files with `npm run build`. Deploy the
  contents of `outputs/site/` to the dedicated care-finder directory, never
  to the finnerty.me document root. Preserve the portfolio and source archive.
- Use the existing owned-hosting deployment process, exact target checks,
  backups before overwrites and live verification. Never commit credentials.
- Keep the visible status "In development". Do not describe the project as
  a soft launch or pilot.

## Validation

Run `npm run validate`, `npm test`, `npm run build` and `git diff --check`
before publishing. Provider data publication remains separately gated.
On Windows PowerShell where `npm.ps1` is blocked by execution policy, run
`npm.cmd` instead. Use `node tools/validate-providers.mjs --strict-freshness`
(optionally with `--as-of YYYY-MM-DD`) when checking 6-month freshness
separately from schema validation errors.

## Architecture and test invariants

- `admin/index.html` and `admin/validation-control-room.js` are guarded by
  strict security and CSP tests: no inline `style=` attributes
  (`style-src 'self'`), no `<form>` or `<iframe>`, no `localStorage` or
  `sessionStorage`, and no code or comment text matching
  `/api[_-]?key|secret|token|bearer\s+[a-z0-9._-]+/i`.
- Keep `.provider-type-badge img` sizing (`width: 95%` and
  `transform: scale(1.8)`) in `styles.css`. Update the `?v=` cache-busting
  query parameters in `index.html` whenever `styles.css` or `script.js` changes.
- Preserve Aotearoa matching invariants in `script.js`: fold macrons with
  `foldText()` across search and place lookup; prevent substring collisions on
  age cohorts (for example `"Older adults"` versus `"adult"`) and private-fee
  boilerplate when `cost="free"`; evaluate distance caps before regional
  rejection so border towns reach nearby clinics.
