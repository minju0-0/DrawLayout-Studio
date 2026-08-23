# 03 — Instrument Panel

Source cluster: img01, img02, img07, img08, img09, img23, img26, img31, img38, img40, img46, img47 · Category A (confirmed on audit, flagged as closest to existing convention — re-litigated in the audit rather than rubber-stamped) · see `../audit/stage-1-2-audit.md`

## 1. Name

**Instrument Panel**

## 2. Essence

**One sentence:** A calm white grid of cards that earns trust by inverting exactly one module to black.

**Short description:** Data lives in a modular grid of independently-legible cards set against a light neutral background. Hierarchy doesn't come from color variety or scale drama; it comes from one deliberate move — exactly one card is inverted to a dark surface, carrying the highest-priority content. Elsewhere, 2–4 muted accent hues are reserved strictly for data, never for structural chrome, and consistent padding/rounding make a dozen different card types read as one machine.

## 3. Visual Personality

Precise, calm, quietly confident. The personality comes entirely from restraint and consistency, not from a theatrical gesture. It reads as engineered by people who trust their data to speak without decoration — closer to "operational tool" than "brand statement." The one moment of contrast (the inverted card) reads as dramatic *because* everything around it is uniform — a rule broken exactly once.

## 4. Core Design Principles

1. **Data lives in a modular card grid, and every card is legible alone.**
   *Why it matters:* dashboards get scanned, not read top-to-bottom; card independence lets the eye jump straight to the number it needs.
   *How to apply it:* give each metric, chart, or list its own bounded card with consistent internal padding.
   *What not to do:* don't let two unrelated data points share a card without a clear internal divider.

2. **Exactly one card is inverted to a dark surface to create hierarchy.**
   *Why it matters:* a single high-contrast module reads instantly as "the important one" against an otherwise uniform grid.
   *How to apply it:* choose the highest-priority module and give it alone a charcoal/navy background with white text.
   *What not to do:* don't invert more than one card, and don't skip the inversion entirely — both flatten the signal this principle exists to create.

3. **Chart and data color is muted and consistent, never competing with UI chrome.**
   *Why it matters:* keeps the eye on the shape of the data, not on decorative color choices.
   *How to apply it:* use 2–4 soft, desaturated hues for chart series and progress indicators.
   *What not to do:* don't let a chart's accent color bleed into navigation, buttons, or page background.

4. **Rounded, softly-shadowed cards signal "considered software," not "raw spreadsheet."**
   *Why it matters:* subtle roundness and elevation make dense information feel approachable.
   *How to apply it:* apply a moderate, consistent radius and soft shadow to every card.
   *What not to do:* don't default to hard-edged, borderless tables as the primary data container.

5. **Navigation is structural and quiet — persistent, never decorative.**
   *Why it matters:* dashboards are used repeatedly; navigation needs to disappear into habit.
   *How to apply it:* use a fixed icon-plus-label sidebar or a slim top bar with a muted active state.
   *What not to do:* don't give the nav its own bright accent color or heavy visual weight.

6. **One small illustrated or photographic touch is permitted, confined to the inverted card.**
   *Why it matters:* pure data grids can feel impersonal; one warm touch humanizes without diluting the rest.
   *How to apply it:* place a small avatar, character, or photo inside the inverted card only.
   *What not to do:* don't scatter illustration or photography across multiple cards.

7. **In a marketing context, the dashboard itself becomes the hero image.**
   *Why it matters:* the product interface is the most credible proof of value for this DNA.
   *How to apply it:* frame the dashboard inside a simple browser/device mockup with a short headline above it.
   *What not to do:* don't replace the dashboard mockup with generic illustration or stock photography as the marketing hero.

8. **Typography stays neutral and functional throughout.**
   *Why it matters:* the format's credibility depends on getting out of the data's way.
   *How to apply it:* use one clean UI sans across every weight and size.
   *What not to do:* don't introduce a display or expressive typeface anywhere in the system.

## 5. Typography DNA

- **Type character:** neutral UI sans, grotesk-adjacent — unremarkable by design.
- **Hierarchy:** page titles moderately bold, mid-size; card titles small-bold; the hero figure in a stat card is the single largest element on the page, larger than the page title.
- **Scale relationships:** the data figure produces the biggest scale jump in the system.
- **Weight relationships:** bold for hero numbers/card titles, regular for labels/body — two to three weights maximum.
- **Measure:** tight and efficient — a scanning format, not a reading format.
- **Alignment:** left-aligned throughout, consistent baseline grid across cards.
- **Capitalization/tracking:** minimal; labels are set in sentence case, not decorative caps.
- **Line-height:** tight and efficient; padding does more rhythmic work than line-height.
- **Heading/body relationship:** card titles stay to one line.
- **Typography as composition:** the number itself functions as the headline of its card.

**Typography rules:** (1) the largest type on the page is always a number, never a word; (2) never introduce a display/expressive typeface; (3) label text stays small and quiet; (4) weight, not typeface, creates emphasis; (5) card titles stay to one line.

## 6. Color DNA

- **Palette philosophy:** neutral base plus accent — white/light-gray throughout, one inverted dark module, 2–4 muted accents reserved strictly for data.
- **Background role:** off-white or light gray.
- **Foreground/text role:** near-black or dark gray.
- **Secondary text:** mid-gray.
- **Surface:** white; the single inverted card = charcoal or navy with white text.
- **Accent/emphasis:** soft, desaturated hues rotated across chart series only.
- **Contrast strategy:** subtle layers — most of the interface sits in a narrow light-gray-to-white range, with the single dark card as the only strong jump.
- **Saturation strategy:** low everywhere except the muted chart accents, which stay soft rather than vivid.

**Color freedom:** the specific muted accent hues are fully open.
**Color constraint:** restraint to 2–4 hues and the single-inversion rule must both be preserved regardless of hue choice.

## 7. Layout DNA

- **Container philosophy:** contained app shell (sidebar + content) for in-product views; contained centered column with a floated device mockup for marketing views.
- **Grid philosophy:** modular grid, typically 2–3 columns of cards at varying spans.
- **Columns:** flexible, but strict — cards snap to a consistent column/gutter system.
- **Alignment:** strict grid alignment; nothing floats free.
- **Symmetry:** balanced, symmetric-leaning.
- **Overlap/layering:** none — cards remain discrete, non-overlapping.
- **Scale relationships:** card size follows content need (a chart needs more room than a single stat).
- **Section rhythm:** one continuous operational surface, not discrete scenes.
- **Responsive principles (inferred):** sidebar likely collapses to icons-only or a drawer; card grid likely reflows to single column, preserving each card's integrity.

## 8. Spacing DNA

- **Macro spacing:** consistent, moderate gutters between cards and sections.
- **Section rhythm:** a continuous card-grid rhythm throughout.
- **Component spacing:** generous internal card padding relative to card size.
- **Content spacing:** label → hero number → supporting trend line, stacked tightly within a card.
- **Whitespace philosophy:** padding is the grid's organizing logic — it's what makes a dozen card types feel like one system.
- **Density:** comfortable to compact — the densest family that still reads as considered software.
- **Breathing room:** data never touches a card's edge.

## 9. Shape & Geometry DNA

- **Radius:** moderate, uniform across every card on a screen — consistency matters more than size.
- **Sharpness:** avoided — software should feel considered, not raw.
- **Borders:** thin, low-opacity, sometimes used instead of or alongside shadows.
- **Dividers:** thin hairline rules inside cards separating list items.
- **Shadows/elevation:** soft, low-opacity, a consistent elevation level across cards except the inverted one, which may sit fractionally higher.
- **Why these choices support the language:** uniform, moderate geometry reinforces the "instrument panel" feeling — every gauge looks like it belongs to the same machine.

## 10. Component DNA

| Component | Structural principle (must remain) | Visual implementation (can change) |
|---|---|---|
| Navigation | Persistent, quiet, muted active state | Sidebar vs. top bar, icon set |
| Buttons | Small/functional; one accent for primary actions | Radius, exact hue |
| Cards | Universal unit; every data point gets one | Size, span, content type |
| Forms | Compact, clearly labeled, secondary to data display | Field styling |
| Tables/data | Charts/lists preferred over dense spreadsheet tables | Chart type per data |
| CTAs | Small, functional, or the one large CTA inside the inverted card | Copy, placement |

## 11. Imagery DNA

Imagery is minimal and functional, never a compositional anchor. When present, it's a small avatar/profile photo, a character illustration confined to the inverted card, or — in marketing instances — a separate product photograph beside the dashboard mockup. The dashboard and its charts are themselves the primary "image": data, not photography or illustration, is what the eye studies.

**Role of imagery:** the interface *is* the imagery; anything else is a small, secondary accent.

## 12. Graphic Language

- **CORE:** line/bar charts, donut or progress rings, a simple outline icon set with consistent stroke weight.
- **SUPPORTING:** small avatar photography or a confined mascot illustration inside the hero card.
- **OPTIONAL:** a subtle background gradient or soft blur shape behind a marketing-context hero.
- **AVOID:** decorative patterns, 3D renders, expressive illustration spread across multiple cards, heavy iconography competing with data.

## 13. Visual Hierarchy DNA

**Formula: Single inverted dark card → hero number/chart → uniform card grid → quiet persistent navigation**

## 14. Content DNA

Labels/titles: short, functional, literal ("Score Statistic," "Hours Spent," "Total Value Deposited") — never clever. Copy density: very low outside the one hero/greeting card. Editorial vs. marketing: functional, not persuasive. Metadata: timestamps, units, percentages treated as first-class content. Information grouping: one metric per card, cards grouped by topic (finance, activity, schedule) rather than by visual similarity.

## 15. Motion / Interaction DNA

**OBSERVED:** none — all references are static.
**INFERRED:** charts likely animate in (draw-on or count-up) on load; hovering a card likely reveals a tooltip; the sidebar's active state likely transitions with a simple fade/slide. Treat as a starting suggestion only, not a confirmed pattern.

## 16. Brand Personality

- **Precise** — from the consistent grid, uniform padding, and numeric hierarchy.
- **Calm** — from the narrow, mostly-neutral color range.
- **Quietly confident** — from the restraint of one inverted card rather than decorating every module.

## 17. MUST / SHOULD / MAY / AVOID

**MUST:** light neutral base with a modular grid-aligned card system · exactly one card inverted to a dark surface · muted, data-only accent colors · numbers as the largest type on the page

**SHOULD:** persistent, quiet navigation · consistent card padding/radius across the grid · one small illustrated/photographic touch confined to the hero card

**MAY:** present the same interface inside a marketing landing page with a device mockup · use charts, rings, or lists interchangeably by data type · add a light background gradient in a marketing context

**AVOID:** inverting more than one card per screen · saturated or clashing chart accent colors · dense spreadsheet-style tables as the default container · expressive or display typography anywhere

## 18. Degrees of Freedom

**TYPOGRAPHY:** typeface can change to any clean, neutral UI sans; expressive/display faces break the DNA.
**COLOR:** the specific muted accent hues can change; the 2–4-hue restraint and single-inversion rule must remain.
**LAYOUT:** card sizes, column counts, sidebar-vs-top-nav are all open; the consistent grid must remain.
**IMAGERY:** the small illustrated/photographic touch is optional and its subject is fully open; its confinement to one card must remain.
**COMPONENTS:** chart type is interchangeable per data type; the "one universal card unit" principle must remain.

## 19. Source Fingerprint Removal

**DO NOT COPY**
- The exact dark hero card with its specific illustrated mascot from one reference
- A specific reference's chart color combination (a particular coral/lavender pairing)
- One reference's exact stacked device-mockup arrangement
- The exact sidebar icon set and label wording from any one reference

**ABSTRACT INSTEAD**
- Any single inverted dark card containing a short greeting and one small character/photo touch
- Any 2–4 muted, desaturated accent hues reserved for data only
- Any responsive card grid shown across breakpoints, mockup style open
- Any icon-plus-label sidebar with a quiet active state

## 20. Anti-AI-Slop Rules

**Likely AI Defaults:** a purple gradient sidebar with generic rounded icons; every card given its own bright, unrelated accent color "for visual interest"; a hero stat card left in the same light background as every other card, losing the hierarchy device.

**Anti-Default Rules:** don't rainbow the chart palette — commit to 2–4 muted hues and repeat them; don't skip the single-inversion trick; don't default to purple/violet as the "tech" accent — dusty blue, coral, sage, and warm gray all read equally credible.

**Originality Opportunities:** choose an unexpected muted accent pairing (terracotta and slate) instead of the default blue/purple SaaS palette; vary which card gets inverted based on the metric that's genuinely most important for that specific product.

## 21. Design Tensions

- Dense, numeric information **+** generous card padding → data that feels calm rather than overwhelming.
- A rigid, uniform grid **+** one deliberately broken rule (the single inversion) → structure with exactly one moment of drama.
- Function-first restraint **+** one small illustrated/human touch → software that stays warm without sacrificing precision.

## 22. DNA Combinations

- **+ Hand-Drawn Hospitality:** pairs as onboarding (that DNA) plus in-product experience (this one) — the inverted card is a natural place to carry a piece of that DNA's illustrated character through into the dashboard. *Must not copy:* the exact illustrated mascot from one reference's onboarding flow reproduced pixel-for-pixel inside the dashboard card — restyle it consistently with the dashboard's flatter rendering.
- **+ Voltage Commerce:** use as the in-product layer beneath a Voltage Commerce marketing site, kept on separate surfaces. *Must not copy:* Voltage Commerce's saturated stage background applied to the dashboard itself — the contrast philosophies conflict directly.
- **Not recommended: Specimen Study.** Its generous, editorial negative space and freeform annotation actively fight this DNA's dense, uniform grid discipline.

## 23. Reusability Test (generative)

Could plausibly generate: a project-management tool, a subscription-box account dashboard, a hospital-operations console, a personal-finance app, a logistics-tracking panel, a classroom gradebook — all distinct, since data domain, accent hues, and card composition are free variables while the grid-plus-single-inversion logic stays fixed. **Passes.**

## 24. Distinctiveness Test

**Distinctiveness: 3/5.** Card-based dashboards are an extremely common contemporary pattern. What elevates this specific DNA above a generic "SaaS dashboard" label is the precise, consistently-observed single-inversion hierarchy trick — genuinely specific, but the overall silhouette (sidebar + card grid + charts) is common enough to cap the score.

## 25. Reusability Test (rating)

**Reusability: 5/5.** The most transferable family in the library — almost any product with data to display can adopt the card-grid-plus-single-inversion system regardless of industry.

## 26. DNA Card

**Name:** Instrument Panel
**Essence:** A calm white grid of cards that earns trust by inverting exactly one module to black.
**Personality:** Precise, calm, quietly confident.

**Core principles:**
1. Data lives in a modular card grid where every card is legible alone
2. Exactly one card is inverted to a dark surface to create hierarchy
3. Chart/data color is muted and consistent, never competing with chrome
4. Rounded, softly-shadowed cards signal considered software, not a spreadsheet
5. Navigation is structural and quiet, never decorative

**Typography:** Neutral UI sans; the hero number is the largest element on the page.
**Color:** White/light-gray base + one charcoal/navy inverted card + 2–4 muted data-only accents.
**Layout:** Strict modular grid, sidebar or slim top nav, continuous card-grid rhythm.
**Spacing:** Comfortable-to-compact, generous internal card padding, consistent gutters.
**Geometry:** Uniform moderate rounding, soft low-opacity shadows, thin borders/hairline dividers.
**Imagery:** Minimal — a small avatar/mascot confined to the one inverted card.
**Components:** Icon+label sidebar, small functional buttons, cards as the universal unit.

**MUST:** Modular light grid · exactly one inverted dark card · muted data-only accents · numbers as the largest type
**SHOULD:** Quiet persistent nav · consistent padding/radius · one confined illustrated/photo touch
**MAY:** Marketing-mockup framing · interchangeable chart types · light background gradient in marketing context
**AVOID:** Multiple inverted cards · saturated chart palettes · dense spreadsheet tables · expressive typography

**Degrees of freedom:** Typeface, accent hues, card sizes/column count, chart type, imagery subject — all open. The grid-plus-single-inversion mechanism is fixed.

**Anti-AI-slop rules:** No rainbow chart palette; don't skip the single-inversion trick; avoid reflexive purple/violet as the default tech accent.

**Do not copy:** Exact hero-card illustrations, chart color pairings, mockup arrangements, sidebar wording.
**Abstract instead:** Grid-plus-single-inversion as a reusable hierarchy mechanism, data domain and accents fully open.

**Compatible DNA:** Hand-Drawn Hospitality (onboarding + product split), Voltage Commerce (separate surfaces). Avoid combining with Specimen Study.

**Reusability:** 5/5
**Distinctiveness:** 3/5
