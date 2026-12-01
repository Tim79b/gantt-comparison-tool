# Example programmes

Illustrative Primavera P6 XER files for demonstrating the As-Planned v As-Built (P6 XER) tool. They describe a fictional project, **Northern Arterial Road Upgrade – Stage 2**, and do not relate to any actual project.

| File | Project | Data date | Activities | Relationships |
| --- | --- | --- | --- | --- |
| `NAR2-BL01 baseline (illustrative).xer` | NAR2-BL01 (baseline) | 03-Feb-25 | 484 | 772 |
| `NAR2-U14 update (illustrative).xer` | NAR2-U14 (update 14) | 03-Nov-25 | 489 | 778 |

Load the baseline as the as-planned programme and the update as the as-built programme, choosing “Actual dates, otherwise forecast” as the as-built date basis.

Scenarios built in: late native vegetation permit; wet-weather earthworks overruns (Sections A–E); unforeseen rock in Section C and contaminated soil in Section F (as-built-only activities); a variation culvert in Section D; deferred rail possession for Bridge 2 girder erection (drives the update's critical path); Bridge 2 deck pour split into two stages with new IDs (one-to-several match; stage 2 left without a successor); Section G subbase and base combined (several-to-one match); Section D stormwater pipes renumbered (name match); Section H planting renumbered and its old ID reused for rock armour (wrong ID match to override); Section B lighting poles deleted (as-planned only); identical parallel pier chains on both bridges (equal alternatives); three calendars (5-day, 6-day earthworks, 7-day curing).

`gen_example.py` regenerates both files: `python3 gen_example.py <output folder>`.
