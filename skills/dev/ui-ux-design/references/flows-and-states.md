# Flows and states

Read this when you build or review onboarding, a multi-step form, a create or edit flow, an import or other long job, or any screen where a request can fail, a session can expire, a permission can be missing or the user can lose their work.

## Defaults

| Setting | Default | Notes |
|---|---|---|
| Steps in a multi-step form | 5 at most | Judgement call. For more, use one page with sections. |
| Onboarding screens before the first useful action | 3 at most | Judgement call. Each screen asks one thing. |
| Draft autosave | 1s after the last keystroke | Judgement call. Also save on blur and on Escape. |
| Automatic retries | 3, after 1s, 2s and 4s | Retryable failures only. Then show a manual Retry. |
| Session expiry warning | 2 minutes before expiry | WCAG 2.2.1 requires at least 20s and a simple way to extend. |

## Rules

### FL-1 Map the flow before you build its screens

Write the actor, entry point, goal, success condition and risk (low, medium or high). Then list the happy path as numbered steps. For each step, note what the user knows, what they decide, what the system does and what confirms progress. Delete steps that ask for something the product already knows or does not need yet.

- Do: Separate the user's goal from the product's operation. "Create an account" often serves "save my work".
- Don't: Build the ideal-state screens first and add error and empty screens at the end.
- Why: A missing step costs one line in the map and a rework once screens exist.

### FL-2 List the states each screen can reach

For each screen, check eight states: empty, loading, partial, success, error, permission, offline and interrupted. Record only the ones the product can reach. For each, write what the user sees, which actions exist and what the product keeps. Empty states follow CT-6 in `content-discipline.md`, and loading follows SP-2 and SP-5 in `speed-and-feedback.md`. Partial means some data loaded and some did not, so show what loaded and retry only the rest. The other states are FL-3, FL-4, FL-8 and FL-9.

- Do: Give every state an action or an exit.
- Don't: Add a state to fill a checklist, or ship an error with no Retry and no way back.
- Why: Teams design the failure states last.

### FL-3 End every flow on a result and a next step

Say what changed in the object's own words ("3 teammates invited"). Take the user to a meaningful place, such as the created object, and offer the likely next action. When work finishes in part, report counts and keep the failed items reachable. For toasts, read `speed-and-feedback.md`.

- Do: After "Create project", open the project and show its first action.
- Don't: Return to a blank form after a successful submit, show "Success!" without saying what, or report an import of 47 of 50 rows as done.
- Why: A user who cannot tell what happened repeats the action and creates duplicates.

### FL-4 Keep the user's input through every error

Keep every typed value after a validation failure, a failed request, an expired session or a conflict. Show a validation message next to its field, set `aria-invalid` and `aria-describedby` on it, and focus the first invalid field on submit. Treat network errors, timeouts and 5xx responses as retryable. Offer Retry and resend with the same idempotency key (CR-10 in `craft-details.md`). Treat validation, permission and conflict errors as permanent. Say what to change and do not offer Retry. On an edit conflict, offer Keep mine and Use theirs. For message wording, read CR-4 in `craft-details.md`.

- Do: Keep the dialog or page open on error.
- Don't: Clear the form, redirect to an error page that drops the state, or show Retry for a permission error.
- Why: Retyping a long form after an error is a common reason users abandon it.

### FL-5 Ask one thing per step and let Back keep the answers

Use steps only when a later question depends on an earlier answer. Otherwise use one page with sections. Show "Step 2 of 4" with the step names. Give each step its own URL, such as `?step=2`, so refresh and the browser Back button stay inside the flow. Validate a step when the user presses Next, and keep Next enabled until then (CR-10). Mark optional steps and give them a Skip. Add a review step only before a costly or irreversible action. Cancel returns to the entry point and asks first if the form is dirty (DL-4 in `containers-and-dialogs.md`). Do not run a wizard inside a modal.

On each step change, move focus to the step heading, so screen reader users hear where they are.

```tsx
const heading = useRef<HTMLHeadingElement>(null);
useEffect(() => { heading.current?.focus(); }, [step]);
<h2 ref={heading} tabIndex={-1}>Step {step} of {total}: {title}</h2>
```

- Do: Save each step's answers when the user moves on.
- Don't: Reset earlier answers on Back, or collect data on step 1 that only step 4 uses.
- Why: Each step is a place to quit, so each one has to earn its place.

### FL-6 Save drafts instead of discarding work

Autosave a draft for any create or edit flow longer than one field. Say where it is saved: "Draft saved" for the account or "Saved on this device" for local storage. Drafts survive refresh and sign-out. On return, reopen the draft with a "Discard draft" action, and delete it after submit. If the object changed on the server since the draft began, say so on resume. For Escape and backdrop clicks with typed input, read DL-4 in `containers-and-dialogs.md`.

- Do: Offer a draft when the user dismisses a half-written issue. Linear syncs drafts across devices.
- Don't: Discard a half-written form on Escape.
- Why: Lost input costs far more than the one extra click of a prompt.

### FL-7 Onboard with opinionated defaults and reach the product fast

Ask only what the product cannot infer. Pre-fill the name from the account and the workspace name from the email domain. Pick the common default for every other setting and say it can change later. Put the user in the real product within 3 screens. Offer sample data or a demo workspace, so the first view is not empty. Let the user skip any step. Keep setup progress in a dismissible checklist, not a forced tour.

- Do: Make each empty state double as onboarding with its next action (CT-6 in `content-discipline.md`).
- Don't: Open with a feature tour, a settings matrix or a survey.
- Why: Linear's Method says "simple first, then powerful".

### FL-8 Say which permission is missing and keep the work

Hide an action when the role can never do it and seeing it would not help. Show it disabled with a visible reason when access can change, such as "Only admins can invite people". Use `aria-disabled` instead of `disabled`, so the control stays focusable. Render read-only fields as text, not greyed inputs. When a request fails with 403 mid-flow, keep the input, say what is missing and offer "Request access". When a session expires, keep the draft and return to the same URL after sign-in.

- Do: Put the reason in visible text when the blocked action is the primary one.
- Don't: Leave a greyed button with no explanation, or put the only explanation in a hover tooltip (TT-4 in `tooltips.md`).
- Why: A control that silently refuses to work reads as a bug.

### FL-9 Plan for offline, expiry and closed tabs

When the network is down, show a banner that says what happens to the changes. Write "You're offline. Changes will sync when you reconnect" only if you queue them. Otherwise write "Can't save. Reconnect to continue". Never show "Saved" for a change the server has not received (SP-8 in `speed-and-feedback.md`). Retry automatically at the default intervals, then show Retry. Warn 2 minutes before a session expires, with "Stay signed in". Register a `beforeunload` guard only while the form is dirty. Let long jobs keep running after the user leaves, and show the result where they can find it.

- Do: Resume where the user stopped after a reload or a sign-in.
- Don't: Restart a flow after a recoverable interruption, or retry a permanent error in a loop.
- Why: Interruptions are normal on the web.

## Check before shipping

- [ ] Every reachable state of each screen has an action or an exit.
- [ ] Submit a form with 3 invalid fields. All values stay, the first invalid field has focus, and each message sits beside its field.
- [ ] Force a network failure. Retry resends once and creates no duplicate.
- [ ] Press Back on step 3. Step 2 shows its earlier answers, and a refresh stays on the same step.
- [ ] Close the tab mid-form and reopen it. The draft is there, with a clear way to discard it.
- [ ] A new account reaches a useful screen within 3 screens, and each step can be skipped.
- [ ] A blocked action shows why, and the reason is reachable by keyboard.
- [ ] Go offline and edit. The UI never says "Saved" for an unsent change.
- [ ] Expire the session mid-edit. The input survives and sign-in returns to the same page.
