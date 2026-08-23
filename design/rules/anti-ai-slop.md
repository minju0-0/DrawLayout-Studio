# Global Anti-AI-Slop Rules

Each DNA file has its own "Anti-AI-Slop Rules" section naming defaults specific to that language. This document is different: it covers patterns that show up regardless of which DNA is in use, because they're defaults of AI-generated design in general, not defaults of any one visual language. Nothing below is duplicated from the individual DNA files.

A pattern is flagged here because it's **low-specificity** — it can be produced without making any real decision about the content, brand, or DNA in play — not because it's common. Common and generic aren't the same thing; see `originality-rules.md` for that distinction in practice.

## Recurring low-specificity patterns

**The generic centered hero with a gradient blob.** A headline, a subhead, a CTA, all centered, with a soft abstract blob shape floating behind them. *Why it's generic:* it requires no decision about what the product actually is — the same composition works for a bank, a note-taking app, or a plant-delivery service. *Alternative:* use whichever DNA's specific hierarchy formula fits the project (see each DNA's Visual Hierarchy DNA section) instead of defaulting to centered-headline-plus-blob regardless of which DNA was chosen.

**Excessive, uniform rounded corners.** Applying the same generous radius to every element — buttons, cards, images, avatars, the page itself — regardless of what DNA is supposed to be in play. *Why it's generic:* radius is being used as a default aesthetic rather than a considered choice; several DNAs in this library (Ink & Grid, Specimen Study) explicitly reject heavy rounding. *Alternative:* let the chosen DNA's Shape & Geometry section decide radius — some languages here are sharp on purpose.

**The three-column feature section.** Icon, headline, one sentence, repeated exactly three times in a row, appearing regardless of whether the content actually has three parallel points to make. *Why it's generic:* it's a layout chosen because it's easy to fill, not because the content calls for it. *Alternative:* let information volume and the DNA's density ceiling (see `foundations/layout-principles.md` §4) determine structure — some content genuinely wants three parallel items, most doesn't.

**Pill-heavy interfaces.** Every button, badge, and tag rendered as a fully rounded pill by default. *Why it's generic:* like uniform rounding, it's decoration applied without reference to any specific DNA's geometry logic. *Alternative:* pill shapes are a legitimate choice inside Hand-Drawn Hospitality specifically; they contradict Ink & Grid and Instrument Panel's more restrained rounding, and using them regardless of DNA erases that difference.

**Glassmorphism as a reflexive choice.** Frosted, semi-transparent panels used because they look contemporary, not because a specific DNA calls for floating, non-boxed UI. *Why it's generic:* frosted transparency is a genuine, load-bearing device in Soft Horizon specifically (see that file's Component DNA) — applying it everywhere flattens what makes it meaningful there.

**The generic dashboard layout.** Sidebar, four identical stat cards in a row, one chart, all rendered at the same visual weight with no single point of emphasis. *Why it's generic:* it skips the one mechanism that makes Instrument Panel a real DNA rather than a page-type label — the single deliberate card inversion (see `foundations/color-principles.md` §3). A dashboard with no inverted module, no clear "most important" card, is the generic version this library's own audit specifically flagged as a risk.

**Meaningless decoration.** Abstract shapes, dot grids, or line patterns added to fill empty space with no compositional job. *Why it's generic:* see `foundations/spacing-principles.md` §1 — every use of space and every graphic element in this library's DNAs is assigned a function; decoration with no function is the opposite of that discipline.

**Predictable CTA placement.** A single button, always bottom-right or always dead-center beneath the headline, regardless of the composition around it. *Why it's generic:* CTA placement should follow from the specific DNA's hierarchy formula — Voltage Commerce ties the CTA tightly to the headline as one gesture; Instrument Panel tucks its one large CTA inside the single inverted card; treating placement as fixed regardless of DNA ignores both.

**Interchangeable typography.** Reaching for the same geometric, slightly rounded "AI-default" sans (the Inter/Poppins-adjacent look) regardless of which DNA's type character is called for. *Why it's generic:* see `foundations/typography-principles.md` §4 — typeface identity is meant to be a free variable *within* a DNA's hierarchy relationship, not a constant applied across all of them.

**The default purple-to-blue "tech" gradient.** Shows up as the lazy option in both Voltage Commerce and Soft Horizon's individual anti-slop sections; worth naming here too because it's arguably the single most common AI-design tell across the entire contemporary landscape, independent of any DNA in this library. *Alternative:* every gradient- or saturation-using DNA in this set (see `foundations/color-principles.md`) names a specific, non-default hue logic — use it.

## How to check for these before shipping a design

Ask, for any element on the page: *"Would this exist, in this form, if I had picked a different DNA from this library?"* If the honest answer is "yes, I'd have built it exactly the same way regardless," it's very likely one of the patterns above rather than a decision the chosen DNA actually called for.
