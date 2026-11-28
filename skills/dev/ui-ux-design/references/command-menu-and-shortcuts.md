# Command menu and keyboard shortcuts

Read this when you add a ⌘K command menu, bind a keyboard shortcut, show shortcut hints, or build multi-select and bulk actions.

## Defaults

| Setting | Default | Notes |
|---|---|---|
| Command menu key | ⌘K on macOS, Ctrl+K elsewhere | The same key closes it. |
| Command menu open animation | none | Input is focused on open. |
| Key sequence timeout | 1.5s | The first key of "G then I" is dropped after 1.5s. |
| Bulk action bar | appears at 2 or more selected rows | Floats at the bottom of the view. |
| Initial selection | none | No row is preselected when a list opens. |

## Rules

### KB-1 One command menu contains every command and teaches its shortcuts

⌘K (Ctrl+K elsewhere) opens the command menu from anywhere and closes it again. It opens with no animation and the input focused. Every command in the app is reachable by name, including navigation, settings, and preferences. Results are grouped by kind, with a heading for each group, and each result shows its shortcut right-aligned.

- Do: use the combobox pattern, where the input keeps focus and `aria-activedescendant` points at the highlighted row. Highlight the first result and run it on Enter.
- Don't: split commands between ⌘K and ⌘P, build a menu that only navigates, or show commands that cannot run now (hide "Send" when there is no draft).
- Why: Superhuman's palette rules make it central and complete, so users never guess where a command lives.

If a rich-text editor already uses ⌘K for "insert link", keep that behavior and open the command menu with a second press.

### KB-2 Single-key shortcuts never fire while the user is typing

Ignore single-key shortcuts, such as `C` for create, whenever focus is in an input, a textarea, editable content, or a combobox. Offer a setting that turns single-key shortcuts off.

- Do: let modifier shortcuts (⌘K) work everywhere, including inside inputs. Suppress page-level single keys while a dialog or menu is open.
- Don't: bind single keys without the guard. Linear shipped a bug where the create-issue shortcut fired while the user was adding members.
- Why: WCAG 2.1.4 requires that character-key shortcuts can be turned off, remapped, or limited to a focused component.

```ts
const TEXT_ENTRY =
  "input, textarea, select, [contenteditable]:not([contenteditable='false']), [role='textbox'], [role='combobox']";
window.addEventListener("keydown", (e) => {
  if (e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
  if (!settings.characterShortcuts) return;
  const target = e.target as Element;
  if (target.closest(TEXT_ENTRY)) return;
  if (document.querySelector("[aria-modal='true'], [role='menu']")) return;
  handleKey(e); // Shift stays allowed so that "?" works.
});
```

### KB-3 Shortcuts are discoverable in four places and use sequences for navigation

Show each shortcut in four places: the tooltip, the menu row, the command menu result, and a `?` sheet that lists every shortcut. Use single keys for frequent, safe actions (`C` create, `E` edit). Use two-key sequences for navigation ("G then I" opens the inbox). Use a modifier for global or destructive actions.

- Do: show a small hint after the first key of a sequence, such as "G" with the keys that can follow. Cancel the sequence after 1.5s or on any other key.
- Don't: bind a delete-like action to a single key, or ship a shortcut that is missing from the `?` sheet.
- Why: users learn the key while using the mouse, with no tutorial. Linear treated a shortcut missing from its `?` list as a bug.

### KB-4 The command menu acts on the current selection

Scope the command menu to what the user is working on: the selected rows, or the highlighted row when nothing is selected, or the open object on its own page. Put commands for that scope first and say which scope applies.

- Do: show the scope in the input placeholder or a chip ("Change status for 3 issues").
- Don't: ignore the selection, or treat the open object and the list selection as different things.
- Why: Linear's command menu acts on the open issue, the highlighted issue, or a multi-selection, so the same command works from every context.

### KB-5 Search is fuzzy and matches synonyms

Match on typos, partial words, and aliases, and score each command by its best match across title and aliases. "opn" finds Open, and the alias "new" finds Create issue.

- Do: store aliases as keywords on each command (cmdk accepts a `keywords` array per item). Filter synchronously on each keystroke.
- Don't: require exact or prefix matches, or debounce a local filter.
- Why: users type a word from their own vocabulary and should still find the command.

### KB-6 Nested pages go back with Backspace and Escape

A command that needs more input, such as "Change status…", opens a second page in the same menu. Show the parent as a chip or breadcrumb before the input. Backspace on an empty input goes back one page. Escape goes back one page, and Escape at the root closes the menu.

- Do: keep the input focused and clear it when the page changes.
- Don't: close the menu when a command needs a second step, or open a dialog on top of the menu.
- Why: the user keeps one keyboard flow from command to value. Raycast and Linear behave this way, though neither documents it as a rule.

### KB-7 The empty query and the no-result state are never blank

With an empty query, show recent and suggested commands. When nothing matches, show "No results for 'xyz'" and a fallback action such as "Search issues for 'xyz'" or "Create issue 'xyz'".

- Do: keep the typed query in the input when showing the fallback.
- Don't: show an empty list on open or a dead-end "No results" line.
- Why: a blank list reads as broken. Recent and suggested lists are common practice in Raycast and Linear, not a published rule.

### KB-8 Never take over browser or OS shortcuts

Do not bind ⌘C, ⌘V, ⌘X, ⌘S, ⌘W, ⌘T, ⌘L, ⌘R, ⌘N, ⌘Q, or Ctrl+Tab, and do not call `preventDefault()` on them.

- Do: take over ⌘F only when the app has a better in-app search, and let a second press reach the browser. ⌘Z may undo an app action when focus is outside a text field.
- Don't: reuse a standard key for an unrelated command.
- Why: Apple's standard shortcuts exist so people transfer what they already know.

### KB-9 Define each shortcut once and show platform keys

Keep one registry of shortcuts with an id, keys, label, scope, and aliases. Generate the handler, tooltip chips, menu hints, command menu entries, and `?` sheet from it.

- Do: show ⌘ ⌥ ⇧ on macOS and Ctrl Alt Shift elsewhere, with a non-breaking space between keys. Match letters on `event.key` lowercased. Match digit and Option combinations on `event.code`, because Option changes `event.key` on macOS and layouts differ for digits.
- Don't: hard-code a hint string in each component, or test shortcuts only on a US keyboard.
- Why: one registry keeps the hint and the behavior from drifting apart. Linear shipped fixes for Cmd or Ctrl plus number on non-US keyboards.

### KB-10 Multi-select uses X and a bulk action bar

No row is selected when a list opens. `X` toggles the highlighted row, ⌘A selects all rows in the view, and Escape clears the selection. With no selection, a shortcut acts on the highlighted row. With a selection, it acts on the selection. When 2 or more rows are selected, a bulk action bar floats at the bottom of the view.

- Do: share one selection model between keyboard, command menu, and context menu. Show the count and the common actions in the bar, and pad the list so the bar never covers the last row.
- Don't: preselect the first row, or let each input method keep its own idea of what is selected.
- Why: one selection model means the same command works for one row or many. Linear works this way.

### KB-11 Escape backs out one layer at a time

Escape closes the topmost layer only, in this order: tooltip, submenu, menu, command menu page, command menu, then the selection. Focus returns to where it was before the layer opened.

- Do: stop propagation on the Escape the layer handles.
- Don't: close two layers on one key press, or leave focus on the body.
- Why: WCAG 1.4.13 requires Escape to dismiss hover content, and the same key should undo every other layer the same way.

## Check before shipping

- [ ] ⌘K opens the command menu from any screen, closes it again, and shows no animation.
- [ ] The empty query lists recent items, and "xyz" shows a fallback action.
- [ ] Typing "opn" finds Open, and an alias finds its command.
- [ ] Selecting rows and pressing ⌘K scopes commands to those rows.
- [ ] Typing "c" in any input does not trigger a shortcut.
- [ ] Pressing G shows a hint, and the sequence cancels after 1.5s.
- [ ] `?` opens a list that matches every shortcut in tooltips and menus.
- [ ] ⌘C, ⌘V, ⌘W, ⌘T, ⌘L, and ⌘R behave as the browser does.
- [ ] `X` selects a row, a bulk bar appears at 2 selected, and Escape clears the selection.
- [ ] Escape closes one layer per press and returns focus.
