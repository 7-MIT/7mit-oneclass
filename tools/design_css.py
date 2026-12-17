#!/usr/bin/env python3
"""Hasilkan public/assets/design.7mit.css dari design/tokens.json + design/bundle.css (sistem desain design.7mit)."""
import json, re
t = json.load(open('design/tokens.json'))
themes = [x['id'] for x in t['color']['themes']]
def val(v, th): return v if isinstance(v, str) else v.get(th, v[themes[0]])
def col(v, th):
    x = val(v, th); m = re.fullmatch(r'\{(.+)\}', x); return 'var(--%s)' % m.group(1) if m else x
def block(th):
    return ''.join('--%s:%s;' % (c['name'], col(c['value'], th)) for c in t['color']['tokens']) + \
           ''.join('--%s:%s;' % (c['name'], val(c['value'], th)) for c in t['shadow']['tokens'])
light, dark = themes[0], themes[1]
css = '/* design.7mit — dihasilkan dari design/tokens.json (tools/design_css.py). Jangan diedit langsung. */\n'
css += ':root,[data-theme="%s"]{color-scheme:light;%s}\n' % (light, block(light))
css += '@media (prefers-color-scheme: dark){:root:not([data-theme="%s"]){color-scheme:dark;%s}}\n' % (light, block(dark))
css += '[data-theme="%s"]{color-scheme:dark;%s}\n' % (dark, block(dark))
css += ':root{%s--font-display:%s;--font-sans:%s;}\n' % (
    ''.join('--%s:%s;' % (c['name'], c['value']) for f in ('spacing', 'radius') for c in t[f]['tokens']),
    t['type']['families']['display'], t['type']['families']['sans'])
bundle = open('design/bundle.css').read() + '\n' + open('design/compat.css').read()
imp = re.match(r'@import url\([^)]*\);\s*', bundle)
css = (imp.group(0) if imp else '') + css + bundle[imp.end():] if imp else css + bundle
open('public/assets/design.7mit.css', 'w').write(css)
print('design.7mit.css', len(css))

# Versi ber-scope untuk dipakai di dalam OneClass: token hanya berlaku di dalam .k7ds supaya tidak bentrok
# dengan variabel workspace (--surface, --line, --ink, ...). Tanpa @import font (font sudah dimuat) dan tanpa aturan body.
scoped = '/* design.7mit (ber-scope .k7ds) — dihasilkan oleh tools/design_css.py. Jangan diedit langsung. */\n'
scoped += '.k7ds{color-scheme:light;%s%s--font-display:%s;--font-sans:%s;font-family:var(--font-sans);color:var(--ink)}\n' % (
    block(light), ''.join('--%s:%s;' % (c['name'], c['value']) for f in ('spacing', 'radius') for c in t[f]['tokens']),
    t['type']['families']['display'], t['type']['families']['sans'])
scoped += 'html[data-theme-resolved="dark"] .k7ds,html[data-theme="dark"] .k7ds{color-scheme:dark;%s}\n' % block(dark)
body = bundle[imp.end():] if imp else bundle
body = re.sub(r'(?m)^body\s*\{[^}]*\}\s*', '', body)
body = re.sub(r'\[data-theme="dark"\] (\.m7-[^{,]+)', r'html[data-theme-resolved="dark"] .k7ds \1,html[data-theme="dark"] .k7ds \1', body)
open('public/assets/design.7mit.scoped.css', 'w').write(scoped + body)
print('design.7mit.scoped.css', len(scoped + body))
