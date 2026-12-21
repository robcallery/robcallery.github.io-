"""Add the cookie-consent / Google Analytics loader (/consent.js) to site pages.
    python3 _tools/consent_tag.py          # tag every page that hasn't got it
kit.write() calls tag() on every page the other tools write, so new posts are tagged automatically.
Pages left untagged: OBS overlays (/stream/, /starting-soon.html), the home hub and hotel TV screens and the
private Disney pages behind Cloudflare Access."""
import os, sys
TAG = '<script src="/consent.js" defer></script>'
SKIP = ('stream/', 'starting-soon.html', 'homehub/', 'hotel/', 'disney/index.html', 'travel-guides/disney/')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def wanted(rel):
    rel = rel.replace(os.sep, '/').lstrip('./')
    return rel.endswith('.html') and not rel.startswith(SKIP)

def tag(rel, text):
    if not wanted(rel) or 'consent.js' in text or '</head>' not in text: return text
    return text.replace('</head>', TAG + '\n</head>', 1)

if __name__ == '__main__':
    n = 0
    for d, dirs, files in os.walk(ROOT):
        dirs[:] = [x for x in dirs if not x.startswith(('.', '_', 'node_modules'))]
        for f in files:
            p = os.path.join(d, f); rel = os.path.relpath(p, ROOT)
            if not f.endswith('.html'): continue
            t = open(p, encoding='utf-8').read(); u = tag(rel, t)
            if u != t: open(p, 'w', encoding='utf-8').write(u); n += 1
    print(n, 'pages tagged')
