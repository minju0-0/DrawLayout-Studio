# Design DNA Library — Index

Entry point to the library. Start here to pick a DNA; go to `audit/stage-1-2-audit.md` to see how the six were validated; go to `foundations/` for principles shared across the whole library; go to `rules/` for the global originality and anti-genericness system.

## What Design DNA should I use for this project?

| If the project needs to feel... | Use | Because |
|---|---|---|
| Confident, high-conversion, product-first | **Voltage Commerce** | Saturated stage, oversized headline, single CTA discipline |
| Warm, approachable, low-stakes | **Hand-Drawn Hospitality** | Bespoke illustrated character carries the brand's warmth |
| Precise, data-driven, trustworthy | **Instrument Panel** | Card grid earns trust by inverting exactly one module |
| Calm, atmospheric, aspirational | **Soft Horizon** | A gradient stands in for photography and illustration |
| Intellectual, curated, editorial | **Specimen Study** | One subject, isolated and captioned like a specimen |
| Technical, unpretentious, maker-credible | **Ink & Grid** | Monochrome grid of bordered modules, filled with line art |

## The six Design DNAs

### 01 · Voltage Commerce
**Essence:** A saturated stage that makes one hero image and one oversized headline impossible to ignore.
**Distinctiveness:** 4/5 · **Reusability:** 4/5
**Dominant characteristics:** high contrast, high typography intensity, low density, strong image prominence, strong asymmetry.
**Compatible DNA:** Specimen Study (60/40), Instrument Panel (separate surfaces). Avoid: Hand-Drawn Hospitality.
**Best use:** DTC/product launches, marketing heroes, fintech and lifestyle brand pages.
**File:** `dna/01_voltage-commerce.md`

### 02 · Hand-Drawn Hospitality
**Essence:** A soft pastel room where a hand-drawn character greets you before any interface does.
**Distinctiveness:** 3/5 · **Reusability:** 5/5
**Dominant characteristics:** high playfulness and expressiveness, low contrast and technicality, moderate density.
**Compatible DNA:** Soft Horizon (50/50), Instrument Panel (onboarding + product split). Avoid: Voltage Commerce.
**Best use:** Onboarding, consumer SaaS, HR/edtech/recipe and payroll apps.
**File:** `dna/02_hand-drawn-hospitality.md`

### 03 · Instrument Panel
**Essence:** A calm white grid of cards that earns trust by inverting exactly one module to black.
**Distinctiveness:** 3/5 · **Reusability:** 5/5
**Dominant characteristics:** highest information density and geometric structure, low expressiveness and playfulness.
**Compatible DNA:** Hand-Drawn Hospitality, Voltage Commerce (separate surfaces). Avoid: Specimen Study.
**Best use:** Dashboards, fintech, analytics, project-management tools.
**File:** `dna/03_instrument-panel.md`

### 04 · Soft Horizon
**Essence:** A weather system of soft color standing in for both photography and illustration.
**Distinctiveness:** 3/5 · **Reusability:** 4/5
**Dominant characteristics:** lowest density and geometric structure in the library, high minimalism.
**Compatible DNA:** Hand-Drawn Hospitality (50/50), Instrument Panel (login/onboarding wrapper). Avoid: Ink & Grid.
**Best use:** Wellness apps, first-touch onboarding, login/sign-up moments.
**File:** `dna/04_soft-horizon.md`

### 05 · Specimen Study
**Essence:** One carefully rendered subject, held in generous space and captioned like a specimen label.
**Distinctiveness:** 5/5 · **Reusability:** 4/5
**Dominant characteristics:** highest editorial character in the library, high image prominence, strong minimalism.
**Compatible DNA:** Voltage Commerce (60/40), Ink & Grid (hero + structure split). Avoid: Instrument Panel.
**Best use:** Agency/portfolio sites, conceptual brand microsites, editorial.
**File:** `dna/05_specimen-study.md`

### 06 · Ink & Grid
**Essence:** A black-and-white grid of bordered boxes, populated by hand-drawn or technical line work instead of color or photography.
**Distinctiveness:** 4/5 · **Reusability:** 3/5
**Dominant characteristics:** highest technical character and contrast, zero color intensity by design, high density.
**Compatible DNA:** Specimen Study (hero + structure split), Instrument Panel (docs/changelog variant). Avoid: Hand-Drawn Hospitality, Soft Horizon.
**Best use:** Developer portfolios, documentation, zine-style editorial.
**File:** `dna/06_ink-and-grid.md`

## Comparison table

| DNA | Distinct. | Reusab. | Density | Typography | Technical | Editorial | Image role |
|---|---:|---:|---:|---:|---:|---:|---|
| Voltage Commerce | 4 | 4 | Low | High | Low | Moderate | Proof and spectacle |
| Hand-Drawn Hospitality | 3 | 5 | Moderate | Low | Low | Low | Emotional anchor |
| Instrument Panel | 3 | 5 | Highest | Low | High | Low | Interface is the imagery |
| Soft Horizon | 3 | 4 | Lowest | Low | Low | Low | The gradient is the imagery |
| Specimen Study | 5 | 4 | Low | Moderate | Mod-High | Highest | Specimen to be studied |
| Ink & Grid | 4 | 3 | High | Low | Highest | Moderate | Personality via line, not color |

## Library structure

```
design-dna/
├── 00_library-index.md          (this file)
├── audit/
│   └── stage-1-2-audit.md       Part 1 — cluster audit
├── dna/
│   ├── 01_voltage-commerce.md
│   ├── 02_hand-drawn-hospitality.md
│   ├── 03_instrument-panel.md
│   ├── 04_soft-horizon.md
│   ├── 05_specimen-study.md
│   └── 06_ink-and-grid.md
├── foundations/
│   ├── typography-principles.md  Cross-DNA principles only
│   ├── color-principles.md
│   ├── layout-principles.md
│   └── spacing-principles.md
└── rules/
    ├── anti-ai-slop.md           Global, not per-DNA
    ├── originality-rules.md
    └── source-fingerprint-rules.md
```

---

## Final Manifest

**Total validated visual families:** 6 confirmed (Category A) out of 13 candidate groupings considered during clustering — 7 screenshots were held out as insufficiently evidenced (see the audit file) rather than forced into a family.

**Total Design DNA systems:** 6

**Total Markdown files:** 15 — 1 index, 1 audit, 6 DNA files, 4 foundations files, 3 rules files.

**Merged/rejected families:** none merged; two close pairs (Specimen Study vs. Ink & Grid; Hand-Drawn Hospitality vs. Soft Horizon) were explicitly checked for merge risk and kept separate — see the audit file for the reasoning. Seven screenshots (img16, img22, img28, img30, img39, img41, img43) were rejected from family status for insufficient evidence, not incorrect fit.

**Strongest DNA:** Specimen Study — the only DNA in the library with direct, first-party evidence for its central claim (one source screenshot shows the identical composition in two color modes), plus the highest distinctiveness score.

**Most reusable DNA:** Hand-Drawn Hospitality and Instrument Panel, tied at 5/5 — both because their core mechanism is fully independent of subject matter or data domain.

**Most distinctive DNA:** Specimen Study, 5/5.

**Most AI-slop-resistant DNA:** Ink & Grid — removing color removes the single most common lazy AI default (the purple-to-blue gradient) outright, forcing genuinely considered structural and illustrative choices instead of a palette swap.

**Most versatile DNA:** Hand-Drawn Hospitality — illustration can symbolically represent almost any product or tone, giving it the widest genuine range across industries and seriousness levels.

**Most interesting DNA combinations:** Voltage Commerce + Specimen Study (commercial confidence meeting annotated, editorial imagery is a genuine tension, not just a blend); Instrument Panel's docs-section variant borrowing Ink & Grid's bordered-module treatment for a monochrome documentation surface within an otherwise colorful product.

**Important gaps in the library:** no DNA here currently covers a high-density *editorial reading* experience (long-form text, articles, essays) — everything in this set is either interface-driven (Instrument Panel, Ink & Grid) or hero-moment-driven (the other four); no DNA is built around long-form typography and reading rhythm specifically. Two DNAs (Soft Horizon, Ink & Grid) rest on only four exemplars each and should be treated as provisional if extended significantly beyond what's documented. Seven excluded screenshots remain as raw reference material if a seventh DNA is worth building from new source material later — in particular, the pastel color-block pair (img28, img30) and the retro dark UI-kit screenshot (img16) each hint at a possible future family that the current evidence doesn't yet support.
