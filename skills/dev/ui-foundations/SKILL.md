---
name: ui-foundations
description: Design, implement, or review general application UI using intent-first hierarchy, layout, typography, component, affordance, feedback, accessibility, and polish checks. Use for app screens, forms, CRUD interfaces, mobile screens, UI quality audits, redesigns, or interfaces that feel inconsistent, generic, or unfinished. Delegate marketing pages, dashboard architecture, end-to-end flows, color-system construction, and motion specifications to their focused skills.
license: MIT
metadata:
  version: "1.0.0"
---

# UI Foundations

Use this skill to make application interfaces clear, coherent, complete, and
polished. Resolve user intent and information structure before styling. Treat
visual quality as the accumulation of deliberate decisions, not decoration.

## When to Use

Use this skill for:

- application screens, forms, settings, CRUD interfaces, and mobile screens;
- visual redesigns and design-to-code implementation;
- UI quality audits and screenshot critiques;
- inconsistent spacing, typography, icons, controls, or component styling;
- interfaces that work but feel generic, crowded, flat, or unfinished.

Use a focused skill when the primary problem is:

- SaaS marketing or conversion pages: `saas-landing-page-ui`;
- data-heavy dashboard architecture: `dashboard-ui-design`;
- cross-screen journeys and lifecycle states: `product-flow-and-ux-states`;
- palette and theme construction: `ui-color-systems`;
- component transitions and microinteractions: `ui-interaction-states`.

## Core Rules

- Start with the user's job, content, and actions. Do not style placeholder
  structure as though it were a finished interface.
- Make importance visible through coordinated position, size, spacing, type,
  tone, and grouping. Accent color alone is not hierarchy.
- Use proximity to communicate relationships. Related items sit together;
  separate groups receive visibly greater space.
- Build a small set of repeatable visual roles instead of choosing values one
  element at a time.
- Make controls recognizable and states understandable without relying on
  instructions, color alone, or hidden conventions.
- Design realistic content lengths and non-default states. A polished empty
  screenshot does not prove the interface works.
- Add shadows, gradients, illustration, and motion only after clarity,
  consistency, completeness, and accessibility are sound.

## Required Workflow

### 1. Establish the Screen Job

Identify:

- target user and primary task;
- platform and input methods;
- primary and secondary actions;
- content users must scan, compare, enter, or understand;
- existing code, design system, screenshots, Figma files, and constraints;
- required viewport sizes and known states.

If the screen's purpose or primary action is unclear, ask one focused question
before proposing visual changes.

### 2. Build the Content and Action Hierarchy

Write the intended scan order before choosing styles:

```markdown
### Screen Hierarchy
1. <first thing the user should understand>
2. <primary action or decision>
3. <supporting information>
4. <secondary actions/details>
```

Remove duplicated labels, irrelevant metrics, decorative copy, and controls
that do not support the screen job. Test realistic long labels, values, errors,
and empty content.

### 3. Structure Layout and Spacing

- Choose a container and alignment model appropriate to the content.
- Use a consistent spacing scale and make between-group spacing greater than
  within-group spacing.
- Align related edges; do not use a grid merely to fill every column.
- Vary density by task. Data entry, reading, comparison, and navigation need
  different amounts of space.
- Preserve hierarchy when content wraps, panels collapse, or the viewport
  narrows.
- Break the grid only when the exception strengthens focus or comprehension.

### 4. Define Typography Roles

Use a finite set of roles such as page title, section heading, body, label,
supporting text, and data value. For each role, define size, weight, line height,
color role, and intended use.

Check:

- headings dominate supporting text without overwhelming the screen;
- line length and line height remain readable;
- dense interfaces use a tighter range than expressive presentation surfaces;
- weight and color do not create competing hierarchies;
- icons align optically with adjacent text.

### 5. Make Components and Affordances Coherent

- Use the same component treatment for the same behavior.
- Standardize control height, padding, radius, border, icon family, and label
  placement where their roles match.
- Distinguish primary, secondary, quiet, and destructive actions.
- Label unfamiliar icons and do not hide essential actions behind hover alone.
- Make selected, focused, disabled, read-only, and destructive states distinct.
- Preserve familiar interaction patterns unless a different pattern clearly
  serves the user better.

### 6. Cover Feedback and Functional States

At minimum, inspect whether the screen needs:

- empty and first-use states;
- loading or pending feedback;
- validation and error recovery;
- success or saved confirmation;
- disabled and permission-restricted states;
- long-content, overflow, and no-results behavior.

Use `product-flow-and-ux-states` when these states span several screens or form
a consequential workflow.

### 7. Apply Accessibility Gates

- Verify text and control contrast against their actual backgrounds.
- Do not use color as the only indicator of status, error, or selection.
- Preserve visible keyboard focus and logical navigation order.
- Give controls understandable names and adequate target areas.
- Keep essential content available without hover or animation.
- Test zoom, text enlargement, content wrapping, and reduced motion when the
  implementation is available.

### 8. Add the Detail Pass

Only after the earlier steps:

- make radii, borders, shadows, and dividers express a coherent depth model;
- remove effects that do not communicate grouping, state, or emphasis;
- normalize icon weight, stroke, fill, and visual size;
- refine optical alignment, internal padding, wrapping, and edge spacing;
- add personality where it reinforces product context and tone.

### 9. Verify Visually

Render the real interface when possible. Capture representative screenshots at
the required viewport sizes and states. Check both close-up detail and the
zoomed-out screen:

- Is the scan order immediate?
- Are related groups obvious?
- Is the primary action dominant but not disruptive?
- Do repeated components look and behave consistently?
- Does realistic content still fit?
- Are focus, error, loading, empty, and disabled states legible?

## Four-Level Diagnostic

Rate each category from 1 to 4: hierarchy, layout/spacing, typography,
components/affordance, state completeness, accessibility, and detail.

- **1 — Basic:** functional but generic, inconsistent, or incomplete.
- **2 — Intentional:** clear direction with visible gaps or shallow states.
- **3 — Cohesive:** systematic, task-oriented, and complete across common states.
- **4 — Crafted:** content-specific, accessible, resilient, and refined in
  default and edge states.

The overall level is constrained by recurring low scores. Do not average away a
serious accessibility or state-completeness gap with decorative polish.

## Output Formats

For a review, return:

```markdown
### UI Foundations Review
- Screen job: ...
- Current level: ...
- Target level: ...

#### Highest-impact changes
1. <finding, evidence, impact, concrete fix>

#### Category scores
- Hierarchy: 1-4 — ...
- Layout/spacing: 1-4 — ...
- Typography: 1-4 — ...
- Components/affordance: 1-4 — ...
- States: 1-4 — ...
- Accessibility: 1-4 — ...
- Detail: 1-4 — ...

#### Verification
- <screens, states, viewports, and checks>
```

For design or implementation, provide:

1. screen job and hierarchy;
2. layout and responsive behavior;
3. typography and component roles;
4. required states and accessibility behavior;
5. exact files changed when implementing;
6. screenshots and verification commands when available.

## Source Basis

This workflow paraphrases reusable guidance from Kole Jain's work. Treat visual
recipes and numeric examples as context-dependent heuristics, not universal
rules. Do not copy source brand work or redistribute source assets without
clear permission.

- [Every UI/UX Concept Explained in Under 10 Minutes](https://youtu.be/EcbgbKtOELY)
- [7 UI/UX Mistakes That Scream You're a Beginner](https://youtu.be/AH_ugxmLeUM)
- [UI Elements](https://youtu.be/gKM6b2EnW1k)
- [Kole Jain's Figma resource catalog](https://www.kolejain.com/resources)
