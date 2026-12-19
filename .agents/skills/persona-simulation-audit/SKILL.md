---
name: persona-simulation-audit
description: >-
  Runs a prevalence-weighted simulated user audit (default 100 personas) against
  real application logic to surface matching, accessibility, language, cost,
  geography, and recovery gaps, then codifies regressions as automated tests.
  Use when asked for user-perspective testing, scenario simulation, or broad
  edge-case audits weighted by real-world prevalence data.
---

# Persona Simulation Audit

Use this workflow to test an application end to end against a realistic,
evidence-weighted population of users rather than a handful of happy-path cases.

## Steps

1. **Gather prevalence and demographic baselines**
   - Cite authoritative published data relevant to the product domain and
     region (for example national health surveys or usage statistics) to weight
     the cohort realistically.
   - Document the source citations and exact bucket counts before generating
     personas.

2. **Construct a balanced 100-persona cohort**
   - Distribute scenarios proportionally to real-world concern commonality while
     keeping low-frequency, high-severity cases represented.
   - Deliberately span edge cases: age boundaries (youth, adult, older adult),
     geography (urban, rural, border towns, offline fallback names), language
     and diacritics (for example macrons and domain synonyms), cultural or
     privacy needs, and cost or funding barriers.

3. **Baseline against real application functions**
   - Execute the cohort against the actual production matching, ranking,
     filtering, and messaging functions without mocks where feasible.
   - Record concrete failure modes (false positives, missing fallbacks, awkward
     generated copy, ranking inversions, or dead-end empty states) with persona
     IDs as evidence.

4. **Implement root-cause fixes and codify regression tests**
   - Group findings into a focused improvement plan prioritized by severity and
     user impact.
   - Fix root causes in production code and save the full persona cohort as a
     permanent automated test suite so regressions fail CI immediately.

5. **Verify CLI gates and rendered views**
   - Run the project's validation, test, build, and whitespace checks.
   - Verify affected end-to-end flows in a live browser at desktop (`1280x800`)
     and mobile (`390x844`) viewports, checking zero console or page errors and
     zero horizontal overflow.
