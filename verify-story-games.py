"""Verify permanent print-QR destinations in a Music House build."""
from pathlib import Path
import json,sys,re
r=Path(sys.argv[1]); root=r/'music-stories'; rr=json.loads((root/'routes.json').read_text())
assert len(rr)==len({x['path'] for x in rr})==28
assert {(x['book'],x['game']) for x in rr}=={(b,g) for b in range(1,8) for g in range(1,5)}
assert '/music-stories/' in (root/'index.html').read_text()
home=(r/'index.html').read_text()
assert 'href="music-stories/"' in home and 'href="zoo/"' in home
for x in rr:
 p=x['path']; assert re.fullmatch(r'/music-stories/[a-z-]+/[a-z-]+/',p)
 xml=(r/p.strip('/')/'index.html').read_text()
 assert f'<link rel="canonical" href="https://henandbeas-musichouse.netlify.app{p}">' in xml
 j=json.loads(re.search(r'<script id="activity-config" type="application/json">(.*?)</script>',xml,re.S)[1])
 assert x['page']==3+x['game']*4
 assert all(j[k]==v for k,v in x.items())
 assert (r/p.rsplit('/',2)[0].strip('/')/'index.html').is_file()
 assert 'id="game"' in xml and 'id="status"' in xml
print('Verified 28 permanent story-game URLs and book-page mappings.')
