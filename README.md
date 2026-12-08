# Gantt Comparison Tool — As-Planned v As-Built (P6 XER)

A standalone HTML tool that compares a baseline (as-planned) and an update or as-built Primavera P6 programme, read directly from `.xer` files. Activities are matched on Activity ID and shown on a comparative Gantt with start, finish and duration variances, WBS bands, logic tracing, critical path, a delay curve, report-sized exports and a Basis of comparison statement in Australian legal register.

**Current version: v86 (08-Dec-26)**

## Using it

Open [`apab-xer.html`](apab-xer.html) in a browser (Chrome or Edge recommended). Load the baseline and update `.xer` files in **Load programmes**. Files are read in the browser only and are not uploaded anywhere. The Excel and PDF exports load their libraries from cdnjs.cloudflare.com, so they need an internet connection.

## Source files (split-files branch)

On this branch the tool's source is split into three files in `src/`, formatted with [Prettier](https://prettier.io) and commented so that each part's purpose is clear:

| Path | Contents |
| --- | --- |
| `src/index.html` | The page markup, with a comment on each main block (dialogs, top bar, each page, drawers). It links `styles.css` and `app.js`, and loads the Excel and PDF libraries and the fonts from their CDNs as before |
| `src/styles.css` | The styles, in 26 numbered sections listed at the top of the file. The rules keep their original order, because later rules override earlier ones |
| `src/app.js` | The script, in 43 numbered sections listed at the top of the file (reading XER files, comparison, overrides, the Gantt chart, the delay curve, exports, views, the work file, undo and so on), with a one-line description above each function |

To use the split version directly, keep the three files together in one folder and open `src/index.html` in Chrome or Edge.

To produce the single self-contained file, run:

```
python3 build.py            # writes apab-xer.html
python3 build.py out.html   # or to another path
```

`build.py` puts the styles and the script inline in place of the tags that load them. The formatting and comments change only layout: the script's syntax tree and the style rules are identical to the released version they were made from (now v86), and the built page renders identically.

To reformat after editing, with Prettier installed (`npm i -g prettier`), use the settings in `.prettierrc.json`:

```
prettier --write src/
```

## Repository layout

| Path | Contents |
| --- | --- |
| `apab-xer.html` | The current version of the tool |
| `versions/apab-xer-vN.html` | Each released version as a standalone file |
| `versions/apab-xer-version-history.html` | Version history page linking the version files |
| `CHANGELOG.md` | Changes in each version, newest first |

Each version is also a commit titled `vN: …` and dated to its release, so the commit history matches the changelog. Version tags (`v1` … `v17`) can be added from a local clone with `git tag vN <commit>` and `git push origin --tags`.
