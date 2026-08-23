# 02 — Hand-Drawn Hospitality

Source cluster: img04, img11, img13, img25, img32, img34, img35, img37, img45 · Category A (confirmed on audit, flagged as closest to current convention) · see `../audit/stage-1-2-audit.md`

## 1. Name

**Hand-Drawn Hospitality**

## 2. Essence

**One sentence:** A soft pastel room where a hand-drawn character greets you before any interface does.

**Short description:** A flat vector illustration — a person, animal, or object with simplified, rounded linework — functions as the brand's face, sized to rival the headline itself. Everything around it stays desaturated and warm, generously rounded at every scale, and quiet in its functional chrome, so the illustration and conversational, second-person copy do the persuading instead of data, photography, or scale.

## 3. Visual Personality

Approachable and unpretentious, but composed rather than chaotic. The playfulness comes from the illustration and palette; typography and layout stay disciplined underneath, which is what keeps the format from reading as childish. It's the visual equivalent of a small, warm team rather than a faceless enterprise, even when the underlying product (payroll, banking, real-estate tools) is fairly serious.

## 4. Core Design Principles

1. **A bespoke illustrated character functions as the brand's face.**
   *Why it matters:* photography of real people can feel generic or expensive to reproduce; a custom character is ownable and infinitely reusable.
   *How to apply it:* design one consistent character in a flat, rounded style and use it across hero, form, and empty-state moments.
   *What not to do:* don't license a generic stock illustration pack — it reads as borrowed rather than owned.

2. **Color stays soft and desaturated even when it's plentiful.**
   *Why it matters:* high saturation pushes the illustration toward "ad" rather than "brand."
   *How to apply it:* choose 2–4 desaturated pastel hues plus a cream/off-white base.
   *What not to do:* don't reach for pure black or fully saturated primaries anywhere in the system.

3. **Roundness is the default geometry at every scale.**
   *Why it matters:* rounded forms read as safe and low-risk, reinforcing hospitality from the corner radius down to the illustration's own linework.
   *How to apply it:* apply generous, consistent radius to buttons, cards, and inputs; favor curves in any custom linework.
   *What not to do:* don't mix sharp-cornered UI elements into an otherwise rounded system "for contrast" — it breaks the single geometric language.

4. **Illustration and interface share equal visual weight.**
   *Why it matters:* a small, peripheral illustration reads as a sticker, not a brand's face.
   *How to apply it:* size the illustration to occupy roughly a third to half of the hero viewport.
   *What not to do:* don't shrink the illustration to fit around a headline that was sized first — size them as co-leads from the start.

5. **Copy is short, warm, and spoken in second person.**
   *Why it matters:* formal copy contradicts the illustrated character's friendliness.
   *How to apply it:* write headlines and microcopy as if a friendly person were talking directly to the user.
   *What not to do:* don't default to feature-list marketing language ("Powerful. Flexible. Secure.") — it fights the conversational register.

6. **Forms and functional UI stay minimal and get out of the illustration's way.**
   *Why it matters:* the illustration does the persuasive work; the interface just needs to be clear.
   *How to apply it:* single-column forms, generous padding, minimal borders, one primary button per screen.
   *What not to do:* don't add secondary CTAs or multiple competing buttons on the same form screen.

7. **Small hand-drawn marks add texture without becoming a pattern.**
   *Why it matters:* gives a hand-made feel without competing with the main illustration.
   *How to apply it:* scatter three to six small dots, squiggles, or line marks at low density.
   *What not to do:* don't turn these marks into a repeating background texture — that reads as wallpaper, not accent.

8. **Photography, if it appears at all, stays secondary to illustration.**
   *Why it matters:* mixing photographic realism with flat illustration on equal footing breaks the cohesive hand-drawn world.
   *How to apply it:* keep any photography small and framed within a card, never as the hero.
   *What not to do:* don't place a photographic hero image alongside the illustrated character in the same composition.

## 5. Typography DNA

- **Type character:** rounded or humanist sans, soft terminals, warm proportions; a script/hand-lettered accent is acceptable as a single small flourish, never for body.
- **Hierarchy:** warm, conversational headline (2–6 words) beside the illustration; body one to two short sentences; form labels small and clear.
- **Scale relationships:** comfortable, readable step from headline to body — moderate contrast, not poster-dramatic.
- **Weight relationships:** semi-bold to bold headline, regular body; ultra-black weights avoided as too aggressive for the tone.
- **Measure:** comfortable throughout; paragraphs never run dense.
- **Alignment:** left-aligned text, illustration opposite or centered above/below.
- **Capitalization/tracking:** minimal — all-caps reserved for the smallest labels only.
- **Line-height:** relaxed (~1.4–1.6) even in headlines.
- **Heading/body relationship:** generous paragraph spacing, unhurried.
- **Typography as composition:** the headline block is sized to visually balance, not overpower, the illustration beside it.

**Typography rules:** (1) avoid condensed/tight-tracked display faces — they read cold; (2) keep weight contrast moderate; (3) at most one script/hand-lettered accent; (4) copy should sound spoken, not printed; (5) all-caps for smallest labels only.

## 6. Color DNA

- **Palette philosophy:** cream/off-white base plus 2–4 desaturated pastel accents, often grounded by one dark neutral (charcoal/navy) for text.
- **Background role:** warm cream/off-white.
- **Foreground/text role:** charcoal or dark navy, never pure black.
- **Secondary text:** muted gray-brown.
- **Surface:** white or a slightly deeper cream.
- **Accent/emphasis:** rotates through the pastel set for buttons, illustration fills, and badges.
- **Contrast strategy:** moderate — comfortable, never stark; the illustration supplies most of the color richness.
- **Saturation strategy:** low throughout; the illustration is the single place saturation is allowed to vary.

**Color freedom:** the specific pastel hues are fully open (mustard/mint/blush is one valid combination among many).
**Color constraint:** saturation must stay low system-wide, and the base must stay warm-neutral, not cool/clinical white.

## 7. Layout DNA

- **Container philosophy:** contained, comfortable max-width; full-bleed reserved for color-block backgrounds behind the hero.
- **Grid philosophy:** simple two-column split (illustration vs. text/form) at the hero level; single-column or simple card grids below.
- **Columns:** rarely more than two functional zones.
- **Alignment:** centered or left-aligned text; illustration allowed to bleed slightly outside its column.
- **Symmetry:** gentle asymmetry — illustration and text balance each other in weight.
- **Overlap/layering:** illustration may extend slightly past its frame into surrounding UI for a lively feel.
- **Section rhythm:** calm and evenly paced — no dramatic scene-to-scene shifts.
- **Responsive principles (inferred):** illustration likely stacks above or below the form on small screens rather than disappearing.

## 8. Spacing DNA

- **Macro spacing:** comfortable, even section rhythm.
- **Component spacing:** generous padding inside cards/forms; illustration gets a clear buffer.
- **Content spacing:** heading → short line → form/CTA, evenly spaced.
- **Whitespace philosophy:** signals "room to relax," not "spotlight" — ease rather than drama.
- **Density:** comfortable/moderate — friendlier than sparse, never crowded.
- **Breathing room:** the illustration should never feel cramped against surrounding UI.

## 9. Shape & Geometry DNA

- **Radius:** generous at every scale — buttons, inputs, cards, image containers.
- **Sharpness:** avoided entirely, including in illustration linework.
- **Borders:** thin, soft-colored (not black) when present.
- **Dividers:** rare — sections separate through color and spacing.
- **Shadows:** soft, low-opacity, used sparingly to lift cards.
- **Why these choices support the language:** rounded geometry reinforces the low-stakes, safe personality; sharp corners would read clinical and undercut the illustrated warmth.

## 10. Component DNA

| Component | Structural principle (must remain) | Visual implementation (can change) |
|---|---|---|
| Navigation | Simple, friendly, sometimes entirely absent | Logo style, link count |
| Buttons | One clear primary, friendly imperative label | Pill vs. rounded-rect, exact hue |
| Cards | Soft, lightly bordered/shadowed, anchored by illustration/icon | Card proportions, content type |
| Forms | Single-column, generous padding, illustration beside/behind | Field styling, label placement |
| CTAs | One primary per screen, secondary as text link | Copy, size |
| Media blocks | Illustration co-leads with text, never boxed tightly | Subject, character design |

## 11. Imagery DNA

Flat vector character illustration is the default and centerpiece — never photorealistic rendering, never photography as hero. Characters are simplified, often minimally featured but expressive, engaged in a relevant activity. Scale is generous — a co-lead with text. Style stays flat (minimal shading, occasional simple gradient fill) and consistent within a project. Cropping is loose and playful — characters often interact with or extend past UI elements.

**Role of imagery:** carries the emotional argument that photography or plain UI can't.

## 12. Graphic Language

- **CORE:** flat vector character illustration.
- **SUPPORTING:** small hand-drawn decorative marks (dots, squiggles, stars, waves) at low density.
- **OPTIONAL:** subtle pattern fills (polka dots, simple shapes) as background texture blocks.
- **AVOID:** photorealistic imagery, 3D rendering, photographic-style gradients, dense repeating patterns.

## 13. Visual Hierarchy DNA

**Formula: Illustration (emotional anchor) → conversational headline → supporting copy → single friendly CTA → quiet functional UI**

## 14. Content DNA

Headlines: short, warm, often second-person ("Hello, Nikky," "Welcome back to Gusto"). Copy density: low-to-moderate, one or two friendly sentences. Editorial vs. marketing: conversational, never jargon-heavy. Metadata/labels: simple and functional. Information grouping: content clusters around the illustration rather than being spread across a formal grid.

## 15. Motion / Interaction DNA

**OBSERVED:** none — all references are static.
**INFERRED:** illustration elements likely carry a small idle animation (bob, blink, wave) in production; buttons likely get a gentle scale/color-shift hover; transitions are probably soft fades. Treat as a starting suggestion only, not a confirmed pattern.

## 16. Brand Personality

- **Approachable** — from the illustrated "face" replacing sterile UI or stock photography.
- **Optimistic** — from the warm pastel palette and conversational copy.
- **Composed** — from consistent roundness and moderate typographic contrast, keeping playful from tipping into chaotic.

## 17. MUST / SHOULD / MAY / AVOID

**MUST:** bespoke flat-vector illustrated character as the hero's anchor · warm desaturated pastel-on-cream palette · consistent generous rounding across all UI · short conversational second-person copy

**SHOULD:** equal illustration/text weight · light decorative marks · minimal functional UI so illustration carries the persuasion

**MAY:** one script/hand-lettered accent · light pattern fill · any illustrated subject (person, animal, object)

**AVOID:** photorealistic hero imagery · saturated/neon color · sharp corners or poster-scale typography · jargon-heavy copy

## 18. Degrees of Freedom

**TYPOGRAPHY:** typeface can change to any rounded/humanist sans; a geometric or condensed face undercuts the warmth and should be avoided.
**COLOR:** the specific pastel hues can change; low saturation and warm-neutral base must remain.
**LAYOUT:** illustration/text sides can swap, illustration can sit above/beside/behind; equal compositional weight must remain.
**IMAGERY:** the illustrated subject and line style are fully open; flat, custom, character-driven treatment must remain.
**COMPONENTS:** radius size and shadow softness can flex; universal rounding must remain.

## 19. Source Fingerprint Removal

**DO NOT COPY**
- The exact "illustrated woman with laptop" composition on a mustard/mint background
- A specific payroll brand's illustrated-people-plus-login-form layout
- The specific robot-arm sign-in illustration
- The exact polka-dot block pattern behind one reference's login form

**ABSTRACT INSTEAD**
- Any bespoke flat-illustration character paired with a conversational headline on a pastel base
- Any illustration-anchored form screen with generous rounding and warm palette
- Any character/mascot illustration used as the emotional face of a sign-in flow
- Any low-density decorative mark system (dots, squiggles) used sparingly for texture

## 20. Anti-AI-Slop Rules

**Likely AI Defaults:** a generic "flat illustration of a person at a laptop" that reads as a licensed stock pack; a reflexive lavender-and-teal palette used because it's the most common "friendly SaaS" default.

**Anti-Default Rules:** don't reach for the most generic flat-illustration-pack look — commit to a specific, slightly unusual character concept; don't default to lavender/teal — pull from a genuinely warm, craft-adjacent palette (mustard, terracotta, sage, blush).

**Originality Opportunities:** give the character a memorable quirk (an accessory, a companion, a distinctive silhouette); vary illustration style subtly by context (looser sketch for editorial moments, cleaner flat style for core UI).

## 21. Design Tensions

- Playful illustration **+** composed, moderate typography → friendliness without childishness.
- Soft palette **+** confident single-CTA discipline → warmth that still converts.
- Hand-drawn character **+** clean, minimal functional UI → approachability without sacrificing usability.

## 22. DNA Combinations

- **+ Soft Horizon:** 50/50 combination works for wellness/lifestyle onboarding — keep only one atmosphere device (gradient or detailed illustration) dominant per screen. *Must not copy:* placing a detailed character illustration directly over a busy multi-hue gradient — pick one atmospheric device to lead.
- **+ Instrument Panel:** pair as onboarding (this DNA) plus in-product dashboard (Instrument Panel) for the same brand — evidenced directly in the source set, where several dashboards carry a small illustrated mascot in their hero card. *Must not copy:* Instrument Panel's dense multi-card grid dropped into an onboarding screen — keep onboarding sparse.
- **Not recommended: Voltage Commerce.** Its theatrical, saturated confidence directly contradicts this DNA's softness.

## 23. Reusability Test (generative)

Could plausibly generate: a payroll/HR platform, a children's education app, a recipe-subscription box, a wellness coaching app, a boutique hotel booking site, a nonprofit donation page — all distinct, since illustrated subject, palette, and copy voice are free variables. **Passes.**

## 24. Distinctiveness Test

**Distinctiveness: 3/5.** Flat character illustration on pastel backgrounds is a widely used contemporary convention, so distinctiveness comes from execution discipline (equal illustration/text weight, universal roundness, restrained decorative marks) rather than a rare structural move.

## 25. Reusability Test (rating)

**Reusability: 5/5.** Extremely portable — the format only requires a bespoke illustration and a warm palette, which can represent almost any product or brand story.

## 26. DNA Card

**Name:** Hand-Drawn Hospitality
**Essence:** A soft pastel room where a hand-drawn character greets you before any interface does.
**Personality:** Approachable, optimistic, composed.

**Core principles:**
1. A bespoke illustrated character functions as the brand's face
2. Color stays soft and desaturated even when plentiful
3. Roundness is the default geometry at every scale
4. Illustration and interface share equal visual weight
5. Copy is short, warm, and spoken in second person

**Typography:** Rounded/humanist sans, moderate size contrast, relaxed line-height.
**Color:** Cream/off-white base + 2–4 desaturated pastel accents + one dark neutral for text.
**Layout:** Contained, two-column hero split, gentle asymmetry, calm section rhythm.
**Spacing:** Comfortable, even, generous padding — whitespace as ease, not spotlight.
**Geometry:** Generous rounding everywhere, soft low-opacity shadows.
**Imagery:** Flat vector character illustration, generous scale, loose playful cropping.
**Components:** Simple nav, pill/rounded buttons, soft cards, single-column forms.

**MUST:** Bespoke illustrated anchor · warm pastel-on-cream palette · consistent rounding · conversational copy
**SHOULD:** Equal illustration/text weight · light decorative marks · minimal functional UI
**MAY:** One script accent · light pattern fill · any illustrated subject
**AVOID:** Photorealistic hero imagery · saturated/neon color · sharp corners · jargon-heavy copy

**Degrees of freedom:** Typeface, specific pastel hues, layout mirroring, radius/shadow intensity, illustrated subject — all open. Roundness and equal illustration/text weight are fixed.

**Anti-AI-slop rules:** Avoid the generic stock "person at laptop" illustration and reflexive lavender/teal palette.

**Do not copy:** Exact source illustration compositions, exact login-form layouts, exact decorative patterns.
**Abstract instead:** Illustration-as-emotional-anchor plus warm rounded system as a reusable move, subject and hue open.

**Compatible DNA:** Soft Horizon (50/50), Instrument Panel (onboarding + product split). Avoid combining with Voltage Commerce.

**Reusability:** 5/5
**Distinctiveness:** 3/5
