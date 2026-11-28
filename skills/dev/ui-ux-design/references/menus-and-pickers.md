# Menus and pickers

Read this when you build a dropdown, context menu, row action menu, or a picker for status, assignee, label, or project.

## Defaults

| Setting | Default | Notes |
|---|---|---|
| Row height | 28px | Whole row is the hit area. |
| Action menu length | 12 items at most | Move extra actions to the command menu. |
| Picker filter | always present | Focused on open, even with few items. |
| Submenu depth | 1 level | Deeper choices become a picker or a command menu page. |
| Submenu hover open delay | 100ms | Also opens on click, Right Arrow, and Enter. |
| Menu animation | 150ms in, 110ms out, scale from 0.97 | Origin is the trigger. The command menu has none. |
| Arrow key wrap | off | Radix default. |

## Rules

### MN-1 Structure menus by frequency and group, with destructive items last

Put the most used items first, closest to the trigger. Separate logical groups with a divider. Start labels with a verb in sentence case, and end a label with "…" only when another step follows, such as a dialog or a picker. Put the destructive item last, in its own group, in the danger color.

- Do: write "Change status…", "Copy link", "Duplicate", "Move to project…", and "Delete issue…" (a confirm follows).
- Don't: sort an action menu alphabetically, add a divider between every item, write noun-only labels ("Assignee"), or write instructions ("Click here to change the status").
- Why: frequency order puts common actions near the trigger (Fitts's law), and Apple says to list destructive items at the end and mark them as destructive.

### MN-6 Menu rows share one anatomy

Every row has a fixed-width leading column for an icon or check mark, then the label, then a trailing slot for a muted, right-aligned shortcut or a chevron.

- Do: put an icon on every row or on none, and reserve the leading column anyway so checked and unchecked rows align. Show state with a check mark, never a cross. Use `cursor: default`, and the same highlight for hover and keyboard focus. Size the menu to its content between a minimum and maximum width.
- Don't: put buttons or toggles in the trailing slot, show a shortcut that does not work in the current context, or truncate labels. If user content must truncate, show the full text in a tooltip.
- Why: a web app has no menu bar, so rows are where users learn shortcuts. Apple hides shortcuts in context menus, but this skill shows them because teaching shortcuts is the goal.

### MN-3 Pickers filter on open and never move an item the user just toggled

When a picker opens, the filter input has focus, the first row is highlighted, and selected items are grouped at the top. Typing filters at once and Up and Down move the highlight. Enter selects or toggles the highlighted item. Toggling leaves the item where it is. Items regroup the next time the picker opens.

- Do: compute the order once on open and keep it while the picker stays open. Show the check state from live data.
- Don't: re-sort on every toggle, or leave focus on the trigger so the user must click the input first.
- Why: a user who toggles the wrong label would otherwise have to find it again to undo it.

```ts
const [order] = useState(() => sortSelectedFirst(items, selectedIds)); // runs once per open
return order.map((item) => <Row key={item.id} checked={selectedIds.has(item.id)} />);
```

Mount the picker content only while it is open, so the initializer runs on every open. Space types into the filter, so only Enter toggles. A single-select picker closes after Enter. A multi-select picker stays open until Escape, which returns focus to the trigger. Open the same picker from its shortcut (`S` for status), the row menu, and the command menu.

### MN-8 A picker offers to create what the user typed

When the filter text matches no item exactly, add a final row "Create label 'xyz'" for the typed text. Enter creates the item and selects it.

- Do: show the create row only where the user may create items.
- Don't: show an empty list with no way forward, or create the item before the user presses Enter or clicks the row.
- Why: the user finishes the task without leaving the picker.

### MN-4 Every context-menu action is also reachable from something visible

Right-click is an accelerator. Open the same menu from a "⋯" button that appears on row hover and keyboard focus, on every object of that type.

- Do: reuse one menu component for right-click, the "⋯" button, and the Menu key. In a menu scoped to a selection, hide actions that do not apply. In a global menu, dim them so users learn they exist.
- Don't: ship a menu that opens only on right-click, or show the "⋯" only on pointer hover.
- Why: NN/g says actions in contextual menus must also exist elsewhere, and Apple says to support context menus consistently.

If the user right-clicks a row inside the current selection, the menu acts on the whole selection. If the row is outside the selection, move the selection to that row first.

### MN-5 Menus follow the WAI-ARIA keyboard pattern exactly

Use Radix or Base UI menu primitives and keep their keyboard behavior. Do not hand-roll menus.

| Key | Behavior |
|---|---|
| Up, Down | Move the highlight. Opening from the keyboard highlights the first item. Opening with the pointer highlights nothing. |
| Home, End | First and last item. |
| Letter keys | Typeahead to the next item starting with that letter, in menus without a filter input. |
| Enter, Space | Activate. Checkbox and radio items toggle and keep the menu open when multi-select makes sense. |
| Right, Left | Open and close a submenu. |
| Escape | Close one layer and return focus to the element that opened it. |

- Do: use `menuitemcheckbox` and `menuitemradio` for state.
- Don't: wrap at the ends, or write your own key handlers for Radix or Base UI menus.
- Why: users and screen readers expect the APG keyboard behavior.

### MN-2 Submenus get a safe triangle and only one level

Mark a submenu row with a trailing chevron. While a submenu is open, ignore hover on other rows as long as the pointer stays inside the triangle between its last position and the submenu's near edge. Radix and Base UI do this for you. Write it yourself only for a custom menu.

- Do: open on hover after 100ms, and also on click, Right Arrow, and Enter. If the pointer rests inside the triangle for 100ms, switch to the row under it.
- Don't: close or switch the submenu the moment the pointer crosses a neighboring row, force an upside-down L path, or nest a second submenu.
- Why: people reach the bottom of a submenu by moving diagonally. Linear's first menu forced an upside-down L path until they added the triangle, which took about 40 lines.

```ts
type Pt = { x: number; y: number };
const side = (a: Pt, b: Pt, p: Pt) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
function inTriangle(p: Pt, a: Pt, b: Pt, c: Pt) {
  const [d1, d2, d3] = [side(a, b, p), side(b, c, p), side(c, a, p)];
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
}
// a: previous pointer position. b, c: top and bottom corners of the submenu's near edge.
// On pointermove over a parent row, skip the row switch while inTriangle(pointer, a, b, c).
```

### MN-7 Menus grow out of their trigger

Menus and pickers fade in over 150ms, scale from 0.97, and set `transform-origin` to the trigger side. They leave in 110ms. The command menu has no animation. For the tokens and CSS, read `motion.md`.

- Do: use the transform-origin variable your menu library exposes.
- Don't: scale from the center of the menu or slide in from a fixed edge.
- Why: Linear's team made sure menu animation always starts at the trigger, so the menu reads as a result of the click.

## Check before shipping

- [ ] The destructive item is last, in its own group, in the danger color.
- [ ] Icons appear on every row or on none, and shortcuts are right-aligned and muted.
- [ ] Opening a picker focuses the filter. Toggling an item does not move it, and reopening groups selected items at the top.
- [ ] A filter with no exact match offers a create row where creation is allowed.
- [ ] Moving the pointer diagonally to the bottom of a submenu does not close or switch it.
- [ ] Every context menu action is reachable from a visible "⋯" button that also appears on keyboard focus.
- [ ] Menu keys behave as in the table, and Escape returns focus to the control that opened the menu.
