# Review checklist

Read this when you audit or review a UI, or when you finish building one and need to sign off.

## Defaults

| Setting | Default | Notes |
|---|---|---|
| Ship bar | Level 3 overall | Overall level is the lowest category score. |
| Widths checked | 375px and 1440px | Phone and laptop. |
| Themes | Light and dark | Run every check in both. |
| Unresolved findings | None parked | Fix now, or report as "won't fix" with a reason. |

## Rules

### QA-3 Review every UI change against a short checklist

Write down the intent before you build, and check the result against the list below.

- Do: Before building, write the tool type, user, task and primary action, and pick the lightest container. After building, check speed, the keyboard path, motion, all states, both themes and both widths.
- Don't: Review only the happy path in one theme at one width.
- Why: Most of these details are invisible in a screenshot, and users notice them within minutes.

### QA-1 Use the product, fix papercuts in the same change, never keep a bug backlog

Run the UI before you judge it, on realistic data. Fix each papercut in code you touch, and report the ones you cannot fix.

- Do: Click through the real flow and record what you saw.
- Don't: Review from a screenshot or diff alone, or leave "polish later" comments.
- Why: Linear fixes high-priority bugs within 48 hours and the rest within 7 days, or marks them "won't fix".

### QA-2 For a new surface, build several directions in working code

For a surface with no existing pattern, build two or three real options and pick by using them.

- Do: Use working code with real data.
- Don't: Choose from static mockups, or do this for a small change to an existing pattern.
- Why: Linear built five directions of its code review, and the best idea came after using the earlier versions.

## Review procedure

1. Write the screen job: user, task, primary action and tool type. If it is unclear, ask one question first.
2. Run the UI with short, average and very long content.
3. Walk the keyboard path: Tab, arrows, Enter, Escape and focus return.
4. Walk the states: empty, loading, error, long content, permission, disabled.
5. Switch themes, resize to both widths, zoom to 200% so nothing clips, and turn on reduced motion.
6. View it zoomed out for scan order, then close up for alignment.
7. Score the seven categories, run the checklist, and log each miss with a rule ID. Open a topic reference only when you need the detail behind a finding.
8. Fix or report each finding, in the findings format.

## Four-level rubric

Score each category from 1 to 4. Polish never offsets an accessibility or state gap.

| Level | Name | Meaning |
|---|---|---|
| 1 | Basic | Works, but generic, inconsistent or incomplete. |
| 2 | Intentional | Clear direction, with visible gaps or shallow states. |
| 3 | Cohesive | Systematic, task-oriented, complete across common states. |
| 4 | Crafted | Content-specific, accessible, resilient, refined in edge states. |

| Category | Level 3 means | Cite |
|---|---|---|
| Hierarchy | Scan order is immediate, one primary action. | PH-1, CT-1, CT-3, CO-3 |
| Layout and spacing | Spacing groups before borders do. | LY-1 to LY-5 |
| Typography | Fixed text roles, long text handled. | CR-3, CR-8, CR-9 |
| Components | Same behavior, same treatment, no hover-only controls. | MN, TT, KB, CR-2 |
| States | Empty, loading, error, long, permission, disabled exist. | SP, DL-4, CR-5 |
| Accessibility | Keyboard, focus, contrast, non-color cues, target size work. | CR-1, CR-2, CR-7, CO-6, CO-9, MO-8 |
| Detail | Alignment, icon weight and motion are deliberate. | MO, CR-4 |

## Findings format

A blocker stops the task, loses data, locks out keyboard or screen reader users, or fails contrast on primary text. An important finding is one users hit within minutes, such as a missing state. Polish shows only with close use.

```markdown
### UI review: <screen or change>
- Screen job: <user, task, primary action>
- Level: current <1-4>, target <1-4>
- Scores: hierarchy N, layout N, typography N, components N, states N, accessibility N, detail N

#### Findings
1. [blocker|important|polish] <file:line, or screen, component and state>. Rule: <ID>.
   Problem: <what happens, as observed in use>.
   Fix: <the concrete change>.

#### Verified
- <states, widths, themes, input paths, commands run>

#### Not checked
- <anything skipped, and why>
```

Order findings by severity, then by how often users meet them. Merge repeats into one finding. Write "Rule: none" if no rule applies. If you also fix, list the files changed.

## Check before shipping

### Intent and speed

- [ ] PH-1 Tool type, user, task and primary action are written down.
- [ ] PH-2 One default is built in, with no setting for disagreements.
- [ ] PH-3 No known papercut is left in code you touched.
- [ ] PH-4, SP-1 Local actions respond in one frame and roll back with Retry.
- [ ] SP-2 Loaders wait 200ms and stay at least 400ms.
- [ ] SP-3 A busy button keeps its width and label.
- [ ] SP-6 Toasts carry only brief outcomes that need no decision.

### Motion

- [ ] MO-1 Every animation passes "what is lost without it?".
- [ ] MO-2 A moved object animates to its destination.
- [ ] MO-3 Keyboard-initiated and frequent actions are instant.
- [ ] MO-4 Popovers grow from the trigger, never from scale 0.
- [ ] MO-5 Durations stay under 250ms, exits shorter.
- [ ] MO-6, MO-7 Interrupted transitions do not jump, pressed buttons respond on the same frame.
- [ ] MO-8 Reduced motion removes movement and keeps fades.

### Tooltips, menus and shortcuts

- [ ] TT-1 Icon-only controls have a tooltip with name and shortcut.
- [ ] TT-2, TT-3 The first tooltip waits, neighbors open instantly, the delay tier fits the need.
- [ ] TT-4 Nothing essential lives only in a tooltip.
- [ ] MN-1 Menus follow frequency, with the destructive item last.
- [ ] MN-2 Submenus have a safe triangle and one level.
- [ ] MN-3 Pickers filter on open and never move a toggled item.
- [ ] MN-4, MN-5 Context-menu actions have a visible route, and menus follow the WAI-ARIA keys.
- [ ] KB-1 One command menu holds every command and its shortcut.
- [ ] KB-2 Single-key shortcuts never fire while typing.
- [ ] KB-3 Shortcuts show in tooltips, menus, command menu and help sheet.

### Layout, containers and content

- [ ] LY-1 Content in the main column, properties in a side panel.
- [ ] LY-2 An optional field that is not set is hidden.
- [ ] LY-3 Each input is sized for the content you want.
- [ ] LY-4 Spacing groups first, then a divider, a card last.
- [ ] LY-5 Resizable panes show a cue, clamp and remember width.
- [ ] LY-10 One scroll region per pane, view state in the URL.
- [ ] DL-1 The lightest container that fits is used.
- [ ] DL-2 The dialog title names the task, the button repeats its verb.
- [ ] DL-3 Reversible actions offer Undo, not confirmation.
- [ ] DL-4 Dismissing never loses typed input.
- [ ] DL-5 Dialog focus is trapped and returns to the trigger.
- [ ] CT-1 Navigation is dimmer than content, with no colored chips.
- [ ] CT-2 No copy restates the title, a label or a visible result.
- [ ] CT-3 One primary action per view, the rest in overflow.

### Craft and color

- [ ] CR-1 Targets are at least 24px, with no dead zones.
- [ ] CR-2 Focus rings show for the keyboard and differ from selection.
- [ ] CR-3, CR-9 Changing numbers use tabular figures, and headings wrap balanced.
- [ ] CR-4 Labels are specific verbs, errors give cause and fix.
- [ ] CR-5 Typing and paste work, validation runs on blur or submit.
- [ ] CR-6 App controls keep the default cursor, links get the hand.
- [ ] CR-7 A list is one Tab stop, with nothing preselected.
- [ ] CR-8 Truncated text keeps its full value reachable.
- [ ] CR-10 Submit is enabled until the request runs, then sends once.
- [ ] CR-11 Inputs declare their type, whitespace is trimmed.
- [ ] CO-1, CO-2 The theme derives from three inputs in OKLCH.
- [ ] CO-3 Neutrals carry the interface, accent marks action, focus, selection.
- [ ] CO-4 Tokens are named by role, with no hard-coded colors.
- [ ] CO-5, CO-6 Every control role has all its states, and status has an icon or label.
- [ ] CO-7 Dark mode is tuned, not inverted.
- [ ] CO-8 Charts are readable without color.
- [ ] CO-9 Contrast is measured on the real background in each state.

### Data and flows

- [ ] DA-1, DA-12 Each table, chart and KPI answers a named question and shows unit, timeframe and comparison.
- [ ] DA-3, DA-4 Columns are chosen by task, numbers right-aligned with one format per column.
- [ ] DA-5, DA-6 Applied filters are visible chips, sort covers the whole set, and both survive Back and reload.
- [ ] DA-7 Bulk actions state their scope and report partial failure.
- [ ] DA-9, DA-10 No data, no results, no access, failed, loading and stale states look different.
- [ ] FL-1, FL-3 The flow has a success condition and ends on a result with a next step.
- [ ] FL-2 Every reachable state of each screen has an action or an exit.
- [ ] FL-4, FL-6 Errors, expiry and dismissal never lose typed input.
- [ ] FL-8, FL-9 Missing permissions, offline and interruptions say what happened and keep the work.
