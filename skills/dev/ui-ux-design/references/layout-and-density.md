# Layout and density

Read this when you build or review an app shell, a list or detail page, a form or a settings screen, or when a screen looks crowded, empty or inconsistent.

## Defaults

| Setting | Default | Notes |
|---|---|---|
| Sidebar width | 240px, resizable from 180px to 320px | Persist the user's width. The background sits one step dimmer than the content. |
| Page header height | 44px | One per pane, the same in every pane. Sources range from 40px to 48px. |
| Dense list row height | 32px | Row text 13px, icons 16px. |
| Text column max width | 720px | For long prose use `max-width: 70ch`, which holds lines at 45 to 75 characters. |
| Properties panel width | 260px | Sticky below the header. |
| Full page max width | 1280px | Tables and boards may use the full width. Sign-in pages use 320px. |
| Columns by viewport | 1 below 768px, 2 from 768px, 3 from 1400px | Show list, detail and inspector together only at 1400px or wider. |
| Page padding | 24px | Panels and cards use 16px. |
| Spacing scale | 2, 4, 8, 12, 16, 24, 32, 48px | Use no other value. |
| Label to input | 4px | |
| Field to field | 16px | |
| Section to section | 32px | |

Type scale for an app UI. Use one font family and no sixth size.

| Role | Size and line height | Weight | Use |
|---|---|---|---|
| Page title | 20px / 28px | 600 | One per view. |
| Section title | 16px / 24px | 600 | Panel and dialog titles. |
| Body | 14px / 20px | 400 | Descriptions, comments, inputs. |
| UI text | 13px / 20px | 400, 500 when selected | Rows, menus, sidebar, buttons. |
| Meta | 12px / 16px | 400 | Timestamps, counts, helper text. |

Text uses three colors: primary, secondary and disabled. Inputs use 16px on touch devices so iOS does not zoom.

## Rules

### LY-1 Content in the main column, properties in a side panel

Build the shell from a resizable sidebar, one slim header per pane, a main column capped for reading, and a properties panel on the right. Title, description and activity stay in the main column. Status, assignee, priority and labels sit in the panel, and each value edits in place.

- Do: Use the sizes in the Defaults table. Make the panel sticky below the header.
- Don't: Stack three header bars, show every property as a form, nest cards inside cards, or mix metadata into the description.
- Why: The user works in the middle and scans metadata at the side. Primer's SplitPageLayout uses the same split.

### LY-4 Group with spacing first, then a divider, a card last

Make space inside a group at most half the space between groups. Separate sections with a heading and space. Add a divider only if space does not read as a boundary, and add a card last. Never put a card in a card. A child's corner radius is at most its parent's.

- Do: Put 4px between a label and its input, 16px between fields and 32px between sections.
- Don't: Use equal gaps everywhere, put a divider under every row, or wrap the same three fields in a heading, a divider and a card.
- Why: NN/g found proximity overpowers color and shape for grouping, and Linear's 2026 refresh removed separators because "structure should be felt not seen".

### LY-6 Show importance with weight and color before size

Make secondary text dimmer or lighter instead of making primary text bigger. Take sizes, weights and colors only from the type table, and give the same kind of element the same role on every screen.

- Do: Page title 20px at 600, row text 13px at 400, meta 12px in the secondary color. Put `font-variant-numeric: tabular-nums` on counts, timers and table columns, and `text-wrap: balance` on headings.
- Don't: Make everything 16px bold, add a size for one screen, or put grey text on a colored background.
- Why: Emphasis works by contrast, so every extra bold element weakens the others.

### LY-8 Default to compact rows

Use 32px rows with 13px text in lists and tables. Gain density by tightening padding and keeping the type tiers, and never by shrinking text below 12px. Let Space preview the focused row so users can triage without leaving the list.

- Do: Make the whole row clickable. Give icon buttons inside a row a hit area of at least 24px.
- Don't: Use 64px rows with 18px text on desktop because the layout was scaled up from mobile.
- Why: NN/g found that low-density desktop layouts raise cognitive load and interaction cost.

### LY-7 Align every element to a shared edge

Icons, labels and counts in a sidebar or list share one left edge and one baseline. Correct optical misalignment by 1px at most. Match icon size and stroke weight to the adjacent text.

- Do: Put a 16px icon beside 13px text, with the same x position in every row.
- Don't: Leave icons and labels off by 1 to 2px between rows, or pad a text box so the text misses its edge.
- Why: Users feel alignment after a few minutes more than they notice it.

### LY-2 A field that isn't set isn't shown

Decide which fields are core and show those always. Put the rest behind an "Add property" menu, and show an optional field only once it has a value.

- Do: Show status, priority, assignee, labels and project. Offer due date, estimate and the rest from "Add property".
- Don't: Render every optional field with "None" beside it.
- Why: A field that is hard to reach gets used less, and a column of "None" values invites people to fill them all in.

### LY-3 Size each input for the content you want to receive

Choose the input box size for the length of message you want. Capture the part people scan as a structured value.

- Do: Give a project update a comment-sized box and a health picker (on track, at risk, off track).
- Don't: Give a short update a document editor with a template.
- Why: A manager scanning hundreds of projects reads the health value, and a small box keeps the text short.

### LY-9 Use the same header on every page

Every pane has one header. Title and breadcrumb sit on the left. View controls and actions sit on the right, in the same order on every object type. Filters and display options go in a second row under the header. For how many actions to show, read `content-discipline.md`.

- Do: Build one header component and use it for issues, projects and documents.
- Don't: Let each page place share, copy link and "open PR" in a different spot, or stack a global bar, a page bar and a tab bar.
- Why: Linear's 2026 refresh fixed this drift, because users cannot learn a layout that changes per page.

### LY-10 One scroll region per pane, with view state in the URL

Give each pane one scroller. Put filters, tabs, the open panel and the selection in the URL, so Back restores them with the scroll position.

- Do: Set `overscroll-behavior: contain` on drawers and dialogs. Set `scroll-margin-top` to the sticky header height plus 12px, so anchors and focused elements stay visible.
- Don't: Nest a scrolling card in a scrolling panel in a scrolling page, or let navigation reflow with content or reset on reload.
- Why: Nested scrollers trap the wheel, and state held only in memory breaks links and Back.

```css
:target, :focus-visible { scroll-margin-top: 56px; } /* 44px header + 12px */
```

### LY-5 Resizable panes hint how they work and remember their size

Show a resize cursor on the pane edge. On hover, show a hint: drag to resize, click to collapse, and the shortcut (`[` toggles the sidebar). Animate the toggle icon to the new state. Clamp the width and save it.

- Do: Clamp the sidebar to 180px to 320px and persist the width per user.
- Don't: Let the width reset on reload or the panes shift when content loads.
- Why: A pane that forgets its size makes the user fix it on every visit.

## Check before shipping

- [ ] The shell has one header per pane, all 44px, and no stacked bars.
- [ ] Title, description and activity are in the main column, and metadata is in the panel.
- [ ] Paragraphs stop at the text column width on a 1600px window.
- [ ] Each label is closer to its own input than to the field above it.
- [ ] No card sits inside a card, and no divider sits under every row.
- [ ] Only the sizes, weights and spacing values in the tables appear in the CSS.
- [ ] Icons and labels in the sidebar share the same x position in every row.
- [ ] Unset optional fields are not on screen, and "Add property" lists them.
- [ ] Each pane has one scrollbar, and Back restores filters and scroll position.
- [ ] The sidebar width survives a reload and cannot be dragged outside 180px to 320px.
