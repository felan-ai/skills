# Content discipline

Read this when you are about to add a label, border, paragraph, icon, button, setting or message to a screen, or when a screen feels busy or wordy.

Linear's 2026 refresh states the test: "Don't compete for attention you haven't earned." Before adding anything, ask what the user loses without it. If the answer is nothing, leave it out.

Three related rules live in other files. Hide optional fields until they have a value (LY-2) and size each input for the answer you want (LY-3), both in `layout-and-density.md`. Name buttons with a verb and its object ("Save API key"), and write errors that give the cause and the fix next to the field (CR-4 in `craft-details.md`).

## Rules

### CT-2 Cut copy that restates what the screen already says

Remove text that repeats the title, explains a button, labels an obvious value or announces a visible result. Cut these first:

- A paragraph under a title that repeats the title.
- A line explaining what a button does.
- A visible label when the format says what the value is: an email address, a date, "Created: Created on Mar 3".
- Helper text under a field where errors are unlikely.
- A success toast for a result already on screen, such as a new row in the list.
- A welcome banner such as "Welcome to your Issues page!".
- A tooltip that only repeats a visible label.
- A "None" or "Not set" placeholder for an empty field.
- An upsell or "invite friends" step inside a task flow.
- A second close control, such as an X plus "Close", or Cancel, Done and Back together.

- Do: Show "ana@acme.dev" and "Joined Mar 3, 2026" with no labels. Keep `aria-label` on any control whose visible label you remove.
- Don't: Remove the accessible name along with the visible label.
- Why: Every extra element competes for attention and slows scanning (Refactoring UI: labels are a last resort).

### CT-1 Chrome recedes so the content can lead

Navigation matters on arrival and then steps back. Make the sidebar background one step dimmer than the content. Give secondary navigation text the secondary color. Use small monochrome icons, and only where they help recognition. Show the selected item with a background step and primary text color.

- Do: Remove colored chips behind team or project icons, remove lines between rows, and make tabs compact instead of full width.
- Don't: Use a bright sidebar, saturated accent color on chrome, or a border under every section.
- Why: Linear's refresh dimmed the sidebar, cut icon count and size, and removed separators that had "quietly proliferated".

### CT-3 One primary action per view, the rest in overflow

Put one primary action at the trailing end of the page header and a "⋯" menu for everything else. Keep the same order on every object type. Use one primary button per dialog or form too, and style the rest as secondary or quiet.

- Do: Show Share on an issue, a project and a document in the same place, with Duplicate, Move and Delete in the "⋯" menu.
- Don't: Show Edit, Duplicate, Move, Share and Delete as five equal buttons, or let each page order them differently.
- Why: Users learn one header layout once, and a rarely used action in the main row competes with the one they need. For the header structure itself, read `layout-and-density.md`.

### CT-4 Pick a disclosure level for every control and piece of information

Assign each item to one level, and use the quietest level that still lets the user decide.

| Level | Put here | Example |
|---|---|---|
| Persistent | What orientation and the primary task need | Title, status, primary action |
| Contextual | What matters for the current object, selection or mode | Bulk-action bar after selecting rows |
| On request | Rare or secondary options, behind a menu, popover, drawer or detail view | "Add property", "⋯" menu, advanced filters |
| Sequenced | Steps introduced during onboarding or a multi-step flow | First-run checklist |

- Do: Keep every core capability discoverable, and keep essential actions available without hover.
- Don't: Hide information the user needs to decide, put a critical action in a tooltip, or use a tooltip to repair an unclear label.
- Why: Disclosure should reduce competition, not hide the product (NN/g, and Primer: hide only what you must).

### CT-5 Use plain, standard terms

Call a thing what users already call it: "Projects should be called projects" (Linear Method). Use one word for one concept on every screen, and write numbers as numerals with units: "8 deployments", "10 MB" with a non-breaking space.

- Do: Reuse the host product's existing nouns, and format dates and numbers in the user's locale.
- Don't: Invent a branded term for a common concept, or call the same object "workspace" in one place and "team" in another.
- Why: A new word is a lesson the user did not ask for.

### CT-6 Empty states say what to do next

Write one line that names the state and add the next action with its shortcut. For an empty search or filter, offer "Clear filters".

- Do: Show "No issues in Backend" with a `Create issue` button and its key, `C`.
- Don't: Show a blank panel, an illustration with no action, or a paragraph explaining what the page is for.
- Why: Every screen needs a next step, so none is a dead end (Vercel guidelines).

### CT-7 Ship one opinionated default

Choose the behavior that fits most users and build it in. Put the rare variant in a menu, and do not add a setting for each disagreement. Give each item one responsible person.

- Do: Decide the common case: one assignee per issue, one owner per project.
- Don't: Add a settings matrix, multiple assignees, or a template for every message.
- Why: Linear's Method says flexible software "eventually creates chaos as teams scale", and a hard-to-reach option is used less.

## Check before shipping

- [ ] No paragraph, label or toast repeats what the title or the visible result already shows.
- [ ] The sidebar is visibly dimmer than the content, and icons are monochrome with no colored chips.
- [ ] Each page header has one primary action and a "⋯" menu, in the same order as every other page.
- [ ] Each dialog and form has one primary button.
- [ ] No field reads "None" or "Not set", and optional fields appear after "Add property".
- [ ] A short-answer input is comment-sized, and the answer's scannable part is a structured value.
- [ ] Every button label starts with a verb, and none reads OK, Continue, Submit, Yes or No.
- [ ] Trigger each validation error. It sits next to its field, names the cause, keeps the input and says how to fix it.
- [ ] The same concept uses the same word on every screen.
- [ ] Every empty state has one line and a working next action, with no dead ends.
- [ ] No critical action is reachable only by hover or inside a tooltip.
