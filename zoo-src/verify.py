#!/usr/bin/env python3
"""Fail the production build before a broken book QR can ship."""
import json, re, sys
from pathlib import Path
from html.parser import HTMLParser

class Checker(HTMLParser):
    def __init__(self):
        super().__init__()
        self.hrefs=[]; self.ids=[]; self.canonicals=[]; self.inConfig=False; self.config=''
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='a' and 'href' in a: self.hrefs.append(a['href'])
        if tag=='link' and a.get('rel')=='canonical': self.canonicals.append(a.get('href'))
        if 'id' in a: self.ids.append(a['id'])
        if tag=='script' and a.get('id')=='activity-config': self.inConfig=True
    def handle_endtag(self,tag):
        if tag=='script': self.inConfig=False
    def handle_data(self,d):
        if self.inConfig: self.config+=d

def page(path):
    assert path.is_file(), path
    p=Checker();p.feed(path.read_text());return p

root=Path(sys.argv[1] if len(sys.argv)>1 else 'dist')
path=root/'zoo'
routes=json.loads((path/'routes.json').read_text())
kids=[5,7,9,11,13,15,19,21,23,27,29,31,35,37,39,43,45,47,51,53,57,59,61]
exercise_pages=[16,17,24,25,32,33,40,41,48,49,54,55,62,63]
want={'p%02d'%x:x for x in kids}|{'e%02d'%i:exercise_pages[(i-1)//2] for i in range(1,29)}
assert len(routes)==51 and {r['id'] for r in routes}==set(want), 'Missing or duplicate QR route'
home=page(root/'index.html')
assert any(x in home.hrefs for x in ('zoo/','/zoo/')) and any(x in home.hrefs for x in ('keyboard/','/keyboard/')), 'Homepage links missing'
assert 'interactiveKeyboard' in page(root/'keyboard'/'index.html').ids, 'Missing existing keyboard'
assert (root/'lessons'/'chapter-01.html').is_file(), 'Missing prior lessons'
hub=page(path/'index.html')
for a in ('zoo.css','zoo.js','motifs.svg','Andika-Regular.woff2','Andika-Bold.woff2','Andika-OFL.txt'):
    assert (path/'assets'/a).stat().st_size>100, a
for row in routes:
    slug=row['id']; expectedPath=f'/zoo/{slug}/'; wantUrl=f'https://henandbeas-musichouse.netlify.app{expectedPath}'
    assert row['page']==want[slug] and row['path']==expectedPath and row['url']==wantUrl, slug
    assert expectedPath in hub.hrefs, f'Not linked in zoo hub: {slug}'
    act=page(path/slug/'index.html')
    config=json.loads(act.config)
    assert act.canonicals==[wantUrl] and config['id']==slug and config['mode']==row['kind'], slug
    if row['kind']=='piano': assert '/keyboard/' in act.hrefs and 'launch-piano' in act.ids, slug
    else: assert 'status' in act.ids, slug
penguin=json.loads(page(path/'p19'/'index.html').config)
assert penguin['mode']=='sequence' and penguin['groups']==['step','step','rest'], 'Penguin pause must preserve the third beat as silence'
print('Verified all 51 QR routes, live-domain canonicals, book mapping, Penguin Pause, home link and original piano.')
