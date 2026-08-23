# 01 — Voltage Commerce

Source cluster: img03, img05, img06, img12, img29, img48 · Category A (confirmed on audit) · see `../audit/stage-1-2-audit.md`

## 1. Name

**Voltage Commerce**

## 2. Essence

**One sentence:** A saturated stage that makes one hero image and one oversized headline impossible to ignore.

**Short description:** The background commits fully to a saturated or near-dark hue before any content is placed, functioning as a literal stage. One dominant hero image sits on it beside a headline set at poster scale (2–6 words). One accent color, reserved exclusively for the CTA, is the only mid-brightness note in the frame. Everything else — nav, badges, labels — is deliberately minified so the format never says more than one thing at a time.

## 3. Visual Personality

Confident, theatrical, decisive. The confidence isn't ornamental — it comes from restraint at scale: one image, one headline, one CTA, executed at maximum size and contrast, more like a product-launch keynote than a promotional banner. It reads as premium specifically because it visibly refuses to compete with itself.

## 4. Core Design Principles

1. **Stage before product.** The background is committed to one saturated hue before content is placed, and the hero is lit as if photographed against it.
   *Why it matters:* raises the contrast ceiling so a single image reads as considered, not incidental.
   *How to apply it:* commit the full viewport to one saturated hue before adding anything else.
   *What not to do:* don't build the background from a patchwork of section colors that changes hue every scroll — the stage has to hold for the hero moment to land.

2. **One oversized headline carries the hierarchy.**
   *Why it matters:* the format depends on split-second recognition; three competing sizes means none of them read instantly.
   *How to apply it:* set the headline at 4–8× body size, 2–6 words, keep everything else under half that size.
   *What not to do:* don't add a subhead at 60–70% of headline size "for balance" — that reintroduces the competition this principle exists to remove.

3. **A single accent color does the CTA's job and nothing else's.**
   *Why it matters:* reserving one bright hue exclusively for the action trains the eye to find it immediately.
   *How to apply it:* pick one accent hue and use it only for the primary button.
   *What not to do:* don't reuse the accent color for a badge, a link, or a decorative shape elsewhere on the same screen.

4. **Real or rendered hero imagery replaces icon systems as proof.**
   *Why it matters:* the format sells through sensory belief in a product, which icon grids can't deliver.
   *How to apply it:* source one strong photographic or 3D-rendered asset per section.
   *What not to do:* don't pad the hero with a row of generic feature icons as a substitute for a real image.

5. **Supporting chrome is minified and desaturated on purpose.**
   *Why it matters:* keeps the "one gesture per screen" rule intact.
   *How to apply it:* nav and small badges use low-contrast neutrals at a fraction of hero scale.
   *What not to do:* don't give the nav bar its own bright color or heavy weight — it should recede, not announce.

6. **Negative space around the hero is composition, not leftover space.**
   *Why it matters:* crowding kills the theatrical effect; room to breathe signals confidence.
   *How to apply it:* give the hero at least as much surrounding space as its own footprint.
   *What not to do:* don't fill that space with secondary content just because it's empty.

7. **Gradient card mockups follow the same saturated-stage logic when there's no photograph.**
   *Why it matters:* keeps the system consistent for abstract products (fintech, data) with nothing literal to photograph.
   *How to apply it:* blend 2–3 saturated hues in a soft gradient inside a rounded card, placed where a photo would sit.
   *What not to do:* don't use more than one gradient treatment per screen — it stops reading as a considered stand-in for photography and starts reading as decoration.

8. **Type sits tight and engineered — one display weight, one support weight.**
   *Why it matters:* reinforces the theatrical, considered feel over an organic one.
   *How to apply it:* one bold/black weight for the headline, one regular/medium for support copy.
   *What not to do:* don't introduce a third typeface or a script/decorative face anywhere in the system.

## 5. Typography DNA

- **Type character:** geometric-to-grotesk sans, engineered rather than humanist; a tightly tracked or condensed cut reads especially on-family at display size.
- **Hierarchy:** display headline dominates outright; body drops sharply (roughly 5–8× smaller); microcopy is smallest, often uppercase.
- **Scale relationships:** the jump from display to body should feel disproportionate, poster-like, not a gradual step.
- **Weight relationships:** bold/black display, regular/medium body — a hard two-step split, nothing between.
- **Measure:** headline wraps to no more than two lines; body stays to one short sentence.
- **Alignment:** left-aligned by default; centered reserved for a single isolated hero statement.
- **Capitalization/tracking:** uppercase and letterspacing reserved for microcopy labels only, never the headline.
- **Line-height:** tight on the headline (~1.0–1.1), looser on body (~1.4–1.6).
- **Heading/body relationship:** minimal gap between headline and CTA — they read as one gesture, not two.
- **Typography as composition:** the headline's block shape (not just its meaning) is treated as a compositional weight balancing the hero image.

**Typography rules:** (1) one headline, one job; (2) body never exceeds two lines; (3) uppercase/tracking only for microlabels; (4) display weight should look like a poster, not a keyword; (5) never introduce a third typeface.

## 6. Color DNA

- **Palette philosophy:** dark- or single-hue-saturated dominant, plus one bright accent — a two-role system (stage + accent), not a broad palette.
- **Background role:** near-black or a deep saturated hue, committed fully.
- **Foreground/text role:** white or near-white.
- **Secondary text:** mid-gray or reduced-opacity white — always clearly subordinate to primary text.
- **Surface:** a lighter tint of the stage hue, or a gradient blend of adjacent saturated hues.
- **Accent/emphasis:** one bright, high-contrast hue reserved exclusively for the CTA.
- **Contrast strategy:** high and cinematic — near-white text on a near-black/saturated field.
- **Saturation strategy:** the stage can be as saturated as the brand wants; everything on top of it (text, chrome) stays desaturated except the single accent.

**Color freedom:** the stage hue is completely open — black, forest, aubergine, ink-blue all qualify.
**Color constraint:** exactly one accent hue, reserved exclusively for the CTA, and high contrast between text and stage must be preserved regardless of hue chosen.

## 7. Layout DNA

- **Container philosophy:** hybrid — full-bleed stage background with a contained text/CTA column layered on top.
- **Grid philosophy:** asymmetric editorial; headline-plus-CTA on one side, hero image on the other, or hero as full-bleed backdrop with text floated over it.
- **Columns:** effectively two functional zones (text block, image), not a formal multi-column grid.
- **Alignment:** the left-aligned text block anchors the composition; imagery is free to break the grid and bleed to the edge.
- **Symmetry:** deliberately asymmetric — one dominant focal point.
- **Full bleed vs. contained:** background is full bleed; text is contained.
- **Overlap/layering:** text may float over the edge of the hero image but never obscures its key detail.
- **Scale relationships:** headline and hero image are scaled to feel like co-leads, not a headline-plus-illustration.
- **Section rhythm:** alternates "stage" sections (saturated, image-led) with "quiet" sections (lighter, detail-led) so the register doesn't fatigue.
- **Responsive principles (inferred):** the hero image is first to simplify/crop on small screens; headline scale should still dominate the viewport at every breakpoint.

## 8. Spacing DNA

- **Macro spacing:** generous section padding — each section reads as a discrete scene.
- **Section rhythm:** stage and quiet sections alternate at a deliberate pace.
- **Component spacing:** tight between headline and CTA (one unit); looser between that unit and the hero image.
- **Content spacing:** heading → one short support line → CTA, minimal gap.
- **Whitespace philosophy:** whitespace isolates the hero gesture from anything that could compete, functioning as a spotlight.
- **Density:** sparse to spacious — deliberately low-density, high-impact.
- **Breathing room:** the hero image needs at least its own footprint again in surrounding space.

## 9. Shape & Geometry DNA

- **Radius:** moderate rounding on cards/buttons — soft enough to feel current, never sharp, never maximally pill-shaped.
- **Sharpness:** avoided at the extremes in both directions (not brutalist, not toy-like).
- **Borders:** rare, thin, low-opacity when present.
- **Dividers:** minimal — sections separate through contrast shift, not rule lines.
- **Shadows/elevation:** soft, sometimes color-tinted glow shadows behind gradient cards for a "stage lighting" read; otherwise flat.
- **Why these choices support the language:** moderate roundness plus glow shadow keeps the format feeling premium rather than aggressive — geometry supports theater, not brutalism.

## 10. Component DNA

| Component | Structural principle (must remain) | Visual implementation (can change) |
|---|---|---|
| Navigation | Minimal, low-contrast, recedes behind the hero | Exact link count, logo style, icon set |
| Buttons | Exactly one filled accent-color primary; ghost secondary if any | Corner radius, size, label wording |
| Cards | Sparingly used, mainly to hold gradient "product" mockups | Gradient hue combination, card proportions |
| Forms | Rare; single-column, minimal, dark-surface when present | Field styling, input borders |
| CTAs | Exactly one per screen, short imperative label | Copy, size, exact placement |
| Media blocks | One dominant hero image with generous surrounding space | Subject matter, photographic vs. rendered treatment |

## 11. Imagery DNA

Photography, or photography-grade rendering, is the default — never flat illustration as the hero. Realism is high; the subject should feel tangible and dimensional. Scale is oversized relative to convention: imagery is a co-lead with the headline, not a supporting visual. Crops are tight and deliberate, letting the subject bleed off-frame. The image/text relationship is side-by-side (two halves of one gesture), not text-over-image.

**Role of imagery:** proof and spectacle, not decoration.

## 12. Graphic Language

- **CORE:** saturated gradient blends (background or floating card fills).
- **SUPPORTING:** soft glow/blur shapes behind hero elements for depth.
- **OPTIONAL:** subtle grain/noise texture on the stage for tactility.
- **AVOID:** complex illustrated patterns, busy iconography grids, more than one competing gradient per screen.

## 13. Visual Hierarchy DNA

**Formula: Saturated stage → oversized headline → hero image → single accent CTA → quiet supporting chrome**

## 14. Content DNA

Headlines: short (2–6 words), benefit-forward. Copy density: very low, one supporting sentence maximum. Editorial vs. marketing: firmly marketing register — direct, declarative. Metadata/labels: small, uppercase, purely functional. Information grouping: everything orbits the single hero gesture; nothing else is grouped into a competing block.

## 15. Motion / Interaction DNA

**OBSERVED:** none — all references are static.
**INFERRED:** hover states likely scale/brighten the hero slightly; the CTA likely has a simple fill or scale micro-interaction; entrance animation is probably a quick fade/slide-up on headline and image, staggered ~100–150ms. Treat as a starting suggestion only, not a confirmed pattern.

## 16. Brand Personality

- **Confident** — from the single-oversized-gesture discipline.
- **Theatrical** — from the saturated-stage lighting logic.
- **Decisive** — from refusing more than one action per screen.

## 17. MUST / SHOULD / MAY / AVOID

**MUST:** full-bleed saturated/dark stage · one oversized headline (2–6 words) · one dominant hero image with generous space · exactly one accent CTA

**SHOULD:** minified, desaturated supporting chrome · asymmetric image-vs-text composition · accent reserved exclusively for the CTA

**MAY:** substitute a lit 3D render or gradient card for photography · use any saturated stage hue, not only black · add a thin stats/badge row beneath the hero

**AVOID:** multiple competing accent colors · dense or multi-line copy · icon grids standing in for the hero image · low-contrast text against the stage

## 18. Degrees of Freedom

**TYPOGRAPHY:** typeface can change to any confident geometric/grotesk sans; the hierarchy relationship (poster-scale headline over minimal body) must remain.
**COLOR:** the stage hue and accent hue can both change; the two-role system (one stage, one reserved accent) must remain.
**LAYOUT:** image/text sides can swap, hero can go full-bleed or contained; the asymmetric one-focal-point composition must remain.
**IMAGERY:** subject matter is fully open; the studio-lit, oversized, tightly-cropped treatment must remain.
**COMPONENTS:** button/card geometry can go sharper or softer; the "exactly one loud gesture, everything else quiet" rule must remain.

## 19. Source Fingerprint Removal

**DO NOT COPY**
- The exact black-background fintech layout with pink/purple gradient cards
- The specific dark-green pet/supplement product photography compositions
- A brand's exact paw-shaped button or coffee-bowl product styling
- The specific fashion-model photo grid arrangement

**ABSTRACT INSTEAD**
- Any saturated-stage-plus-oversized-headline-plus-single-CTA composition
- Any single dominant hero image lit against a saturated or dark stage
- A single accent-colored CTA paired with one dominant hero object, subject fully open
- Any asymmetric hero-image-vs-headline composition

## 20. Anti-AI-Slop Rules

**Likely AI Defaults:** a generic dark hero with a purple-to-blue gradient and a three-icon feature row underneath; a stock "rocket ship" or "line chart trending up" filler graphic.

**Anti-Default Rules:** don't default to purple/blue as the only saturated hue — pull from a wider range (forest, ink, aubergine, coffee-brown, burgundy); don't pad the hero with a three-icon feature row — let the image and headline stand alone.

**Originality Opportunities:** unexpected stage hues (true black with warm amber; deep forest with citrus); unconventional hero subjects (textures, macro detail, abstract renders) instead of "product floating in space."

## 21. Design Tensions

- Oversized typography **+** a single restrained accent → drama without noise.
- Theatrical saturated background **+** minimal quiet chrome → boldness that isn't loud everywhere at once.
- High commercial confidence **+** generous negative space → a hard sell that never feels cluttered.

## 22. DNA Combinations

- **+ Specimen Study:** combine oversized type/CTA discipline with annotated, single-subject imagery for a premium product-portfolio hybrid. Suggested split: Voltage Commerce 60% / Specimen Study 40%, one color philosophy leading. *Must not copy:* Specimen Study's exact annotation callouts merged wholesale into a commerce CTA — annotation should stay diagram-like, not become marketing copy.
- **+ Instrument Panel:** use Voltage Commerce for the marketing/landing layer, Instrument Panel for the in-product layer of the same brand — kept on separate surfaces, never merged on one screen. *Must not copy:* Instrument Panel's card grid dropped directly onto a saturated stage background — the light/dark contrast philosophies actively conflict.
- **Not recommended: Hand-Drawn Hospitality.** The theatrical, photographic confidence of this DNA actively fights the soft, illustrated warmth of that one; combined, they read as confused brand voice.

## 23. Reusability Test (generative)

Could plausibly generate: a fintech app landing page, a sneaker-drop microsite, a coffee-roaster DTC brand, a car-configurator hero, a supplement brand, a music-festival ticketing page — all distinct from each other and from the six source screenshots, since hue, subject, and copy are all open while stage/headline/hero/CTA structure stays fixed. **Passes.**

## 24. Distinctiveness Test

**Distinctiveness: 4/5.** The combination of a fully committed saturated stage, one oversized headline, and exactly one CTA is a deliberate, recognizable move — distinct from a generic "dark-mode SaaS hero" specifically because of the insistence on a single hero image and gesture, rather than a hero-plus-feature-grid.

## 25. Reusability Test (rating)

**Reusability: 4/5.** Genuinely modular — stage color, hero subject, and copy are all free variables. Loses a point only because the "one loud gesture" discipline needs a strong hero asset to work.

## 26. DNA Card

**Name:** Voltage Commerce
**Essence:** A saturated stage that makes one hero image and one oversized headline impossible to ignore.
**Personality:** Confident, theatrical, decisive.

**Core principles:**
1. Stage before product
2. One oversized headline carries the hierarchy
3. A single accent color does the CTA's job and nothing else's
4. Real or rendered hero imagery replaces icon systems as proof
5. Supporting chrome is minified and desaturated on purpose

**Typography:** Geometric/grotesk sans, tight tracking, poster-scale headline, two weights maximum.
**Color:** Dark/saturated stage + one reserved accent, high cinematic contrast.
**Layout:** Asymmetric, hybrid container, alternating stage/quiet section rhythm.
**Spacing:** Spacious macro rhythm, tight headline-to-CTA pairing.
**Geometry:** Moderate rounding, soft glow shadows over flat elevation.
**Imagery:** Studio-lit photography or photo-grade rendering, oversized, tightly cropped.
**Components:** Minimal nav, one filled CTA, sparse cards, information mostly in open space.

**MUST:** Saturated/dark stage · oversized headline · one dominant hero image · exactly one accent CTA
**SHOULD:** Minified chrome · asymmetric composition · accent reserved for CTA only
**MAY:** Swap photography for rendering/gradient cards · any saturated stage hue · a thin stats row
**AVOID:** Competing accent colors · dense copy · icon-grid substitutes for imagery · low-contrast text

**Degrees of freedom:** Typeface, stage/accent hue, layout mirroring, component sharpness, imagery subject — all open. The one-gesture hierarchy formula is fixed.

**Anti-AI-slop rules:** No default purple-to-blue gradient; no three-icon feature row under the hero.

**Do not copy:** Exact source layouts, product shapes, photo grids.
**Abstract instead:** Saturated-stage-plus-headline-plus-single-CTA as a reusable move, subject and hue open.

**Compatible DNA:** Specimen Study (60/40 split), Instrument Panel (separate surfaces, same brand). Avoid combining with Hand-Drawn Hospitality.

**Reusability:** 4/5
**Distinctiveness:** 4/5
