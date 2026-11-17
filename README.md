# Gantt Comparison Tool — As-Planned v As-Built (P6 XER)

A standalone HTML tool that compares a baseline (as-planned) and an update or as-built Primavera P6 programme, read directly from `.xer` files. Activities are matched on Activity ID and shown on a comparative Gantt with start, finish and duration variances, WBS bands, logic tracing, critical path, a delay curve, report-sized exports and a Basis of comparison statement in Australian legal register.

**Current version: v13 (17-Nov-26)**

## Using it

Open [`apab-xer.html`](apab-xer.html) in a browser (Chrome or Edge recommended). Load the baseline and update `.xer` files in **Load programmes**. Files are read in the browser only and are not uploaded anywhere. The Excel and PDF exports load their libraries from cdnjs.cloudflare.com, so they need an internet connection.

## Repository layout

| Path | Contents |
| --- | --- |
| `apab-xer.html` | The current version of the tool |
| `versions/apab-xer-vN.html` | Each released version as a standalone file |
| `versions/apab-xer-version-history.html` | Version history page linking the version files |
| `CHANGELOG.md` | Changes in each version, newest first |

Each version is also a tagged commit (`v1` … `v13`), dated to its release, so `git checkout v8` restores the tool as it stood at v8.
