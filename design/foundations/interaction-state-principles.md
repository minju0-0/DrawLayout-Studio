# Foundations — Interaction & State Principles

## Scope note

Every DNA file's §15 (Motion / Interaction DNA) reads `OBSERVED: none — all references are static`, followed by a short, explicitly hedged `INFERRED:` guess. That's honest, not a gap in rigor — the source library is screenshots, which can't show behavior. But it means the library has never had an actual decision system for interaction, only six isolated guesses with no synthesis across them, unlike typography/color/layout/spacing, which each get a foundations file.

This document is that synthesis. Nothing below was invented from a blank page — every DNA-specific rule here is derived from that DNA's own already-documented **Visual Personality**, **Core Design Principles**, and **Visual Hierarchy DNA formula**, the same way you'd infer someone's body language from a personality you already know rather than making it up. Where a DNA's existing §15 `INFERRED` note already pointed the right direction, it's formalized here, not replaced.

Structure follows the request that produced this file: **Global** (applies regardless of DNA) → **DNA-specific** (varies by family, derived from that family's own principles) → **Project-specific and Component-specific** (a decision procedure, not fixed content, because these two are inherently contextual and pretending otherwise would be exactly the "invented complexity" this document is supposed to avoid).

---

## Part A — Global Interaction Principles

These hold across all six DNAs, the same way `layout-principles.md` §1 holds across all six. Several of these are that same principle — "exactly one primary gesture, everything else protects it" — restated for time instead of space.

### 1. A state change animates the DNA's existing hierarchy device. It never introduces a new one.

Every DNA already has a named mechanism for signaling importance — Instrument Panel's inversion, Voltage Commerce's single accent, Specimen Study's isolation, Soft Horizon's floating-on-atmosphere, Ink & Grid's visible border, Hand-Drawn Hospitality's illustration co-lead. When something needs to signal "important" *in time* — hovered, selected, loading, just-succeeded — it should move toward that same device, not reach for a generic UI trick (a glow, a lift-shadow, a colored ring) borrowed from nowhere in that DNA's own vocabulary.

**Why it matters:** a second, unrelated hierarchy device competing with the DNA's real one is the same failure `layout-principles.md` §1 already names for static composition, just deferred to runtime.
**How to apply it:** before animating any state, name which of the DNA's documented devices is being partially or fully invoked. If the answer is "none, I just added a shadow," that's the signal to stop.

### 2. Only one element gets the loudest transition on screen at a time.

The typography foundations doc found a hard two-tier contrast in every DNA — one dominant thing, one quiet tier, no middle ground. The same has to hold in time: at most one element performs a large, attention-claiming entrance or transition at once. Everything else settles instantly or moves quietly underneath it.

**What not to do:** stagger-fading in five cards with the same 300ms delay pattern. That's not hierarchy, it's a template signature, and it reads as one the instant a second page uses the identical stagger.

### 3. Feedback color is the DNA's own accent first; a new semantic hue only when accessibility genuinely requires it.

`color-principles.md` §1 established that every DNA reserves at most one saturated accent, tied to exactly one function. Success/error/validation states should try to reuse that accent (or, in Ink & Grid's zero-color case, a weight/pattern change instead of color) before reaching for a new semantic hue. When red/green truly is required for recognizability, desaturate it to that DNA's own saturation ceiling rather than dropping in a stock alert color at full intensity.

**DNA-specific consequence:** in Ink & Grid, "true monochrome, zero color, no exception" is a MUST — an error state that turns something red is a direct violation of that DNA's premise, not a neutral UX convention. Use an icon, a weight shift, or a border-style change instead.

### 4. Motion duration and easing scale with the DNA's own density ceiling.

`spacing-principles.md` §2 already establishes each DNA has a density character — some spacious (Soft Horizon, Specimen Study), some dense-but-structured (Instrument Panel, Ink & Grid). Motion should match: sparse, single-scene DNAs can afford slower, more deliberate motion (350–600ms, soft easing) because the user sees it rarely and the mood is the point. Dense, repeated-use DNAs need fast, unobtrusive motion (100–200ms, minimal easing) because the same interaction repeats dozens of times a session and drama becomes friction.

### 5. Loading states are diegetic — shaped like the real content, not a generic universal indicator.

A skeleton should be the silhouette of the actual thing that's arriving (a card-shaped placeholder for a card, a chart axis with no data yet for a chart), continuing the same "the interface is its own imagery" instinct Instrument Panel already states outright. A generic spinner dropped in regardless of what's loading is a fingerprint of the whole system having no visual point of view, not a neutral default.

**What not to do:** the same circular spinner component regardless of DNA or content type.

### 6. Disabled reduces actionability, never information.

A disabled control loses its affordance (lower contrast, no hover response) but never hides the label or value it carries — a disabled "Delete" button still needs to say "Delete." *How much* contrast to remove is DNA-specific: a high-cinematic-contrast DNA like Voltage Commerce needs a large, obvious contrast drop for disabled to read at all; an already-subtle DNA like Instrument Panel needs a structural signal (reduced elevation, a diagonal hatch) because opacity alone may not register against a palette that's already quiet.

### 7. State changes never shift layout.

Hover, focus, loading, and validation states happen in place — color, border, elevation, opacity, or a scale transform within existing bounds — never by changing box dimensions in a way that pushes neighboring content. Reserve space for anything that might appear (a validation message, a loading label) rather than inserting it and bumping everything below it down. This is the single most common source of an interface feeling cheap regardless of which DNA it's using.

### 8. Empty and error states re-run the DNA's hierarchy formula at zero content — they don't regress to a generic pattern.

A centered icon, a headline, a paragraph, and a button is its own template signature, independent of which DNA supposedly governs the rest of the page. Instead, ask what that DNA's own Visual Hierarchy DNA formula produces when there's nothing to show yet, and build that. (Worked example, not prescriptive: Instrument Panel's formula starts with the single inverted card — an empty dashboard's one actionable element should still be that inverted card, now containing the create-first-item action, rather than the grid disappearing in favor of an unrelated centered-box pattern.)

### 9. Progressive disclosure reveals exactly one next thing.

Never a secondary UI cascading open all at once. What gets revealed uses the same motion grammar as everything else on that surface — not a special "reveal" animation invented uniquely for this one moment.

### 10. Responsive transformations protect the primary gesture first, drop everything else in order of documented priority.

Voltage Commerce's own layout notes already say the headline must dominate the viewport at every breakpoint even as the hero image simplifies first. That's the general rule: identify what's primary per that DNA's formula, keep it dominant at every size, and let secondary/tertiary content (per each DNA's own Component DNA table) collapse, stack, or disappear first.

---

## Part B — State-by-State Global Baseline

The default behavior before any DNA-specific adjustment from Part C. Duration ranges are starting points to be scaled per Principle 4, not fixed values.

| State | Changes | Doesn't change | Motion | Slop risk |
|---|---|---|---|---|
| **Hover** | DNA's hierarchy device intensifies slightly, staying short of its "selected" endpoint | Position/size of the element or its neighbors | 100–200ms | Identical lift+shadow applied to every interactive element regardless of that DNA's real device |
| **Focus** | A visible ring/outline appears, colored from the DNA's own reserved accent | Nothing else — focus never triggers content changes | <100ms or instant | Removing focus rings for looks (accessibility violation); using a generic browser-blue ring unrelated to the DNA |
| **Active** (press) | Brief compression/darken confirming the tap registered | Element identity/position | <100ms, no easing needed | Skipping it — makes taps feel unresponsive, especially on touch |
| **Selected** (persistent) | The strongest, full expression of the DNA's device — must read without a cursor present | Overall layout | Can spend more of the DNA's motion budget on entry (rarer, meaningful event) | Selected looking identical to hover — keyboard/touch users need them to be distinguishable |
| **Disabled** | Actionable contrast drops per DNA's own contrast strategy (Principle 6) | The label/value/information the control carries | None | Uniform `opacity: 50%` applied with no thought to whether it reads against that DNA's own palette |
| **Loading** | Diegetic placeholder shaped like the real content (Principle 5) | Layout dimensions of the eventual content | Skip entirely if load is likely <300ms | Generic spinner regardless of content type or DNA |
| **Empty** | Re-runs the DNA's own hierarchy formula at zero content (Principle 8) | — | Same register as the populated state | Centered icon + headline + button, independent of DNA |
| **Error** | Uses the DNA's own accent or a DNA-appropriate non-color signal (Principle 3); stays local to the field/component | Doesn't take over the screen for a local validation issue | Fast, near-instant appearance | Full-screen red banner for a single field error; introducing red into a zero-color DNA |
| **Success** | Mirrors error, positive register; borrows the DNA's accent before reaching for stock "success green" | — | One brief, real moment — not on every micro-action | A checkmark-and-confetti pattern applied regardless of how rare or common the action is |
| **Validation** (inline) | A local message appears near the field | Doesn't reflow the form — space is reserved in advance (Principle 7) | Near-instant | Layout jump when the message appears/disappears |
| **Progressive disclosure** | Exactly one next thing appears (Principle 9) | Everything not directly related to the disclosed content | Matches ambient motion grammar, no bespoke "reveal" effect | A full secondary panel cascading open from one click |
| **Transitions** (between views) | Only the content region changes; persistent chrome (nav, canvas, whatever is that DNA's continuity device) stays mounted | The user's sense of "still in the same instrument" | Scales per DNA — fast cut/slide for dense DNAs, slow cross-fade for atmospheric ones | Every route change fully unmounting and refading the whole page, including chrome that didn't need to move |
| **Motion** (ambient/idle) | Off by default everywhere except where a DNA explicitly sanctions it (Part C) | — | N/A when absent | Continuous background motion added "for life" with no DNA basis — reads as trying too hard |
| **Responsive** | Primary gesture stays dominant; secondary content collapses first (Principle 10) | The primary gesture's dominance at any breakpoint | — | Hero image and headline shrinking at the same rate, so nothing reads as primary on mobile |
| **Feedback** (toasts, confirmations) | Reskinned as another instance of the DNA's own container device — not a generic bolted-on component | — | Matches that DNA's card/module motion elsewhere | The same rounded white toast sliding from the same corner regardless of which DNA the rest of the product uses |
| **Micro-interactions** | Reserved for DNAs whose personality tolerates delight (Part C) | — | Small, contained | A bouncy checkbox or icon-morph in a DNA whose whole personality is precision or restraint |

---

## Part C — DNA-Specific Interaction Language

Each entry only states what's genuinely different from the Part A/B baseline — not a restatement of the whole state table per DNA, which would be the "unnecessary complexity" this document was asked to avoid.

### Voltage Commerce — *confident, theatrical, decisive*
Motion is bold but rare: spend it on the one hero gesture (headline/hero/CTA), keep everything else static. The CTA is the only element that visibly reacts to hover (scale/brighten) — this is Core Principle 3 ("a single accent color does the CTA's job and nothing else's") extended into time. Loading never empties the stage; the hero asset resolves in place (blur-up/fade) while the committed background stays put.
**DNA-specific slop:** hover states on minified nav/badge chrome. That chrome is supposed to recede — animating it makes it compete, which is the one thing this DNA exists to prevent.

### Hand-Drawn Hospitality — *approachable, composed*
The one DNA where continuous idle motion on an element (a blink, a sway on the illustrated character) is sanctioned — its own §15 already guessed this. Easing should feel rounded (ease-out, slight overshoot permitted, never linear/step), extending "roundness is the default geometry at every scale" into motion curves themselves.
**DNA-specific slop:** sharp, mechanical, linear-eased transitions anywhere in the system — fights the one visual trait holding the whole DNA together.

### Instrument Panel — *precise, calm, quietly confident*
Fast and unobtrusive (120–180ms, no bounce) — a repeated-use tool, not a theatrical moment. Hover/selected states move a card *partway* toward the single-inversion treatment rather than introducing a separate device like a colored ring — the inversion device is the only hierarchy tool this DNA has, in time or otherwise. Charts draw on or count up rather than appearing instantly or via generic shimmer.
**DNA-specific slop:** inverting more than one card during any interaction state (e.g., a hovered card and a persistently-selected card both dark at once) — dilutes the exact signal the static MUST already restricts to exactly one.

### Soft Horizon — *calm, aspirational, gentle*
The other DNA where ambient motion is sanctioned — but on the background itself (a slow drift/breathe in the gradient), not on a UI element. Everything else is slow and soft; nothing snaps. Loading/empty indicators must stay soft-edged — a hard spinner or sharp skeleton grid directly contradicts "no hard shadows or 3D rendering."
**DNA-specific slop:** any fast or snappy transition — the single fastest way to break "gentle."

### Specimen Study — *restrained, intellectual, understated*
Slow and sequential: captions/annotations should reveal one at a time, close to proximity- or hover-triggered, as if the diagram is being drawn while studied — its own §15 already guessed at this, and it's formalized here as the DNA's actual interaction signature, not just a guess. Rare empty states stay a single placeholder subject (an outline/silhouette) with a caption explaining absence, never a grid of empty cards.
**DNA-specific slop:** revealing every caption simultaneously on load. A synchronized fade-in-all-at-once kills the "being studied, one point at a time" quality that is this DNA's entire personality.

### Ink & Grid — *technical, unpretentious, print-like*
Minimal to none by default; where present, near-instant (<100ms), because "print-like" implies a document, not an animated interface. The one DNA where a full hard color-swap (black-to-white module inversion) is an appropriate hover/selected device rather than a subtle shift — its own MAY list already sanctions this. No soft shadows, no blur, no easing with visible settle/wobble.
**DNA-specific slop:** any soft, physics-feeling transition. It should feel like flipping a printed card, not like a UI settling into place.

---

## Part D — Project-Specific and Component-Specific Principles (a procedure, not fixed content)

These two are inherently contextual — pretending they could be fixed rules would be the exact "invented complexity" problem this document is meant to avoid. Instead:

**Project-specific interaction rules = [the leading DNA's Part C entry] adjusted by [domain conventions the product category already implies].** Discover the second half the same way the codebase-discovery technique finds a suppressed visual language: what does this *category* of product already do, regardless of DNA? A design/CAD-adjacent tool implies selection chrome, coordinate readouts, and frame-labeling conventions even if no catalogued DNA specifies them — those are legitimate project-specific additions when the domain genuinely calls for them, not decoration. State explicitly which DNA is providing the baseline and which convention is domain-sourced, so the two don't get silently conflated later.

**Component-specific interaction rules are set by frequency of encounter, not by the DNA alone.** A component seen dozens of times per session (a nav item, a list row, a filter chip) should sit at the *low* end of its DNA's motion budget regardless of how expressive that DNA otherwise is — a genuinely delightful 400ms transition becomes friction by the fiftieth repetition. A component seen once or rarely (onboarding completion, first successful action, an empty state resolving) can spend more of that same budget, because rarity is what makes spending it legible as meaningful rather than as decoration. Before assigning motion to any component, ask how often a real user will see it in one session — that answer matters more than which DNA is leading.

---

## Global Interaction Anti-Slop Rules

**Likely AI defaults:** a drop-shadow lift added to every card's hover state regardless of whether that card is the DNA's actual "one gesture"; a single generic spinner component used everywhere; toasts that slide from the same corner with the same bounce independent of the product's own DNA; buttons whose only hover response is a background-color shift with no relationship to that DNA's real accent/contrast logic; gray rounded-rectangle skeletons unrelated to the shape of the content arriving; a green checkmark for every success state regardless of how the DNA otherwise treats color; `opacity: 50%` as the universal disabled treatment; every element on a page fading up with an identical stagger delay.

**Anti-default rule:** before adding any interaction or state treatment, name which of Part A's principles or which DNA-specific rule in Part C it's satisfying. "It's a common UI pattern" is not an answer to that question — the same test `source-fingerprint-rules.md` applies to static visuals applies here: does this treatment survive being asked *why this DNA, specifically, does it this way*? If the honest answer is "it doesn't relate to this DNA at all, it's just what interfaces usually do," that's the state-level version of AI slop.
