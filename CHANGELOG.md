# Changelog

All versions of the As-Planned v As-Built (P6 XER) tool, newest first. Each version is a commit titled `vN: …`, dated to its release, and is kept as a standalone file in [`versions/`](versions/).

## v135 — 17-Dec-26

**Effort curve controls, Relationships menu, Logic path, About this tool.** Effort curve: drawn at the width of the page as the delay curve is, with a height bar, an Effort axis (minimum, maximum and gridline interval), a Timeline strip (drag, zoom, show a window, full extent), and presentation options (colours, line weight, text size, legend, caption, gridlines, data date and month-end points); exports keep the proportions shown. Relationships becomes a menu of three pages: Edit relationships (the canvas with adding and editing of relationships), Relationship map (the canvas without editing, with find, WBS roll-up, WBS summary and PNG, PDF, SVG and image exports) and a new Logic path page, which checks whether two activities or WBS elements are linked by logic (in either direction, optionally via an activity) and maps the longest or shortest path by durations and lags, or the path with the fewest or most links, with a table and exports. A new About this tool menu holds the Basis of comparison and the Technical note and User guide, carried in the tool with a contents list, Print and Download.

## v134 — 16-Dec-26

**Relationships: WBS summary by step.** In the WBS summary on the Relationships page, each unique predecessor or successor WBS element is now placed in the column of the nearest step at which its activities occur (Predecessor WBS · step 3, 2, 1; Selected; Successor WBS · step 1, 2, 3), with a count in each heading and a dashed line between steps. Arrows join elements in neighbouring steps whose activities are linked, and the step-1 elements to the selected activity; an element with no link to the next step is joined directly, by a dashed arrow. Each element shows the steps its activities fall in, and its hover list gives each activity's step.

## v133 — 16-Dec-26

**Relationships: WBS summary view.** A WBS summary toggle on the Relationships page shows a simplified view: the selected activity in the middle, a column of the unique WBS elements (at the level chosen in Roll up to WBS) that hold its predecessors on the left, and a column of those that hold its successors on the right, across all the steps brought onto the canvas. Each element shows its code and name, how many of the predecessors or successors it holds, the nearest step at which they occur and their span, and lists them on hover; elements are ordered by nearest step and then start date. An element holding both predecessors and successors appears in both columns. Find in chain highlights elements containing matching activities. The setting is kept in the browser.

## v132 — 16-Dec-26

**Relationships: click to highlight a chain.** A single click on an activity or a rolled-up WBS element on the Relationships page highlights the chain of logic on the canvas between it and the selected activity: the activities, elements and links on any path between the two are outlined in crimson and the rest are faded. Clicking the selected activity highlights all of its chains on the canvas. Click the same box again, click clear of the boxes, or press Esc to clear. Dragging a box no longer counts as a click unless it moves.

## v131 — 16-Dec-26

**Relationships: roll steps up to WBS.** Each step (generation) on the Relationships page can be rolled up to the WBS elements its activities belong to: click the step's heading to roll it up or expand it, or use All steps and None. Roll up to WBS chooses the level: each activity's own (lowest) element, or its ancestor at level 1, 2, 3 and so on. A rolled-up element shows its WBS code and name, the number of the step's activities in it and their span, and lists them on hover; double-clicking it expands the step. Links into and out of an element are combined into one line with a count. The selected activity's column is not rolled up. Find in chain also highlights elements containing a matching activity. Views and Back keep the steps rolled up.

## v130 — 16-Dec-26

**Relationships: activity limit and find in chain.** Show up to sets the most activities the Relationships canvas will hold: 300, 500, 1,000 or All (kept in the browser). Changing it rebuilds the canvas around the selected activity (Back returns to the previous canvas). A Find in chain box highlights the activities on the canvas whose ID or name contains all the words typed, fades the rest and counts them; Enter and Shift+Enter move between them, scrolling each into view, and Esc clears the search.

## v129 — 16-Dec-26

**Relationships: double-click to move the selection.** Double-clicking an activity on the Relationships page makes it the selected activity: the canvas is rebuilt around it in generation columns, with its predecessors and successors as many steps back and forward as set by Steps. A new Back button returns to the previously selected activity and its canvas (up to 30 steps back); opening the page afresh from the Gantt chart or clearing the canvas starts the history again.

## v128 — 16-Dec-26

**Relationships: generation columns.** The Relationships page is arranged in generations. Each column holds the activities a given number of steps back or forward from the activity opened on, headed Predecessors · step n, Selected or Successors · step n, with a dashed vertical line between steps. The activity opened on is coloured yellow, predecessors pale blue and successors pale green. Activities brought in by double-clicking join the column for their generation; an activity can be dragged up or down its column, and stays in its generation. Tidy layout re-sorts each column by start date. Views keep the generations.

## v127 — 16-Dec-26

**Relationships: several steps of logic.** The Relationships page now brings in logic beyond a single step. Steps back and forward (0 to 50 each, kept in the browser) set how many steps of predecessors and successors are brought in when the page opens on the selected activities, when an activity is added with the box, and when an activity is double-clicked. The expansion follows the logic shown (as-built, as-planned or both). The layout places each activity in a column by its number of steps from the activity opened on, predecessors to the left and successors to the right, and the canvas scrolls to that activity. The canvas holds up to 300 activities; a note says when the limit is reached. Double-clicking an activity now works reliably.

## v126 — 16-Dec-26

**Effort curve.** A new Effort curve page draws a cumulative S-curve of effort for chosen WBS elements (or the whole programme), as planned and as built, with the as-built forecast dashed after the data date. Effort is in resource units where both programmes are resource-loaded (the XER's resource assignments: budgeted units as planned; actual plus remaining units as built, split at the data date for activities in progress) and otherwise in working days on each activity's calendar; milestones carry none. Each activity's effort is spread evenly over its working days. The elements can be combined into one pair of curves or shown with a pair each, in units or as a percentage of the as-planned total. A table gives the cumulative figures at the end of each month or week; the chart exports to PNG, PDF, SVG or the clipboard and the table copies to Excel. The set-up is kept with the programmes and in views and work files.

## v125 — 15-Dec-26

**Single programme: actual, otherwise forecast dates.** When a single programme is shown, Dates to compare now also offers Actual dates, otherwise forecast (remaining early) dates, as the as-built programme does, with the forecast part of bars shaded after the data date; Actual Start / Actual Finish only remains available. The basis statement and legend describe the choice.

## v124 — 15-Dec-26

**Actual dates marked A; late dates in italics.** In the start and finish columns of the Gantt chart (on screen and in exports), a date that is an actual date is followed by A, and an as-planned date taken from the P6 late dates is shown in italics. The legend gives the key where either appears. The date columns are a little wider to fit the A.

## v123 — 15-Dec-26

**As-planned dates: actual where started or finished, otherwise late.** A new as-planned date basis, now the default when loading programmes: an activity recorded as started takes its actual start, and one recorded as finished its actual finish; otherwise the late start or late finish is used (falling back to the early, remaining or planned date where P6 holds no late date). The status code decides whether an activity is started or finished. The other bases remain available, and views and work files keep the basis they were saved with.

## v122 — 15-Dec-26

**Summary chart: collapsible groups in the set-up.** In the summary chart's Lines and groups list, each group (and the lines not in a group) can be collapsed to its heading with the ▸/▾ toggle, showing how many lines are hidden; Collapse all and Expand all do every group at once. Collapsing affects only the set-up list, not the chart, and is remembered in the browser. A group opens again by itself while one of its lines is being edited.

## v121 — 15-Dec-26

**Summary chart: forecast shading follows the data date line; timescale fits labels.** With the data date line hidden, summary chart bars are no longer shaded as forecast and the legend leaves out the forecast entry. The timescale now widens a month at a time, either side, until every milestone label and every label beside a line across the chart fits within the plot, as well as every bar and date (including dates set by hand).

## v120 — 15-Dec-26

**Summary chart: data date line switch easier to find.** A Show the data date line tick box, with the data date, now sits in the Lines across the chart section of the summary chart, as well as under Style; untick it to remove the data date line. It is also offered when a single programme is shown, where before the line could not be turned off.

## v119 — 15-Dec-26

**Summary chart: no marking of dates set by hand.** Dates set by hand for a summary chart line are no longer marked with an asterisk; where any are set, the legend's note reads that each bar spans the activities in its line or the dates set for it.

## v118 — 15-Dec-26

**Summary chart: line extents set by hand.** Each end of each bar on a summary chart line (start and finish, as-planned and as-built) can be left automatic, set to a typed date or taken from an activity's start or finish, under Extent in the line's Edit panel. A line can be drawn from dates alone, without choosing any activities. Dates set by hand are marked * in the dates column and noted in the legend; an as-built bar whose finish is set by hand after the data date is shaded as forecast. The legend's note moves to a line of its own where it would otherwise overlap.

## v117 — 15-Dec-26

**Summary chart: milestone label options.** Milestone labels on the summary chart can be set to show the label and date, the label only, the date only, the label, date and activity ID, or nothing; placed right, left, above or below the symbol (lines across the chart: below the chart, at the top of the line or at its foot); and drawn level, sloping at 45 degrees or vertical. Chart-wide defaults are set under Style, with a choice of date format, and each milestone can override them under Label….

## v116 — 15-Dec-26

**Summary chart.** A new Summary chart page builds a summary Gantt chart. Each line spans the earliest start to the latest finish of the WBS elements and activities chosen for it, shown for the as-planned programme, the as-built programme or both (the forecast part after the data date shaded). Lines can carry milestones at a typed date or at an activity's start or finish, and lines can be drawn across the whole chart at a date, with the data date. Lines are arranged in named groups, reordered by dragging, and can be added one per WBS element at a chosen level, grouped by parent. Fonts, sizes, colours, layout and what is shown are set in the Style section, which can be saved as the default. The chart is drawn at report width in millimetres and exports to PNG (300 dpi), PDF, SVG or the clipboard; it is kept with the programmes and in views and work files.

## v115 — 14-Dec-26

**Red P on the preview site's icons.** On a preview address the tool's browser tab icon and its app icons carry a red P badge, and installed from there it is named as the preview, so that it cannot be mistaken for the live tool. The live address, the installed live app and copies opened from a file keep the usual icons.

## v114 — 14-Dec-26

**PREVIEW marking on the preview site.** Opened from a preview address of the hosted site (such as preview.lhgct.pages.dev), the tool shows PREVIEW in red beside the version number and in the browser tab title. The live address, the installed app and copies opened from a file show no marking.

## v113 — 14-Dec-26

**Day basis stated in the legend.** The heading over the variance and duration columns no longer names the type of days (it keeps Δ = AB − AP where difference columns are shown). The legend above the chart instead states, for example, All figures in calendar days, or in working days (Monday to Friday) or working days (P6 activity calendars). Exports state the basis in their notes as before.

## v112 — 14-Dec-26

**WBS tree names no longer isolate an element.** Clicking the name of a WBS element in the tree no longer shows that element alone; the tick boxes alone set which WBS elements are shown. A view saved with an isolated element is still restored as saved, and Show all clears it.

## v111 — 14-Dec-26

**Page heading in the Lyall Hamson typeface.** The page heading is set in the Lyall Hamson typeface, embedded in the page as a 16 KB WOFF2 font so that nothing is downloaded. Other text, the chart and the exports are unchanged.

## v110 — 14-Dec-26

**New layout: search bar, controls drawer, logo and summary in the status bar.** The Lyall Hamson logo sits before the title. The comparison summary (matched, finished late, median finish variance, greatest delay, latest finish) is shown compactly at the right of the status bar, with the detail in tooltips. A single search box replaces Find and Activity ID: terms are looked for in the Activity ID, name and WBS path, and a term with * or ? is an Activity ID pattern. The Roll up controls button is removed; the chart controls and tools are in a drawer that slides out from the left, closes when you click elsewhere, and can be pinned beside the chart.

## v109 — 12-Dec-26

**Faster Outputs page and report exports.** Each report page now carries only the rows it shows (with a margin either side) and the elements drawn the full height of the chart, rather than the whole chart clipped to that page, and its fonts are converted for that page alone. Pages look exactly as before; on a 3,239-row programme the report pages fall from 864 MB to 122 MB in total, and the Outputs page opens in about 4 seconds rather than 17.

## v108 — 12-Dec-26

**Faster redrawing.** The delay curve is drawn only when the Curve or Outputs page is open (its figures are still kept up to date for the basis of comparison); returning to the Gantt page no longer redraws the chart unless something that could change it has changed; and window boundaries look up their activities in a table rather than by searching the whole programme. Nothing drawn or reported changes.

## v107 — 11-Dec-26

**Labels on the category curves where the overall curve is not drawn.** Where the overall delay curve is not drawn (hidden in the legend, Overall curve unticked, or the categories drawn as cumulative contributions), the labels chosen in the curve table are now attached to the point on the first category curve shown that includes the activity, at its place on that curve, rather than not being drawn; they keep clear of the category curves' points. This corrects Version 106, in which such labels were all marked “not shown” in the curve table. A label is marked “not shown” only where the point is on no curve that is drawn (for example, its series hidden in the legend), with the reason on hovering.

## v106 — 11-Dec-26

**Labels fitted to the series shown.** Labels on the delay curve are now placed clear only of the points actually drawn: the points of a series hidden in the legend, uncategorised points hidden, points outside the part of the curve shown, and the overall curve's points where only the category curves are drawn no longer take up room, so more labels fit as series are hidden or the extent is narrowed. With a curve selected, its labels are placed first, so they can use the room the faded curves' labels would otherwise take (they may move a little when the curve is selected). In the curve table, “no room” now marks only a label for which there was no clear space; a ticked label not drawn for another reason is marked “not shown”, with the reason on hovering (series hidden, uncategorised points hidden, outside the part shown, or overall curve hidden).

## v105 — 11-Dec-26

**Hiding the window boundary rows of the selected curve table.** Where the selected curve crosses window boundaries, a Hide window boundaries button above its table of points hides the rows giving the estimated delay at each boundary, from the table and from the copied table and CSV; the markers on the plot are kept, and the heading still counts the boundaries crossed. Show window boundaries brings the rows back. The choice is remembered with the other settings.

## v104 — 11-Dec-26

**Hiding uncategorised points on the delay curve.** Where categories are defined, a Hide uncategorised points button beside Categories hides the points not assigned to a category from the plot: their markers and labels are not drawn (leaving room for the other labels) and the “Not assigned to a category” legend entry is omitted; the overall curve, where shown, still runs through them. Show uncategorised points brings them back. The caption under the plot records that uncategorised points are not marked, in exports too, and a caption too long for the width of the plot now runs onto a second line instead of being cut short. The choice is remembered with the other settings and in curve set-ups.

## v103 — 11-Dec-26

**Window titles wrapped within their windows; hiding uncategorised points.** The titles of the windows above the delay curve now wrap within the width of their own window (up to five lines), instead of running on past it; a window too narrow for its title shows its number, with the full title on hovering. The space above the plot grows to fit, and titles are stacked only where windows overlap. The same layout is used in exports. Where categories are defined, a button above the curve table hides or shows the points with no category (with a count of them); the curve itself is unchanged. The choice is remembered with the other settings.

## v102 — 11-Dec-26

**Columns of the selected curve table, with overridden dates marked.** The table of the selected curve's points now has a Columns menu, like the windows table, to choose the columns shown, copied and saved as CSV (Default columns restores them); the date column is always shown. Where the curve is made of activities, an as-built date that has been overridden is marked ▼ (and highlighted), a validated date ✓ and a custom activity ✚, as on the Gantt chart, and two further columns are offered: As-built date basis (actual, forecast, overridden with the programme's own date, validated, or custom activity) and Basis of override, validation or custom activity (the source entered). These two columns are shown by default where any point on the curve has an override, validation or custom activity, and the heading above the table counts them. The choice of columns is remembered in the browser, curve set-ups, saved views and the work file.

## v101 — 11-Dec-26

**Resizable table of the selected curve.** The table of points shown under the delay curve when a curve is selected now has a drag bar beneath it, like the one under the curve: drag it up or down to change the height of the table (or use the arrow keys, with Shift for larger steps), and double-click it to return to the automatic height (at most 420 pixels, or 60% of the window). The table does not grow taller than its rows. The height is remembered in the browser, in curve set-ups, saved views and the work file, and is kept when a new curve is started.

## v100 — 11-Dec-26

**Whole days in the window boundary labels.** The labels on the delay curve that give the selected curve's delay at each window boundary now show whole days (for example “≈ +31 d”). The delay is rounded to the nearest day for the label only; the table of the curve's points, its copied table and CSV, and the note shown on hovering over the marker keep one decimal place.

## v99 — 11-Dec-26

**Delay at window boundaries on the selected curve.** Where a curve is selected on the delay curve and windows are shown, the delay on that curve at each window boundary it crosses is shown: on the plot as a marker on the curve at the boundary with its value, and in the table of the curve's points as a row for each boundary (for example “End of Window 1: Approvals; start of Window 2: Earthworks”), placed among the points in date order. The delay is estimated by linear interpolation along the line as drawn, between the points on either side, and is marked ≈; where a point falls on the boundary date, its delay is given. The rows are included in the copied table and the CSV. The markers are on screen only.

## v98 — 11-Dec-26

**Busy indicator and rolling up the chart controls.** While the tool is reading files, comparing the programmes, drawing a large chart or delay curve, applying a set-up, view or work file, preparing the outputs or exporting, a Working panel with a spinner and a note of what is being done (for example “Drawing the delay curve…”) is shown in the middle of the window. It appears only where the work takes more than a quarter of a second, so quick actions are unaffected, and its spinner keeps turning while the page is busy. The chart controls above the Gantt chart can be rolled up with Roll up controls (and restored with Show controls) to leave more room for the chart; while they are rolled up, the line beside the button lists the settings in use: Find, Activity ID, Show, the minimum finish variance, row type, WBS level, order, measure, logic links, critical path and the rows in one programme only. The choice is remembered in the browser.

## v97 — 10-Dec-26

**As-planned dates in the selected curve table.** Where the curve selected on the delay curve is made of activities (the calculated delay, a category curve or a fork), its table of points now shows the as-planned date of the same end of each activity beside its as-built date, so that the delay at each point can be read from the two dates. The column is also in the copied table and the CSV. Prospective delay and custom series, and the as-built-only activities, which have no as-planned dates, are unchanged.

## v96 — 10-Dec-26

**Labels follow the selected curve.** Where a curve is selected on the delay curve, only that curve’s labels are shown; the labels of the faded curves are hidden, as are the values beside unlabelled prospective delay points. A category curve joined through its own points keeps the labels of its activities. The labels that remain stay where they were, so nothing moves when a curve is selected or cleared. Exports are unchanged.

## v95 — 10-Dec-26

**Select a curve on the delay curve.** Clicking a curve on the delay curve (the calculated delay, a category curve, a fork, the as-built-only markers, or a prospective delay or custom series) selects it: it is drawn thicker, every other curve and its legend entry are faded, and a table of its points appears under the plot, with each point’s activity, start or finish, date, delay and change from the previous point (date, value, change and basis for a prospective delay or custom series), and a summary of its first and last points. The table can be copied or saved as CSV. Clicking the curve again, clicking clear of the curves, Esc or Clear selection returns to normal. The selection is on screen only: exports are drawn as usual.

## v94 — 10-Dec-26

**Installable as an app.** The tool can now be installed as an app in Chrome or Edge, with its own window and icon, where it is served from an HTTPS address (it cannot be installed when opened from its HTML file, which works as before). Install as app appears under the version number when the browser offers it. Once installed, the tool opens without an internet connection, including the Excel and PDF exports, as the tool, its libraries and fonts are kept on the computer by a service worker; programme files, views and work files are never sent to the site or kept by it. Each time the app is opened it checks the site in the background; where a newer version has been published it shows Version N of the tool is available, with Reload now and Later, saving a linked work file before reloading, and nothing changes until then. Where the site’s sign-in (Cloudflare Access) has expired, the app keeps working from the copy held and offers Sign in to check for a new version. New files: manifest.webmanifest, sw.js, icons/, index.html, _headers and HOSTING.md (hosting on Cloudflare Pages behind Cloudflare Access, and installing). Archived versions in versions/ are not installed or kept offline. Nothing in the analysis or its results changes.

## v93 — 10-Dec-26

**Underscores in exported file names.** Exported file names use underscores in place of spaces, for example “BL01_v_U14_-_Delay_curve_-_Longest_path_to_PC_-_150mm.png” and “BL01_v_U14_-_Gantt_chart_-_Longest_path_to_MS-0080_-_150mm_-_page_1_of_2.png”.

## v92 — 10-Dec-26

**Descriptive names for exported files.** Exported files are now named after what they hold: the programmes compared (project codes), then the content, then what it is limited to, then the report size and page, for example “BL01 v U14 - Gantt chart - Longest path to MS-0080 - 150mm - page 1 of 2.png”, “BL01 v U14 - Delay curve - Longest path to PC - 150mm.png” (the curve set-up’s name, else the curve heading or how the curve is drawn), “BL01 v U14 - Comparison table - filtered.xlsx”, “BL01 v U14 - Windows table - Longest path to PC.csv”, and “BL01 v U14 - View - name.json” and “BL01 v U14 - Manual matches.json”. The Gantt chart and table names record a WBS element shown, a logic trace from the selected activities, and whether filters apply. Characters that Windows does not allow in file names are removed.

## v91 — 10-Dec-26

**Faster delay curve page.** The delay curve page is much faster with large programmes; with a programme of about 3,200 activities and a 2,100-point curve, opening the page fell from 3.1 to 1.0 seconds and New curve from 5.0 to 1.1 seconds (measured on a fast machine; slower computers gain proportionately). The comment boxes in the windows table now size themselves without making the browser lay out the whole page once per box (the main cause of the hang); applying a curve set-up or starting a new curve draws the curve once instead of twice; the curve table shows its first 400 rows, with a button to show the rest; sorting by WBS is quicker; and the curve no longer forces a page layout to measure its width. Nothing in the analysis or its results changes.

## v90 — 10-Dec-26

**New curve, and a Delay curve menu.** A New curve button on the curve set-up bar starts a new, unmodified delay curve: the default curve settings, with nothing selected, ticked, drawn, excluded or labelled by hand, no categories assigned (the categories themselves are kept) and every window and series shown; the plot height, the windows table layout and whether the curve is included in the outputs are kept. Saved set-ups are not changed. Where the curve shown has changes not saved in a set-up, New curve asks for a second click, and it can be undone. The Delay curve tab has a drop-down arrow listing New curve, each saved set-up (the one shown is ticked, marked (changed) where it has changed) and Save the curve as a set-up, so a curve can be chosen or started from any page.

## v89 — 10-Dec-26

**Curve set-ups.** A Curve set-up bar at the top of the delay curve card saves the curve as it stands under a name, so that several delay curves can be prepared for one analysis and each brought back exactly. A set-up keeps everything that defines the curve: its mode, source and logic path settings, the activities selected, the delays ticked, the points drawn by hand, forks and exclusions, labels and their positions, categories, the delay axis, timeline extent and height, and which windows and series are shown. Choosing a set-up from the list applies it; when the curve has changed since it was saved the list shows (changed), Update replaces the set-up with the curve as it stands and Reset returns the curve to it; set-ups can be renamed and deleted. They are kept for these programmes in this browser, in saved views and in the work file, and applying one can be undone.

## v88 — 09-Dec-26

**Filter box on the WBS tree.** The WBS tree panel has a filter box. Typing part of a WBS code or name lists only the matching WBS elements, with the elements above them shown fainter for context, all expanded, and the matched text highlighted; several words must all match, and the box shows how many elements match. Esc (or the clear button) clears it. The filter changes only the list in the tree, not the chart, so ticking or selecting an element in the filtered list works as before.

## v87 — 09-Dec-26

**Windows in any order; windows table columns and comments.** Windows can be defined in any order. They are listed and numbered in date order (start, then end), and each can instead be given a number of its own, such as 7a; a number already used is refused. Each end of a window can be a date, or the start or finish of an activity in the as-built programme (the start can now be an activity's finish as well as its start); where it is an activity, the window follows that activity's current as-built date, including any override. The default start of a new window is the end of the latest window. The windows table under the delay curve has a Columns menu to choose the columns shown and exported, new columns for the as-planned activity paired with each boundary activity (ID and name), the activity names in Start and End defined by, and an editable Comments column kept with the windows and included in the copy, CSV and Excel exports.

## v86 — 08-Dec-26

**Custom series on the delay curve.** A Custom series button beside Prospective delay opens the same drawer for a series of values entered by hand that is not tied to a milestone (for example the delay claimed, or the extension of time granted, at successive dates). Each custom series has a name (shown in the legend), a colour, and points with a date, a value and a basis; the points are plotted as diamonds and those ticked Join are joined in date order by a solid line, distinguishing them from prospective delay (squares, dashed). Labels, the timeline overview, legend visibility, the exports and the basis of comparison all include them.

## v85 — 08-Dec-26

**Overall delay curve coloured by category.** A third choice under Category curves, Overall curve coloured by category, draws the overall delay curve itself in the category colours: each segment takes the colour of the category of the point it runs to, a point in more than one category gives a striped segment in each of its colours, and segments to uncategorised points keep the usual colour (dashed where forecast, as before). The points take their category colours, the legend lists the categories, and the basis of comparison describes the colouring.

## v84 — 08-Dec-26

**Resizable delay curve.** A drag bar under the delay curve plot changes the height of the curve on screen: drag it up or down (or focus it and use the arrow keys, Shift for larger steps), and double-click it to return to the automatic height. The curve is redrawn at the new height, so its text and markers keep their size. The height is kept with the settings, in saved views and in the work file. Report-sized exports are unaffected; an export at screen size takes the height shown.

## v83 — 08-Dec-26

**Delay axis scale on the delay curve.** The vertical (delay) axis of the delay curve can now be set by hand: a minimum, a maximum and a gridline interval, each optional (a blank box keeps the automatic value, shown in the box). Automatic restores the automatic scale. Points and lines beyond a set range are cut off at the plot edge; the control reports how many points lie outside it, and the date axis caption of the curve and its exports records the range set and any points not shown. The setting is kept with the settings, in saved views and in the work file.

## v82 — 07-Dec-26

**Okabe-Ito colours on the delay curve.** The delay curve now uses the Okabe-Ito colour-blind-safe palette by default: the calculated delay in blue, forecast delay in sky blue, successors in reddish purple, the data date in black, delay figures in vermillion (late) and bluish green (early), and new categories, forks, windows and prospective delay series in turn from the palette. An Okabe-Ito colours button recolours existing categories, windows and prospective delay series in the palette. The Gantt chart colours are unchanged.

## v81 — 07-Dec-26

**Timeline control on the delay curve.** A timeline below the delay curve chooses the extent shown. Drag across it to choose a range, drag the shaded extent to move it or its handles to change its ends, or enter the From and To dates; Show window zooms to a defined window, Zoom in and Zoom out halve or double the extent, and Full extent (or a double-click on the timeline) restores the whole curve. The timeline shows the curve, the windows and month gridlines over the whole extent. The vertical axis is fitted to the part shown, points and lines outside it are clipped, and the date axis caption records the extent; the SVG and PNG exports and the outputs show the same extent. The extent is kept with the settings, in saved views and in the work file.

## v80 — 07-Dec-26

**Override and validate as-built dates; wider custom activity dialog.** The date override dialog is now titled Override and Validate as-built dates. Where the dates are checked and found correct, leaving both dates unchanged and entering the source (for example the site diary) records the activity as validated: its row is tinted green, its Activity ID is marked ✓, its tooltip reads Dates validated with the source, a Dates validated entry appears in the legend, the summary lists it as validated, and the basis of comparison records the validation and its source. Changing a date still overrides it, and Remove validation clears a validation. The custom activity dialog is now wide enough to show all its controls without scrolling sideways.

## v79 — 07-Dec-26

**Delay curve: show or hide series from the legend.** Each entry in the delay curve's legend can now be clicked to hide or show that series on the plot: the calculated delay curve, each prospective delay series, each fork, each category curve, the as-built-only markers, the omitted points and the data date line. A hidden series is greyed and struck through in the legend on screen (click again to show it), its labels are not shown, and it is left out of the plot and the legend in the SVG and PNG exports. The setting is remembered and kept in saved views, the work file and Undo.

## v78 — 07-Dec-26

**Delay curve labels: moved, resized and chosen content; prospective delay labels.** Labels on the delay curve can now be dragged to a new position, and resized by dragging their corner handle, the text re-wrapping to the new width; the label keeps its place relative to its point when the curve is redrawn or exported, and double-clicking it returns it to automatic placement (Label text → Reset returns them all). Label text lets the analyst choose what the labels show: Activity ID, activity name, the type of delay (Calculated, Forecast…), the date and the delay. The points of a prospective delay series are now labelled with the milestone, the basis, the date and the expected delay (dashed outline), and can be moved and resized in the same way; a Labels tick box in the Prospective delay drawer turns them off for a series. Label positions are kept for the programmes in this browser, in saved views, in the work file and in Undo.

## v77 — 07-Dec-26

**Prospective delay to a milestone on the delay curve.** Prospective delay…, on the Delay curve page, opens a drawer in which the delay to a reference milestone expected at successive dates is entered: the milestone (chosen by Activity ID, milestones listed first), then any number of points, each with a date, the expected delay and its basis (for example a programme update forecast or an extension of time claim); points can be edited or removed. Each point is plotted as it is added, as a square in the series colour with its delay, as a separate series on the delay curve; points ticked Join are joined by a dashed line in date order, so that the line is drawn through the points chosen. More than one milestone can be entered as separate series, each shown or hidden and coloured individually. Where the curve is described, the basis of comparison lists the points and their bases and notes that they are forecasts, not derived from the as-built programme. Kept for the programmes in this browser, in saved views, in the work file and in Undo.

## v76 — 07-Dec-26

**Undo and redo; new title.** Undo (with Redo) in the title bar reverses the last change to the analysis, up to the last ten: manual matches, relationships, date overrides, custom activities, delay curve set-up, categories and windows, settings, filters and display choices (selecting rows alone is not counted as a change). Changes made within a moment of each other are undone together. The button's note names the change to be undone; Ctrl+Z and Ctrl+Y (or Ctrl+Shift+Z) also work outside text boxes. The title now reads “Lyall Hamson Pty Ltd – Programme Based Delay Analysis Tool”, with the version number beneath it linking to the version history.

## v75 — 07-Dec-26

**Enter saves in dialogs; Esc twice clears the selection.** In the tool's dialogs (including Save to a work file, Save view, custom activities and date overrides), pressing Enter in a text box now presses the dialog's main button (Save, Add, Apply) rather than closing the dialog. Pressing Esc twice in quick succession now clears the selection on the Gantt chart from anywhere on the page, including from a search or filter box; this replaces the single Esc, which did not reliably clear the selection.

## v74 — 07-Dec-26

**Delay curve by WBS element.** The delay curve can now be presented top down by WBS element: Plot WBS elements, on the Delay curve page, plots the WBS elements at a chosen level of the WBS (optionally only those within one WBS element), each at its as-built finish against its finish variance, being the variance of its summary dates (the latest finish and earliest start of the activities within it), joined in date order. Start variance can be ticked against any element, and elements can be left out, in the table under the curve; elements not yet finished are noted. The heading, legend, notes and basis of comparison describe the WBS presentation, and the WBS points can also be used for manual drawing, categories and windows. Plot Activities returns to the logic path or the ticked activities.

## v73 — 06-Dec-26

**Windows table can be folded up.** The Windows table under the delay curve can now be folded up by clicking its heading, leaving a single line with the number of windows and the total change in delay; clicking again unfolds it. The setting is remembered.

## v72 — 06-Dec-26

**Windows table under the delay curve.** When windows are shown, a Windows table now appears under the delay curve, summarising each window: its label, start and end dates and the activities defining them, duration, the delay at its start and end (read off the curve as plotted, interpolated between points where needed), the change in delay over the window and the number of points on the curve within it, with the total of the changes. The table can be copied, or downloaded as CSV or Excel, and is included as a Windows sheet in the Excel export.

## v71 — 06-Dec-26

**Windows: default starts and numbered labels.** A new window now starts by default from the start of the first activity in the project (for the first window) or from the end of the previous window (for each later window), with the defining activity selected; the default can be changed as before. Windows are numbered in the order defined and labelled “Window n: name” (for example “Window 1: Design”) on the delay curve, in the drawer and in the basis of comparison; later windows are renumbered when one is removed.

## v70 — 06-Dec-26

**Windows of the analysis on the delay curve.** Windows… on the Delay curve page opens a drawer in which the windows of the analysis are defined: a name; the start of the window, by entering a date (which lists the activities starting on it, to choose from) or an Activity ID (which takes its as-built start); and the end of the window, by a date (listing the activities starting or finishing on it) or an Activity ID with its start or finish; with Save window and Reset. Each window is shown on the delay curve as a shaded band of the plot area, labelled above the plot, and can be shown or hidden individually in the drawer, or all together with the Windows tick box; windows can be edited or removed. Where the curve is described in the basis of comparison, the windows and the activities defining them are listed. Windows are kept for the programmes in this browser, in saved views and in the work file.

## v69 — 06-Dec-26

**Delay curve: successors marked; forecast in manual lines.** On the delay curve, activities after the selected activity on the path (plotted when Include successors is ticked) are now drawn with a violet triangle marker, and the line running to them in violet, with a legend entry, so that they are distinguished from the path up to the selected activity; the same applies to those points on a manually drawn line. Manually drawn lines now also show forecast sections dashed, as the automatic curve does: each segment of the line takes the style of the point it runs to.

## v68 — 06-Dec-26

**Status bar with the data dates.** A status bar under the title bar now shows, for each programme loaded, its project code, data date and file name (as-planned and as-built, or the programme alone in single-programme mode), with the number of days between the two data dates. It stays in view with the title bar on every page, and notes when the example data is shown.

## v67 — 06-Dec-26

**Work file named after, and saved beside, the as-built programme.** The work file is now named after the as-built programme (the programme, when only one is shown), with a .json extension in place of .xer, and the Save dialog opens in the folder that holds that XER file, so that pressing Save puts the work file beside it. For this, the Choose XER file buttons now use the browser's own file dialog in Chrome and Edge, which tells the tool where the file is; dragging a file in does the same where the browser allows, and the location is kept with Reload last. Open work file also starts in that folder. When programmes are loaded for which a work file is remembered in the browser, a Reopen notice appears at the top of the page to restore it in one click.

## v66 — 06-Dec-26

**Work file: automatic saving to a JSON file.** Views → Save to a work file… links the analysis to a JSON file chosen by the analyst (for example beside the tool's HTML file), with the option of including the programme files. Everything a saved view holds (manual matches, custom activities, date overrides, added relationships, delay curve set-up and categories, filters, selections, colours and settings) is then written to the file automatically about a second after each change, and the time of the last save is shown at the top of the page. Views → Open work file… restores an analysis from its work file (with the programmes, if included) and carries on saving to it; Reopen last work file does so in one step in the same browser. Saving pauses, with a notice, if other programmes are loaded or the browser needs permission again. Requires Chrome or Edge, with the tool opened from its HTML file.

## v65 — 06-Dec-26

**Delay curve table fills the window.** On the Delay curve page, the table of points under the curve now grows to the height of the browser window (below the title bar) before it scrolls, in place of the former fixed height of about ten rows; a short table still takes only the room it needs. The table's column headings stay in view while it is scrolled.

## v64 — 06-Dec-26

**Split view: independent scrolling.** A Linked / Free button in the split view panel sets whether the panel scrolls together with the chart (Linked, the default) or independently (Free), so that a different part of the programme can be viewed in the panel; in Free mode the panel has its own scroll bar. Switching back to Linked realigns the panel with the chart. Selecting a row still selects it in both. The setting is remembered.

## v63 — 06-Dec-26

**Split view: activity IDs and names.** The split view panel now shows the Activity ID and activity name of each row as they appear in the programme shown (as-planned or as-built), so that the as-planned IDs and names can be read beside the comparison; rows not in that programme are marked as such. A second selector in the panel chooses the columns: IDs, names and bars (the default), IDs, names, dates and bars, or IDs, names and dates. Where the panel is too narrow, the name column takes priority over the bars.

## v62 — 06-Dec-26

**Split view: one programme beside the chart.** Split view (Gantt chart toolbar) opens a panel to the left of the chart, taking 25% of the width, which shows one programme on its own: as-planned or as-built, chosen in the panel. The panel has the same rows as the chart, with that programme's start and finish dates and bars on its own timescale fitted to the panel, and scrolls up and down with the chart. Selecting a row in either selects it in both, so that a logic trace can be started from the panel. The divider can be dragged to change the split (double-click to reset to 25%); the setting is remembered. Also, the delay curve category view is now remembered between sessions.

## v61 — 04-Dec-26

**WBS tree shows WBS codes.** The WBS tree now identifies each WBS element by its WBS code as recorded in the programme (for example 3.3.01), and the project node by the project code, in place of the outline position generated by the tool (for example 1.2.1.1). The codes are also used where a WBS selection is described: the WBS tree's focus note, the filter description and the exports. The tree keeps the programme's own WBS order. The outline position remains available in the activity tooltip as the WBS path.

## v60 — 04-Dec-26

**Custom activities: default WBS element.** When a custom activity is added, the WBS element offered is now the one currently selected: that of the row last selected on the Gantt chart (an activity's own WBS element, or the WBS row itself) or, failing that, the WBS element focused or ticked in the WBS tree. It can still be changed in the dialog. Also, Cancel now closes the Add custom activity dialog when the Activity ID has not yet been entered.

## v59 — 04-Dec-26

**Several categories per delay curve point.** A point on the delay curve can now be assigned to more than one category: the Category column of the curve table shows each category as a coloured chip, clicked to add or remove the point. In the Points joined by category view, each category's line runs through the shared point, so that the lines link and fork there; the point is drawn divided into its categories' colours. In the Cumulative contribution view, the whole change in delay at a shared point is attributed to each of its categories, so that the category lines no longer sum to the overall curve once such a point is reached; the basis of comparison lists the shared points and says so. Categories saved by v58 are carried over.

## v58 — 04-Dec-26

**Delay curve categories.** Points on the delay curve can be assigned to user-defined categories (name and colour, set under Categories… on the Delay curve page) in a new Category column of the curve table, in automatic and manual modes. Under Category curves, either each category's points are joined by their own line, or each category's cumulative contribution to the delay is shown: each point's change in delay is attributed to its category, and the category lines sum to the overall curve. The overall curve can be shown or hidden. Categories appear in the legend, the copied table and the exports and, where the curve is described, in the basis of comparison; they are kept in this browser and in saved views.

## v57 — 04-Dec-26

**Custom activities.** Activities that are not in the as-built programme can be added by the analyst (Custom activities… on the Gantt chart toolbar), each with an Activity ID, name, WBS element, start and finish (or a milestone date), predecessors and successors (with type and lag) and a source or reason. They are treated as part of the as-built programme for the comparison and the logic trace, can be matched manually to as-planned activities, and extend the dates of their WBS summary rows. They are flagged on the chart (✚ before the Activity ID, teal row tint, dashed teal outline on the bar, legend entry), listed in the basis of comparison, and kept for the programmes in this browser and in saved views; double-click one on the chart to edit it. Also, the row count above the chart is now kept to one line, so that it no longer shifts the chart between clicks.

## v56 — 04-Dec-26

**Fix: date override from the chart with a logic path showing.** Double-clicking a row now opens the as-built date override panel when a logic path is traced. Previously the first click redrew the chart for the trace, so the browser did not register the double-click; the tool now detects the two clicks itself. Saving an override with a trace showing updates the trace and the chart straight away.

## v55 — 04-Dec-26

**Overridden dates highlighted on the Gantt chart.** Overridden as-built dates are now highlighted in amber on the Gantt chart: in the AB Start and AB Finish columns the overridden date has an amber background and bold text (with the programme date on hover), and on the bar the overridden end has an amber edge and an amber marker, alongside the dashed outline of the programme's own dates. The legend's marker is amber to match. The highlighting carries into the exports.

## v54 — 04-Dec-26

**Override date fields start at the programme's dates.** The start and finish date fields in the as-built date override panel now start at the programme's own dates (or the current override), rather than blank. Only a date changed from the programme's is recorded as an override; a date left unchanged, or cleared, is not overridden, and saving with no change records nothing.

## v53 — 04-Dec-26

**As-built date overrides.** As-built start and finish dates can now be overridden, for example where site records show a different date from the as-built programme. Double-click an activity row on the Gantt chart, or use the new Date overrides… button, to enter override dates and an optional source or reason; blank dates keep the programme's own. Overridden dates are treated as actual dates in the variances, the delay curve and the as-built logic trace. On the chart, an overridden end is marked with a small triangle and the programme's own dates are shown as a dashed outline; the legend, tooltip and an Excel/CSV column describe the override. The Date overrides pop-up lists every override with the programme and override dates and its source, with Edit, Remove, Remove all, and an Activity ID field to add more. The basis of comparison lists each override, the date it replaces and its source. Overrides are kept for the pair of programmes in this browser and in saved views.

## v52 — 04-Dec-26

**Activity ID entry in the matching drawer.** Each box in the manual matching drawer now has an Activity ID entry field as a second way of adding activities, alongside dragging from the Gantt chart. Suggestions from the relevant programme appear while typing; Enter or Add puts the activity in the box, several IDs can be entered at once (separated by commas or spaces), and IDs are matched regardless of case. IDs not found in the programme, or belonging to WBS elements, are reported and left in the field for correction. Activities entered this way need not be shown on the Gantt chart.

## v51 — 04-Dec-26

**Manually matched rows tinted.** Rows matched manually are now lightly tinted (a pale lavender) across the whole row on the Gantt chart, including in the exports, so they stand out from rows matched on Activity ID or name. The tint is shown in the legend against Matched manually. WBS rows keep their band colours.

## v50 — 04-Dec-26

**Fix: matching drawer layout.** Fixed: when the matching drawer held more activities than fit its height, the boxes were squeezed and overlapped one another. The drawer now scrolls, with Reset and Apply kept visible at the bottom. The notes listing activities currently matched on Activity ID (or name) are combined into a single line.

## v49 — 04-Dec-26

**Fix: dragging matched rows into the matching drawer.** Fixed: dragging an activity matched on Activity ID into the manual matching drawer was refused with a message that it was not in the as-planned (or as-built) programme. Rows matched on Activity ID now carry their as-planned and as-built activities, so they can be dragged into either box. The drawer's note that an activity is currently matched on Activity ID now names the activity it is matched to.

## v48 — 04-Dec-26

**Manual matching drawer.** Manual matching now happens in a drawer beside the Gantt chart, opened with the new Match… button; the chart narrows to make room. Activity rows are dragged from the Gantt chart into the drawer's As-planned and As-built boxes (selected rows are dragged together; a matched row contributes its as-planned or as-built activity according to the box). A summary shows the pending match and notes any activity already in a manual match or currently matched on Activity ID or name, and whether Apply will add to an existing match; Reset clears the drawer. A new As-planned-only activities tick box (and matching Show option) shows activities found only in the as-planned programme on the Gantt chart, with their as-planned bars, so that they can be dragged. The Manual matching item in the title bar now opens a pop-up summary of the existing matches, from which each can be checked (shown on the Gantt chart), edited in the drawer, opened on the Relationships page or removed, with save, load and remove-all. The separate Manual matching page and its unmatched lists have been removed.

## v47 — 04-Dec-26

**Delay curve from ticked delays when no logic path is traced.** When no logic path is traced (logic links off, or no activity selected), the automatic delay curve now plots the start and finish delays ticked in the S and F columns against the activities shown on the Gantt chart, joined in date order, instead of asking for a selection. The path-only options are hidden in this case, and the note, footnote and basis of comparison state that the curve has not been derived from a logic path and that the choice of activities is a matter of judgment. Manual drawing uses the same ticked points. Selecting an activity and tracing its logic path plots the path as before. The Automatic button is relabelled from "Automatic (logic path)".

## v46 — 03-Dec-26

**Table of points for the manual delay curve.** In manual mode the table below the curve again lists every available point (those on the automatic curve and its plotted forks) in date order, not only the points on the line. Each row shows an On line tick box, its position in the line, a Label tick box, the delay, the change from the previous point on the line, and whether the point is on the path or a fork. Ticking a point in the table adds it to the line in date order; unticking takes it out; the header box puts every point on the line or clears it. Clicking on the chart still adds points in the order clicked.

## v45 — 03-Dec-26

**Manual delay curve limited to the automatic curve and its forks.** In manual mode, the points available to draw through are now limited to those on the automatic delay curve (the logic path traced to the activity selected on the Gantt chart, with start delays where ticked) and on any forks plotted from it, rather than every activity shown on the Gantt chart. The tooltip names the fork a point lies on. If no automatic curve is available, the page explains that one is needed. Points chosen earlier that are no longer on the automatic curve are left out of the line and noted. The legend, footnote and basis of comparison describe the points as chosen from the automatic curve and its forks, and the curve takes the automatic curve's default title.

## v44 — 03-Dec-26

**Manually drawn delay curve.** The Delay curve page has a switch between Automatic (the logic path, as before and still the default) and Manual. In manual mode the activities shown on the Gantt chart are plotted as an x-y scatter of delay against as-built date (finish delays, and start delays where ticked), and the line is drawn by clicking points in sequence; hovering over a point shows its Activity ID, name and delay, and clicking a point already on the line takes it out. Undo last point, Clear line and Finish drawing / Edit line buttons control the drawing, and once finished the points not on the line can be shown or hidden. The table lists the line in sequence, with labels and an x to take out a point, and the copied table, exports and basis of comparison describe the manually drawn line, stating that the selection and order of points are a matter of judgment rather than derived from the programme logic. The manual line is kept in saved views.

## v43 — 03-Dec-26

**Saved views.** A new Views menu in the title bar saves the display set-up for the loaded programmes as a JSON file, and loads it again. A view records the page shown; the filters, sort, columns, timescale, WBS tree and level, logic and critical path settings; the selected activities, export ticks and start and finish delay ticks; the delay curve settings, labels and forks; report sizing, colours and column widths; manual matches, added relationships and the Relationships page layout; and the projects and data dates it was saved for. The programme files can optionally be included, so that one file restores the programmes and the view together. Loading a view onto different programmes lists the differences and asks before applying it. "Reload last programmes" is now labelled "Reload last". Also fixed: editing a manual match no longer resets the start and finish delay ticks, chosen forks or WBS level setting.

## v42 — 03-Dec-26

**Editing manual matches.** Manual matches can now be changed without removing and recreating them. Each match has an Edit button, which loads its activities into the selection (with the lists widened to include already-matched activities) so that activities can be added or taken out by clicking them, followed by Update match or Cancel. Each activity in a one-to-several match has an × to take it out of the match directly, and selected activities have an × to deselect them. Matching an activity that is already the single side of an existing match now adds the new activities to that match, rather than creating a second, conflicting match.

## v41 — 03-Dec-26

**Start and finish delay tick boxes.** Each activity now has a pair of Delay tick boxes, S (start) and F (finish), beside the Export tick box on the Gantt chart, with header boxes to set all rows shown. They control both the variance figures on the bars (the finish variance at the bar end, and the start variance at the bar start with a dotted line from the as-planned to the as-built start) and the points plotted on the delay curve. Finish only is the default, so existing charts are unchanged. The delay curve table has matching Start and Finish columns, kept in step with the Gantt chart, and lists each plotted delay with a Delay at column. Start and finish delays are joined in one line in date order, with start delays marked by square points. The legend, curve labels, copied table and basis of comparison describe the start delays where selected.

## v40 — 03-Dec-26

**WBS tree: level selector and Activities tick box.** The level dropdown on the WBS tree now controls only which WBS element rows are shown (all levels, level 1 only, or levels 1 to n), rather than collapsing the tree, and it stays set until changed. A new Activities tick box beside it shows or hides the activity rows independently, so that, for example, WBS levels 1 to 3 with Activities unticked gives a summary chart of WBS element rows only. Both settings are recorded among the display limits in the basis of comparison.

## v39 — 03-Dec-26

**Outputs page: page size box, selection and Export button.** The report sizing options now sit in their own Page size box, applying to both the Gantt chart and delay curve images. Clicking an output option (Gantt chart PNG, PDF or SVG; variance table Excel, CSV or copy; delay curve PNG, SVG or copy; basis statement) now selects it and changes the preview to match, without exporting. The preview shows the exported chart pages, the delay curve image, the table to be exported or copied, or the basis statement. A dedicated Export button, labelled with the selection (for example "Export delay curve (PNG)"), carries out the export or copy.

## v38 — 03-Dec-26

**Pages and frozen title bar.** The tool is now split into pages, reached from a title bar that stays at the top of the window: Load programmes, Reload last programmes, Gantt chart, Manual matching, Delay curve, Relationships, Outputs and Basis of comparison, with the page width setting. The explanatory subtitle has been removed. The delay curve has its own page (still drawn from the activity selected on the Gantt chart), with a tick box to describe it in the basis of comparison. The new Outputs page brings together the report sizing settings, the chart, table, delay curve and basis exports, and a page-by-page preview of the exported chart. "Load example programmes" has moved to the Load programmes page. In single-programme mode the Manual matching and Delay curve pages are hidden.

## v37 — 02-Dec-26

**Single-programme mode.** New "Show a single programme" option in the setup panel: load one XER and display it as a Gantt chart on its own, with the comparison functions (variances, delay curve, as-planned bars, manual matching, comparison filters and columns) hidden. Logic tracing, critical path, WBS tree, filters, the activity ID search, the relationships page and all exports remain available, with the summary tiles, legend, tooltip, export caption, spreadsheet columns and basis of presentation reworded for a single programme. The mode is remembered by "Reload last programmes".

## v36 — 02-Dec-26

**Manual matching help text corrected.** The Manual matching panel's description now says that manual matches are applied first and take precedence over matching on Activity ID or name (the behaviour since v26), rather than only that they are applied before name matching.

## v35 — 02-Dec-26

**Basis states filters and export exclusions.** The basis of comparison now includes a paragraph stating any limits on the rows displayed (search terms, Activity ID filter, Show filter, minimum finish variance, row type, WBS level, WBS tree selection and focus, collapsed WBS elements, and “Path rows only”), how many displayed rows have been excluded from export, and how many rows are shown or exported out of the whole comparison. Previously this appeared only in the export footnote. The basis now refreshes with each filter change, Activity ID filter terms are quoted as typed, and the manual match paragraph no longer says the matched activities do not share an Activity ID (since v26 they may).

## v34 — 02-Dec-26

**Name-match count corrected.** Fixes the summary tile and basis statement count of activities matched on name, which since v26 also counted activities matched manually (for example “5 on name” where there were 3 manual matches and 1 name match). The matching itself was unaffected.

## v33 — 02-Dec-26

**Split-package forks on the delay curve.** Where an as-planned activity on the plotted path has been matched manually to several as-built activities (a one-to-many split), the other parts of that package are now offered as forks. Each is drawn as a separate line from the last plotted activity on the path before the package to the part’s own point (its as-built finish and its finish variance against the whole of the as-planned package), without needing to rejoin the path. The Forks list has a new Show option, defaulting to “Split packages only” when any exist, with “All forks” to include forks that leave and rejoin the path; split forks are named “Split of A2040: A4010 from A2020” in the list, legend, table and Copy table, and the basis statement describes them separately.

## v32 — 02-Dec-26

**Forks limited to branches that leave and rejoin the path.** The delay curve’s Forks list now offers only forks that diverge from the plotted path at one of its activities and rejoin it at a later activity. Branches that start elsewhere and merely converge into the path are no longer offered. Each fork is now listed by where it leaves the path, the predecessor through which it rejoins, and the activity it feeds (for example “from A4000 via A4010 into A5010”), and the basis statement records the limitation.

## v31 — 02-Dec-26

**Reload last programmes.** New “Reload last programmes” button at the top of the page reopens the two programmes last compared, with the same projects, date bases and matching options, in one click. Because a web page cannot reopen files on disk by itself, the tool keeps a copy of the two XER files in this browser’s own storage on this computer each time programmes are compared; the button’s tooltip names the files and when the copy was kept, and notes that a file changed on disk since must be loaded again. A new tick box in Load programmes (on by default) controls this; unticking it removes the stored copy. Manual matches and added relationships for the pair are restored as before.

## v30 — 02-Dec-26

**Forks list shows only plottable forks.** The delay curve’s Forks list now offers only forks that have at least one activity that can be plotted (with an as-planned and an as-built finish, and shown on the Gantt where “Shown rows only” is ticked) before the fork rejoins the path. Forks with nothing to plot, for example a branch of activities not yet finished, are no longer listed, and the list heading counts only the forks offered.

## v29 — 02-Dec-26

**Fork tick boxes fixed.** Fixes v28: ticking or unticking an individual fork in the delay curve’s Forks list had no effect (only the Equal alternatives only, All and None buttons worked), because the fork’s internal identifier contained a character that the browser alters when it is written into the page. Individual tick boxes now plot and remove forks as intended, and the Forks list stays open or closed as you leave it.

## v28 — 02-Dec-26

**Forked delay curves.** The delay curve can now show forks. A new Forks list in the delay curve panel names every other predecessor that feeds an activity on the plotted path (for example “via A4010 into A5010”), flagging equal alternatives. Tick a fork, or use “Equal alternatives only”, “All” or “None”, to plot it as a separate coloured line: it is traced back from that predecessor by the same rule as the path (shortest, longest or lowest float) until it rejoins the path, and drawn from the point where it leaves the path, through its activities, to the activity it feeds. Each fork has a legend entry and its own section in the curve table, with Label tick boxes (also in Copy table); its first point is labelled by default under “Where delay changes”. The basis statement lists each fork and how it was traced. Forks honour “Shown rows only”.

## v27 — 02-Dec-26

**Activity ID search.** New “Activity ID” box beside Find filters the chart on Activity ID only (as-built and as-planned IDs, and WBS codes for WBS rows), without matching names or WBS paths. Separate several IDs with spaces or commas; a partial ID matches any ID containing it; * and ? are wildcards (A20* matches IDs starting A20); a term starting with - excludes. It combines with Find and the other filters, and is stated in the export filter description. The Manual matching lists each gain a matching “Activity ID” box beside their existing filter.

## v26 — 02-Dec-26

**Manual matching of any activity.** Manual matching is no longer limited to unmatched activities. A new option in the Manual matching panel lists every as-planned and as-built activity, with a column showing its current match (by ID, name or manually), so that a wrong match on Activity ID or name can be overridden, or an activity that kept its ID can be split or combined with others (for example, as-planned A2020 matched to as-built A2020 and A2035). Manual matches are now applied first and take precedence over matching on Activity ID and name; any activity left without its ID twin as a result is treated as unmatched, reported when the match is made, and named in the basis statement. As-planned activities left unmatched by an override no longer pick up the logic of an as-built activity that shares their ID.

## v25 — 02-Dec-26

**Relationships page and drag-to-match.** New Relationships page (button beside Logic links, and on each manual match) for adding relationships that neither programme records, for example where activities were renumbered, divided or combined. It opens on the selected rows or the chosen match, with their predecessors and successors, as a canvas of activity boxes showing as-built (solid), as-planned (dotted) and added (dashed amber) links. Drag from the dot on an activity to another activity to add a relationship to the as-built or as-planned logic; set its type (FS, SS, FF, SF), lag and an optional note in the side table. Activities can be moved, removed from the canvas, added by ID or name, or expanded by double-click. Added relationships are kept for each pair of projects in the browser, are drawn as dashed amber links on the Gantt (with a legend entry and “(added)” in the tooltip), are used in path tracing and the delay curve, and are listed in the basis statement with any note. In the Manual matching lists, an activity can now be dragged onto one in the other list to match them (or a selected group onto a single activity).

## v24 — 02-Dec-26

**One-to-several manual matches.** Manual matching now allows one activity to be matched to several on the other side: one as-planned activity to several as-built activities (for example, where planned work was carried out in stages), or several as-planned activities to one as-built activity. Select several rows in one of the “only” lists and one in the other, then Match. Each of the several activities is shown on its own row, numbered within the group (for example “A2035 ↔ A3030 [1/2]”), and compared separately against the whole of the single counterpart. As-planned logic is carried to each part where several as-planned activities are merged, and to the first part where one is split. The tooltip, legend, panel list (with the match type, such as “1 to 2”), saved files and basis statement describe the grouping, including that the single counterpart is counted once for each part in the summary figures.

## v23 — 02-Dec-26

**Manual matching.** New Manual matching panel, beneath the chart, pairs an activity that appears only in the as-planned programme with one that appears only in the as-built programme, where they represent the same work but share neither an Activity ID nor a matched name. Click an activity in each of the “only” lists (each now has a filter box), then Match. Matched rows show as “as-built ID ↔ as-planned ID”, carry the as-planned logic across, and are counted in the summary; a new “Matched manually” filter, legend entry, tooltip line and Excel/CSV match basis (“Manual match”) identify them. Manual matches are applied before name matching, are kept for each pair of projects in the browser, and can be saved to and loaded from a JSON file; any saved pair that can no longer be applied is reported. The basis statement lists each manual pair and records that it reflects the judgement of the person preparing the comparison, not the programme data.

## v22 — 02-Dec-26

**As-built-only activities as interpolated points on the delay curve.** Refines v21. Instead of a vertical mark on the date axis, each as-built-only activity on the path is now a distinct point on the curve: a grey diamond (hollow, in the forecast colour, where the date is a forecast) at its as-built finish date, with the delay read off the straight line between the adjacent plotted activities by linear interpolation, or held at the delay of the nearest plotted activity where it falls before the first or after the last. The line and the other points are unchanged. The points can be labelled like any other (callout “As built only date, ≈ +N d (interpolated)”), are labelled by default except under “Selected activity only”, and the curve table shows the interpolated value with a Label tick box. The basis statement records that the value is a graphical device, not a calculated delay. The “As-built-only markers” tick box still turns them off.

## v21 — 02-Dec-26

**As-built-only activities marked on the delay curve.** Activities on the traced path that exist only in the as-built programme, which have no as-planned finish and so no delay, were previously omitted from the delay curve. They are now marked on the date axis, in the manner of the data date: a dash-dot vertical line at the as-built finish (or start, if no finish is recorded) with a triangle at the axis and the Activity ID beside it; forecast dates are hollow and in the forecast colour. The marks work whether or not “As-built-only activities” is on for the Gantt, and widen the date range if needed. A new “As-built-only markers” tick box turns them off. They are listed under their own heading in the curve table with a tick box each (also in Copy table), have a legend entry, and are described in the basis statement. Callout labels avoid the marks, and the curve legend wraps to a second line when needed.

## v20 — 02-Dec-26

**Equal alternatives flagged on traced paths.** Where the longest or lowest float path through the selected activity has a tie, for example two parallel activities of identical length, or two predecessors with the same total float, the tool now flags it instead of choosing silently. The path activity the trace took is marked with a filled amber diamond, and each equally ranked alternative with a hollow amber diamond; “Path rows only” keeps the alternatives in view. The status line counts the ties, the tooltip names the alternative, the delay curve table gains an “Equal alternative” column (also in Copy table), the chart legend and image exports include both markers, and the basis statement lists each alternative and states how the trace chose between them. Ties among completed activities with no recorded float are not flagged under the lowest float path.

## v19 — 02-Dec-26

**Clear selection button.** New “Clear selection” button beside the Logic links options clears every selected row in one step, and with it the traced logic, the path count and the delay curve selection. The button shows how many rows are selected and is greyed out when none are. Pressing Esc does the same when no menu is open and the cursor is not in a text box.

## v18 — 01-Dec-26

**Delay curve limited to rows shown.** New “Shown rows only” tick box in the delay curve panel confines the curve to the path activities currently shown on the Gantt chart, after the WBS tree, search, filters and other display settings are applied. Path activities not shown are omitted from the curve and its table, the panel note counts them, the curve caption notes the limitation, and the basis statement lists the omitted Activity IDs. The curve now also refreshes when the filters leave no rows shown. The setting is remembered.

## v17 — 01-Dec-26

**Delay curve: calculated v forecast, data date.** Delay from actual finishes is drawn as a solid “Calculated delay” line with filled points; delay from forecast finishes as a dashed light-blue “Forecast delay” line with hollow points, continuing from the last calculated point. The as-built data date is drawn as a dotted vertical line when it falls within the plotted period. Labels are boxed callouts with leader lines reading “ID, name” and “Calculated/Forecast delay date, N d”. Centred legend with the three series; path description beneath. Forecast colour added to Colours. Basis statement updated.

## v16 — 01-Dec-26

**Choose which delay curve points are labelled.** The delay curve table has a Label tick box per plotted activity, plus label all/none in the header. Changing a tick switches the Labels setting to the new “Chosen in table” option, starting from the labels already shown; choosing another Labels option restores that rule. Labels that cannot be placed without overlapping are flagged “no room” in the table. Copy table adds a Labelled column. The label selection resets when new programmes are loaded.

## v15 — 30-Nov-26

**Critical path highlight.** New Critical path option (as-planned, as-built or both) highlights critical activities: as-planned bars outlined and as-built bars filled in a critical colour, with a red marker beside the row. Critical is determined by the programme’s own P6 setting (total float threshold or longest path, read from the XER), or by a chosen total float threshold in days, or by the P6 longest path flag. Status line counts critical activities; new “Critical activities” filter; tooltip, legend, image exports, Excel/CSV (Critical and P6 Longest Path columns) and the basis statement updated. Critical colour added to Colours. Example programmes now carry a critical path.

## v14 — 30-Nov-26

**Choose which delay curve activities are plotted.** The delay curve table has a Plot tick box per activity, plus tick/untick all in the header. Unticked activities stay in the table (dimmed) but are left off the curve; “Change” is measured from the previous plotted point. The curve legend notes how many were excluded, Copy table adds a Plotted column, and the basis statement lists the excluded Activity IDs. The selection resets when new programmes are loaded.

## v13 — 17-Nov-26

**Delay curve; export heading and layout.** New “Delay curve” option plots delay (finish variance, in the current measure) against as-built finish date for each activity on the traced logic path (shortest, longest or lowest float) up to the selected activity, optionally including successors. Points are joined by straight lines, forecast finishes are hollow, labels avoid overlaps, and the panel has an editable heading, a points table (Copy table) and its own SVG/PNG exports at the report size. Basis statement describes the method. Image exports now show only a customisable heading above the chart; the legend, rows/filters, source files, data dates and notes appear once, under the chart on the last page. Example data: restored the renumbered activity’s predecessor link.

## v12 — 17-Nov-26

**Report export column headings fit.** In report-sized exports, column headings are printed at the minimum text size, but the column widths were fixed, so headings such as “AP DUR” and “AB DUR” ran together. Each column is now widened to its heading as printed, and the timescale header is clipped to the timeline width. The source line now separates the as-planned and as-built files with “ · ”.

## v11 — 17-Nov-26

**Fit to rows shown: stale label margin removed.** Completes the v10 fix. The right-hand margin kept clear for bar-end labels only ever grew, so after zooming or viewing the whole programme, “Fit to rows shown” could still pad the timeline by years. The margin is now re-measured on every redraw, from the labels alone (not gridlines). The week timescale now starts at 3.2 px per day (previously 2.2), so week labels are only used when they fit.

## v10 — 17-Nov-26

**Fit to rows shown follows the WBS selection.** “Fit to rows shown” now sizes the timeline to the dates of the rows displayed after WBS tree ticks, WBS focus and other filters. Previously the data date line was always kept in view, which stretched the timeline beyond the selected rows. The data date line is still drawn when it falls within the fitted range, and “Fit to window” still includes it.

## v9 — 12-Nov-26

**As-built-only activities.** New “As-built-only activities” option shows activities (and WBS elements) that exist only in the as-built programme, with their as-built bars, logic links and an “as-built only” label. No variance is calculated for them and they are excluded from the summary figures. New filter for as-built-only rows; WBS tree counts, tooltip, Excel/CSV status and match basis, export legend and basis statement updated.

## v8 — 11-Nov-26

**Lowest float path.** New logic option traces through selected activities by stepping to the lowest-total-float predecessor and successor, using float recorded in the XER. Ties and completed activities follow driving dates. Status line shows the float range; tooltip shows baseline and update float; basis statement describes the method and notes it is not P6 multiple float path.

## v7 — 10-Nov-26

**Export header and legend.** Option to omit the title, row/filter summary and source block from image exports. Legend moved below the chart; legend and footnote wrap in screen-size exports. Page numbers move to the footer when the header is off.

_File rebuilt from the nearest saved copy by reversing later changes; the original was not retained by the artifact host._

## v6 — 10-Nov-26

**Report-sized figures.** PNG/SVG/PDF laid out for a set printed width (A4 portrait 150 mm or 160 mm, A4 landscape 247 mm) and minimum text size (default 8 pt), in Arial. Readability check in the Export menu. SVG sized in mm; PNG at 300 dpi with resolution metadata; long charts split into pages with repeated headings; PDF on A4.

_File rebuilt from the nearest saved copy by reversing later changes; the original was not retained by the artifact host._

## v5 — 10-Nov-26

**WBS tree tick boxes.** Tri-state tick boxes display only ticked WBS elements and their activities; “Show all” clears. Selection is stated in export headers.

## v4 — 10-Nov-26

**Layout.** As-planned-only and as-built-only tables share the full page width; basis of comparison text runs full width.

_File rebuilt from the nearest saved copy by reversing later changes; the original was not retained by the artifact host._

## v3 — 10-Nov-26

**Display aligned with Excel tool v11.** Work Sans font, page-width selector, resizable WBS tree, chart re-fits on resize. P6 date field names shown on date columns, legend, tooltip and table headers; late-date sentence in basis statement. Data date moved into the Latest finish tile.

_File rebuilt from the nearest saved copy by reversing later changes; the original was not retained by the artifact host._

## v2 — 10-Nov-26

**Activity name fallback matching.** Optional matching on identical activity name (or name within the same WBS element) for activities unmatched on ID, only where the name is unique in both programmes. Name matches flagged (≈), filterable, and stated in exports and the basis statement. Example update renumbers one activity to demonstrate.

## v1 — 10-Nov-26

**First XER version.** Reads baseline and update .xer files directly (PROJECT, CALENDAR, PROJWBS, TASK, TASKPRED, SCHEDOPTIONS); project picker for multi-project files; date basis per side; WBS summary rows matched on WBS code; relationships with lags converted from hours; P6 calendar working-day measure; forecast dates shown pale and marked “fcst”; data date line; activity type, P6 status, calendar and total float in tooltip and table; basis statement rewritten for XER sources.

_File rebuilt from the nearest saved copy by reversing later changes; the original was not retained by the artifact host._
