#!/bin/bash
# Prépare une version de l'app avec des patients fictifs : prepare.sh <dist> <nom> [translucide]
set -euo pipefail
python3 - "$@" <<'PY'
import json, pathlib, re, sys
dist, name, *old = sys.argv[1:]
root = pathlib.Path(dist)
base = dict(dateNaissance='01/01/1980', bilanType='genou', zone='Genou Droit', zoneCount=1, status='complet', evn=6, sexe='masculin', bilanData={'douleur': {'evnPire': '7'}})
people = [('MARTIN', 'Luc'), ('PETIT', 'Anne'), ('DURAND', 'Paul'), ('LEROY', 'Marie'), ('ROUX', 'Jean'), ('FABRE', 'Lucie'), ('GARNIER', 'Hugo'), ('BLANC', 'Emma')]
db = [dict(base, id=i + 1, nom=n, prenom=p, dateBilan='%02d/12/2026' % (i + 10)) for i, (n, p) in enumerate(people)]
store = {'physio_tutorial_done': 'true', 'physio_db': json.dumps(db), 'physio_profile': json.dumps({'nom': 'TEST', 'prenom': 'Camille', 'plan': 'pro'})}
seed = '<script>if(!localStorage.physio_db){Object.entries(%s).forEach(([k,v])=>localStorage.setItem(k,v))}</script>' % json.dumps(store)
page = root / 'index.html'
html = page.read_text().replace('<head>', '<head>' + seed, 1)
html = re.sub(r'(apple-mobile-web-app-title" content=")[^"]*', r'\g<1>' + name, html)
if old:
    html = re.sub(r'(status-bar-style" content=")[^"]*', r'\g<1>black-translucent', html)
page.write_text(html)
for f in list(root.glob('*.webmanifest')) + list(root.glob('manifest.json')):
    m = json.loads(f.read_text()); m['name'] = m['short_name'] = name; f.write_text(json.dumps(m))
# Le service worker servirait l'index d'origine.
(root / 'sw.js').write_text('')
PY
