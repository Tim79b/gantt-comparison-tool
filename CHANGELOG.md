# Changelog

All versions of the As-Planned v As-Built (P6 XER) tool, newest first. Each version is tagged in this repository (`v1` … `v2`) and kept as a standalone file in [`versions/`](versions/).

## v2 — 10-Nov-26

**Activity name fallback matching.** Optional matching on identical activity name (or name within the same WBS element) for activities unmatched on ID, only where the name is unique in both programmes. Name matches flagged (≈), filterable, and stated in exports and the basis statement. Example update renumbers one activity to demonstrate.

## v1 — 10-Nov-26

**First XER version.** Reads baseline and update .xer files directly (PROJECT, CALENDAR, PROJWBS, TASK, TASKPRED, SCHEDOPTIONS); project picker for multi-project files; date basis per side; WBS summary rows matched on WBS code; relationships with lags converted from hours; P6 calendar working-day measure; forecast dates shown pale and marked “fcst”; data date line; activity type, P6 status, calendar and total float in tooltip and table; basis statement rewritten for XER sources.

_File rebuilt from the nearest saved copy by reversing later changes; the original was not retained by the artifact host._
