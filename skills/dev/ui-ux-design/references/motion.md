# Motion

Read this when you add, tune or review any animation or transition, such as popovers, dialogs, drawers, toasts, hover states and list changes.

## Defaults

| Element | Enter | Exit | Curve |
|---|---|---|---|
| Command menu, list highlight, shortcut-opened panel | 0ms | 0ms | none |
| Button press, toggle, checkbox | 100ms | 100ms | `--ease-out` |
| Hover background or color | 120ms | 120ms | `ease` |
| Tooltip, after its open delay | 150ms | 110ms | `--ease-out-strong` |
| Dropdown, popover, select | 150ms | 110ms | `--ease-out-strong` |
| Dialog and its scrim | 200ms | 150ms | `--ease-out` |
| Sheet, drawer, toast | 250ms | 200ms | `--ease-out` in, `--ease-exit` when it leaves the viewport |
| Move to a new position | 250ms | n/a | `--ease-in-out` |
| Spinner, progress bar | loop | n/a | `linear` |

| Setting | Default | Notes |
|---|---|---|
| Duration ceiling | 250ms | A full-height sheet may use 300ms. |
| Exit versus enter | About 25% shorter | |
| Stagger | 30ms per item, first 5 items only | The rest appear together. |
| Starting scale | 0.97 menus and tooltips, 0.95 dialogs | Never 0. |
| Press scale | 0.97 on `:active` | |
| Reduced motion | Keep opacity fades, remove scale, translate, parallax and scroll-linked motion | The tokens below zero out movement. |

The block defines each curve as a `cubic-bezier` value. Two come from IBM Carbon (`--ease-out`, `--ease-exit`) and two from Material 3. A tooltip that opens while another is open skips its delay and animation.

```css
:root {
  --motion-press: 100ms;
  --motion-hover: 120ms;
  --motion-fast: 150ms;
  --motion-fast-exit: 110ms;
  --motion-medium: 200ms;
  --motion-medium-exit: 150ms;
  --motion-slow: 250ms;
  --motion-slow-exit: 200ms;

  --ease-out: cubic-bezier(0, 0, 0.38, 0.9);
  --ease-out-strong: cubic-bezier(0, 0, 0, 1);
  --ease-in-out: cubic-bezier(0.2, 0, 0, 1);
  --ease-exit: cubic-bezier(0.2, 0, 1, 0.9);

  --motion-scale-popover: 0.97;
  --motion-scale-dialog: 0.95;
  --motion-press-scale: 0.97;
  --motion-edge: 1;
}

@media (prefers-reduced-motion: reduce) {
  :root {
    --motion-scale-popover: 1;
    --motion-scale-dialog: 1;
    --motion-press-scale: 1;
    --motion-edge: 0;
  }
}
```

Edge entries use `translateY(calc(100% * var(--motion-edge)))`.

## Rules

### MO-1 Animate only changes that carry meaning

Name the job of each animation: confirm input, show where something went, keep spatial context, or show that surrounding content responded. If removing it loses no information, make it instant.

- Do: On a refresh, highlight only the row that changed. Keep functional data views, such as chart hover readouts, static.
- Don't: Animate every row, badge and counter on refresh. Autoplay motion, which needs pause, stop or hide controls once it runs over 5s (WCAG 2.2.2). Use motion as the only signal for important information.
- Why: Linear's team said that if you animate everything, "the UI becomes like a Christmas tree".

### MO-2 Use motion to show where something went

When an object moves to another place, such as an issue changing status, animate the move so the user sees the destination. Let the neighbors close the gap.

- Do: Use a FLIP transform at 250ms with `--ease-in-out`. Under reduced motion, fade a highlight onto the destination instead.
- Don't: Animate `top`, `left`, `width` or `height`, or let the card vanish and reappear elsewhere.
- Why: Without the move, the user searches for the object they just changed.

### MO-3 Keyboard-initiated and high-frequency actions are instant

An action people repeat tens or hundreds of times a day gets no animation. Examples are the command menu, the highlight moving through a list, and a panel opened with a shortcut.

- Do: Open on the same frame and snap the highlight.
- Don't: Add a 400ms bouncy scale to a Cmd+K palette, or a sliding highlight on arrow keys.
- Why: Kowalski points to Raycast, whose command menu has no open animation. A fade under 100ms is acceptable only when a keyboard action opens a large, unfamiliar surface (a judgement call).

### MO-4 Popovers grow out of their trigger, never from zero

A menu that opens down and right scales from its top-left corner. A menu that opens up and left scales from its bottom-right corner. Start at the default scale with opacity 0.

- Do: Read the origin from the library: `--radix-<component>-content-transform-origin` in Radix, `--transform-origin` in Base UI. The snippet uses Base UI's data attributes.
- Don't: Start from `scale(0)` or the center.
- Why: Kowalski says the default center origin "is wrong in most cases" and disconnects the popover from its trigger.

```css
.popover {
  transform-origin: var(--radix-popover-content-transform-origin, var(--transform-origin, top));
  transition: opacity var(--motion-fast) var(--ease-out-strong),
              transform var(--motion-fast) var(--ease-out-strong);
}
.popover[data-starting-style],
.popover[data-ending-style] {
  opacity: 0;
  transform: scale(var(--motion-scale-popover));
}
.popover[data-ending-style] { transition-duration: var(--motion-fast-exit); }
```

### MO-5 Short durations, ease-out for entrances, shorter exits

Take durations from the defaults table. Entering and responding elements use ease-out. Elements already on screen that move or resize use `--ease-in-out`.

- Do: Use the accelerating `--ease-exit` only for elements that leave the viewport. Popovers and dialogs that fade out in place keep ease-out and a shorter duration. Use `linear` only for constant-rate motion.
- Don't: Use ease-in for an entrance, linear for movement, 400ms or more on a small element, or the weak built-in `ease-out` keyword.
- Why: NN/g says animations "start to feel like a real drag" at 500ms, and ease-in entrances feel slower than ease-out at the same duration.

### MO-6 Use transitions, not keyframes, so motion can be interrupted

State-driven UI uses CSS transitions, which retarget from the current position. Keyframes restart from fixed values, so a second toast makes the first one jump.

- Do: Let rapid open and close, or five quick toasts, retarget smoothly. Reverse any animation when the user acts again. Use keyframes only where a library requires them, such as Radix, which keeps a popover mounted while a CSS animation plays.
- Don't: Make the user wait for an animation to finish before they can act.
- Why: Base UI says "a transition can be smoothly cancelled midway." Toast timing and stacking are in `speed-and-feedback.md`.

### MO-7 Pressed buttons respond on the same frame

Add `transform: scale(var(--motion-press-scale))` on `:active`, using `--motion-press` and `--ease-out`.

- Do: Show the press before any network result arrives.
- Don't: Ship a button with no pressed state.
- Why: The press is the only feedback during the first 100ms.

### MO-8 Reduced motion keeps the fade and drops the movement

Under `prefers-reduced-motion: reduce`, remove scale, translate, parallax and scroll-linked motion, the vestibular triggers. Keep opacity fades at the same durations so state changes stay noticeable.

- Do: Drive movement from the tokens so one media query covers it. Stop looping decoration such as skeleton shimmer.
- Don't: Use a global "set every duration to 1ms" override as the design. It removes all feedback, so treat it as a fallback.
- Why: MDN frames the goal as avoiding vestibular triggers, not removing feedback.

### MO-9 Animate only transform and opacity

List the transitioned properties explicitly. Use CSS first, then the Web Animations API, then JS libraries.

- Do: Expand and collapse with `grid-template-rows` from `0fr` to `1fr` plus a fade, or skip animation for frequent toggles such as sidebar groups.
- Don't: Write `transition: all`, animate `width`, `height`, `top` or `left`, or put `will-change` on many elements or large subtrees.
- Why: Layout properties reflow the page. MDN calls `will-change` a last resort for existing problems.

```css
.collapse { display: grid; grid-template-rows: 0fr; opacity: 0;
  transition: grid-template-rows var(--motion-medium) var(--ease-in-out),
              opacity var(--motion-medium) var(--ease-out); }
.collapse[data-open] { grid-template-rows: 1fr; opacity: 1; }
.collapse > * { min-height: 0; overflow: hidden; }
```

### MO-10 Keep stagger, springs and first-render motion minimal

These limits are judgement calls, since no source states them. Stagger at most the first 5 rows at 30ms. Use springs only for drag and gesture-following motion, critically damped.

- Do: Show a view that people open many times a day with no entrance animation.
- Don't: Add bouncy overshoot to menus, dialogs or data, or stagger 20 rows at 80ms.
- Why: A 20-row stagger takes 1.6s, longer than most requests.

### MO-11 Name the states and transitions before choosing the effect

For components with real state, such as drawers, drag and reorder, or multi-state buttons, list the states the component can enter before you pick an effect. Candidates are resting, hover, focus-visible, pressed, selected, indeterminate, disabled, closed, opening, open, closing, dragging, valid drop, invalid drop, loading, success and failure.

- Do: For each transition, write the trigger, job, reversal and reduced-motion form. Note what changes in content, geometry, actions and focus. Return focus to the trigger when a transient surface closes. Give drag and swipe actions a keyboard alternative.
- Don't: Leave opening and closing undefined, so a second click mid-animation breaks the UI.
- Why: Undefined transitions glitch when interrupted.

## Check before shipping

- [ ] Each animation has a named job, and removing it would lose information.
- [ ] The command menu, list highlight and shortcut panels respond on the same frame.
- [ ] Popovers scale from the trigger corner and start at 0.97, not from the center or 0.
- [ ] No duration exceeds 250ms (300ms for a full-height sheet), and exits are shorter.
- [ ] Rapid open and close of a popover, or rapid toasts, cause no jumps.
- [ ] Every button shows a pressed state.
- [ ] With reduced motion on, nothing scales or slides, and fades remain.
- [ ] No `transition: all` and no animated `width` or `height` in the code.
- [ ] You replayed the motion at 5x slow, then at normal speed.
