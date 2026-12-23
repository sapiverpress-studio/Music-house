from pathlib import Path
import json, subprocess, re, html, shutil
from fractions import Fraction
from xml.etree import ElementTree as ET
import qrcode
import mido
root=Path(__file__).resolve().parent.parent
src=root/'rhythm-room';out=root/'dist'/'rhythm';out.mkdir(parents=True,exist_ok=True)
patterns=json.loads((src/'patterns.json').read_text());by={p['id']:p for p in patterns}
for asset in ('index.html','rhythm.css','rhythm.js','patterns.json'):shutil.copyfile(src/asset,out/asset)
notation=out/'notation';notation.mkdir(exist_ok=True)
tmp=root/'rhythm-build';tmp.mkdir(exist_ok=True)
for p in patterns:
 assert sum(p['ticks'])==12 and (p.get('silent',False) or len(p['ticks'])==len(p['syllables']))
 notes=re.findall(r"(?:c'|r)(4|8|16)(\.)?",p['ly'])
 factor=Fraction(1)
 tuplet=re.search(r'\\tuplet (\d+)/(\d+)',p['ly'])
 if tuplet:factor=Fraction(int(tuplet[2]),int(tuplet[1]))
 ticks=[Fraction(48,int(n))*(Fraction(3,2) if dot else 1)*factor for n,dot in notes]
 assert ticks==p['ticks'],(p['id'],ticks,p['ticks'])
 # True LilyPond engraving; unpitched rhythmic staff with no misleading pitch lines, one beat per figure.
 ly=r'''\version "2.24.0"
 \header { tagline = ##f }
 \paper { indent = 0\mm ragged-right = ##t top-margin = 0\mm bottom-margin = 0\mm left-margin = 0\mm right-margin = 0\mm }
 \score {
 \new RhythmicStaff \with { \remove "Time_signature_engraver" \remove "Clef_engraver" \remove "Staff_symbol_engraver" \remove "Bar_engraver" } {
 \time 1/4 \stemUp MUSIC
 }
 \layout { }
 \midi { \tempo 4 = 72 }
 }'''.replace('MUSIC',p['ly'])
 f=tmp/(p['id']+'.ly');f.write_text(ly)
 ans=subprocess.run(['lilypond','-dcrop','-dno-point-and-click','--svg','-o',str(tmp/p['id']),str(f)],capture_output=True,text=True)
 assert ans.returncode==0 and 'barcheck failed' not in ans.stderr,ans.stderr
 c=tmp/(p['id']+'.cropped.svg')
 assert c.is_file(),list(tmp.glob(p['id']+'*'))
 svg=ET.parse(c); vb=svg.getroot().get('viewBox');assert vb and float(vb.split()[2])>0 and float(vb.split()[3])>0
 shutil.copyfile(c,notation/(p['id']+'.svg'))
 midi=mido.MidiFile(tmp/(p['id']+'.midi')); starts=[];lengths=[]
 for track in midi.tracks:
  clock=0; active=None
  for msg in track:
   clock+=msg.time
   if msg.type=='note_on' and msg.velocity>0:starts.append(clock);active=clock
   if msg.type=='note_off' or (msg.type=='note_on' and msg.velocity==0):
    if active is not None:lengths.append(clock-active);active=None
 if not p.get('silent'):
  expected=[];pos=0
  for d in p['ticks']:expected.append(pos);pos+=d*midi.ticks_per_beat/12
  assert len(starts)==len(expected) and all(abs(a-b)<=1 for a,b in zip(starts,expected)),(p['id'],starts,expected)
 else:assert not starts
print('Validated LilyPond note durations, MIDI onsets and 11 transparent rhythm plates.')
qrcode.make('https://henandbeas-musichouse.netlify.app/rhythm/').save(out/'rhythm-help-qr.png')
h=html.escape
def notation_card(id,word=True): 
 p=by[id];return f'<div class="note"><img src="notation/{id}.svg" alt="{h(p["label"])}">'+(f'<span>{h(" · ".join(p["syllables"]) or "Quiet")}</span>' if word else '')+'</div>'
def word_card(id):return '<span class="word">'+h(by[id]['word'])+'</span>'
def page(title,body,sub='Say · Clap · Listen · Create'):
 return f'<section class="page"><header><div><p>HEN &amp; BEA’S MUSIC HOUSE</p><h1>{h(title)}</h1><p>{h(sub)}</p></div><img src="/music-stories/assets/rooms/kite-04.webp" alt=""></header><main>{body}</main><footer><img src="rhythm-help-qr.png" alt="Rhythm Room QR"><span>Need a little help? Get an adult’s permission before scanning.<br>Free Rhythm Room · Hen &amp; Bea · Sapiver Press</span><b></b></footer></section>'
def example(ids):return '<div class="examples">'+''.join(notation_card(i) for i in ids)+'</div>'
def bars(rows):return ''.join('<div class="bar">'+''.join(notation_card(i) if i else '<div class="blank">Write your rhythm</div>' for i in row)+'</div>' for row in rows)
def matching(words,notes):return '<div class="matching"><div>'+''.join('<div class="match-word">'+str(i+1)+'. '+word_card(x)+' <span>___</span></div>' for i,x in enumerate(words))+'</div><div>'+''.join('<div class="match-note"><b>'+chr(65+i)+'</b>'+notation_card(x,False)+'</div>' for i,x in enumerate(notes))+'</div></div>'
w1=['drum','apple','butterfly','caterpillar'];n1=['butterfly','drum','caterpillar','apple']
w2=['rainbow','today','pineapple','carousel','banana'];n2=['carousel','rainbow','banana','today','pineapple']
allpages=[
 page('Rhythm Room','<div class="cover"><img src="/music-stories/assets/rooms/kite-04.webp" alt="Hen and Bea"><h2>Say it. Clap it. Play it!</h2><p>Free rhythm activities for children and grown-ups. No instrument needed.</p><p class="name">This workbook belongs to: _____________________</p></div>','Free printable workbook'),
 page('First beats','<h2>Keep one steady pulse.</h2><p>Clap one sound for Drum. Clap twice in the same beat for Apple. For Quiet, keep the beat but do not clap.</p>'+example(['drum','apple','rest'])+'<h2>Try these four-beat patterns.</h2><p>Say the words and tap your foot once for each box.</p>'+bars([['drum','apple','drum','rest'],['apple','apple','rest','drum'],['rest','drum','apple','apple']])+'<h2>Draw a circle around the silent beat in each row.</h2><p>Draw or write four new beats for Hen and Bea to clap.</p><div class="lines"></div>'),
 page('Fast little sounds','<h2>Split each beat.</h2><p>Butterfly has three equal sounds in one beat (a triplet). Caterpillar has four equal semiquavers. Say the parts slowly, then clap them within a steady beat.</p>'+example(['drum','apple','butterfly','caterpillar'])+'<h2>Match each word to its rhythm.</h2><p>Write the matching letter next to the word.</p>'+matching(w1,n1)+'<h2>Try a rhythm of your own.</h2><p>Pick two of the word rhythms and clap them alternately for four beats.</p><div class="lines"></div>'),
 page('Long and short','<h2>Change the spacing without changing the beat.</h2><p>Say RAIN a little longer than BOW; say TO quickly before DAY. Listen to the different groups in the Rhythm Room.</p>'+example(['rainbow','today','pineapple','carousel','banana'])+'<h2>Match the word and its rhythm.</h2>'+matching(w2,n2)+'<p>Clap the two dotted rhythms. Which starts with the longer sound?</p><div class="lines"></div>'),
 page('Six sounds in a beat','<h2>From two to six.</h2><p>Say elephant twice inside one beat. Each of the six sounds takes exactly one sixth of the beat. Try this only once you can clap the first three patterns easily.</p>'+example(['apple','butterfly','caterpillar','two-elephants'])+'<h2>Clap these four-beat challenges.</h2>'+bars([['apple','butterfly','caterpillar','two-elephants'],['two-elephants','rest','butterfly','drum'],['caterpillar','two-elephants','apple','rainbow']])+'<p>Challenge: Which box has three sounds? Which has six? Which is silent?</p><p>Try the six-sound rhythm with a grown-up tapping just the steady beat.</p>'),
 page('Find the missing rhythm','<h2>Fill in the missing beat.</h2><p>Copy the correct notation into the empty box. Choose from the rhythm toolbox. Every row contains four crotchet beats.</p>'+example(['drum','apple','rest','butterfly','rainbow'])+'<p>1. Drum · Apple · Quiet · Butterfly</p>'+bars([['drum','apple',None,'butterfly']])+'<p>2. Apple · Rainbow · Drum · Quiet</p>'+bars([['apple',None,'drum','rest']])+'<p>3. Butterfly · Quiet · Apple · Drum</p>'+bars([[None,'rest','apple','drum']])),
 page('Make your own rhythm','<h2>Write four beats in each row.</h2><p>Choose one rhythm in each box, including a quiet beat if you like. Draw or write the word below. Then clap your pattern and ask a grown-up to copy it.</p>'+example(['drum','apple','butterfly','caterpillar','rest'])+bars([[None,None,None,None],[None,None,None,None],[None,None,None,None]])+'<h2>What happens if you make the beat faster?</h2><div class="lines"></div>'),
 page('Answer page','<h2>First beats</h2><p>Circle row 1 beat 4; row 2 beat 3; row 3 beat 1.</p><h2>Fast little sounds</h2><p>1–B, 2–D, 3–A, 4–C.</p><h2>Long and short</h2><p>1–B, 2–D, 3–E, 4–A, 5–C.</p><h2>Six sounds in a beat</h2><p>Row 1: three sounds in beat 2, six in beat 4. Row 2: three sounds in beat 3, six in beat 1, silence in beat 2. Row 3: six sounds in beat 2.</p><h2>Find the missing rhythm</h2><div class="examples">'+''.join(notation_card(x) for x in ['rest','rainbow','butterfly'])+'</div><p>1. Quiet; 2. Rainbow; 3. Butterfly.</p><h2>Make your own rhythm</h2><p>Any four cards are correct. Each box must fill one beat. A faster tempo means less time per beat, not more sounds in a beat.</p>')
]
style='''@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;color:#22453d;background:#f0e4cc;font-family:Andika,"Arial",sans-serif;font-size:13pt}.page{width:210mm;height:297mm;padding:12mm;display:flex;flex-direction:column;break-after:page;background:linear-gradient(150deg,#f4ead5,#fffdf6 48%,#e8efe4);border:4mm solid #bea37c;position:relative}.page:last-child{break-after:auto}header{display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #b8a27a;padding-bottom:4mm;margin-bottom:4mm;gap:5mm}header img{width:44mm;height:29mm;object-fit:cover;object-position:center;border:2px solid #b8a27a;border-radius:5mm}header h1{font-size:24pt;line-height:1.15;margin:1mm 0}header p{margin:0;font-size:10pt;font-weight:bold}main{flex:1;padding:1mm 0}main h2{font-size:16pt;margin:3mm 0 2mm}main p{line-height:1.2;margin:2mm 0 3mm}.examples{display:flex;gap:3mm;flex-wrap:wrap;margin:3mm 0}.note{border:1px solid #d1bb94;border-radius:3mm;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:2mm;min-height:25mm;flex:1;background:#fffdf6}.note img{max-width:100%;width:100%;height:15mm;object-fit:contain}.note span{font-size:11pt;font-weight:bold}.bar{display:grid;grid-template-columns:repeat(4,1fr);gap:2mm;margin:3mm 0}.bar .note{min-height:28mm}.blank{min-height:23mm;border:1px dashed #9c916f;border-radius:3mm;background:#fffdf6;padding:2mm;color:#8d816c;font-size:9pt}.matching{display:grid;grid-template-columns:1fr 1fr;gap:12mm;margin:2mm 0}.match-word,.match-note{min-height:23mm;display:flex;align-items:center;gap:2mm;border-bottom:1px solid #d2c1a1}.match-word span:last-child{margin-left:auto}.match-note .note{min-height:18mm;border:0;background:transparent}.match-note .note img{height:14mm}.lines{height:15mm;background:repeating-linear-gradient(transparent 0 6mm,#b7ae97 6mm 6.3mm,transparent 6.3mm 7mm)}footer{margin-top:auto;display:flex;align-items:center;gap:3mm;border-top:1px solid #b8a27a;padding-top:3mm;font-size:9pt}footer img{width:18mm;height:18mm}footer b{margin-left:auto}.cover{text-align:center;padding:7mm 5mm}.cover img{width:100%;height:130mm;object-fit:cover;border-radius:5mm}.cover h2{font-size:26pt}.cover .name{margin-top:12mm;text-align:left}'''
font='<link rel="stylesheet" href="/music-stories/assets/stories.css"><link rel="stylesheet" href="/music-stories/assets/house-theme.css">'
workbook='<!doctype html><html lang="en-GB"><meta charset="utf-8"><title>Hen &amp; Bea · Rhythm Room workbook</title>'+font+'<style>'+style+'</style><body>'+''.join(allpages)+'<script>document.querySelectorAll("footer b").forEach((e,i)=>e.textContent=i+1);</script></body></html>'
(out/'workbook.html').write_text(workbook)
print('Prepared eight A4 workbook pages with the same checked notation and QR.')
