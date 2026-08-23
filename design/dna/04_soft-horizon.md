# 04 — Soft Horizon

Source cluster: img15, img18, img20, img33 · Category A (confirmed on audit, thinnest evidence base in the library alongside Ink & Grid) · see `../audit/stage-1-2-audit.md`

## 1. Name

**Soft Horizon**

## 2. Essence

**One sentence:** A weather system of soft color standing in for both photography and illustration.

**Short description:** The background is not a container but an atmosphere — a soft, multi-hue gradient that shifts gradually from pastel to more saturated zones, never settling into a flat wash. Minimal UI floats on top rather than being boxed by it, often frosted and semi-transparent so the gradient shows through. The mood is felt in under a second, before any headline is read.

## 3. Visual Personality

Calm, aspirational, gentle. This is the softest-edged DNA in the library — nothing here is sharp, saturated-flat, or dense. The personality comes from color temperature and gradual transition rather than any structural device: the visual equivalent of walking into a softly lit room and feeling the mood shift before registering why.

## 4. Core Design Principles

1. **The background is atmosphere, not a container.**
   *Why it matters:* a gradient mesh creates mood and depth without photography's specificity or illustration's graphic explicitness.
   *How to apply it:* blend 2–4 hues in a soft radial or mesh gradient with smooth, undefined transitions.
   *What not to do:* don't introduce a hard color stop or a flat single-tone panel anywhere in the background.

2. **UI floats on the atmosphere rather than being contained by it.**
   *Why it matters:* keeps the gradient feeling infinite rather than boxed, preserving the dreamlike quality.
   *How to apply it:* place cards/forms as floating, softly-shadowed objects on top of the gradient.
   *What not to do:* don't embed the gradient inside a bounded shape or card — it should own the full background.

3. **Saturation shifts gradually across the gradient.**
   *Why it matters:* a flat single tone reads as a solid color background, not atmosphere.
   *How to apply it:* vary lightness and saturation across the gradient's span, not only hue.
   *What not to do:* don't stop at a two-color linear blend with no tonal variation — that reads as a solid gradient swatch, not weather.

4. **UI chrome stays minimal — the gradient does the emotional work.**
   *Why it matters:* busy UI on top of an atmospheric background creates competition and kills the calm mood.
   *How to apply it:* use simple, lightly-bordered cards with minimal internal ornamentation.
   *What not to do:* don't add dense data, tables, or heavy iconography on top of the gradient.

5. **Illustrated elements, when present, share the background's soft rendering treatment.**
   *Why it matters:* keeps illustration from breaking the atmosphere's unity.
   *How to apply it:* shade any landscape/object illustration with soft gradients or blur consistent with the background.
   *What not to do:* don't drop a flat, hard-outlined vector illustration into an otherwise soft gradient scene.

6. **Copy is short and evocative rather than functional.**
   *Why it matters:* the mood is meant to be felt before it's explained.
   *How to apply it:* use a short, feeling-forward headline and minimal supporting text.
   *What not to do:* don't add a bulleted feature list under the headline — it collapses the atmosphere into a spec sheet.

7. **The gradient signals category and mood before any word is read.**
   *Why it matters:* color temperature and softness alone communicate "this app cares about how you feel."
   *How to apply it:* choose hue pairings associated with the desired mood (blue-lavender for calm, coral-peach for warmth).
   *What not to do:* don't choose a hue pairing arbitrarily — mismatch between mood and gradient reads as confused branding.

8. **Depth is suggested through blur and layered soft shapes, not hard shadows or 3D rendering.**
   *Why it matters:* keeps the atmosphere feeling continuous rather than mechanically layered.
   *How to apply it:* use blurred, semi-transparent shape layers behind foreground UI.
   *What not to do:* don't use a sharp drop shadow or literal 3D geometry — both fight the soft-edged premise.

## 5. Typography DNA

- **Type character:** clean, humanist-to-neutral sans, soft enough not to fight the gradient's gentleness, not as rounded/toy-like as a character-illustration DNA.
- **Hierarchy:** short, warm headline dominates; supporting copy minimal; form labels small and quiet.
- **Scale relationships:** moderate contrast — comfortable, not poster-dramatic.
- **Weight relationships:** medium-to-semibold headline, regular body; heavy black weights avoided as too graphic against the soft background.
- **Measure:** narrow-to-moderate; text blocks stay short.
- **Alignment:** centered for full-bleed atmospheric heroes, left-aligned for split-screen onboarding.
- **Capitalization/tracking:** minimal, no decorative caps.
- **Line-height:** relaxed, with generous space between headline and supporting elements.
- **Heading/body relationship:** the gradient needs room to breathe around the text — generous margins are structural, not incidental.
- **Typography as composition:** text color (dark over a light gradient zone, white over a darker zone) does more compositional work than weight.

**Typography rules:** (1) keep type weight moderate, never as heavy as a poster-scale display face; (2) let color contrast do the work rather than weight; (3) headlines should read as a feeling, not an instruction; (4) avoid dense multi-paragraph copy entirely.

## 6. Color DNA

- **Palette philosophy:** a soft, multi-hue gradient blending 2–4 hues from pastel to moderately saturated within one background; UI chrome stays neutral/white.
- **Background role:** the gradient itself — this DNA's defining "surface."
- **Foreground/text role:** dark neutral or white depending on which gradient zone it sits over.
- **Surface:** white or near-white, often semi-transparent with a frosted-glass quality.
- **Accent/emphasis:** one saturated hue pulled from the gradient itself, used for the CTA so it feels native rather than imported.
- **Contrast strategy:** gentle — text contrast stays comfortable but never stark.
- **Saturation strategy:** graduated across the background; flat everywhere else.

**Color freedom:** the specific hue pairing is fully open (blue-lavender, coral-peach, purple-orange all qualify).
**Color constraint:** the transition must stay soft and multi-tonal, and UI chrome must stay neutral enough for the gradient to read clearly.

## 7. Layout DNA

- **Container philosophy:** full-bleed background with a contained, centered or split UI element floating on top.
- **Grid philosophy:** simple — a single centered column for login/onboarding, or a loose split for headline-plus-visual moments.
- **Columns:** rarely more than one functional zone.
- **Alignment:** centered for pure onboarding moments; left/right split for content-plus-visual moments.
- **Symmetry:** soft asymmetry or centered symmetry — never as dramatic as a commerce-driven DNA.
- **Full bleed vs. contained:** background full bleed, UI contained and floating.
- **Section rhythm:** typically single-scene rather than a long scrolling page.
- **Responsive principles (inferred):** the gradient likely scales/crops to fill any viewport; floating UI likely stacks vertically and stays centered on small screens.

## 8. Spacing DNA

- **Macro spacing:** generous, airy space around the central floating UI element.
- **Section rhythm:** typically one mood per scene; extended pages likely repeat the pattern per section.
- **Component spacing:** comfortable internal padding within cards/forms.
- **Content spacing:** headline → short line → form/CTA, soft and unhurried.
- **Whitespace philosophy:** the space surrounding the UI is what allows the atmosphere to be felt.
- **Density:** sparse — one of the lowest-density DNAs in the library.
- **Breathing room:** crowding the gradient with UI collapses the mood.

## 9. Shape & Geometry DNA

- **Radius:** soft, moderate rounding on floating cards/forms — gentle, though not maximally rounded.
- **Sharpness:** avoided.
- **Borders:** rare; thin and semi-transparent when present.
- **Dividers:** essentially absent.
- **Shadows:** soft, diffused, or a frosted-glass backdrop-blur effect.
- **Why these choices support the language:** soft geometry and blur-based separation keep every element feeling part of the same atmospheric world rather than a hard object dropped onto a background.

## 10. Component DNA

| Component | Structural principle (must remain) | Visual implementation (can change) |
|---|---|---|
| Navigation | Minimal to absent | Whether it exists at all |
| Buttons | One primary CTA, accent pulled from the gradient | Exact hue, radius |
| Cards | Floating, frosted, holds a form/preview | Transparency level |
| Forms | Simple, centered, minimal-field | Field count and styling |
| CTAs | Exactly one, gentle tone | Copy |
| Media blocks | Rarely present; a softened dashboard preview at most | Content shown |

## 11. Imagery DNA

The gradient itself functions as this DNA's primary imagery — it replaces both photography and flat illustration as the emotional device. Any secondary illustrated element (a mountain silhouette, a landscape) is rendered with soft gradient shading consistent with the background rather than flat vector fills, so it reads as an extension of the atmosphere. No photographic imagery appears anywhere in this DNA.

**Role of imagery:** atmosphere itself is the image.

## 12. Graphic Language

- **CORE:** soft, multi-hue gradient mesh or radial blend.
- **SUPPORTING:** blurred, semi-transparent shape layers suggesting depth; frosted-glass card treatment.
- **OPTIONAL:** a soft-shaded landscape or object illustration consistent with the gradient's rendering style.
- **AVOID:** flat vector illustration with hard outlines, photography, sharp drop shadows, saturated flat color blocks.

## 13. Visual Hierarchy DNA

**Formula: Atmospheric gradient (mood-setting) → short feeling-forward headline → floating minimal UI → single gentle CTA**

## 14. Content DNA

Headlines: short, feeling-forward rather than benefit-forward ("Mind Matters," "Welcome Aboard!") — closer to naming a mood than a feature. Copy density: minimal, a sentence at most. Editorial vs. marketing: gentle, welcoming, slightly aspirational. Information grouping: this DNA carries the least literal information of any in the library — it's designed to be felt in under a second.

## 15. Motion / Interaction DNA

**OBSERVED:** none — all references are static.
**INFERRED:** the gradient likely animates slowly and continuously (a drift or breathing pulse); floating cards likely fade/scale in gently; transitions probably run slow and soft. Treat as a starting suggestion only, not a confirmed pattern.

## 16. Brand Personality

- **Calm** — from the soft, gradual gradient and minimal chrome.
- **Aspirational** — from the sky/mist-like color blending and feeling-forward copy.
- **Gentle** — from soft shadows, frosted transparency, and the absence of hard edges anywhere.

## 17. MUST / SHOULD / MAY / AVOID

**MUST:** a soft, multi-hue gradient background as the primary visual device · minimal, floating UI chrome rather than a bounded container · one accent pulled from the gradient for the CTA · short, feeling-forward copy

**SHOULD:** frosted-glass or semi-transparent card treatment · soft, diffused shadows or blur-based depth · a single-scene composition per page

**MAY:** a softly-shaded landscape/object illustration · a small, softened dashboard preview · a mood-matched hue pairing

**AVOID:** flat, single-hue backgrounds · hard-edged, high-contrast UI dropped onto the gradient · dense data or heavy iconography · flat vector illustration with hard outlines

## 18. Degrees of Freedom

**TYPOGRAPHY:** typeface can change to any clean humanist-to-neutral sans; a highly geometric or condensed face feels too mechanical and should be avoided.
**COLOR:** hue pairing is fully open; the soft, multi-tonal transition must remain.
**LAYOUT:** centered vs. split composition is open; single-scene focus must remain.
**IMAGERY:** any softly-rendered secondary illustration is acceptable; flat or photographic treatments are not.
**COMPONENTS:** card transparency/blur intensity can flex; "floating, not boxed" must remain.

## 19. Source Fingerprint Removal

**DO NOT COPY**
- The exact coral-to-blue gradient mesh behind one reference's dashboard mockup
- The specific blue wave-shaped split-screen onboarding illustration
- The exact purple-to-orange blur composition
- The specific mountain-silhouette illustration used in one reference's sign-up screen

**ABSTRACT INSTEAD**
- Any soft, multi-hue gradient functioning as an atmospheric background
- Any floating minimal UI on a soft gradient background
- Any hue pairing that shifts gradually from pastel to more saturated within one gradient
- Any softly-rendered secondary illustration consistent with the gradient's style

## 20. Anti-AI-Slop Rules

**Likely AI Defaults:** the same purple-to-pink "AI product" gradient that's become generic shorthand for "modern tech"; a gradient shrunk into a small decorative blob in one corner rather than functioning as the actual background.

**Anti-Default Rules:** don't default to purple-to-pink — pull from mood-appropriate hue pairings (sage-to-cream, coral-to-gold, slate-to-periwinkle); don't shrink the gradient into a decorative accent shape — let it own the full background.

**Originality Opportunities:** pair unexpected hues that still read as "soft" (olive-to-blush, terracotta-to-teal); vary the gradient's directionality and softness (a slow radial bloom vs. a diagonal sweep).

## 21. Design Tensions

- Atmospheric softness **+** a single decisive CTA → calm that still moves the user to act.
- Minimal information **+** an emotionally rich background → a page that says little literally but communicates a lot.
- Borderless, floating UI **+** legible, functional forms → dreaminess that doesn't sacrifice usability.

## 22. DNA Combinations

- **+ Hand-Drawn Hospitality:** 50/50 combination for a wellness/lifestyle onboarding flow — keep only one atmosphere device dominant per screen. *Must not copy:* stacking a detailed character illustration directly on a busy gradient — pick one to lead.
- **+ Instrument Panel:** wrap Instrument Panel's dashboard for a wellness-app login moment, exactly as seen in one source reference. *Must not copy:* the exact softened-dashboard-preview composition from that one reference — vary the data domain shown.
- **Not recommended: Ink & Grid.** This DNA's atmospheric, colorful softness directly contradicts Ink & Grid's monochrome, hard-edged restraint.

## 23. Reusability Test (generative)

Could plausibly generate: a meditation app's login screen, a sleep-tracking onboarding flow, a therapy/coaching platform, a premium travel-booking hero, a skincare brand's welcome screen, a finance app's "get started" moment — all distinct, since hue pairing, copy, and secondary illustration are free variables while the atmospheric-gradient-plus-floating-UI logic stays fixed. **Passes.**

## 24. Distinctiveness Test

**Distinctiveness: 3/5.** Gradient-mesh backgrounds are common in contemporary design, so distinctiveness depends on committing to the "floating, not boxed" UI principle and a genuinely gradual, multi-tonal gradient rather than a generic single-blob accent.

## 25. Reusability Test (rating)

**Reusability: 4/5.** Highly portable for any first-touch, mood-setting moment, but not well suited to full, content-dense pages — which limits its range slightly compared to the library's more versatile DNAs.

## 26. DNA Card

**Name:** Soft Horizon
**Essence:** A weather system of soft color standing in for both photography and illustration.
**Personality:** Calm, aspirational, gentle.

**Core principles:**
1. The background is atmosphere, not a container
2. UI floats on the atmosphere rather than being contained by it
3. Saturation shifts gradually — never a flat single-tone wash
4. UI chrome stays minimal so the gradient carries the emotional work
5. Any secondary illustration shares the background's soft rendering treatment

**Typography:** Clean humanist-to-neutral sans, moderate weight, relaxed line-height.
**Color:** Soft multi-hue gradient background + neutral/white floating UI + one accent pulled from the gradient.
**Layout:** Full-bleed atmospheric background, single-scene composition, centered or split UI.
**Spacing:** Sparse, airy, generous space around a single floating UI element.
**Geometry:** Soft moderate rounding, frosted/blurred depth, no hard shadows or edges.
**Imagery:** The gradient itself is the imagery; secondary illustration stays softly rendered.
**Components:** Minimal/absent nav, one gentle CTA, frosted floating cards, simple centered forms.

**MUST:** Soft multi-hue gradient background · floating (not boxed) UI · one gradient-native accent CTA · short feeling-forward copy
**SHOULD:** Frosted/semi-transparent cards · blur-based depth · single-scene focus
**MAY:** Soft-shaded secondary illustration · a softened dashboard preview · mood-matched hue pairing
**AVOID:** Flat single-hue backgrounds · hard-edged UI · dense data or iconography · flat vector illustration

**Degrees of freedom:** Typeface, hue pairing, centered vs. split layout, card transparency, secondary illustration subject — all open. The floating-atmosphere principle is fixed.

**Anti-AI-slop rules:** Avoid the generic purple-to-pink tech gradient; don't shrink the gradient to a decorative corner blob.

**Do not copy:** Exact source gradient compositions, exact wave/mountain illustrations, exact hue pairings.
**Abstract instead:** Atmospheric-gradient-plus-floating-UI as a reusable move, hue pairing and secondary illustration open.

**Compatible DNA:** Hand-Drawn Hospitality (50/50), Instrument Panel (login/onboarding wrapper). Avoid combining with Ink & Grid.

**Reusability:** 4/5
**Distinctiveness:** 3/5
