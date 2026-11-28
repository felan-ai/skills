# Containers and dialogs

Read this when a task needs to open something over or beside the current view: a picker, a form, a confirmation, a panel or a modal.

## Defaults

| Setting | Default | Notes |
|---|---|---|
| Confirm dialog width | 400px | One or two lines of body text. |
| Form dialog width | 480px | Short forms. Put a long form on a page. |
| Rich dialog width | 640px | Never wider than 800px. If it still scrolls at 800px, use a page. |
| Dialog max height | 85vh | Header and footer stay fixed. Only the body scrolls. |
| Undo toast duration | 6s | Pauses on hover, on focus and while the tab is hidden. Other toasts last 4s. |
| Title length | 2 lines at most | Name the task and the object. |
| Button label | A verb and its object, 3 words at most | The verb matches the title. |
| Initial focus | First input, else the primary button | Focus Cancel when the action is destructive. |
| Close controls | One X in the header, plus Escape | Cancel in the footer only for transactional dialogs. |

## Rules

### DL-1 Choose the lightest container that fits the task

Go down the first five rows in order and stop at the first container that works. Can the change happen in place? Is it a few values next to a trigger? Does the user need the page behind it? Is it short, and must it block? Otherwise use a page.

| Need | Use | Constraint |
|---|---|---|
| Change one value: rename, status, assignee | Inline edit or a picker in place | Toggles save at once. Text needs an explicit commit. |
| Pick from options, or set 1 to 3 related values next to the trigger | Popover | One at a time, never cascaded, sized to content, autosaves. Never for warnings. |
| Work that needs the page behind it, or repeated input while watching results | Side panel (non-modal) | Use it when the user must consult something outside the panel. |
| Short decision that must block: confirm a destructive action, required input | Modal dialog | Open it only from a user action. One task, one primary button. |
| Long or multi-section form, wizard, table | Full page | No tabs, accordions or steps inside a modal. |
| Result already visible in the UI | Nothing extra | A success toast for a self-evident result adds noise. |
| Transient, reversible outcome such as "Archived" or "Copied" | Toast with Undo | Never the only place an error appears. |

- Do: Open the assignee picker as a popover anchored to the field.
- Don't: Open a modal to change one value or to announce something.
- Why: Each step up the list hides more of the page and costs more clicks, so a modal is for tasks that must block.

### DL-3 Prefer Undo to confirmation for reversible actions

Match the safeguard to how bad the mistake is. If the user can reverse the action, do it at once and offer Undo.

| Severity | Pattern | Example |
|---|---|---|
| Reversible | Act now. Toast with Undo, and bind ⌘Z. | Archive issue, change status, remove label. |
| Irreversible, contained | Confirm dialog that names the object and count. Danger-styled primary. Cancel focused. | Delete 3 comments. |
| Irreversible, severe | The user types the resource name to enable Delete. | Delete project, repository, workspace. |
| Losing typed input | Ask, or save a draft. Never discard silently. | Escape on a half-written issue. |

- Do: Archive on click and show "Issue archived. Undo" for 6 seconds.
- Don't: Ask "Are you sure?" for every archive, or require typing a name for a routine delete.
- Why: Confirmations on everyday actions teach people to click through without reading, so they stop protecting anyone (NN/g).

### DL-2 Dialog title names the task, buttons repeat its verb

Write the title as a short question or verb phrase that names the object, such as "Delete project Webhooks v2?". The body states only the consequence the title cannot. Place buttons on the right, Cancel first and the primary last, and label the primary with the title's verb. For a one-line message, put the message in the title and drop the body.

- Do: Use "Cancel" and "Delete project", with one X in the header.
- Don't: Use "Warning", "Are you sure?", OK or Yes/No. Don't show an X plus a "Close" button, or Cancel, Done and Back together.
- Why: The title is also the dialog's accessible name, and a specific verb tells the user what the click does without reading the body.

### DL-4 Never lose what the user typed

Close on Escape or a backdrop click only if nothing would be lost. If the form has input, offer to save a draft where the object can exist as a draft, otherwise ask "Discard changes?" with Keep editing and Discard. Close passive, read-only dialogs on a backdrop click.

- Do: Show the prompt inside the same dialog, by swapping the footer buttons to Save draft, Discard and Keep editing.
- Don't: Close and discard on a stray backdrop click.
- Why: Linear offers a draft on Escape and syncs drafts across devices, because a lost form costs more than one extra click.

```tsx
<Dialog.Content
  onEscapeKeyDown={(e) => { if (dirty) { e.preventDefault(); setAsking(true); } }}
  onInteractOutside={(e) => { if (dirty) { e.preventDefault(); setAsking(true); } }}
/>
```

### DL-5 Trap focus, set initial focus, return focus on close

Use the library's modal primitive or the native `<dialog>` opened with `showModal()`, because hand-written traps miss cases. On open, move focus inside. Tab and Shift+Tab cycle within the dialog. On close, return focus to the trigger.

- Do: Focus the first input. With no inputs, focus the primary button. In a destructive confirm, focus Cancel. If the trigger no longer exists, move focus to the nearest remaining item, not to `<body>`.
- Don't: Autofocus the destructive button, or let Tab reach the page behind the backdrop.
- Why: Keyboard and screen reader users lose their place if focus stays behind the dialog or lands on `<body>` after it closes (WAI-ARIA dialog pattern).

### DL-6 Size the dialog to its content and scroll only the body

Pick the narrowest size from the Defaults table that fits. Keep the header and footer fixed, scroll the body, and fade its bottom edge when there is more. If the body scrolls a lot, go up one size. If the largest size still scrolls, use a page.

- Do: Use 400px for a two-line confirm and 480px for a short form.
- Don't: Put a two-line message in an 800px dialog, scroll the whole dialog so the footer leaves the screen, or scroll sideways.
- Why: A wide box makes long single lines, and a footer that scrolls away hides the primary button.

```css
.dialog { display: flex; flex-direction: column; max-height: 85vh; }
.dialog-body { overflow-y: auto; overscroll-behavior: contain; }
```

### DL-7 Never stack modals

Close the first dialog before opening another, or move the task to a page. Open a dialog only from a user action, never on page load or from a timer.

- Do: Put confirmations inside the dialog that needs them, as in DL-4, and move multi-step work to a page.
- Don't: Open a dialog from a dialog, or open one with a menu still expanded.
- Why: Two backdrops and two button rows leave the user unsure which Escape closes and where focus will land (Apple, Carbon and Atlassian all advise against it).

### DL-8 Keep the dialog open on error and report it in place

Validate inline, keep the user's input, and focus the first error. While saving, keep the primary button's label and width and add a spinner ("Saving…"). Enter submits a single-field dialog, and ⌘ or Ctrl+Enter submits from a textarea.

- Do: Show the error next to the field and leave the dialog open.
- Don't: Close the dialog and then report the error in a toast, or disable the primary button until the form is valid.
- Why: A closed dialog throws away the context the user needs to fix the problem.

## Check before shipping

- [ ] Every dialog has a reason it cannot be inline, a popover, a side panel or a page.
- [ ] No dialog contains tabs, accordions, steps or a table.
- [ ] Each title names the task and the object, and the primary button repeats the verb.
- [ ] Buttons sit on the right with Cancel first, and there is one close X.
- [ ] Archiving or removing a reversible item shows an Undo toast and asks nothing first.
- [ ] A severe delete requires typing the resource name.
- [ ] Type in a dialog, press Escape and click the backdrop. Both keep the input or offer a draft.
- [ ] Tab never leaves the dialog, and focus returns to the trigger on close.
- [ ] A 2-line confirm is 400px wide, and a tall form scrolls its body with the footer in view.
- [ ] No dialog opens another dialog, on load, or from a timer.
- [ ] Submitting an invalid form keeps the dialog open and focuses the first error.
