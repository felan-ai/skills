---
name: ui-color-systems
description: Design, implement, or review role-based UI color systems for light and dark modes, including neutral surfaces, text, borders, accent ramps, semantic feedback, interaction states, charts, and accessibility. Use when creating design tokens, theming an application, fixing inconsistent or excessive color, adapting brand colors to UI, improving dark mode, or auditing contrast and status communication.
license: MIT
metadata:
  version: "1.0.0"
---

# UI Color Systems

Use this skill to make color systematic, semantic, accessible, and resilient
across components and themes. Define roles and relationships before selecting
individual values.

## When to Use

Use this skill for:

- application and design-system color tokens;
- light mode, dark mode, and product theming;
- neutral surfaces, borders, text, and elevation;
- action, focus, selection, disabled, and destructive states;
- success, warning, error, and informational feedback;
- tables, charts, categories, and data visualization palettes;
- UI color audits and inconsistent hard-coded colors;
- adapting brand colors to usable interface roles.

Do not use it as a full brand-identity, illustration, or marketing art-direction
workflow. Use `ui-foundations` when color is only one part of a broader screen
quality problem.

## Core Rules

- Assign every color a role. Do not choose isolated colors for individual
  components.
- Build hierarchy with coordinated tone, type, spacing, and position; do not use
  accent color for every important-looking element.
- Keep brand/accent roles separate from semantic success, warning, error, and
  information roles.
- Treat light and dark modes as related perceptual systems, not as inversions.
- Define interaction states for each control role, not only a default color.
- Validate contrast against the actual background and in the actual state.
- Never use color as the only carrier of status, error, selection, or chart
  meaning.
- Treat 60/30/10 and numeric palette formulas as optional composition
  heuristics. Role coverage and perceptual relationships are the system.

## Required Workflow

### 1. Establish Constraints

Identify:

- product surfaces and target platforms;
- existing brand colors and non-negotiable requirements;
- existing tokens, CSS variables, component library, and theme architecture;
- required light, dark, high-contrast, or branded themes;
- applicable accessibility target;
- data-visualization and semantic-status needs;
- screenshots and real components used for verification.

Do not replace an established token system without first mapping its consumers.

### 2. Define the Role Map

Start with semantic roles rather than values:

| Family | Example roles |
| --- | --- |
| Canvas/surfaces | canvas, surface, raised, sunken, overlay |
| Text | primary, secondary, muted, inverse, link |
| Borders | subtle, default, strong, focus |
| Actions | primary, secondary, quiet, destructive |
| Selection | selected surface, selected border, selected text |
| Status | success, warning, error, info |
| Data | categorical, sequential, diverging, threshold |

Each semantic status may need separate surface, border, text, icon, and action
roles. One “error red” is rarely enough for every context.

Use names that describe purpose rather than appearance:

```css
--color-text-primary
--color-surface-raised
--color-action-primary-hover
--color-status-error-text
```

Avoid names such as `--gray-thing`, `--light-blue`, or component-specific values
when the same role is shared.

### 3. Build Perceptual Ramps

- Build neutral, accent, and semantic ramps with enough steps for the defined
  roles; do not create unused scales for completeness.
- Keep adjacent steps perceptually distinguishable where they represent
  different surfaces or states.
- Use a perceptual color space such as OKLCH when supported, but validate gamut,
  browser output, contrast, and real screenshots.
- Adjust lightness, chroma, and sometimes hue deliberately rather than changing
  opacity over arbitrary backgrounds.
- Record raw palette values separately from semantic token assignments.

Exact increments are starting points, not standards. Tune the system in the
context of its typography, surfaces, borders, and components.

### 4. Establish Neutral Surfaces and Depth

- Create enough separation between canvas, surfaces, raised content, overlays,
  and controls to communicate grouping and depth.
- Use borders and shadows only where tonal separation is insufficient or depth
  matters.
- Give primary, secondary, and muted text distinct roles without making
  supporting text illegible.
- Check nested surfaces to prevent cards inside cards from becoming a stack of
  arbitrary outlines.
- Preserve readable edges for controls, focus, selected regions, and overlays.

### 5. Assign Accent and Action Roles

- Reserve the strongest accent treatment for primary actions, meaningful
  selection, focus, links, or product-specific emphasis.
- Define default, hover, pressed, selected, focus, and disabled behavior.
- Keep text and icons legible on accent surfaces.
- Adapt brand colors when their original value cannot meet interface contrast or
  state requirements.
- Do not make every icon, badge, heading, and chart use the accent color.

### 6. Build Semantic Feedback Families

For success, warning, error, and information, define:

```markdown
| Status | Surface | Border | Text | Icon | Action | Non-color cue |
| --- | --- | --- | --- | --- | --- | --- |
```

- Use wording, icons, labels, placement, or patterns in addition to color.
- Distinguish destructive actions from validation errors when their behavior
  differs.
- Validate culturally or domain-specific color meanings with the product
  context.
- Keep semantic meaning consistent across alerts, fields, badges, charts, and
  notifications.

### 7. Specify Component States

Audit interactive roles across:

- default, hover, pressed, active, and selected;
- focus-visible;
- disabled and read-only;
- invalid, warning, and destructive;
- loading and pending;
- visited where relevant.

Disabled content must remain understandable. Low opacity alone can make text or
controls unreadable and can blur the distinction between disabled, muted, and
unavailable states.

### 8. Construct Dark Mode Deliberately

- Reassign semantic roles to a dark-mode palette rather than inverting values.
- Tune surface separation, borders, text brightness, accent chroma, and semantic
  colors for the darker context.
- Avoid large areas of unnecessarily harsh pure black or pure white when softer
  values improve hierarchy and comfort.
- Check elevation conventions in the actual product; raised dark surfaces often
  become lighter, but borders, shadows, and overlays may communicate depth
  differently.
- Recheck images, illustrations, logos, charts, focus rings, and browser-native
  controls.
- Validate every component state in both modes.

### 9. Design Data-Visualization Color

- Use categorical colors only for distinct peer categories.
- Use sequential ramps for magnitude and diverging ramps around a meaningful
  midpoint.
- Keep adjacent and small marks distinguishable at realistic sizes.
- Provide direct labels, legends, shapes, line styles, patterns, or values so
  color is not the sole key.
- Reserve semantic status colors for status meaning unless the chart explicitly
  represents those statuses.
- Test palettes with color-vision simulations and real users when the data is
  consequential; simulation alone is not proof of accessibility.

### 10. Validate the System

Check:

1. semantic token coverage and unused roles;
2. text and non-text contrast against actual backgrounds;
3. keyboard focus and selection visibility;
4. every interactive state;
5. semantic feedback with non-color cues;
6. light and dark mode parity;
7. chart and table readability;
8. forced colors or high-contrast behavior when required;
9. screenshots of representative full screens, not only swatches.

Use automated contrast tooling where available, then verify visually. A passing
ratio does not guarantee a coherent hierarchy, and a coherent-looking palette
does not guarantee accessible contrast.

## Anti-Patterns to Block

- hard-coded colors scattered through components;
- accent color used as a generic emphasis tool;
- one neutral value reused for unrelated text, border, and surface roles;
- semantic states that differ only by red, amber, or green;
- an unchanged brand color forced onto every theme or background;
- dark mode produced by simple inversion;
- chart palettes chosen as an arbitrary rainbow;
- disabled states made illegible through opacity;
- rigid 60/30/10 percentages used instead of semantic role coverage.

## Output Format

```markdown
### UI Color System Result
- Product/themes: ...
- Existing constraints: ...
- Accessibility target: ...

#### Role architecture
- Neutral/surface roles: ...
- Accent/action roles: ...
- Semantic roles: ...
- Data-visualization roles: ...

#### Token assignments
| Semantic token | Light value | Dark value | Use | Required states/pairs |
| --- | --- | --- | --- | --- |

#### Contrast and non-color checks
- ...

#### Highest-impact changes
1. <evidence, impact, concrete change>

#### Verification
- <tools, components, modes, screenshots, and scenarios>
```

When implementing, include changed token and component files, migration of
hard-coded consumers, and verification results.

## Source Basis

This workflow paraphrases reusable guidance from Kole Jain's color-system work
and adds explicit accessibility and implementation gates. Visual recipes and
numeric steps remain context-dependent heuristics. Do not copy source brand
work or redistribute source assets without clear permission.

- [Why the 60-30-10 Rule Is Ruining Your UI Designs](https://youtu.be/66oOi9OLMCw)
- [The 7 Color Mistakes That Ruin Your UI Designs](https://youtu.be/EOcY3hPMQkk)
- [Every UI/UX Concept Explained in Under 10 Minutes](https://youtu.be/EcbgbKtOELY)
- [Kole Jain's Figma resource catalog](https://www.kolejain.com/resources)
