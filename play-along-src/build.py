from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import json,subprocess,shutil,re,hashlib,mido
from xml.etree import ElementTree as ET
from fractions import Fraction
root=Path(__file__).resolve().parent.parent;src=root/'play-along-src';out=root/'dist'/'play-along';out.mkdir(parents=True,exist_ok=True)
for f in ('index.html','play.css','play.js','exercises.json'):shutil.copyfile(src/f,out/f)
data=json.loads((src/'exercises.json').read_text());P=data['patterns'];E=data['exercises']
for key,p in P.items():
 notes=re.findall(r"(?:c'|r)(1|2|4|8|16)(\.)?",p['ly'])
 # Longest alternative first so 16 is not accidentally parsed as 1.
 notes=re.findall(r"(?:c'|r)(16|8|4|2|1)(\.)?",p['ly'])
 m=re.search(r'\\tuplet (\d+)/(\d+)',p['ly']);f=Fraction(int(m[2]),int(m[1])) if m else Fraction(1)
 ticks=[Fraction(48,int(n))*(Fraction(3,2) if dot else 1)*f for n,dot in notes]
 assert ticks==p['ticks'],(key,ticks,p['ticks'])
tmp=root/'play-build';tmp.mkdir(exist_ok=True);scores=out/'scores';scores.mkdir(exist_ok=True)
def render(arg):
 e,i,row=arg;name=e['id']+'-'+str(i+1);assert sum(sum(P[x]['ticks'])for x in row)==e['beatTicks']*e['beatCount']
 parts=[]
 for j,k in enumerate(row):
  cl='pa-beat-'+str(j)
  parts.append(r'''\override NoteHead.output-attributes = #'((class . "CLASS")) \override Rest.output-attributes = #'((class . "CLASS")) '''.replace('CLASS',cl)+P[k]['ly'])
 body=' '.join(parts);bar=r'\bar "|."' if i==3 else r'\bar "|"'
 ly=r'''\version "2.24.0"
\header { tagline = ##f }
#(set-global-staff-size 24)
\paper { indent = 0\mm line-width = 105\mm ragged-right = ##f top-margin = 0\mm bottom-margin = 0\mm left-margin = 0\mm right-margin = 0\mm }
\score {
 \new RhythmicStaff \with { \remove "Clef_engraver" } {
 \numericTimeSignature \time METER SHOW
 \stemUp \bar "|" MUSIC END
 }
 \layout { \context { \Score \remove "Bar_number_engraver" } }
 \midi { \tempo 4 = 72 }
}'''.replace('METER',e['meter']).replace('SHOW',r'\omit Staff.TimeSignature' if i else '').replace('MUSIC',body).replace('END',bar)
 f=tmp/(name+'.ly');f.write_text(ly);r=subprocess.run(['lilypond','-dcrop','-dno-point-and-click','--svg','-o',str(tmp/name),str(f)],capture_output=True,text=True)
 assert r.returncode==0 and 'barcheck failed' not in r.stderr and 'warning: unterminated' not in r.stderr,r.stderr
 svg=tmp/(name+'.cropped.svg');assert svg.is_file(),list(tmp.glob(name+'*'))
 g=ET.parse(svg).getroot();classes={x.get('class') for x in g.iter() if x.get('class')}
 expected={'pa-beat-'+str(j) for j in range(len(row))};assert expected<=classes,(name,classes,expected)
 # MIDI uses crotchet ticks, independent of playback tempo.
 midi=mido.MidiFile(tmp/(name+'.midi'));starts=[]
 for track in midi.tracks:
  t=0
  for msg in track:
   t+=msg.time
   if msg.type=='note_on' and msg.velocity>0:starts.append(t)
 expected=[];pos=0
 for key in row:
  for d in P[key]['ticks']:
   if not P[key]['silent']:expected.append(pos*midi.ticks_per_beat/12)
   pos+=d
 assert len(starts)==len(expected) and all(abs(a-b)<=1 for a,b in zip(starts,expected)),(name,starts,expected)
 shutil.copyfile(svg,scores/(name+'.svg'))
 return name
args=[(e,i,row)for e in E for i,row in enumerate(e['bars'])]
with ThreadPoolExecutor(max_workers=4) as pool: done=list(pool.map(render,args))
assert len(done)==64
print('VERIFIED_PLAY_ALONG_SCORES',len(E),len(done),'all meter sums, exact SVG rhythm group tags and MIDI note onsets')
