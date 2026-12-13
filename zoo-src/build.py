#!/usr/bin/env python3
import json, re, shutil, sys
from html import escape
from pathlib import Path

R=Path(__file__).parent
OUT=Path(sys.argv[1]).absolute() if len(sys.argv)>1 else R/'zoo'
shutil.copytree(R/'assets',OUT/'assets',dirs_exist_ok=True)
SITE='https://henandbeas-musichouse.netlify.app'
CH={
1:('Loud and quiet','The classroom','elephant','#ac5439','#f8e3cb'),
2:('Slow and fast','The steam train','train','#9b493a','#f9e5d7'),
3:('Beats and rests','The penguin pool','penguin','#246873','#d9f0ee'),
4:('High and low','Sparrow and lion','pitch','#775583','#eee3f2'),
5:('Tunes that move','Bea’s tune','melody','#356a52','#e3eedb'),
6:('Playing together','A sound for everyone','together','#8d5229','#f8e4ce'),
7:('Short and smooth','Waddle and swim','swim','#246773','#dcedf1'),
8:('Repeat and finish','The zoo concert','concert','#7a525c','#f4e4e8')
}
P={
5:('piano','Make a big elephant sound','Touch one white key. For a bigger sound, ask your grown-up to move the keyboard’s volume slider a little higher. Use the same key both times.',None),
7:('piano','Make the tiniest mouse sound','Use a low, comfortable volume. Touch a white key to make a sound your grown-up has to listen closely for.',None),
9:('piano','Are you an elephant or a mouse?','Pick one white key. Ask your grown-up to help with the volume slider. Can they guess your animal when you play?',None),
11:('sequence','Get the train moving','Start with slow chuffs. Bring each chuff a little closer to the one before.',dict(groups=['chuff']*4, gaps=[1150,940,740,560])),
13:('sequence','Slow for the tunnel','Touch for each chuff. Leave a bit more time before the next one.',dict(groups=['chuff']*4,gaps=[540,740,950,1160])),
15:('sequence','Chuff out into daylight','Make three slow chuffs, then three quick ones. Watch for the change.',dict(groups=['chuff']*6,gaps=[900,900,1050,490,490,490])),
19:('sequence','Penguin pause','Tap for both footsteps. Keep the third place silent, then start walking again.',dict(groups=['step','step','rest'],rounds=2,gaps=[740]*3)),
21:('sequence','Step, step, rest','The empty stone gets its own turn. Touch twice, then leave that stone silent.',dict(groups=['step','step','rest'],rounds=3,gaps=[680]*3)),
23:('sequence','Two little quacks','For the first stone, make two quick sounds. For the next, make just one.',dict(groups=['double','step'],rounds=2,gaps=[850,850])),
27:('piano','Sparrow high, lion low','Play the two marked white keys. Which sounds like the sparrow? Which sounds like the lion?',['C','G']),
29:('piano','Find the lion again','Pick a white key near the left. Play it twice. Did you find the very same key both times?',['C','C']),
31:('piano','Follow the two dots','Ask your grown-up to point to one dot. Choose the matching key and play its sound. Then swap roles.',['C','G']),
35:('piano','Make your tune climb','Start on a white key. Move to its neighbour on the right, then one more. Try showing the tune with your hand.',['C','D','E']),
37:('piano','Stay or step down?','Play one key twice. Now try that key followed by its neighbour on the left. Which one stayed still?',['E','E','D']),
39:('piano','Back where we began','Try C–D–C, then C–D–E using the marked keys. Which ending do you like best?',['C','D','E']),
43:('piano','One after the other, then together','Tap one marked key and then the other. Now use two fingers to play them together. Ask what your partner heard.',['C','E']),
45:('piano','Three sounds together','Show the three marked keys. Try playing them at the same time, with help if you want it.',['C','E','G']),
47:('cue','Watch for Bea’s nod','Ask your grown-up to show a nod. Then make your sound when you see the cue in the game.',dict(kind='start')),
51:('piano','Waddle and swim','On two neighbouring white keys, make a gap for the waddle. Then join the sounds for the swim. Leave Sustain off.',['C','D']),
53:('piano','Footprints or a wave?','Use the same two neighbouring keys. For footprints, leave a little gap; for the wave, let one sound lead into the next. Let your grown-up guess which you picked.',['C','D']),
57:('phrase','Penguin twice','Play the penguin part twice before the lion comes in. Move each animal into its place.',dict(pool=['penguin','lion'],target=['penguin','penguin','lion'])),
59:('cue','Hold the last sound','Hold the big button to keep the note going. Let go when you see Bea’s hands go up.',dict(kind='end')),
61:('sequence','Find the penguin sound','Listen to the little zoo concert. Tap when you think you hear the two penguin steps returning.',dict(groups=['chuff','double','lion','double'],gaps=[780]*4,listen=True)),
}
E=[
('The train sets off','sequence','Make eight chuffs. Let the space between them get a little shorter each time.',dict(groups=['chuff']*8,gaps=[1190,1090,985,880,780,690,590,495])),
('Slow for the tunnel','sequence','Make eight chuffs. Let the space between them get a little longer each time.',dict(groups=['chuff']*8,gaps=[495,590,690,780,880,985,1090,1190])),
('Four slow, four quick','sequence','Play four slow chuffs followed by four quick ones. Can you show the quick part?',dict(groups=['chuff']*8,gaps=[880,880,880,880,470,470,470,470])),
('Into and out of the tunnel','sequence','Start at a walking pace, slow down for the tunnel, then return to the starting pace.',dict(groups=['chuff']*9,gaps=[650,650,740,920,1050,890,740,650,650])),
('Quiet on three','sequence','Count to three three times. Tap the first two places and let the third one stay silent.',dict(groups=['step','step','rest'],gaps=[780]*3,rounds=3)),
('Move the rest','sequence','Say all three numbers. Tap on the first and third places and leave the second silent.',dict(groups=['step','rest','step'],gaps=[780]*3,rounds=3)),
('Tap, two quacks, rest','sequence','Tap on one, make two quick quacks on two, then leave three quiet.',dict(groups=['step','double','rest'],gaps=[840]*3,rounds=2)),
('Two quacks first','sequence','Quack twice on one, tap once on two and stay quiet on three. Keep counting steadily.',dict(groups=['double','step','rest'],gaps=[840]*3,rounds=2)),
('Three sounds climbing','piano','Choose three white keys that climb from left to right. Play all three with the slider in one place.',['C','D','E']),
('A sparrow and a lion','piano','Ask your partner to show high or low with their hands. Choose the match on the keys, then swap.',['C','G']),
('Lion first, sparrow next','piano','Point to a low dot for the lion, then a high dot for the sparrow. Play the two matching sounds in that order.',['C','G']),
('Sparrow first, lion next','piano','Put the high dot first this time. Ask your partner to play the two matching sounds while you point.',['G','C']),
('Climb and come back','piano','Play four neighbouring white keys towards the right. Now come back down the way you went.',['C','D','E','F']),
('Up, down, stay','piano','Play a key, then move up, move down and play that last key again. Draw the shape in the air.',['C','D','C','C']),
('Which way did it go?','piano','Play a pair of sounds. Ask a partner if the second went up, down or stayed. Then swap places.',['C','D','E']),
('Two endings','piano','Play a tiny tune that ends where it began. Now change only the final sound. Which ending do you like best?',['C','D','E']),
('Apart or together?','piano','Play two keys one after the other. Then use two fingers and play them together. Can your partner tell which is which?',['C','E']),
('One sound joins another','piano','One person holds a key, then the other adds a different one. Swap who plays first.',['C','E']),
('Nod to the players','cue','Give the three players one sound each. Nod to bring their sounds in together.',dict(kind='conductor')),
('A bigger ending','piano','Try a short ending on one key, then play it again with the three marked keys together at the end. Ask for help if you need it.',['C','E','G']),
('Short or connected?','piano','Play two neighbouring keys short and separate, then make them flow together. Which sounds like a waddle?',['C','D']),
('Swim smoothly','piano','Make two sounds join by letting go of the first key as you touch the next. Swim without rushing.',['C','D']),
('Find the space','piano','Give your partner two short waddle sounds. Can they show where the quiet space between them was?',['C','D']),
('Waddle, then hum a swim','piano','Play two keys with a little gap for the waddle. Play them again without a gap, then hum the two sounds as smoothly as you can.',['C','D']),
('Repeat your penguin pattern','pattern','Choose which of four steps make a sound. The repeat box plays your four-step pattern twice.',dict()),
('Then the lion comes in','phrase','Put the penguin in twice and let the lion come in only after the second penguin walk.',dict(pool=['penguin','lion'],target=['penguin','penguin','lion'])),
('Put the zoo trip in order','phrase','Choose the train, tunnel, penguin and lion. Put the four parts in order and hear your zoo trip.',dict(pool=['train','tunnel','penguin','lion'],target=['train','tunnel','penguin','lion'])),
('Release together','cue','Ask your partner to lift a hand. Hold your sound until they give the signal, then let go together.',dict(kind='partner')),
]
def pagech(n):return next(i for i,end in enumerate([9,15,23,31,39,47,53,61],1) if n<=end)
def exchap(n):return 2+(n-1)//4
def expage(n):return [16,17,24,25,32,33,40,41,48,49,54,55,62,63][(n-1)//2]
def code(prefix,n):return prefix+f'{n:02}'
def h(s):return escape(str(s),quote=True)
def icon(name):return f'<svg class="motif" viewBox="0 0 120 120" aria-hidden="true"><use href="/zoo/assets/motifs.svg#{name}"/></svg>'
def safejson(d):return json.dumps(d,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
def render(title,description,bdy,canonical,style='',extra=''):
 return f'''<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{h(title)} | Hen &amp; Bea’s Music House</title><meta name="description" content="{h(description)}">
<meta name="theme-color" content="#faf0e0"><link rel="canonical" href="{SITE}{canonical}">
<link rel="stylesheet" href="/zoo/assets/zoo.css">{extra}</head><body{style}>
<a class="skip" href="#main">Skip to activity</a><header class="site-header"><div class="frame header-inner"><a class="wordmark" href="/"><span class="brand-mark" aria-hidden="true">♫</span><span>Hen &amp; Bea<small>THE MUSIC HOUSE</small></span></a><nav aria-label="Music House"><a href="/zoo/" aria-current="{ 'page' if canonical=='/zoo/' else 'false' }">Zoo activities</a><a href="/keyboard/">Piano</a></nav></div></header>
{bdy}
<footer><div class="frame footer-inner"><span>Hen &amp; Bea’s Music House · Sapiver Press</span><a href="/">Music House home</a></div></footer></body></html>'''
all=[]
for n, title, lived, concept, detail, instructions, coming, *kind in json.load(open(R/'pages-piano.json')):
    mode, heading, prompt, settings=P[n]
    all.append(dict(id=code('p',n),number=n,page=n,chapter=pagech(n),printTitle=title,title=heading,mode=mode,prompt=prompt,setup=instructions,context=lived,idea=concept,parent=detail,next=coming,settings=settings))
texts=dict(json.load(open(R/'numbered.json')))
assert set(map(int,texts))==set(range(1,29))
for i,(title,mode,prompt,settings) in enumerate(E,1):
    all.append(dict(id=code('e',i),number=i,page=expage(i),chapter=exchap(i),printTitle=title,title=title,mode=mode,prompt=prompt,setup=texts[i],context='',idea='',parent='Show it once first, then pass the controls to your child. Help them hear or see the difference instead of aiming for a perfect go.',next='',settings=settings))
assert len(all)==51
mode_label={'piano':'On the piano','sequence':'Listen and tap','cue':'Watch for a signal','phrase':'Build a tune','pattern':'Make a pattern'}
def piano(d):
 notes=d['settings'] or []
 diagram=''
 if notes:
    active={x for x in notes}
    seq=('Low → high' if d['id'] in ('p27','p31','e11') else 'High → low' if d['id']=='e12' else 'Marked keys')
    cap=(f'<span class="key-sequence"><strong>{seq}</strong> <span aria-hidden="true">·</span> <span>{h(" → ".join(notes))}</span></span>' if d['id'] not in ('p27','p31','e11','e12') else '<span class="key-sequence"><strong>'+seq+'</strong> <span aria-hidden="true">·</span> Find the two marked white keys.</span>')
    diagram=f'<div class="piano-guide"><div class="piano-diagram" role="img" aria-label="One group of white and black piano keys. The {h(" and ".join(sorted(active)))} keys are marked.">'+''.join(f'<span class="white-key{ " marked" if x in active else "" }{ " high-key" if x=="G" and set(active)==set(("C","G")) else "" }">{ "<i></i>" if x in active else "" }</span>' for x in 'CDEFGAB')+''.join(f'<span class="black-key" style="--x:{x}"></span>' for x in (1,2,4,5,6))+f'</div>{cap}</div>'
 label='Open the piano here'
 return f'''{diagram}<div class="actions piano-actions"><button class="button primary" id="launch-piano" type="button" aria-controls="piano-embed" aria-expanded="false">{label}</button><a class="button ghost" href="/keyboard/">Full piano <span aria-hidden="true">↗</span></a></div><div id="piano-embed" class="piano-embed"></div><p class="quiet">Use Free play. Turn your phone sideways for more keys.</p>'''
def interactive(d):
 config=d['settings'] or {}
 if d['mode']=='piano': return piano(d)
 if d['mode']=='sequence':
    words={'chuff':'Chuff','step':'Tap','rest':'Rest','double':'Two sounds','lion':'Lion'}
    cards=''.join(f'<li class="step" data-token="{h(g)}" data-i="{i}"><span class="step-index">{i+1}</span><span class="step-symbol" aria-hidden="true">{"○" if g=="rest" else "••" if g=="double" else "●"}</span><strong>{words[g]}</strong></li>' for i,g in enumerate(config['groups']))
    return f'''<ul class="steps" id="steps" aria-label="Sound pattern">{cards}</ul><div class="actions"><button type="button" class="button primary" id="listen">▶ &nbsp; Listen</button><button type="button" class="button ghost" id="slow">Slower</button><button type="button" class="button ghost" id="guide">My turn</button><button type="button" class="button ghost" id="reset" hidden>Stop</button></div><button type="button" class="tap-target" id="tap">{'I hear the penguin' if config.get('listen') else 'Tap here'}</button><p class="quiet">Circles show when a sound belongs. An open circle means leave the space quiet.</p><p class="status" id="status" role="status">Choose Listen to hear it first, or My turn for a visual guide.</p>'''
 if d['mode']=='cue':
    kind=config['kind']
    main='Hold the sound' if kind in ('end','partner') else 'Make the sound'
    return f'''<div class="cue-face" id="face"><span aria-hidden="true">✦</span><strong id="cue-label" aria-live="polite">{'Bea is ready' if kind!='conductor' else 'Three friends are ready'}</strong></div><div class="actions"><button type="button" class="button primary" id="cue-demo">Show me</button><button type="button" class="button ghost" id="cue-slow">Slower</button><button type="button" class="button ghost" id="cue-start">My turn</button></div><button type="button" class="tap-target" id="cue-play">{main}</button><p class="status" id="status" role="status">Take your time. The picture and the words show you what to do.</p>'''
 if d['mode']=='pattern':
    return '''<ol id="pattern" class="steps pattern" aria-label="Four selectable beats">'''+''.join(f'<li><button type="button" class="step" data-i="{i}" aria-pressed="{"true" if i in (0,2) else "false"}"><span class="step-index">{i+1}</span><span class="step-symbol" aria-hidden="true">{"●" if i in (0,2) else "○"}</span><strong>{"Sound" if i in (0,2) else "Rest"}</strong></button></li>' for i in range(4))+'''</ol><div class="actions"><button type="button" class="button primary" id="repeat">▶ &nbsp; Play twice</button><button type="button" class="button ghost" id="pattern-slow">Play slower</button><button type="button" class="button ghost" id="clear-pattern">Reset</button></div><p class="status" id="status" role="status">Touch any stone to change it between a sound and a rest.</p>'''
 names={'penguin':'Penguin','lion':'Lion','train':'Train','tunnel':'Tunnel'}
 choices=''.join(f'<button type="button" class="button ghost piece" data-piece="{h(x)}">{names[x]}</button>' for x in config['pool'])
 return f'''<ol class="steps phrase" id="phrase" aria-label="Your sequence">{''.join(f'<li class="step" data-slot="{i}"><span class="step-index">{i+1}</span><strong>Empty</strong></li>' for i in range(len(config['target'])))}</ol><div class="actions" aria-label="Choose a sound">{choices}</div><div class="actions"><button type="button" class="button primary" id="play-phrase">▶ &nbsp; Play my zoo sounds</button><button type="button" class="button ghost" id="slow-phrase">Play slower</button><button type="button" class="button ghost" id="undo-phrase">Undo</button><button type="button" class="button ghost" id="clear-phrase">Clear</button></div><p class="status" id="status" role="status">Choose a sound to put it in the next empty place.</p>'''
def write(path,v):
 p=OUT/path;p.parent.mkdir(parents=True,exist_ok=True);p.write_text(v)
for d in all:
    n=d['number'];ch,place,motif,accent,tint=CH[d['chapter']]
    kind='Book page' if d['id'].startswith('p') else 'Exercise'
    same=[i for i in all if i['id'][0]==d['id'][0]]
    idx=same.index(d)
    next_activity=(f'<a class="button ghost" href="/zoo/{same[idx+1]["id"]}/">Next activity <span aria-hidden="true">→</span></a>' if idx+1<len(same) else '')
    art=icon(motif)
    body=f'''<main id="main" class="frame activity"><a class="back" href="/zoo/#chapter-{d['chapter']}">← All zoo activities</a>
<section class="activity-hero" aria-labelledby="title"><div class="hero-copy"><p class="eyebrow">CHAPTER {d['chapter']} · {h(ch.upper())}</p><h1 id="title">{h(d['title'])}</h1><p class="intro">{h(d['prompt'])}</p><span class="pill">{kind} {n}{f' · Book page {d["page"]}' if kind=='Exercise' else ''}</span></div><div class="hero-art">{art}</div></section>
<section class="workbench" aria-labelledby="try-it"><header><span class="eyebrow">{h(mode_label[d['mode']].upper())}</span><h2 id="try-it">Your turn</h2></header>{interactive(d)}<noscript><p>The playable activity needs JavaScript. Ask your grown-up to read the notes below.</p></noscript></section>
<details class="grownup"><summary>Grown-up guide</summary><div class="grownup-copy">{f'<p><strong>What your child experienced:</strong> {h(d["context"])}</p>' if d['context'] else ''}{f'<p><strong>Musical idea:</strong> {h(d["idea"])}</p>' if d['idea'] else ''}<p><strong>More detail:</strong> {h(d['parent'])}</p><p><strong>Show it once:</strong> {h(d['setup'])}</p>{f'<p><strong>Coming up:</strong> {h(d["next"])}</p>' if d['next'] else ''}</div></details>
<div class="activity-tail"><a class="back" href="/zoo/#chapter-{d['chapter']}">← All zoo activities</a>{next_activity}</div>
</main><script type="application/json" id="activity-config">{safejson(dict(mode=d['mode'],id=d['id'],**(d['settings'] if isinstance(d['settings'],dict) else {})))}</script><script src="/zoo/assets/zoo.js" defer></script>'''
    write(Path(d['id'])/'index.html',render(d['title'],d['prompt'],body,f'/zoo/{d["id"]}/',f' style="--accent:{accent};--tint:{tint}"'))
chapters=[]
for i,(name,place,motif,accent,tint) in CH.items():
    activity_lists=''
    for prefix,label in [('p','Try it from the story'),('e','From the exercise pages')]:
        links=[x for x in all if x['chapter']==i and x['id'].startswith(prefix)]
        if not links:continue
        activity_lists+=f'<div class="list-group"><h3>{label}</h3><ul class="route-list">'+''.join(f'<li><a href="/zoo/{x["id"]}/"><span><strong>{h(x["title"])}</strong><small>{"Page" if prefix=="p" else "Exercise"} {x["number"]} · {h(mode_label[x["mode"]])}</small></span><span class="arrow" aria-hidden="true">→</span></a></li>' for x in links)+'</ul></div>'
    chapters.append(f'''<section class="chapter" id="chapter-{i}" style="--accent:{accent};--tint:{tint}"><div class="chapter-heading">{icon(motif)}<div><p class="eyebrow">CHAPTER {i} · {h(place.upper())}</p><h2>{h(name)}</h2></div></div><div class="lists">{activity_lists}</div></section>''')
body=f'''<main id="main" class="frame hub"><section class="activity-hero hub-hero"><div class="hero-copy"><p class="eyebrow">READ · LISTEN · PLAY</p><h1>Make the zoo trip sound like yours</h1><p class="intro">Play the activities from <em>Hen &amp; Bea’s Musical Trip to the Zoo</em>. Follow a QR from the book, or pick a chapter and start with one sound.</p><div class="actions"><a class="button primary" href="#chapter-1">Start with a sound</a><a class="button ghost" href="/zoo/p19/">Try Penguin Pause</a></div></div><div class="hero-art">{icon('penguin')}{icon('train')}</div></section>
<nav class="chapter-nav" aria-label="Chapters">{''.join(f'<a href="#chapter-{i}">{i}. {h(v[0])}</a>' for i,v in CH.items())}</nav>{''.join(chapters)}</main>'''
write(Path('index.html'),render('Zoo activities','Listen, tap, and play along with Hen & Bea’s Musical Trip to the Zoo.',body,'/zoo/'))
write(Path('routes.json'),json.dumps([dict(id=d['id'],path=f'/zoo/{d["id"]}/',url=f'{SITE}/zoo/{d["id"]}/',page=d['page'],title=d['title'],kind=d['mode']) for d in all],ensure_ascii=False,indent=2)+'\n')
print(f'Built zoo hub + {len(all)} stable activity routes.')
