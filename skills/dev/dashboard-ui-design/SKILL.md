---
name: dashboard-ui-design
description: Design, implement, or review dashboards, admin panels, analytics products, and authenticated SaaS interfaces by deriving navigation, hierarchy, tables, lists, charts, controls, and disclosure patterns from user tasks and data. Use for data-heavy screens, reporting, CRUD administration, KPI views, filtering, bulk actions, dashboard redesigns, or interfaces that feel generic, overloaded, or decorative rather than useful.
license: MIT
metadata:
  version: "1.0.0"
---

# Dashboard UI Design

Use this skill to turn user tasks and data into a clear, efficient dashboard.
Data determines the interface: what users need to find, compare, monitor,
change, or investigate comes before card layouts and chart styling.

## When to Use

Use this skill for:

- analytics, operations, finance, CRM, monitoring, and reporting dashboards;
- admin panels, back offices, settings, and authenticated SaaS products;
- KPI summaries, tables, filters, search, bulk actions, and detail views;
- dashboard redesigns and critiques;
- interfaces filled with generic cards, duplicated metrics, or unsuitable charts;
- responsive behavior for data-dense application surfaces.

Do not use it for marketing or conversion pages; use
`saas-landing-page-ui`. Use `ui-foundations` for general visual-system issues,
`ui-color-systems` for palette construction, `product-flow-and-ux-states` for
consequential multi-screen workflows, and `ui-interaction-states` for detailed
component transitions.

## Core Rules

- Design around decisions and actions, not around the desire to fill a grid.
- Let data type, volume, freshness, and comparison needs determine the
  representation.
- Make the primary dashboard job and highest-value information visually clear.
- Keep persistent navigation stable; make page-specific actions contextual.
- Show essential controls and disclose secondary or advanced controls when they
  become relevant.
- Pair summaries with context: timeframe, comparison, unit, source, freshness,
  or drill-down when those affect interpretation.
- Design realistic density, long content, permissions, and non-default states.
- Prefer a simple readable table or list over a chart that adds no insight.

## Required Workflow

### 1. Frame the Dashboard Job

```markdown
### Dashboard Frame
- Users/roles: ...
- Primary recurring task: ...
- Decisions the dashboard supports: ...
- Actions users take from it: ...
- Data sources and freshness: ...
- Typical and maximum data volume: ...
- Permissions or tenant boundaries: ...
- Required viewports/input methods: ...
```

If “see everything at a glance” is the only stated goal, identify the concrete
questions users ask and the actions they take after finding an answer.

### 2. Inventory Questions, Actions, and Data

For each candidate element, record:

```markdown
| User question/action | Data shape | Volume/frequency | Required precision | Representation | Follow-up action |
| --- | --- | --- | --- | --- | --- |
```

Remove metrics that are duplicated, irrelevant to the role, unactionable, or
missing the context needed for interpretation.

### 3. Build Information Architecture

- Group navigation by user intent and product area, not implementation modules.
- Keep frequent destinations prominent and demote rare administration links.
- Show the active location and preserve navigation state.
- Separate global navigation from page-specific views, filters, and actions.
- Use breadcrumbs only when they clarify a real hierarchy or return path.
- Keep naming consistent between navigation, page titles, and actions.

Write the intended hierarchy:

```markdown
1. Primary task/status
2. Key decision-supporting information
3. Main working set or visualization
4. Secondary context and actions
5. Advanced or infrequent controls
```

### 4. Match Data to the Right Representation

Use this as a starting decision guide:

| Need | Usually appropriate |
| --- | --- |
| Compare exact values across many attributes | Table |
| Scan ordered repeated items | List |
| Understand event sequence or history | Timeline/activity log |
| Monitor one important value | KPI with context and trend |
| Inspect change over time | Line or area chart |
| Compare categories | Bar chart |
| Compare distributions or relationships | Histogram, box, or scatter plot when users understand it |
| Inspect one entity deeply | Detail page, drawer, or split view |

Charts need meaningful labels, scales, units, time ranges, legends, and an
accessible equivalent when the values matter. Use maps only when geographic
position changes the user's decision.

For tables:

- prioritize columns by task and support column configuration when justified;
- align numbers consistently and show units and formatting;
- support search, filtering, sorting, pagination, or incremental loading based
  on actual volume and use;
- keep row and bulk actions discoverable without repeating visual noise;
- define truncation, wrapping, sticky regions, selection, and overflow;
- preserve filters, sort, selection, and return context when users inspect a
  record.

### 5. Establish Hierarchy and Density

- Give the primary working area more space than summary decoration.
- Use cards only when they communicate meaningful grouping or independent
  behavior.
- Avoid nesting every element in a bordered container.
- Use spacing, alignment, type, and tonal contrast before accent colors.
- Keep comparable values visually aligned.
- Pair large metrics with enough context to prevent misreading.
- Let dense expert tools be compact without sacrificing target size, focus,
  readability, or error prevention.

### 6. Place Controls by Frequency and Context

Classify each control:

- **Persistent:** required for the primary task or orientation;
- **Contextual:** appears with a selected row, object, region, or mode;
- **On request:** opened through a menu, popover, filter panel, or command;
- **Sequenced:** introduced during onboarding or a multi-step operation.

Keep destructive, high-risk, or global actions explicit. Do not hide essential
functionality behind hover alone. Use progressive disclosure to reduce visible
complexity, not to conceal the product's core capabilities.

### 7. Choose the Right Supporting Surface

- Use a popover for brief contextual choices or information.
- Use a drawer or split view when users need to inspect or edit while preserving
  dashboard context.
- Use a modal for focused interruption, confirmation, or compact tasks.
- Use a full page for deep, complex, or independently navigable work.
- Use tabs only for stable peer views whose labels remain understandable.

Choose according to task complexity, consequence, available space, navigation
expectations, and the need to preserve context—not according to visual trend.

### 8. Design Operational States

Cover the states that can occur:

- first use and useful empty state;
- loading, incremental loading, and refresh;
- no results after filtering or search;
- partial, delayed, or stale data;
- permission-restricted and read-only data;
- request failure and retry;
- saving, saved, and unsaved changes;
- selection, bulk-action progress, partial success, and failure;
- warning thresholds and destructive confirmation.

Distinguish “there is no data yet” from “the current filters returned nothing”
and from “data could not be loaded.”

### 9. Adapt to Constrained Viewports

- Preserve the primary task and highest-priority data before secondary panels.
- Collapse or relocate navigation without losing orientation.
- Recompose summaries and controls rather than shrinking the desktop layout.
- Prioritize table columns and provide a deliberate record-detail path.
- Keep filter state visible even when filter controls move into a panel.
- Check chart labels, legends, tooltips, and touch interaction at each target
  size.
- Avoid responsive changes that alter the meaning of comparisons.

### 10. Verify with Realistic Scenarios

Test:

1. first use with no data;
2. typical populated data;
3. maximum expected density and long values;
4. filtering, sorting, searching, and clearing;
5. record inspection and return;
6. row and bulk actions;
7. loading, stale, partial, and failed data;
8. role or permission differences;
9. required viewport sizes and keyboard navigation.

Render and capture the real interface when possible. Verify the zoomed-out
hierarchy and close-up detail, not only isolated component screenshots.

## Dashboard Review Categories

Score each from 1 to 4:

- task and decision support;
- information architecture;
- data-to-component fit;
- hierarchy and density;
- controls and progressive disclosure;
- operational state coverage;
- accessibility and responsiveness;
- visual consistency and detail.

An attractive dashboard with irrelevant data or missing operations is not a
high-quality dashboard.

## Output Format

```markdown
### Dashboard Design Result
- Users and primary task: ...
- Decisions/actions supported: ...
- Current level: ...
- Target level: ...

#### Information architecture
- Global navigation: ...
- Page hierarchy: ...

#### Data-to-component decisions
| Question/action | Data | Representation | Controls | Follow-up |
| --- | --- | --- | --- | --- |

#### Required states
- ...

#### Highest-impact changes
1. <evidence, impact, concrete change>

#### Responsive and accessibility behavior
- ...

#### Verification
- <scenarios, viewports, screenshots, and commands>
```

When implementing, include exact files changed and practical verification
results.

## Source Basis

This workflow paraphrases reusable guidance from Kole Jain's work and combines
it with task-specific accessibility and implementation gates. Treat particular
layouts and visual recipes as examples rather than universal rules. Do not copy
source brand work or redistribute source assets without clear permission.

- [The 3 Dashboard UI Flaws That Give Away You've Never Built One](https://youtu.be/Ksx9C2-3yMo)
- [Everything You Need to Know to Build a Dashboard UI](https://youtu.be/B7k5rOgmOGY)
- [5 SaaS UI/UX Mistakes That Scream You Vibe Code](https://youtu.be/PDcQJOPby1k)
- [Dashboard Redesign](https://youtu.be/Yr2uIcFZDDQ)
- [Kole Jain's Figma resource catalog](https://www.kolejain.com/resources)
