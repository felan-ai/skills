# Craft details

Read this when you build or review forms, icon buttons, lists with keyboard focus, numeric columns, truncated text, or the focus and cursor styles of controls.

## Defaults

| Setting | Default | Notes |
|---|---|---|
| Minimum hit area | 24px by 24px | WCAG 2.5.8. The clickable area, not the icon. |
| Touch hit area | 44px by 44px | Apply on `pointer: coarse`. |
| Icon button | 28px box, 16px icon | Neighbors touch, so there are no gaps. |
| Focus ring | 2px outline, 2px offset | `:focus-visible` only. At least 3:1 against its surroundings. |
| Mobile input font size | 16px | Smaller sizes make iOS Safari zoom on focus. |
| Validation timing | On blur and on submit | Never on the first keystroke. |
| Multi-line input | Enter adds a line, ⌘Enter posts | Ctrl+Enter off macOS. |
| Cursor | `default` on app controls | `pointer` only on links that navigate. |

## Rules

### CR-5 Forms never fight the user

Accept every keystroke and every paste. Validate when the user leaves a field or submits. In a multi-line input, Enter adds a line and ⌘Enter posts.

- Do: Show "⌘↵ to post" beside the button. Keep the typed value after an error, and focus the first invalid field after a submit attempt.
- Don't: Post on Enter in a textarea, show "invalid email" after the first keystroke, drop letters silently in a number field, or block paste on confirm fields, one-time codes and passwords.
- Why: NN/g calls premature errors "a hostile pattern", and a posted half-thought cannot be taken back.

```tsx
function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
  if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
  if (e.metaKey || e.ctrlKey) {
    e.preventDefault();
    submit();
  }
}
```

### CR-10 Submit stays enabled until the request runs

Leave submit enabled while the user fills the form, and reveal what is missing if they click early. Disable it only while the request is in flight, and send an idempotency key. For the busy button's label and width, read `speed-and-feedback.md`.

- Do: Create one idempotency key per attempt, reuse it on retry, and ignore a second submit while `pending` is true.
- Don't: Grey out submit until the form is valid, or rely on disabling alone to stop duplicates.
- Why: A disabled button gives no way to learn what is wrong, and a retry or a second tab still sends the request twice.

### CR-2 Focus and selection look different, and focus rings are for the keyboard

Focus is a ring that appears for keyboard input only. Selection is a filled background, plus a checkbox in multi-select. A multi-select list never shows two things that look focused.

- Do: Style the ring with `:focus-visible`, use `:focus-within` on grouped controls, and set `scroll-margin-top` so a sticky header never covers the focused element.
- Don't: Write `outline: none` without a replacement, show a ring on every mouse click, or use one blue highlight for both focus and selection.
- Why: The ring says where the keyboard is, and the fill says what is chosen. WAI-ARIA keeps the two apart.

```css
:focus-visible {
  outline: 2px solid var(--color-focus-ring);
  outline-offset: 2px;
}
[aria-selected="true"],
[data-selected] {
  background: var(--color-selected-bg);
}
```

### CR-7 Lists are one Tab stop with roving tabindex

A list, toolbar or menu takes one Tab stop. Arrow keys move focus inside it, Home and End jump to the ends, and Tab leaves it. Nothing is preselected when the list opens.

- Do: Give the active item `tabindex="0"` and the rest `-1`, or use `aria-activedescendant` when focus stays in an input, as in a command menu. Use the Radix, Base UI or cmdk implementation instead of writing your own. Choose once whether arrows wrap at the ends and keep that for every list of the same type.
- Don't: Make every row a Tab stop, so a 200-row list takes 200 Tabs. Never use `tabindex` above 0.
- Why: A preselected row lets a stray Enter or X act on an item the user did not pick. Linear opens lists with nothing selected.

### CR-1 Hit areas are at least 24px and leave no dead zones

Every target is at least 24px by 24px, and adjacent buttons and list rows touch. Put a 16px icon in a 28px button. If the visual must stay smaller, expand the hit area with a pseudo-element. On touch, use 44px.

- Do: Make the whole row clickable, and let a checkbox and its label share one target.
- Don't: Ship a 14px icon with a 14px hit area, or leave 4px gaps between menu rows.
- Why: WCAG 2.5.8 sets 24px as the minimum, and Vercel's guidelines set 44px on mobile.

```css
.hit-area { position: relative; }
.hit-area::before {
  content: "";
  position: absolute;
  top: 50%;
  left: 50%;
  width: max(100%, 24px);
  height: max(100%, 24px);
  transform: translate(-50%, -50%);
}
@media (pointer: coarse) {
  .hit-area::before { width: max(100%, 44px); height: max(100%, 44px); }
}
```

### CR-8 Truncated text keeps its full value reachable

Truncate with an ellipsis and show the full value on hover and on keyboard focus. Test short, average and very long content.

- Do: Add `min-width: 0` to flex children that truncate, and show the tooltip only when `scrollWidth` exceeds `clientWidth`.
- Don't: Clip text with no way to read it, let a long name push the layout wider, or put a tooltip on text that is fully visible.
- Why: User-generated content has no length limit, and a tooltip that repeats a visible label is noise.

### CR-4 Labels are specific verbs, errors say what happened and how to fix it

A button names its outcome and repeats the dialog title's verb. An error gives the cause and the fix, next to the field.

- Do: Write "Save API key", not "Continue". Write "Rename…" with the real ellipsis character only when more input follows, and "Delete" when it acts at once. Write "Your API key has expired. Generate a new one in Settings." Write "8 deployments" and "10 MB".
- Don't: Write "OK", "Submit", "An error occurred", "Create Project", or invented terms such as "Workstreams".
- Why: Plain terms in sentence case scan faster. Use a generic error only when the cause is unknown, and then add Retry and an error ID.

For the dialog title and confirm button pair, read `containers-and-dialogs.md`.

### CR-3 Numbers that change use tabular figures

Counters, timers, prices and table columns use `font-variant-numeric: tabular-nums` (`tabular-nums` in Tailwind), so every digit has the same width.

- Do: Right-align numeric columns and use the same decimals within a column.
- Don't: Let a ticking timer wobble, or mix $5 and $5.00 in one table.
- Why: Proportional digits change the text width on every update.

### CR-11 Inputs declare their type and trim stray whitespace

Set `type`, `inputmode`, `autocomplete` and a meaningful `name` on every input, and give every control a label that focuses it on click.

- Do: Use a placeholder only as an example value, turn off `spellcheck` for codes and emails, and trim trailing whitespace before validating.
- Don't: Use `type="text"` for email, or `name="password"` on a search box, which triggers password managers.
- Why: The browser already handles autofill, mobile keyboards and paste, and a trailing space should not make `a@b.com ` invalid.

### CR-9 Short headings wrap balanced

Set `text-wrap: balance` on headings and card titles. Browsers apply it only to blocks of a few lines.

- Do: Check that no title ends with a one-word last line.
- Don't: Apply it to long paragraphs, where browsers ignore it.
- Why: One line of CSS removes widows.

### CR-6 App controls keep the default cursor, links get the hand

Use `cursor: default` on buttons, rows, tabs and menu items. Use `cursor: pointer` only on links that navigate. If the host app already uses `pointer` on buttons, stay consistent with the host.

- Do: Show interactivity with a hover background and contrast.
- Don't: Flip the cursor to a hand across a dense list where nearly everything is clickable.
- Why: Tailwind v4 changed buttons to `cursor: default`, and Linear offers the pointer as an opt-in preference.

## Check before shipping

- [ ] Every icon button has a hit area of at least 24px, and moving across a toolbar or menu never lands in a gap.
- [ ] On a touch device, targets are at least 44px.
- [ ] Clicking a button with the mouse shows no focus ring, and tabbing to it does.
- [ ] Focus and selection look different, and a list takes one Tab stop with nothing preselected.
- [ ] Timers, counters, prices and table columns keep their width as digits change.
- [ ] A 200-character name truncates with an ellipsis, and the full value appears on hover and focus.
- [ ] Titles have no one-word last line.
- [ ] Typing and paste work in every field, and no error appears on the first keystroke.
- [ ] Submit is enabled before the first attempt, and a double click sends one request.
- [ ] In a textarea, Enter adds a line and ⌘Enter submits, with the hint visible.
- [ ] After an error, typed values remain and focus is on the first invalid field.
- [ ] Buttons name their outcome, and every error says what happened and how to fix it.
- [ ] App buttons, rows and tabs show the default cursor, and only navigation links show the hand.
