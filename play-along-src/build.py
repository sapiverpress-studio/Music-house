from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import json,subprocess,shutil,re,mido
from xml.etree import ElementTree as ET
from fractions import Fraction
root=Path(__file__).resolve().parent.parent;src=root/'play-along-src';out=root/'dist'/'play-along';out.mkdir(parents=True,exist_ok=True)
for f in ('index.html','play.css','play.js','exercises.json'):shutil.copyfile(src/f,out/f)
data=json.loads((src/'exercises.json').read_text());P=data['patterns'];E=data['exercises']
for key,p in P.items():
 notes=re.findall(r"(?:c'|r)(16|8|4|2|1)(\.)?",p['ly'])
 m=re.search(r'\\tuplet (\d+)/(\d+)',p['ly']);f=Fraction(int(m[2]),int(m[1])) if m else Fraction(1)
 ticks=[Fraction(48,int(n))*(Fraction(3,2) if dot else 1)*f for n,dot in notes]
 assert ticks==p.get('writtenTicks',p['ticks']) and sum(ticks)==sum(p['ticks']),(key,ticks,p['ticks'])
 assert len(p.get('silences',p['ticks']))==len(p['ticks'])
tmp=root/'play-build';tmp.mkdir(exist_ok=True);scores=out/'scores';scores.mkdir(exist_ok=True)
def staff(row,hand,show,meter,last,dual):
 parts=[];expected=set()
 for j,k in enumerate(row):
  cl='pa-'+(hand+'-' if dual else '')+'beat-'+str(j);expected.add(cl)
  parts.append(r'''\override NoteHead.output-attributes = #'((class . "CLASS")) \override Rest.output-attributes = #'((class . "CLASS")) '''.replace('CLASS',cl)+P[k]['ly'])
 body=' '.join(parts);bar=r'\bar "|."' if last else r'\bar "|"'
 name=hand if dual else 'single';label=('RH' if hand=='right' else 'LH') if dual else ''
 return (r'''\new RhythmicStaff = "NAME" \with { \remove "Clef_engraver" LABEL } {
 \numericTimeSignature \time METER SHOW
 \stemUp \bar "|" MUSIC END
 }'''.replace('NAME',name).replace('LABEL',r'instrumentName = \markup \bold "'+label+'"' if dual else '').replace('METER',meter).replace('SHOW',r'\omit Staff.TimeSignature' if not show else '').replace('MUSIC',body).replace('END',bar),expected)
def render(arg):
 e,i,row=arg;name=e['id']+'-'+str(i+1);dual='leftBars' in e
 rows=[row]+([e['leftBars'][i]] if dual else [])
 assert all(sum(sum(P[x]['ticks'])for x in r)==e['beatTicks']*e['beatCount'] for r in rows)
 staves=[staff(r,hand,i==0,e['meter'],i==3,dual) for r,hand in zip(rows,['right','left'])]
 expected=set.union(*(s[1]for s in staves));body=r'\new StaffGroup << '+ ' '.join(s[0]for s in staves)+' >>' if dual else staves[0][0]
 ly=r'''\version "2.24.0"
\header { tagline = ##f }
#(set-global-staff-size 24)
\paper { indent = INDENT\mm line-width = 105\mm ragged-right = ##f top-margin = 0\mm bottom-margin = 0\mm left-margin = 0\mm right-margin = 0\mm }
\score {
 MUSIC
 \layout { \context { \Score \remove "Bar_number_engraver" } }
 \midi { \tempo 4 = 72 }
}'''.replace('MUSIC',body).replace('INDENT','8' if dual else '0')
 f=tmp/(name+'.ly');f.write_text(ly);r=subprocess.run(['lilypond','-dcrop','-dno-point-and-click','--svg','-o',str(tmp/name),str(f)],capture_output=True,text=True)
 assert r.returncode==0 and 'barcheck failed' not in r.stderr and 'warning: unterminated' not in r.stderr,r.stderr
 svg=tmp/(name+'.cropped.svg');assert svg.is_file(),list(tmp.glob(name+'*'))
 g=ET.parse(svg).getroot();classes={x.get('class') for x in g.iter() if x.get('class')}
 assert expected<=classes,(name,classes,expected)
 midi=mido.MidiFile(tmp/(name+'.midi'));actual_tracks=[]
 for track in midi.tracks:
  t=0;starts=[]
  for msg in track:
   t+=msg.time
   if msg.type=='note_on' and msg.velocity>0:starts.append(t)
  if starts:actual_tracks.append(starts)
 expected_tracks=[]
 for r in rows:
  starts=[];pos=0
  for key in r:
   p=P[key];flags=p.get('silences',[p['silent']]*len(p['ticks']))
   for d,silent in zip(p['ticks'],flags):
    if not silent:starts.append(pos*midi.ticks_per_beat/12)
    pos+=d
  if starts:expected_tracks.append(starts)
 actual=sorted(sum(actual_tracks,[]));target=sorted(sum(expected_tracks,[]))
 assert len(actual)==len(target) and all(abs(a-b)<=1 for a,b in zip(actual,target)),(name,actual,target)
 if dual:
  # independent MIDI tracks must match the two source rhythms, not merely their sum
  assert len(actual_tracks)==len(expected_tracks),(name,actual_tracks,expected_tracks)
  assert all(len(a)==len(b) and all(abs(x-y)<=1 for x,y in zip(a,b)) for a,b in zip(sorted(actual_tracks),sorted(expected_tracks))),(name,actual_tracks,expected_tracks)
 shutil.copyfile(svg,scores/(name+'.svg'))
 return name
args=[(e,i,row)for e in E for i,row in enumerate(e['bars'])]
with ThreadPoolExecutor(max_workers=4) as pool: done=list(pool.map(render,args))
assert len(done)==len(E)*4==124
assert sum('leftBars'in e for e in E)==12
print('VERIFIED_PLAY_ALONG_SCORES',len(E),len(done),'meter sums, SVG group tags and separate-hand MIDI onsets verified')
