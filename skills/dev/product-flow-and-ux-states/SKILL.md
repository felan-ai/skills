---
name: product-flow-and-ux-states
description: Design, implement, or review end-to-end product flows and their empty, loading, success, error, warning, confirmation, permission, interruption, and recovery states. Use for onboarding, forms, creation/editing flows, settings, authentication, asynchronous actions, multi-screen journeys, or polished screens that do not yet form a complete usable experience.
license: MIT
metadata:
  version: "1.0.0"
---

# Product Flow and UX States

Use this skill to design a complete experience around a user goal. A flow is a
sequence of decisions, actions, system responses, exits, and recovery paths—not
a collection of ideal-state screens.

## When to Use

Use this skill for:

- onboarding, authentication, setup, creation, editing, and approval flows;
- forms, wizards, settings, billing, import/export, and destructive actions;
- asynchronous work such as uploads, generation, syncing, and background jobs;
- empty, loading, success, failure, warning, permission, and interruption states;
- reviews where individual screens look polished but the journey is incomplete;
- implementation acceptance criteria for consequential user workflows.

For single-screen visual hierarchy and component consistency, use
`ui-foundations`. For component-level transitions and motion, use
`ui-interaction-states`.

## Core Rules

- Start from user intent, entry context, and a verifiable success condition.
- Design the smallest coherent path to success before adding optional branches.
- Give users feedback after every consequential action.
- Preserve user input and context across validation errors, retries, back
  navigation, and interruptions whenever the product permits it.
- Make cancellation, escape, retry, and reversal proportional to the risk and
  cost of the action.
- Do not add states merely to complete a generic checklist. Include states that
  can occur in the real product and document why each matters.
- Do not use optimistic UI unless failure, rollback, conflict, and retry behavior
  are defined.

## Required Workflow

### 1. Frame the User Goal

Capture:

```markdown
### Flow Frame
- Actor: <user or role>
- Trigger/entry point: <how and why the flow starts>
- Goal: <outcome the user wants>
- Success condition: <observable completion>
- Consequence/risk: low | medium | high
- Constraints: <permissions, platform, data, timing, compliance>
- Existing evidence: <requirements, analytics, support issues, code, designs>
```

Separate the user's goal from the product's internal operation. “Create an
account” may support the user's real goal of saving progress or joining a team.

### 2. Map the Happy Path

List the minimum decisions and actions needed to reach success:

```markdown
entry → understand → act → system response → confirm outcome → useful next step
```

For every step, state:

- what the user knows;
- what the user must decide or provide;
- what the system does;
- what confirms progress;
- what the user can do next.

Remove steps that collect information before it is needed or repeat a decision
the system already knows.

### 3. Add Meaningful Branches and Exits

Inspect:

- optional paths and “skip for now” behavior;
- back, cancel, close, and resume behavior;
- validation failures and correction;
- permission or authentication gates;
- unavailable data, no results, or eligibility failures;
- destructive choices and confirmation;
- partial completion and interrupted sessions;
- retry, support, or escalation paths.

Avoid trapping users in a flow. Make the cost of leaving and the persistence of
their work clear.

### 4. Build the State Matrix

Choose relevant states from these groups:

| Group | Candidate states |
| --- | --- |
| Content | first use, empty, populated, partial, no results, stale |
| Request | idle, pending, progress, success, failure, retry, offline |
| Input | pristine, editing, invalid, valid, unsaved, conflict |
| Access | signed out, unauthorized, expired, read-only, disabled |
| Flow | confirmation, cancelled, interrupted, resumable, completed |

Document each required state:

```markdown
| Surface/action | Trigger | State | User sees | Available actions | Recovery/persistence |
| --- | --- | --- | --- | --- | --- |
| ... | ... | ... | ... | ... | ... |
```

### 5. Specify Feedback and System Status

After each action, answer:

- Was the input received?
- Is work still happening?
- What changed?
- Did it succeed fully, partially, or not at all?
- Is the result saved and durable?
- What can the user do now?

Match feedback to consequence and duration. Immediate local changes may need a
state change; background or consequential work may need progress, persistence,
notification, or a durable result view.

### 6. Design Error Prevention and Recovery

- Prevent errors with constraints, defaults, examples, and timely validation.
- Place correction guidance beside the problem and preserve valid input.
- Explain what happened in user language without exposing sensitive internals.
- Provide a concrete recovery action when recovery exists.
- Distinguish retryable failures from permanent or permission-related failures.
- Confirm destructive or irreversible actions with clear scope and consequence.
- Offer undo when the product can reverse the action safely.

### 7. Preserve Continuity

- Keep selected objects, scroll position, filters, and entered data when moving
  between related steps where feasible.
- Return users to a meaningful destination after completion or cancellation.
- Make modal, drawer, popover, and full-page transitions reflect the complexity
  and consequence of the task.
- Do not force a full flow restart after a recoverable interruption.
- Clarify what is saved locally, remotely, as a draft, or not at all.

Use `ui-interaction-states` for the detailed transition behavior of components
inside the flow.

### 8. Apply Accessibility and Content Gates

- Keep focus order and focus return correct when surfaces open or close.
- Announce validation, progress, and completion through accessible semantics.
- Ensure errors are identified by more than color.
- Use action labels that describe the consequence, especially for confirmation
  and destructive choices.
- Avoid time limits; when required, explain and support extension or recovery.
- Keep essential instructions available while the relevant action is possible.

### 9. Verify with Scenarios

Test at least:

1. first-time happy path;
2. returning-user path;
3. invalid or incomplete input;
4. slow or failed request;
5. cancellation or back navigation;
6. permission or session change when relevant;
7. interruption and resume when work can be long-running;
8. completion and next-step continuity.

Verify the real implementation when available. Check state transitions, data
persistence, focus, browser/device navigation, retries, and duplicate actions.

## Flow Review Priorities

Classify findings by impact:

- **Blocker:** user cannot complete, escape, recover, or understand a
  consequential outcome.
- **Important:** state loss, unclear status, preventable error, missing branch,
  or inconsistent continuation.
- **Polish:** wording, transition, or reassurance issue that does not prevent
  completion.

Resolve blockers before visual polish.

## Output Format

```markdown
### Product Flow Result
- Actor and goal: ...
- Entry point: ...
- Success condition: ...
- Risk: ...

#### Flow
1. <step, user intent, system response, next action>

#### Branches and recovery
- <condition → behavior → recovery>

#### Required state matrix
| Surface/action | Trigger | State | User sees | Actions | Recovery/persistence |
| --- | --- | --- | --- | --- | --- |

#### Findings or implementation decisions
1. [blocker|important|polish] <evidence, impact, concrete change>

#### Verification scenarios
- [ ] ...
```

When implementing, also report exact files changed, tests or scenarios run, and
screenshots or recordings used for verification.

## Source Basis

This workflow paraphrases reusable guidance from Kole Jain's work. Treat its
examples as design heuristics and validate them against product requirements,
research, accessibility standards, and implementation constraints. Do not
redistribute source assets without clear permission.

- [Stop Making Pretty UIs. Think Like a Product Designer](https://youtu.be/ADaQuZS04Rc)
- [The 3 Dashboard UI Flaws That Give Away You've Never Built One](https://youtu.be/Ksx9C2-3yMo)
- [Everything You Need to Know to Build a Dashboard UI](https://youtu.be/B7k5rOgmOGY)
- [Kole Jain's Figma resource catalog](https://www.kolejain.com/resources)
