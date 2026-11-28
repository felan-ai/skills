# Tooltips

Read this when an icon-only control needs a name, a control needs a shortcut hint, or you are about to put help text in a hover popup.

## Defaults

| Setting | Default | Notes |
|---|---|---|
| Open delay | 600ms | Applies to the first tooltip after the pointer has been away from all tooltips. |
| Open delay, icon-only control with no visible label in a rarely used place | 300ms | The user needs the name right away. |
| Open delay, control that shows a text label and whose tooltip only adds a shortcut | 1000ms | The tooltip stays out of the way. |
| Skip window | 400ms | A trigger entered within 400ms of the previous tooltip closing opens instantly. |
| Close delay | 0ms | |
| Animation | 150ms in, 110ms out, 0ms when skipping | Token details are in `motion.md`. |
| Gap between trigger and tooltip | 6px | |
| Label length | 1 to 2 words | A clamp, not a target. Text never truncates. |

## Rules

### TT-1 Every icon-only control has a tooltip with its name and shortcut

Give every icon-only control a tooltip made of a one or two word label and, when the action has one, the shortcut in a key chip after the label. Start the label with a verb when the control is an action ("Create issue", "Copy link").

- Do: write "Create issue" followed by a `C` chip. If one icon in a group has a tooltip, give all of them one.
- Don't: write a sentence, add a period, or repeat a visible text label. A labeled control with a shortcut gets a tooltip that shows only the key chip. A labeled control with no shortcut gets no tooltip. The one exception is truncated user content, where the tooltip shows the full text.
- Why: people learn shortcuts from the chip without a tutorial, and the Linear team says they notice immediately when another product's icon has no tooltip.

Tooltip text is often hidden from assistive tech, so also set `aria-keyshortcuts` on the trigger and list the shortcut on the `?` sheet (see `command-menu-and-shortcuts.md`).

### TT-2 The first tooltip waits, its neighbors open instantly

Wait 600ms before the first tooltip opens. After one closes, moving to another trigger within 400ms opens that tooltip immediately with no animation.

- Do: set the delay and skip window on the tooltip provider, and drop the fade when the tooltip opens by skipping.
- Don't: make every tooltip wait and fade, and don't open the first tooltip instantly.
- Why: an instant first tooltip flashes while the pointer crosses a toolbar, but a user who has seen one tooltip is exploring and should not wait again. macOS behaves this way. Radix defaults to 700ms and 300ms, Base UI to 600ms and 400ms.

```tsx
<Tooltip.Provider delayDuration={600} skipDelayDuration={400}>
```

```css
.tooltip[data-state="delayed-open"] { animation: tip-in 150ms ease-out; }
.tooltip[data-state="instant-open"],
.tooltip[data-instant] { animation: none; }
```

Radix sets `data-state="instant-open"` when the skip window applies. Base UI sets `data-instant`.

### TT-3 Tune the delay to how much the user needs the label

Pick one of three delays by asking what the tooltip adds. Use 300ms for an icon-only control with no visible label in a rarely used place. Use 600ms for everything else. Use 1000ms when the control already shows a text label and the tooltip only adds a shortcut.

- Do: set the 1000ms tier on daily-use sidebar items and nav rows that show their label.
- Don't: apply 1000ms to icon-only controls, or 300ms to a dense toolbar the user crosses constantly.
- Why: an unfamiliar icon blocks the user until it is named, while a labeled item the user clicks every day only needs its shortcut taught in passing. The Linear team uses different delays this way but gave no numbers, so these three values are this skill's defaults.

In Radix, override per tooltip with `delayDuration` on `Tooltip.Root`.

### TT-4 Never hide essential information in a tooltip

Put requirements, errors, and the reason a control is disabled inline, next to the control. A tooltip only names things and teaches shortcuts.

- Do: show "Add a title to create the issue" as visible text beside a disabled Create button. If you must explain a disabled control in a tooltip, mark it `aria-disabled="true"` instead of `disabled` so it still receives hover and focus.
- Don't: put a tooltip on a native `disabled` button, because it never receives pointer events and the tooltip never shows. Don't attach tooltips to plain text, status pills, or `div` elements. Use inline text or a click-to-open toggletip.
- Why: tooltips don't exist on touch screens, keyboard users may not reach them, and they disappear. Atlassian goes further and says never use tooltips on disabled buttons.

### TT-5 A tooltip holds text only, so use a popover or hover card for anything else

Keep tooltip content to a label and a key chip. If the content needs a link, a button, a paragraph, or anything the user must click, use a popover (opens on click) or a hover card (opens on hover for identity and context).

- Do: make a hover card hoverable. Keep it open while the pointer moves from the trigger onto the card, and close it only after the pointer has left both.
- Don't: put links, buttons, or paragraphs in a tooltip. Don't make a hover card the only path to an action.
- Why: a tooltip never receives focus (WAI-ARIA tooltip pattern), so interactive content inside it is unreachable by keyboard. Linear made @mention hover cards something "you can move your cursor into" for this reason.

### TT-6 Tooltips open on keyboard focus, close on Escape, and stay hoverable

Show the tooltip on `:focus-visible` as well as on pointer hover. Escape closes it without moving focus. Keep it open while the pointer travels from the trigger onto the tooltip.

- Do: attach tooltips only to focusable elements. Use `aria-labelledby` when the tooltip is the control's name (icon-only buttons), and `aria-describedby` when it adds a description. Give the popup `role="tooltip"`.
- Don't: show the tooltip on mouse hover only, close it while the pointer crosses the gap to it, or turn off Radix hoverable content with `disableHoverableContent`.
- Why: WCAG 1.4.13 requires hover and focus content to be dismissible, hoverable, and persistent.

Focus opens the tooltip with no delay, because a keyboard user has no hover intent to filter.

### TT-7 Place the tooltip next to the trigger and keep it on screen

Open the tooltip 6px from the trigger. Place it below a control in a top bar, to the right of a control in a left sidebar, and above everything else. Flip and shift on collision.

- Do: render the tooltip in a portal so `overflow: hidden` ancestors cannot clip it. Add an arrow only on a toolbar of adjacent icon buttons, where it shows which icon the tooltip names.
- Don't: let the tooltip run off the viewport or sit behind another layer. Treat clipped or overflowing tooltip text as a bug.
- Why: placement away from the next trigger keeps the sibling hover path clear, and NN/g recommends arrows when several triggers sit close together.

### TT-8 Don't rely on tooltips on touch devices

Hover does not exist on touch screens, so a touch user never sees the tooltip.

- Do: in touch layouts (`@media (hover: none)`), show a visible text label next to icon-only controls that matter, and set `aria-label` on the rest. Offer extra help through a tap-to-open popover or a long-press menu.
- Don't: open tooltips on tap, or leave a touch layout with icon-only controls that nobody can identify.
- Why: NN/g says not to rely on tooltips on touch devices, because hover does not exist there.

## Check before shipping

- [ ] Every icon-only control shows a tooltip with a one or two word name, and its shortcut chip if it has one.
- [ ] Hovering a toolbar waits 600ms for the first tooltip, then the next sibling opens at once with no fade.
- [ ] Tabbing to a control shows its tooltip, and Escape closes it without moving focus.
- [ ] The pointer can move from the trigger onto the tooltip without it closing.
- [ ] No tooltip contains a link, a button, a sentence, or the reason a control is disabled.
- [ ] No tooltip sits on a native `disabled` button or on non-focusable text.
- [ ] Tooltips stay inside the viewport and are not clipped by scroll containers.
- [ ] On a touch viewport, icon-only controls that matter have a visible label.
