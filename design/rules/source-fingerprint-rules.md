# Source Fingerprint Rules

How to tell a transferable design principle apart from a source fingerprint — the single most important distinction in this whole library, and the one every DNA file's "Source Fingerprint Removal" section applies individually. This document is the general test behind those sections.

## The core distinction

A **design principle** describes a *relationship* between elements, stated abstractly enough that it could be true of many different specific compositions.

A **source fingerprint** describes a *specific instance* of that relationship — concrete enough that reproducing it would make a new design look copied from one particular source.

The relationship between the two: every fingerprint is one possible expression of some underlying principle. The task is always to find the principle a fingerprint is an instance of, and reuse that instead of the instance itself.

## The five-question test

Apply these to any observation before it goes into a DNA file, or before reusing a DNA to build something new:

1. **Does it name a relationship, or a specific appearance?** "Hierarchy comes from inverting one module" is a relationship. "The dashboard has a dark purple card in the top-left with a cartoon reading a book" is an appearance.
2. **Would it still be true if the subject matter changed completely?** "One bespoke subject, isolated and annotated" stays true whether the subject is a flower, a car, or a building. "A pink hibiscus flower rendered as an x-ray" does not.
3. **Would it still be true if the exact colors changed?** "One accent color reserved for the CTA" survives a palette swap. "A coral-to-teal gradient" does not.
4. **Would it still be true if the exact typeface changed?** "A poster-scale headline over a quiet supporting tier" survives a font swap. "Set in a specific condensed grotesk" does not.
5. **Could two genuinely different, unrelated projects both satisfy this observation?** If the honest answer is "only if they looked very similar to the source," it's a fingerprint. If the honest answer is "yes, easily — a fintech app and a plant shop could both do this," it's a principle.

An observation that fails any of these five is a fingerprint and belongs in a DNA file's DO NOT COPY list, not its MUST list.

## Worked examples from this library

| Fingerprint (do not copy) | Underlying principle (reuse instead) |
|---|---|
| The exact x-ray flower render with its specific HUD annotation callouts (Specimen Study) | A single bespoke subject annotated with small, restrained captions |
| The exact purple hero card with a reading-mascot illustration (Instrument Panel) | Exactly one card inverted to a dark surface, containing one small illustrated or human touch |
| The specific black-background layout with pink/purple gradient fintech cards (Voltage Commerce) | A saturated stage, one oversized headline, one hero image, one accent CTA |
| The exact polka-dot block pattern behind one login form (Hand-Drawn Hospitality) | A low-density decorative mark system used sparingly for texture |
| The specific coral-to-blue gradient mesh behind one dashboard mockup (Soft Horizon) | Any soft, multi-hue gradient functioning as an atmospheric, floating-UI background |
| The exact grayscale isometric city illustration and its labeled swatch strip (Ink & Grid) | A technical line-art scene paired with labeled documentation-style content modules |

Notice the pattern: every fingerprint in the right-hand column loses its specific subject, its specific colors, and its specific composition, but keeps its specific *mechanism*. That's the part that's actually reusable.

## A common failure mode: treating a MAY as a MUST

Every DNA file separates MUST (required for the DNA to remain recognizable) from MAY (optional, adaptable). A frequent way a reused design ends up looking like the source despite good intentions is treating an optional, source-specific detail as if it were required — for example, assuming Specimen Study *requires* a HUD/technical-diagram motif (it's explicitly a MAY) rather than just the single-subject-plus-annotation core (the actual MUST). When a reused design feels too close to the source, check whether a MAY item got smuggled in as if it were load-bearing.

## A common failure mode in the opposite direction: abstracting away the actual mechanism

The reverse error is real too: stripping out so much detail that what's left is a generic label rather than a usable principle — "use bold typography and a nice image" is not a principle, it's a description with the mechanism removed. A genuine principle names the specific *relationship* (scale ratio, inversion, isolation, annotation) even while leaving every concrete detail open. If a "principle" could describe literally any well-designed page, it's been abstracted past the point of usefulness — go back to the source observation and find the specific mechanism again.
