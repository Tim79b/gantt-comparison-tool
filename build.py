#!/usr/bin/env python3
"""Build the single-file tool from the split sources.

    python3 build.py [output]        (default output: apab-xer.html)

    src/index.html   the page markup; it links styles.css and app.js
    src/styles.css   the styles
    src/app.js       the script

The build puts the styles and the script inline, in place of the <link> and <script src> tags that load
them, so the output is one self-contained HTML file that runs without the other two files.
"""
import sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / 'src'

html = (SRC / 'index.html').read_text(encoding='utf8')
css = (SRC / 'styles.css').read_text(encoding='utf8').rstrip('\n')
js = (SRC / 'app.js').read_text(encoding='utf8').rstrip('\n')

# Text that would end an inline block early cannot be inlined.
if '</style' in css.lower():
    sys.exit('styles.css contains "</style", which would end the inline styles early')
if '</script' in js.lower():
    sys.exit('app.js contains "</script", which would end the inline script early')

LINK = '<link rel="stylesheet" href="styles.css" />'
SCRIPT = '<script src="app.js"></script>'
for tag in (LINK, SCRIPT):
    if html.count(tag) != 1:
        sys.exit(f'index.html must contain {tag} exactly once')

# A replacement function keeps any backslashes in the CSS or script exactly as written.
html = html.replace(LINK, '<style>\n' + css + '\n</style>')
html = html.replace(SCRIPT, '<script>\n' + js + '\n</script>')

out = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'apab-xer.html'
out.write_text(html, encoding='utf8')
print(f'built {out} ({out.stat().st_size:,} bytes)')
