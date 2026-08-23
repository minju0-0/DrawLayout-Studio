# Audit — Part 1

## A note on inputs before auditing anything

This prompt refers to `01_visual_inventory.md` and `02_visual_clusters.md` as existing files "created by another AI." Neither file is actually present — the upload folder still contains only the same two items from before (`design-preferences.zip`, `visual_dataset.md`), no new screenshots and no separate inventory/cluster documents. Rather than invent the contents of files that don't exist, I'm treating the closest real artifact — my own prior pass, `00-methodology-and-validation.md` from earlier in this conversation — as the "Stage 1/2 research" under audit. That's an honest fit for the instruction's spirit ("don't blindly trust it, verify against the actual screenshots") even if the authorship framing doesn't literally apply. Everything below is a genuine re-examination against the 48 source screenshots, not a rubber stamp of the earlier pass.

## Audit method

For each of the six prior families, three questions:
1. What was the *stated* basis for grouping — is any part of it actually color, industry, page-type, identical components, similar imagery, or a trendy pattern rather than a deep relationship?
2. Does a *deep* relationship (composition, hierarchy, typography behavior, spatial rhythm, grid philosophy, density, shape language, imagery role, contrast strategy, visual tension, information organization) survive once the superficial one is set aside?
3. Could this family be confused with, or should it be merged into, a neighboring family?

## Family-by-family audit

**Voltage Commerce (img03, 05, 06, 12, 29, 48).** Superficial-grouping risk: these could easily have been clustered on "dark/saturated background" alone, which is a color property, not a design principle. Checked against the deeper criteria: all six share a specific *hierarchy formula* (stage → oversized headline → single hero image → one CTA → minified chrome) and a specific *contrast strategy* (near-white text against a saturated field, exactly one accent reserved for the CTA) that survives independent of which saturated hue is used — img12 uses forest green, not black, and the formula still holds. **Verdict: passes on deep relationship, not just color. Confirmed as Category A.**

**Hand-Drawn Hospitality (img04, 11, 13, 25, 32, 34, 35, 37, 45).** Superficial-grouping risk: "has a flat illustration" is an imagery-similarity criterion, not a structural one, and flat character illustration is also a common contemporary convention on its own. Checked against deeper criteria: what actually unifies these nine is a *shape-language* rule (rounding applied at every scale, from button radius to the illustration's own linework) plus a *compositional weight* rule (illustration sized to rival the headline rather than sitting as a small accent icon) — two structural commitments, not just "illustration present." **Verdict: passes, but this is the family most reliant on a currently-fashionable device; flagged in the Distinctiveness score (3/5) rather than inflated. Confirmed as Category A.**

**Instrument Panel (img01, 02, 07, 08, 09, 23, 26, 31, 38, 40, 46, 47).** Superficial-grouping risk: this is the family most exposed to the "identical components" and "page-type" failure modes named in this audit's instructions — "dashboard with cards and charts" is a page-type label, not automatically a design principle. This is the one grouping decision worth re-litigating rather than re-confirming by default. On re-examination, the specific finding that survives scrutiny is narrower than "dashboard": across all twelve, hierarchy is created by inverting *exactly one* card to a dark surface while every other card stays uniformly light — a specific, consistent, non-default rule, not the generic dashboard pattern itself. Two references (img40, img08) are marketing pages rather than raw product UI, which was flagged and kept as a documented degree of freedom rather than a second family. **Verdict: passes, on the strength of the single-inversion mechanism specifically — but this family is genuinely the closest to a common UI convention, and that's reflected honestly in its Distinctiveness score (3/5), not corrected upward.**

**Soft Horizon (img15, 18, 20, 33).** Superficial-grouping risk: "gradient background" is close to a color/mood label. Checked against deeper criteria: the *structural* commitment isn't the gradient itself but that UI floats on top of it rather than being contained by it (no bounding box separates interface from background) — a layout/containment principle, not a palette choice. This is also the thinnest family in the library at four exemplars. **Verdict: passes on principle, but stays flagged as the least evidenced family — treat its MUST list as provisional, per the original methodology notes.**

**Specimen Study (img10, 19, 21, 27, 42, 44).** Superficial-grouping risk: could have been grouped on "portfolio site" (page-type) or "dark and moody" (color) — and initially, half the exemplars are dark and half are light, which is exactly the kind of split that should trigger a merge-or-split review. On review, one source image (img42) shows the *identical* composition presented in both a dark and a light color mode — direct, first-party evidence that the grouping is correctly based on the annotation/isolation *structure*, not on color. **Verdict: passes, and this is the strongest evidence of correct grouping in the entire audit, precisely because it wasn't just asserted — it's demonstrated within a single source.**

**Ink & Grid (img14, 17, 24, 36).** Superficial-grouping risk: "black and white" is a color property. Checked against deeper criteria: the unifying structural commitment is that borders are a *visible, load-bearing design element* (an explicit bordered grid) rather than invisible margin-based separation — a grid-philosophy principle that happens to co-occur with monochrome, not a consequence of it. Also the thinnest family alongside Soft Horizon (four exemplars). **Verdict: passes, flagged as provisional on the same evidentiary grounds as Soft Horizon.**

## Should any families be merged?

Two pairs were deliberately checked for merge risk because they sit closest to each other in the library:

- **Specimen Study vs. Ink & Grid** — both are portfolio/editorial-context, both restrained, both avoid card-based UI. On inspection they are opposite on two separate structural axes: grid philosophy (Specimen Study is freeform/non-modular; Ink & Grid is rigidly bordered/modular) and color freedom (Specimen Study explicitly allows either polarity plus one accent; Ink & Grid forbids all color as a defining constraint). Two families that look adjacent from a distance are structurally opposed up close. **Not merged.**
- **Hand-Drawn Hospitality vs. Soft Horizon** — both are warm, gentle, first-touch/onboarding-context. On inspection their core visual device is different in kind, not degree: one uses a bespoke character as an emotional anchor, the other uses atmosphere with no character or flat illustration at all (using one would visually contradict the other's "no flat shapes" logic). **Not merged**, though flagged in both files' Compatibility sections as a workable combination precisely because they're different tools solving a similar emotional problem.

## Should any family be demoted (Category B/C/D)?

No family was demoted. All six clear the "deep relationship survives once color/industry/page-type is set aside" bar, though two (Instrument Panel, Hand-Drawn Hospitality) are honestly closer to existing convention than the other four, and two (Soft Horizon, Ink & Grid) rest on a thinner evidence base. Both caveats are carried into the individual DNA files and the library index rather than smoothed over.

## Should any of the seven excluded screenshots be reconsidered?

No. img16, img22, img28, img30, img39, img41, img43 were re-checked against all six confirmed families and still don't anchor confidently to any of them — each would require bending at least one MUST-level rule to fit. They remain Category D (too weak/inconsistent — insufficient supporting examples), available as raw reference, not promoted.

## Outcome

Six families audited, six confirmed as Category A (genuine reusable Design DNA). Zero merges, zero demotions, zero promotions from the excluded set. The audit changed emphasis in two files (Instrument Panel and Hand-Drawn Hospitality now explicitly name their proximity to convention as a limitation) but did not change the family structure itself.
