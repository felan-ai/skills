---
name: ui-ux-design
description: Use for any work on a user interface or its UX, including building, changing, restyling, fixing, or reviewing a screen, page, component, form, dialog, menu, list, table, dashboard, or multi-step flow, and any frontend UI code such as React, Vue, Svelte, HTML, CSS, or Tailwind. Covers layout and density, what to show or cut, dialogs, popovers, menus, pickers, command menus, keyboard shortcuts, tooltips, animation, loading, optimistic updates, toasts, empty and error states, forms, copy, color, themes, dark mode, and accessibility. Use it for small UI tweaks and UI bug fixes too, and for screenshot or design reviews. Not for marketing landing pages.
license: MIT
metadata:
  version: "1.0.0"
---

# UI/UX design

Use this skill to build and review application interfaces that are fast, calm
and predictable. The rules come from Linear's design practice (the team's
interview on the details behind its UI, its blog and docs) and from published
guidance by NN/g, WCAG, WAI-ARIA APG, Apple, Atlassian, Carbon, Radix, Base UI,
Vercel, Emil Kowalski and Rauno Freiberg. Each rule gives one default value so
you can apply it without further research.

If the project has a design system skill, token file or component library (for
Felan, the `felan-design` skill), its tokens, components and copy rules win.
Use this skill for the behavior a design system rarely specifies: what goes on
the screen, which container to use, timing, keyboard paths and states.

## When to use

- Building or changing an app screen, panel, dialog, menu, form or list.
- Adding animation, tooltips, hover behavior, shortcuts or a command menu.
- Deciding what to show, hide or cut on a screen.
- Building a theme, dark mode or status colors.
- Designing a dashboard, table, or multi-step flow.
- Reviewing a UI or a screenshot.

For SaaS marketing and landing pages, use `saas-landing-page-ui` instead.

## Philosophy

- PH-1 Decide what kind of tool this is before designing a screen. A work tool
  used for hours a day needs speed, density and restraint. A consumer or habit
  tool can celebrate completion. Write down who uses it, how often, and what
  "done" means. The same checkbox gets a different treatment.
- PH-2 Have an opinion and build it into the defaults. Find the problem behind
  a feature request. Prefer one good default over a new setting. Use plain
  terms instead of invented names.
- PH-3 Quality is the sum of many small decisions. No detail is too small to
  get right. Fix the basics before adding features.
- PH-4 Speed is a design value. Local actions respond at once. Never make the
  user wait to confirm something that almost always succeeds.

## Core rules

These apply to every UI task. The reference files add detail and exceptions.

1. SP-1 Show the result of an action immediately and save in the background.
   On failure, roll back and show the error with Retry.
2. SP-2 Wait 200ms before showing a spinner, then keep it visible for at least
   400ms. Skeletons match the final layout.
3. SP-3 A busy button keeps its width and its label.
4. MO-1 Animate only changes the user needs to notice. Actions started from the
   keyboard, the command menu and list highlights are instant (MO-3).
5. MO-5 Popovers and menus enter in 150ms, dialogs in 200ms, sheets and toasts
   in 250ms, all with ease-out. Exits are about 25% shorter. Popovers scale from
   0.97 at the trigger's corner, never from 0 (MO-4).
6. TT-1 Every icon-only control has a tooltip with its name and shortcut. The
   first tooltip opens after 600ms, and neighbors open instantly for 400ms
   after (TT-2). Never put essential information only in a tooltip (TT-4).
7. MN-3 Pickers focus their filter on open, show selected items first, and
   never move an item the user just toggled.
8. MN-4 Every context-menu action is also reachable from something visible,
   such as a "⋯" button.
9. KB-2 Single-key shortcuts never fire while focus is in a text field.
10. DL-1 Use the lightest container that fits: inline edit, then popover, then
    side panel, then modal. Never stack modals.
11. DL-3 Offer Undo instead of a confirmation for reversible actions. Ask for
    typed confirmation only when the action destroys a lot of work.
12. DL-4 Never lose what the user typed. Escape or an outside click on a dirty
    form asks to save a draft or discard.
13. LY-2 A field that isn't set isn't shown. Offer "Add property" instead of a
    form full of empty inputs.
14. CT-1 Chrome recedes so the content leads. CT-3 One primary action per view,
    the rest in an overflow menu.
15. CR-1 Hit areas are at least 24px (44px on touch) with no dead zones between
    rows. CR-2 Focus rings appear for keyboard use and look different from
    selection.
16. CO-3 Neutrals carry the interface. The accent marks focus, selection and the
    primary action. Status never relies on color alone.

## Workflow

1. Establish the job. Answer PH-1 for the product. For the screen, write the
   user, the primary task, the primary action and the scan order:

   ```markdown
   ### Screen hierarchy
   1. <first thing the user must understand>
   2. <primary action or decision>
   3. <supporting information>
   4. <secondary actions and details>
   ```

   If the purpose or primary action is unclear, ask one focused question.
2. Read the host system. Find the design system skill, tokens, existing
   components and similar screens in the codebase. Reuse them before writing
   new ones.
3. Read only the router rows that match the task, usually two to four files.
   Open another reference later if a decision needs it, not up front.
4. Decide structure before style: what is on the screen, what is cut (CT-2),
   and which container each task uses (DL-1).
5. Specify behavior: every state the screen can be in, keyboard paths, focus
   order, timing and motion.
6. Build it, then render it. Check realistic long content, empty, loading,
   error and disabled states, keyboard-only use, dark mode and reduced motion.
7. Run the checklist in `review-checklist.md` before calling the work done.

## Topic router

| Task involves | Read |
|---|---|
| Saving, loading, spinners, skeletons, optimistic updates, toasts | [speed-and-feedback.md](references/speed-and-feedback.md) |
| Any animation, transition or animated state change | [motion.md](references/motion.md) |
| Icon buttons, hover help, tooltips | [tooltips.md](references/tooltips.md) |
| Dropdowns, context menus, selects, submenus, pickers | [menus-and-pickers.md](references/menus-and-pickers.md) |
| ⌘K, keyboard shortcuts, multi-select | [command-menu-and-shortcuts.md](references/command-menu-and-shortcuts.md) |
| A new screen, app shell, sidebar, panels, spacing, type scale | [layout-and-density.md](references/layout-and-density.md) |
| Modals, sheets, popovers, confirmations, destructive actions | [containers-and-dialogs.md](references/containers-and-dialogs.md) |
| What to show or cut, header actions, empty states, terms | [content-discipline.md](references/content-discipline.md) |
| Forms, button labels, error messages, focus, hit areas, numbers, truncation, cursor | [craft-details.md](references/craft-details.md) |
| Tokens, themes, dark mode, status and chart colors, contrast | [color-and-theme.md](references/color-and-theme.md) |
| Tables, charts, KPIs, filters, saved views, bulk actions | [dashboards-and-data.md](references/dashboards-and-data.md) |
| Onboarding, multi-step forms, drafts, errors, permissions | [flows-and-states.md](references/flows-and-states.md) |
| Reviewing or auditing a UI, or finishing any UI task | [review-checklist.md](references/review-checklist.md) |

## Visual reference

`assets/visual-reference.html` is a self-contained page with a live good and
bad demo for each rule from PH-1 to QA-3. The anchor is the rule ID, for
example `assets/visual-reference.html#MO-4`. It is about 240KB, so do not read
it into context. Open it in a browser, or give the user the path with an
anchor when they want to see a rule in action.

## Output

For design or implementation work, report:

1. The screen job and hierarchy.
2. The rules that shaped the main decisions, by ID, and any default you
   changed with the reason.
3. The states and keyboard paths covered.
4. Files changed, and the screenshots or checks you ran.

For a review, use the procedure and findings format in `review-checklist.md`.
