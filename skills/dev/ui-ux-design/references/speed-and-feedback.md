# Speed and feedback

Read this when you add or review loading states, saving, optimistic updates, spinners, skeletons, progress bars, busy buttons, or toasts.

## Defaults

| Setting | Default | Notes |
|---|---|---|
| Response budget per interaction | Visible change on the next frame, finished within 100ms | NN/g: 100ms feels instant. Applies to toggles, selection, typing and menu actions. |
| Flow-of-thought operations | Under 1s | Opening a view, applying a filter. Anything longer needs a loading state. |
| Input to next paint (INP) | 200ms or less at p75 | web.dev "good" threshold. Over 500ms is poor. |
| Server writes (`POST`, `PATCH`, `DELETE`) | Under 500ms | Keeps optimistic rollback rare. |
| Spinner show delay | 200ms | In-place loads: button, panel, list refresh. |
| Spinner minimum display time | 400ms | Counted from when it becomes visible. |
| View-level load | Show nothing new for 1s, then a skeleton | Keep the previous view on screen meanwhile. The 400ms minimum applies. |
| Progress bar | Wait over 10s, or any upload, import, export or conversion with a known size | Determinate, with an estimate. The work must survive leaving the screen. |
| Toast duration | 4s | Pause on hover, on focus and while the tab is hidden. |
| Toast with Undo | 6s | Same pause rules. |
| Toast with Retry | No auto-dismiss | The user has to decide. |
| Visible toasts | 3 | Older ones collapse into the stack. |

## Rules

### SP-1 Show the result immediately and reconcile in the background

When success is likely, apply the change locally, send it to the server, and roll back with a clear message only if it fails. Define the failure path before you ship the optimistic path: what reverts, what the message says, how Retry works.

- Do: Change the checkbox, status or assignee on the same frame. Offer Undo with Cmd/Ctrl+Z and a toast action. On failure, restore the previous value, say what failed next to the item, and offer Retry. Keep scroll, focus and selection across updates and Back.
- Don't: Roll back silently. Refresh or reflow content under the cursor while the user edits it. Use optimistic UI where failure is common or the result is consequential, such as payments and deploys. Show a pending state there, and for the confirm dialog read `containers-and-dialogs.md`.
- Why: A status change that shows a spinner for 600ms makes users wait for something that almost always succeeds.

### SP-2 Don't flash loaders: delay them, then keep them long enough to read

Wait 200ms before showing a spinner. Once it is visible, keep it for at least 400ms. A spinner that appears for 80ms is worse than none.

- Do: Show nothing for requests under the delay. If the data arrives while the spinner is visible, hold the spinner until the minimum has passed.
- Don't: Put a spinner on every request. Remove a spinner 20ms after it appeared.
- Why: Vercel gives 150 to 300ms and 300 to 500ms as approximate ranges. 200ms and 400ms are the chosen values. NN/g says to show no indicator at all for page-level waits under 1s.

```ts
function useDelayedLoading(pending: boolean, delay = 200, minShow = 400) {
  const [visible, setVisible] = useState(false);
  const shownAt = useRef(0);
  useEffect(() => {
    if (pending && !visible) {
      const t = setTimeout(() => { shownAt.current = Date.now(); setVisible(true); }, delay);
      return () => clearTimeout(t);
    }
    if (!pending && visible) {
      const left = Math.max(0, minShow - (Date.now() - shownAt.current));
      const t = setTimeout(() => setVisible(false), left);
      return () => clearTimeout(t);
    }
  }, [pending, visible, delay, minShow]);
  return visible;
}
```

### SP-3 A busy button keeps its width and its label

Add a spinner next to a progress label ("Saving…") instead of replacing the label. Keep submit enabled until the request starts, then disable it and send an idempotency key so retries don't duplicate work.

- Do: Set a `min-width` that fits the busy state so the button and its neighbors don't move. Mark the button `aria-disabled` while busy, so keyboard focus stays on it, and ignore clicks in the handler.
- Don't: Swap the label for a lone spinner. Disable submit until the form is valid, because that gives no way to learn what is missing.
- Why: A shrinking button shifts the layout under the pointer, and a disabled button from the start hides the reason it is disabled.

### SP-4 Paint the feedback first, then do the heavy work

Make the visual change in the same task as the input. Move filtering, analytics and large rerenders to a later task, for example with `startTransition` or `scheduler.yield()`.

- Do: Measure input to next paint on the slowest common device and keep it at or under 200ms.
- Don't: Run filtering, analytics and a full rerender in the click handler before the browser paints.
- Why: INP counts the time until the next paint after an input, so work done before the paint is felt as lag. Prefetching a link's destination on hover or focus is a safe addition, but it is a judgement call, not a measured rule.

### SP-5 Match the loading indicator to the wait and the shape

Choose by how long the wait lasts and what is loading. The skeleton must have the same layout as the final content.

- Do: Show nothing for waits under 200ms. Use a spinner for one module and a skeleton for a view load between 1 and 10s. Use a progress bar with an estimate above 10s, and let the user leave and come back. Show finished background work in a findable place, such as a list of jobs.
- Don't: Use a skeleton for an upload or conversion. Use generic grey bars that reflow when content lands. Use an endless spinner for a 30s job.
- Why: NN/g: looped indicators suit 2 to 10s, and percent-done suits 10s or more.

### SP-6 Use a toast only for brief outcomes that need no decision

Use a toast for a reversible result ("Archived" with Undo) or a transient confirmation ("Copied"). If the result is already visible, show nothing extra. Report an error that needs a decision inline, next to the control, or in a banner.

- Do: Keep a dialog open and show its error inside it. Put the toast's action (Undo or Retry) on the toast itself.
- Don't: Close a dialog and then report its failure in a toast. Make a toast the only place an error appears. Add a success toast for a change the user can see.
- Why: A toast disappears on a timer, so the user can miss the one message they have to act on. Primer notes that a success toast for a self-evident result can lower trust.

### SP-7 Toasts pause, announce and stay reachable

Run the toast timer only while the user could read the toast. Announce it through a polite live region that already exists in the page.

- Do: Pause the timer on hover, on focus and while `document.hidden` is true, and resume when they end. Make Undo or Retry a focusable button, and keep Cmd/Ctrl+Z working. Stack toasts with a small offset and scale, expand the stack on hover, and fill the gaps between toasts so hover doesn't flicker.
- Don't: Move focus into a toast. Inject the live region together with its message, because many screen readers miss it. Let hover drop out in the gaps between stacked toasts.
- Why: Keyboard and screen-reader users need the same chance to read and act as pointer users. For the enter and stack animation, read `motion.md`.

```html
<section aria-label="Notifications" aria-live="polite">
  <!-- append toast elements here -->
</section>
```

### SP-8 Say what is saved and what failed

Show persistent save status where the user is working, keep their input when a request fails, and say whether Retry can help.

- Do: Show "Saving…" then "Saved" near an autosaved field or in the header. Keep the entered data after a failed submit. Offer Retry for network errors and timeouts. For permission errors, explain what to change. Set `aria-busy` on a region that is loading.
- Don't: Show success before the product can support the claim. Clear a form on failure. Offer Retry for an error that retrying cannot fix.
- Why: Users decide what to do next from the status they see, so a wrong "Saved" costs them their work.

## Check before shipping

- [ ] A click, toggle or keypress changes the screen on the next frame.
- [ ] With the network throttled to a 100ms response, no spinner appears.
- [ ] With a 3s response, the spinner appears at about 200ms and does not flicker.
- [ ] A spinner that appears stays for at least 400ms, even if the data arrives sooner.
- [ ] A skeleton has the same layout as the loaded content, with no layout shift on arrival.
- [ ] Any wait over 10s shows a progress bar and survives leaving the screen.
- [ ] A failed optimistic change reverts, names the failure, and offers Retry.
- [ ] A busy button keeps its width and label, and submit is not disabled before the request starts.
- [ ] Each toast pauses on hover and focus, is announced by a screen reader, and has a keyboard path to its action.
- [ ] No error that needs a decision appears only in a toast.
