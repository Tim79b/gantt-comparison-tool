#!/usr/bin/env python3
"""Build the standalone tool from the split sources.

    python3 build.py [output]        (default output: apab-xer.html)

src/index.html  the page markup, which links styles.css and app.js
src/styles.css  the styles (the first rule set is the base reset)
src/app.js      the script

The build puts the styles and script back inline, so the output is a single
self-contained HTML file, identical in layout to the released versions.
"""
import sys, pathlib
S = pathlib.Path(__file__).resolve().parent / 'src'
html = (S / 'index.html').read_text(encoding='utf8')
css = (S / 'styles.css').read_text(encoding='utf8')
js = (S / 'app.js').read_text(encoding='utf8')

HEAD_RESET = '/* Base reset (as supplied with the published artifact) */\n'
SPLIT = '\n\n/* Tool styles */\n'
assert css.startswith(HEAD_RESET) and SPLIT in css, 'styles.css must keep its two section comments'
reset, tool = css[len(HEAD_RESET):].split(SPLIT, 1)
reset = reset.strip('\n')
tool = tool[:-1] if tool.endswith('\n') else tool
js = js[:-1] if js.endswith('\n') else js
if '</script' in js.lower():
    sys.exit('app.js contains "</script", which would end the inline script early')

LINK = '<link rel="stylesheet" href="styles.css">'
SCRIPT = '<script src="app.js"></script>'
assert html.count(LINK) == 1 and html.count(SCRIPT) == 1, 'index.html must link styles.css and app.js once each'
lines = html.split('\n')
lines[0] = lines[0].replace(LINK, '<style>' + reset + '</style>')
# the tool styles go after the head links (line 6) and before the library scripts, as in the released files
i = next(n for n, l in enumerate(lines) if l.startswith('<script src="https://cdnjs'))
lines[i:i] = ['<style>', tool, '</style>']
j = lines.index(SCRIPT)
lines[j:j + 1] = ['<script>', js, '</script>']
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parent / 'apab-xer.html')
out.write_text('\n'.join(lines), encoding='utf8')
print(f'built {out} ({out.stat().st_size:,} bytes)')
