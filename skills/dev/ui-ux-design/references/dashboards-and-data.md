# Dashboards and data views

Read this when you build or review a table, record list, filter bar, bulk action, chart or KPI tile, or when a data screen looks crowded, generic or hard to act on.

## Defaults

| Setting | Default | Notes |
|---|---|---|
| Table row height | 32px | Header row too, and sticky. See LY-8 in `layout-and-density.md`. |
| Visible columns | 7 at most | Judgement call. The rest go in a Columns menu. |
| Page size | 50 rows | Judgement call. Virtualize in-memory lists above 200 rows. |
| Bulk action bar | Appears at 2 selected rows | See KB-10 in `command-menu-and-shortcuts.md`. |
| KPI tiles | 4 per row at most | |
| Chart series | 5 at most | Group the rest. |

## Rules

### DA-1 Derive the screen from user tasks, not from the data you have

Write who uses the screen, the task they repeat and the decisions it supports. Turn each candidate element into a question with a representation and a follow-up action. Cut elements that duplicate another, lead to no action or lack context.

- Do: Write "Which accounts renew this month? Table sorted by date. Follow-up: assign an owner."
- Don't: Fill a grid with cards because the API returns the fields.
- Why: A tile that supports no decision is decoration.

### DA-2 Pick table, list, card or chart by the job

Use a table to compare exact values across attributes. Use a list when one name per row carries the meaning and users triage with inline properties. Use cards only for visual items. Use a drawer, split view or page to inspect one record.

- Do: Start with a table or list.
- Don't: Use cards for text-only records.
- Why: Aligned columns let the eye compare down a column.

### DA-3 Choose columns by task and align them by data type

Put the identifying column first and keep it sticky on horizontal scroll. Left-align text, and right-align numbers with `tabular-nums`. Put the unit in the header, not in every cell. Show status as a text label with a dot, never color alone (CO-6 in `color-and-theme.md`). For truncation, read CR-8 in `craft-details.md`. Below 768px, keep the identifier and one status column, and move the rest into the record detail.

- Do: Remember column choices per view.
- Don't: Center numbers, or add a column for every field.
- Why: Right-aligned tabular digits line up by place value.

### DA-4 Format numbers with one rule per context

Use `Intl.NumberFormat` in the user's locale. Use `notation: "compact"` on KPI tiles and chart axes, and exact values in table cells and tooltips. Format deltas with `signDisplay: "exceptZero"`, and never rely on red or green alone. Show zero as 0 and an unknown value as a blank cell.

- Do: Use the same decimals down a column, so $5.00 never sits beside $5.
- Don't: Mix "1,200" and "1.2K" in one column, or turn missing data into 0.
- Why: A 0 for "no data" reads as a measurement.

### DA-5 Keep applied filters visible, and save the set as a view

Put filters in a row under the page header (LY-9 in `layout-and-density.md`). Show each applied filter as a chip such as "Status is Open" with a remove button. Combine values inside one filter with OR and separate filters with AND. Show the result count and "Clear filters", and keep filter state in the URL. A saved view stores filters, sort, columns and grouping under a name. If the user changes a view, show "Modified" with Save and Reset.

- Do: Keep the chips visible when the controls collapse into a panel.
- Don't: Hide an active filter in a closed panel, or overwrite a shared view on the first edit.
- Why: A filter the user cannot see looks like missing data.

### DA-6 Sorting is visible, stable and covers the whole set

Show the sort in the header with an arrow and `aria-sort`. A first click sorts numbers and dates largest or newest first, and text A to Z. A second click reverses. End every sort with a unique key such as the id, so equal rows keep their order. Sort on the server when the table is paginated, and show the total ("240 issues") near the filters. Paginate when users need a position, and virtualize for continuous triage.

- Do: Keep the sort in the URL.
- Don't: Sort only the loaded page, or let equal rows reshuffle on refresh.
- Why: A reorder the user did not ask for makes them lose the row they were reading.

### DA-7 Bulk actions act on a stated scope

The header checkbox selects the loaded rows. If more rows match, offer "Select all 240 matching" as a separate step. The bar shows the count and 2 to 4 common actions, with the rest in "⋯". Clear the selection when the filter or search changes. Run reversible actions at once with Undo (DL-3 in `containers-and-dialogs.md`). On partial failure, say "47 updated, 3 failed", keep those 3 rows selected and offer Retry.

- Do: Show progress such as "Updating 12 of 50" while the action runs.
- Don't: Keep hidden selected rows after a filter change, or report a partial failure as success.
- Why: Hidden selected rows would receive an action the user did not intend.

### DA-8 Opening a record keeps the list's context

Open a drawer or split view when the user inspects while watching the list, and a full page for deep work. On return, the list keeps its filters, sort, scroll and selection (LY-10 in `layout-and-density.md`). Reveal row actions on hover and on `:focus-within`, and make each reachable from a visible "⋯" button (MN-4 in `menus-and-pickers.md`).

- Do: Make the whole row the click target.
- Don't: Reload the list on return, or show actions only on hover.
- Why: A user who loses their place stops triaging.

### DA-9 Tell apart no data, no results, no access and a failed load

Give each state its own message and action. For no data yet, say what the view will hold and offer the create or import action (CT-6 in `content-discipline.md`). When filters match nothing, say "No issues match these filters" and offer Clear filters. For no access, say which data is hidden and offer Request access. For a failed load, say what failed and offer Retry, keeping the last good data.

- Do: Keep headers and filters on screen when filters match nothing.
- Don't: Show "No data" for a failed request, or a spinner that never resolves.
- Why: The next move differs in each case.

### DA-10 Loading, refresh, partial and stale data each look different

On first load, show skeleton rows that match the table (SP-5 in `speed-and-feedback.md`). On refresh, keep the current rows and show a small indicator in the header. Load each widget alone, and give a failing widget its own error and Retry. Show "Updated 12 min ago" on data that is not live, and mark it stale in text after 2 refresh intervals. Buffer live updates behind "3 new. Show" instead of moving rows under the pointer.

- Do: Keep the previous rows while the next page loads.
- Don't: Blank the table on refetch, or fail the whole dashboard for one widget.
- Why: A blank flash looks like data loss.

### DA-11 Chart only when shape matters

Show one metric as a number, a few values to read exactly as a table, change over time as a line chart, and a category comparison as horizontal bars sorted by value. Start bars at zero. Label the unit and time range, and label series on the chart when there are 5 or fewer. Show the exact value in the tooltip and offer a table view. For chart colors, read CO-8 in `color-and-theme.md`.

- Do: Remove a chart that a sorted table would explain as well.
- Don't: Use pies, 3D, dual axes, or a chart with one point.
- Why: A chart earns its space only by showing what a number would not.

### DA-12 KPI tiles carry their context

Each tile shows a label, a value, the unit, the timeframe, a signed delta against the previous period, and a link to the detail. One date range control sets the timeframe for every tile. A tile with no data shows "No data for this period", not 0.

- Do: Tie each tile to a question from DA-1.
- Don't: Show a bare number or mix timeframes.
- Why: "4,210" means nothing without a period and a comparison.

## Check before shipping

- [ ] Each element answers a written user question and has a follow-up action.
- [ ] Every applied filter is a visible chip, and reload and Back keep filters, sort and scroll.
- [ ] Sort orders the whole set and keeps equal rows in a stable order.
- [ ] Change the filter with 2 rows selected, and the selection clears. Force 1 failure, and the bar says "N updated, 1 failed" with Retry.
- [ ] First use, no results, no access and a failed load show four different messages.
- [ ] Refetch keeps the rows on screen, and one failed widget leaves the rest usable.
- [ ] Each chart has labeled units and a table view. Each KPI tile shows timeframe and comparison.
