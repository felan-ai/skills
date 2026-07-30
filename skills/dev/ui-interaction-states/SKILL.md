---
name: ui-interaction-states
description: Design, implement, or review component states, progressive disclosure, microinteractions, transitions, and motion that provide feedback, orientation, continuity, context, and system status. Use for menus, drawers, sidebars, tooltips, search, selection, loading, drag/swipe behavior, animated state changes, hover/focus behavior, or interfaces whose interactions feel abrupt, unclear, excessive, or inaccessible.
license: MIT
metadata:
  version: "1.0.0"
---

# UI Interaction States

Use this skill to make component behavior understandable and polished. Motion
is useful when it explains state, relationship, progress, or consequence. It is
not a substitute for hierarchy, content, or complete product flows.

## When to Use

Use this skill for:

- component state models and transition specifications;
- menus, popovers, drawers, sidebars, tabs, tooltips, and disclosures;
- buttons, toggles, selection, drag, swipe, reorder, and dismissal behavior;
- compact search, contextual controls, and advanced-option disclosure;
- loading, progress, streaming, completion, and error feedback;
- microinteraction and motion implementation or critique;
- interactions that feel abrupt, disconnected, noisy, or inaccessible.

Use `product-flow-and-ux-states` for end-to-end journeys and recovery across
screens. Use `ui-foundations` for static hierarchy and component consistency.
Use `saas-landing-page-ui` when motion primarily supports marketing-page
storytelling.

## Core Rules

- Give every interaction and animation a named UX job.
- Model states and triggers before choosing an effect.
- Preserve object identity and spatial relationships where continuity helps
  users understand what changed.
- Keep essential actions and information available without hover or motion.
- Match trigger semantics to intent: preview, commitment, direct manipulation,
  system progress, or completion.
- Make interactions reversible or interruptible when users can change intent.
- Support keyboard, touch, pointer, assistive technology, and reduced motion as
  required by the product.
- Prefer no motion over motion that delays comprehension or competes with the
  user's task.

## Motion Jobs

An animation should do at least one of these:

- **Feedback:** confirm input or selection.
- **Orientation:** show where content came from or went.
- **Continuity:** connect two representations of the same object or state.
- **Relationship:** show how surrounding content responds to a change.
- **Disclosure:** reveal context at the moment it becomes useful.
- **Status:** communicate waiting, progress, streaming, success, or failure.
- **Focus:** direct attention to a meaningful change without creating noise.
- **Demonstration:** explain product behavior that a static image cannot show.

If the only job is “make it feel premium,” clarify the underlying information
or feedback goal before implementing it.

## Required Workflow

### 1. Frame the Interaction

```markdown
### Interaction Frame
- Component/surface: ...
- User intent: ...
- Trigger: ...
- Information or action being disclosed: ...
- What the user must understand after it: ...
- Input methods: ...
- Performance/platform constraints: ...
- Accessibility constraints: ...
```

Inspect existing component APIs, state ownership, design-system patterns,
screenshots, recordings, and Figma prototypes before prescribing behavior.

### 2. Inventory States

Include only states the component can actually enter. Common candidates:

- resting, hover, focus-visible, pressed, and active;
- selected, unselected, indeterminate, and disabled;
- closed, opening, open, and closing;
- collapsed, preview, and expanded;
- dragging, valid drop, invalid drop, and reordered;
- idle, loading, progress, streaming, success, and failure;
- entering, present, leaving, dismissed, and restored.

Define what changes in content, geometry, emphasis, available actions,
accessibility semantics, and focus—not only appearance.

### 3. Build the Transition Map

```markdown
| From | Trigger | To | UX job | Visual/spatial change | Interrupt/reverse | Reduced-motion behavior |
| --- | --- | --- | --- | --- | --- | --- |
| ... | ... | ... | ... | ... | ... | ... |
```

Every transition needs a clear trigger and destination. Avoid disconnected
animations that do not represent a real state change.

### 4. Select Trigger Semantics

- Use hover for optional preview or supplemental context, with focus and touch
  equivalents where needed.
- Use click, tap, Enter, or Space for committed actions and persistent changes.
- Use direct manipulation for drag or swipe only when movement maps naturally to
  the result and an accessible alternative exists.
- Use delay to avoid noisy incidental disclosure or to reflect real process
  progression—not to make users wait for decoration.
- Use scroll-triggered motion only when content remains understandable without
  it and users retain control.
- Prevent repeated triggers from queuing uncontrolled animation.

### 5. Choose the Disclosure Level

Classify information and controls as:

- **Persistent:** required for orientation or the primary task;
- **Contextual:** visible for the current object, selection, or mode;
- **On request:** opened through a tooltip, menu, popover, disclosure, drawer,
  or detail view;
- **Sequenced:** introduced during onboarding or a multi-step interaction.

Tooltips explain unfamiliar or truncated information; they do not host critical
actions or repair unclear labels. Menus collect compact actions. Popovers hold
brief contextual choices. Drawers preserve page context for deeper work. Modals
interrupt for focused or consequential decisions.

Progressive disclosure should reduce competition while leaving the product's
core capability discoverable.

### 6. Preserve Spatial and Object Continuity

- Keep shared elements visually connected between states when that connection
  explains the change.
- Let surrounding content respond causally: remaining items close a gap, a
  selected object moves into its detail surface, and a placeholder resolves
  into the same structure.
- Preserve scroll, selection, and focus where the context remains valid.
- Avoid elements teleporting, changing identity, or animating from unrelated
  origins.
- Keep entrances and exits consistent with the component's spatial model.
- Use continuity selectively; instant updates are correct when movement adds no
  useful information.

### 7. Communicate System Status

- Acknowledge input immediately.
- Show pending status when the result is not immediate.
- Use determinate progress when meaningful progress can be measured.
- Use skeletons or placeholders only when they resemble the arriving structure
  and reduce uncertainty.
- Explain partial success, failure, retry, or cancellation.
- Make persistent background work findable after the initiating surface closes.
- Do not show success before the product can support the claim.

Use `product-flow-and-ux-states` when rollback, conflict, retry, or completion
affects the wider journey.

### 8. Specify Motion Behavior

For each animated transition, define:

- changed properties and spatial origin;
- sequencing and concurrency;
- duration and easing rationale;
- interruption and reversal behavior;
- enter and exit symmetry or intentional asymmetry;
- performance constraints;
- reduced-motion alternative.

Base timing on distance, complexity, consequence, and platform conventions.
Exact durations and spring values are implementation starting points, not a
quality standard. Prefer transform and opacity where they preserve the intended
result and render efficiently, but do not distort content to satisfy that rule.

### 9. Apply Accessibility and Input Gates

- Match pointer hover behavior with keyboard focus where the information is
  useful.
- Keep focus visible and return it logically when transient surfaces close.
- Expose expanded, selected, checked, busy, invalid, and live status through
  appropriate semantics.
- Provide keyboard alternatives for drag, swipe, reorder, and gesture-only
  actions.
- Respect reduced-motion preferences; replace large movement or parallax with an
  immediate state change, subtle fade, or no animation.
- Avoid flashing, motion that blocks reading, and persistent decorative motion
  users cannot pause.
- Keep touch targets and gesture conflicts appropriate to the target platform.

### 10. Implement and Verify

Test:

1. every state and transition in the map;
2. rapid repeat, interruption, reversal, and cancellation;
3. keyboard, pointer, and touch paths as applicable;
4. slow network and failed operations;
5. reduced motion;
6. focus movement and screen-reader status;
7. constrained viewport and content overflow;
8. performance on representative hardware.

Capture a recording when motion or temporal behavior is part of the result.
Review it at normal speed and with animation slowed to find discontinuities,
then verify the final experience at normal speed.

## Interaction Review Categories

Score each from 1 to 4:

- state completeness;
- trigger appropriateness;
- feedback and system status;
- progressive disclosure;
- spatial/object continuity;
- interruption and recovery;
- input and accessibility parity;
- restraint and performance.

A visually smooth transition with an unclear trigger, inaccessible action, or
false status is not a high-quality interaction.

## Output Format

```markdown
### UI Interaction Result
- Component/user intent: ...
- Current behavior: ...
- Target behavior: ...

#### State inventory
- ...

#### Transition map
| From | Trigger | To | UX job | Change | Interrupt/reverse | Reduced motion |
| --- | --- | --- | --- | --- | --- | --- |

#### Disclosure decisions
- Persistent: ...
- Contextual: ...
- On request: ...
- Sequenced: ...

#### Accessibility and input behavior
- ...

#### Verification
- <scenarios, recordings, screenshots, and commands>
```

When implementing, include exact files changed and the practical interaction
checks run.

## Source Basis

This workflow paraphrases reusable guidance from Kole Jain's interaction and
microanimation work and adds explicit accessibility, state, and implementation
gates. Treat Figma timings and visual recipes as examples, not universal rules.
Do not copy source brand work or redistribute source assets without clear
permission.

- [Animated Dashboard Sidebar Tutorial in Figma](https://youtu.be/NtZeYmTMuo4)
- [11 Micro Animations That Will Instantly Level Up Your UI](https://youtu.be/ld1zhQMXxXU)
- [Mobile Swipe Animations](https://youtu.be/14h1VnkQvIc)
- [The Formula Behind Truly Captivating UI Sections](https://youtu.be/tNMAFjzapOk)
- [Kole Jain's Figma resource catalog](https://www.kolejain.com/resources)
