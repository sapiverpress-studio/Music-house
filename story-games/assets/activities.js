
'use strict';
const config=JSON.parse(document.querySelector('#activity-config').textContent);
const b=config.book,g=config.game,root=document.querySelector('#main');
let pane=root.querySelector('#game'),status=root.querySelector('#status'),done=0,total=0,timers=[],voices=new Set(),ac,lessonGain,dynamicsWave,dynamicsVoice,muted=false,holdCleanup=()=>{};
// Games can be reached without tabbing through repeated site links.
document.querySelector('.skip')?.setAttribute('href','#game');pane.tabIndex=-1;
function el(tag,text,par=pane,cls){const a=document.createElement(tag);if(text)a.textContent=text;if(cls)a.className=cls;par.append(a);return a}
function row(par=pane){return el('div','',par,'row')}
function button(txt,fn,par=pane,cls=''){const a=el('button',txt,par,cls);a.type='button';a.addEventListener('click',()=>{unlock();fn(a)});return a}
function msg(s){status.textContent=s}
function mark(n,t){done=Math.min(n,t);total=t; document.querySelector('.progress').textContent='Progress: '+done+' of '+total; if(done===t&&t>0)doneSet()}
function doneSet(){try{localStorage.setItem('hb-story-'+b+'-'+g,'1')}catch{}}
// Lift the whole lesson mix so soft examples stay audible without changing
// their relative dynamics. Compress only unusually loud overlapping sounds.
function unlock(){
 if(muted)return;
 try{
  if(!ac){
   const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
   const context=new Audio(),gain=context.createGain(),guard=context.createDynamicsCompressor();
   gain.gain.value=3;guard.threshold.value=-4;guard.knee.value=0;guard.ratio.value=20;
   guard.attack.value=.001;guard.release.value=.12;
   gain.connect(guard).connect(context.destination);
   lessonGain=gain;ac=context;
  }
  if(ac.state==='suspended')ac.resume().catch(()=>{});
 }catch{}
}
function play(midi=60,d=.24,amp=.045){if(!ac||muted)return;const o=ac.createOscillator(),gain=ac.createGain(),t=ac.currentTime;o.type='sine';o.frequency.value=440*2**((midi-69)/12);gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(Math.min(.13,amp),t+.025);gain.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(gain).connect(lessonGain);voices.add(o);o.onended=()=>voices.delete(o);o.start(t);o.stop(t+d+.01)}
// A duration example must remain audible for the whole selected count.
function sustainedVoice(midi,amp){
 const o=ac.createOscillator(),gain=ac.createGain(),t=ac.currentTime;
 o.type='triangle';
 o.frequency.value=440*2**((midi-69)/12);
 gain.gain.setValueAtTime(0,t);
 gain.gain.linearRampToValueAtTime(amp,t+.018);
 o.connect(gain).connect(lessonGain);voices.add(o);
 o.onended=()=>{voices.delete(o);o.disconnect();gain.disconnect()};
 o.start(t);
 return {o,gain,t};
}
function playSustained(midi,duration,amp){
 if(!ac||muted)return;
 const {o,gain,t}=sustainedVoice(midi,amp),end=t+duration;
 // Fade only at the very end; stop before the next beat can begin.
 gain.gain.setValueAtTime(amp,end-.035);
 gain.gain.linearRampToValueAtTime(0,end);
 o.stop(end);
}
function holdSustained(midi,amp){
 unlock();if(!ac||muted)return ()=>{};
 const {o,gain}=sustainedVoice(midi,amp);
 let ended=false;
 return ()=>{if(ended)return;ended=true;const now=ac.currentTime;
  if(gain.gain.cancelAndHoldAtTime)gain.gain.cancelAndHoldAtTime(now);
  else {const level=gain.gain.value;gain.gain.cancelScheduledValues(now);gain.gain.setValueAtTime(level,now)}
  gain.gain.linearRampToValueAtTime(0,now+.035);
  try{o.stop(now+.035)}catch{}
 };
}
// The same bright, sustained note at each dynamics setting. On small
// speakers its upper harmonics still carry when the fundamental is weak.
function playDynamicsKey(midi,amp){
 if(!ac||muted)return;
 dynamicsWave ||= ac.createPeriodicWave(new Float32Array(5),Float32Array.of(0,.55,.9,.54,.20));
 const o=ac.createOscillator(),gain=ac.createGain(),t=ac.currentTime;
 if(dynamicsVoice){const prev=dynamicsVoice;prev.gain.gain.cancelScheduledValues(t);prev.gain.gain.setTargetAtTime(0,t,.005);prev.o.stop(t+.025)}
 dynamicsVoice={o,gain};
 o.setPeriodicWave(dynamicsWave);o.frequency.value=440*2**((midi-69)/12);
 gain.gain.setValueAtTime(0,t);
 gain.gain.linearRampToValueAtTime(amp,t+.035);
 gain.gain.linearRampToValueAtTime(amp*.82,t+.23);
 gain.gain.exponentialRampToValueAtTime(.0001,t+.43);
 o.connect(gain).connect(lessonGain);voices.add(o);o.onended=()=>{voices.delete(o);if(dynamicsVoice?.o===o)dynamicsVoice=null};
 o.start(t);o.stop(t+.44);
}
function later(t,f){timers.push(setTimeout(f,t))}
function stop(){holdCleanup();timers.splice(0).forEach(clearTimeout);for(const o of voices){try{o.stop()}catch{}}voices.clear();pane?.querySelectorAll('.active').forEach(a=>a.classList.remove('active'))}
function line(seq,ms=480){stop();seq.forEach((note,i)=>{if(note!==null)later(i*ms,()=>play(note,.23))})}
document.querySelector('#stop').onclick=()=>{stop();if(status)msg('Stopped. You can start again when you’re ready.')};
document.querySelector('#mute').onclick=e=>{muted=!muted;e.target.setAttribute('aria-pressed',String(muted));e.target.textContent=muted?'Unmute sound':'Mute sound';if(muted)stop();if(status)msg(muted?'Sound is muted. You can keep using the visual cues.':'Sound is on.')};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});

function title(text,inst){el('p',inst,pane,'instructions')}
function strip(text){return el('p',text,pane,'strip')}
function reset(f){}
function choices(options,correct,yes,no,after,par=pane){const r=row(par);r.classList.add('quiz-choices');for(const [i,s] of options.entries())button(s,a=>{if(i===correct){const keepFocus=document.activeElement===a;r.querySelectorAll('button').forEach(x=>x.disabled=true);msg(yes);after?.();if(keepFocus&&(document.activeElement===a||document.activeElement===document.body)){const next=[...pane.querySelectorAll('.quiz-choices button')].find(x=>!x.disabled);if(next)next.focus({preventScroll:true});else{status.tabIndex=-1;status.focus({preventScroll:true})}}}else msg(no)},r);return r}
const notes=['C','D','E','F','G','A','B','C'];
const whites=[60,62,64,65,67,69,71,72],blacks=[61,63,66,68,70],blackText=['C♯ / D♭','D♯ / E♭','F♯ / G♭','G♯ / A♭','A♯ / B♭'];
function keys(fn,base=60){
 const wrap=el('div','',pane,'keys-wrap');
 const control=row(wrap);control.classList.add('large-key-controls');const kb=el('div','',wrap,'keyboard');
 button('Larger piano keys',a=>{const large=kb.classList.toggle('large-keys');a.setAttribute('aria-pressed',String(large));a.textContent=large?'Return to piano layout':'Larger piano keys'},control);
 const getBase=()=>typeof base==='function'?base():base;
 const blackWords=['C sharp or D flat','D sharp or E flat','F sharp or G flat','G sharp or A flat','A sharp or B flat'];
 kb.setAttribute('role','group');
 function make(m,txt,cls,i){
  const a=button(txt,()=>{a.classList.add('active');later(180,()=>a.classList.remove('active'));fn(m-60+getBase(),cls==='white'?i:null)},kb,cls);
  a.dataset.relative=String(m-60);a.dataset.note=cls==='white'?notes[i]:blackWords[i];return a
 }
 whites.forEach((m,i)=>make(m,notes[i],'white',i));blacks.forEach((m,i)=>{const a=make(m,blackText[i],'black',i);a.style.setProperty('--position',([1,2,4,5,6][i]*12.5)+'%')});
 kb.findNote=m=>kb.querySelector('[data-relative="'+(m-getBase())+'"]');
 kb.refreshLabels=()=>{const baseMidi=getBase();kb.setAttribute('aria-label','Piano keyboard, from C '+(Math.floor(baseMidi/12)-1));kb.querySelectorAll('button').forEach(a=>a.setAttribute('aria-label',a.dataset.note+', octave '+(Math.floor((baseMidi+Number(a.dataset.relative))/12)-1)))};
 kb.refreshLabels();return kb
}
function focusPrompt(p){p.tabIndex=-1;p.focus({preventScroll:true})}
function lightKey(kb,m){const k=kb.findNote(m);if(k){k.classList.add('active');later(650,()=>k.classList.remove('active'))}}
function notePosition(n){
 if(n===0)return 'bottom line';
 if(n===8)return 'top line';
 if(n===-1)return 'space below the stave';
 if(n===9)return 'space above the stave';
 if(n===-2)return 'first ledger line below';
 if(n===10)return 'first ledger line above';
 if(n===11)return 'space above the upper ledger line';
 if(n===-3)return 'space below the lower ledger line';
 return (n%2?['first space','second space','third space','fourth space'][(n-1)/2]:['bottom line','second line','middle line','fourth line'][n/2])||('position '+n)
}
function selectButtons(list,fn){const r=row();list.forEach((s,i)=>button(s,a=>{r.querySelectorAll('button').forEach(z=>z.setAttribute('aria-pressed','false'));a.setAttribute('aria-pressed','true');fn(i)},r));return r}
function sequence(label,list){strip(label);const r=row();return list.map((x,i)=>el('span',i+1+' · '+x,r,'pulse'))}
function pulsePlay(steps,events,period=680,rounds=1){stop();for(let i=0;i<steps.length*rounds;i++)later(i*period,()=>{const j=i%steps.length;steps.forEach(z=>z.classList.remove('active'));steps[j].classList.add('active');const n=events[j];if(n>0)for(let k=0;k<n;k++)later(k*period/n,()=>play(63,.075))});later(steps.length*rounds*period,()=>steps.forEach(z=>z.classList.remove('active')))}
function repeatSteps(count,fn){let i=0;mark(0,count);const next=()=>{i++;mark(i,count);if(i<count)fn(i,next)};fn(i,next)}
function svgStaff(clef,token=[],notesAt=[],par=pane,opts={}){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 -6 338 98');svg.setAttribute('class','staff');svg.setAttribute('role','img');
 svg.setAttribute('aria-label',opts.label||clef+' clef on five lines'+(token.length?'; '+token.map(([ch,n])=>({ '♯':'sharp','♭':'flat','♮':'natural' }[ch])+' on the '+notePosition(n)).join(', ')+(notesAt.length?'; '+notesAt.map(n=>notePosition(typeof n==='number'?n:n.pos)).join(', '):''):notesAt.length?'; '+notesAt.map(n=>notePosition(typeof n==='number'?n:n.pos)).join(', '):''));
 const add=(tag,attrs,txt)=>{const z=document.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))z.setAttribute(k,v);if(txt)z.textContent=txt;svg.append(z);return z};
 const y=n=>59-n*9/2;
 const ln=(x1,x2,pos,b='#304348')=>add('line',{x1,x2,y1:y(pos),y2:y(pos),stroke:b});
 for(let i=0;i<5;i++)ln(8,326,i*2);
 const sm=(code,x,yy,size)=>add('text',{x,y:yy,'font-size':size,class:'smufl',fill:'#193d43','aria-hidden':'true'},String.fromCodePoint(code));
 if(clef==='bass')sm(0xe062,16,y(6),36);else sm(0xe050,15,y(2),36);
 token.forEach(([ch,n],i)=>sm({'♯':0xe262,'♭':0xe260,'♮':0xe261}[ch],48+i*12,y(n),34));
 if(opts.time){for(const [i,n] of opts.time.split('/').entries())sm(0xe080+Number(n),60+token.length*12,y(6-i*4),36)}
 for(const x of opts.barlines||[])add('line',{x1:x,y1:y(8),x2:x,y2:y(0),stroke:'#304348','stroke-width':1.4});
 const rendered=notesAt.map((raw,i)=>{const o=typeof raw==='number'?{pos:raw}:raw;return {...o,x:o.x||((opts.stack?126:opts.start||88)+(opts.stack?0:i*30))}});
 const dirFor=group=>{const p=group.map(o=>o.pos);return p.length>0 && Math.max(...p)-4>=4-Math.min(...p)?-1:1};
 const groups=new Map(),beams=[];
 for(const [a,b] of opts.beams||[]){const ns=rendered.filter(o=>o.stem&&o.x>=a&&o.x<=b);if(ns.length<2)continue;const dir=dirFor(ns);const end=dir===1?Math.min(...ns.map(o=>y(o.pos)))-18:Math.max(...ns.map(o=>y(o.pos)))+18;ns.forEach(o=>groups.set(o,{dir,end}));beams.push([ns[0].x+dir*4,ns.at(-1).x+dir*4,end])}
 rendered.forEach((raw,i)=>{
  const o=typeof raw==='number'?{pos:raw}:raw,n=o.pos,x=o.x||((opts.stack?126:opts.start||88)+(opts.stack?0:i*30)),yy=y(n);
  if(n<=-2)for(let k=-2;k>=n;k-=2)ln(x-8,x+8,k,'#193d43');
  if(n>=10)for(let k=10;k<=n;k+=2)ln(x-8,x+8,k,'#193d43');
  if(o.rest){add('rect',{x:x-5,y:y(6)+.5,width:10,height:4,fill:'#193d43'});return}
  if(o.acc)sm({'♯':0xe262,'♭':0xe260,'♮':0xe261}[o.acc],x-15,yy,32);
  const head=add('ellipse',{cx:x,cy:yy,rx:5.4,ry:3.2,fill:o.hollow?'#fffcf2':o.active?'#185d42':'#193d43',stroke:o.hollow?'#193d43':'none','stroke-width':o.hollow?1.6:0,transform:'rotate(-18 '+x+' '+yy+')'});
  if(o.active){head.setAttribute('stroke','#185d42');head.setAttribute('stroke-width','2')}
  if(o.stem){const {dir,end}=groups.get(o)||{dir:dirFor([o]),end:null};const xx=x+dir*4;add('line',{x1:xx,y1:yy,x2:xx,y2:end??yy-dir*18,stroke:'#193d43','stroke-width':1.15})}
  if(o.dot)add('circle',{cx:x,cy:y(n-1.6),r:1.4,fill:'#193d43'});
 });
 for(const [x1,x2,end] of beams)add('line',{x1,x2,y1:end,y2:end,stroke:'#193d43','stroke-width':2.4});
 if(opts.curve){const [x1,n1,x2,n2]=opts.curve,d=dirFor([{pos:n1},{pos:n2}]),yy1=y(n1)+d*6,yy2=y(n2)+d*6;add('path',{d:'M '+(x1+4)+' '+yy1+' Q '+((x1+x2)/2)+' '+((d===1?Math.max(yy1,yy2):Math.min(yy1,yy2))+d*13)+' '+(x2-4)+' '+yy2,fill:'none',stroke:'#193d43','stroke-width':1.5})}
 par.append(svg);return svg
}
function keysig(k,c){
 if(k==='G')return [['♯',c==='bass'?6:8]];
 if(k==='D')return [['♯',c==='bass'?6:8],['♯',c==='bass'?3:5]];
 if(k==='F')return [['♭',c==='bass'?2:4]];
 return []
}
function heldTone(midi,amp=.045){
 unlock();if(muted||!ac)return ()=>{};
 const o=ac.createOscillator(),gain=ac.createGain(),t=ac.currentTime;
 o.frequency.value=440*2**((midi-69)/12);gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(amp,t+.018);
 o.connect(gain).connect(lessonGain);voices.add(o);o.onended=()=>voices.delete(o);o.start(t);
 let ended=false;return ()=>{if(ended)return;ended=true;const now=ac.currentTime;try{gain.gain.exponentialRampToValueAtTime(.0001,now+.035);o.stop(now+.045)}catch{}}
}
function holdButton(label,onStart,onEnd,par=pane){
 const a=button(label,()=>{},par,'primary');a.setAttribute('aria-pressed','false');a.style.touchAction='none';let begin,cap,release=()=>{};
 function start(e){if(begin!==undefined||a.disabled)return;stop();begin=performance.now();if(e.pointerId!=null)a.setPointerCapture(e.pointerId);a.setAttribute('aria-pressed','true');release=onStart?.()||(()=>{});cap=setTimeout(()=>{end(true);msg('Take a little break. Press again for a new turn.')},12000)}
 function end(canceled=false){if(begin===undefined)return;const elapsed=performance.now()-begin;begin=undefined;clearTimeout(cap);release();a.setAttribute('aria-pressed','false');if(!canceled)onEnd?.(elapsed)}
 function cancelByInput(){if(begin===undefined)return;end(true);stop();msg('The sound stopped. Press again for another turn.')}
 a.onpointerdown=start;a.onpointerup=()=>end();a.onpointercancel=cancelByInput;a.onlostpointercapture=cancelByInput;
 a.onkeydown=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();if(!e.repeat)start(e)}};
 a.onkeyup=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();end()}};
 a.onblur=cancelByInput;holdCleanup=()=>end(true);return a
}
const glyph={semibreve:0xe1d2,minim:0xe1d3,crotchet:0xe1d5,quaver:0xe1d7,semiquaver:0xe1d9,'semibreve rest':0xe4e3,'minim rest':0xe4e4,'crotchet rest':0xe4e5,'quaver rest':0xe4e6,'semiquaver rest':0xe4e7};
function noteGlyph(par,kind){const dotted=kind.startsWith('dotted ');const note=dotted?kind.slice(7):kind;const g=el('span',String.fromCodePoint(glyph[note==='whole-bar rest'?'semibreve rest':note]||glyph.crotchet)+(dotted?String.fromCodePoint(0xe1e7):''),par,'mnote');g.setAttribute('aria-hidden','true');return g}
function noteButton(kind,go,par,label){const x=button('',go,par);x.setAttribute('aria-label',label||kind);noteGlyph(x,kind);el('span',label||kind,x);return x}
function notationTile(par,kind){const x=el('span','',par,'tile');noteGlyph(x,kind);el('span',kind,x);return x}
function beatRun(events,period=630){stop();let t=0;events.forEach(({n,k,node})=>{later(t,()=>{pane.querySelectorAll('.notation .active').forEach(z=>z.classList.remove('active'));node?.classList.add('active');if(!k.includes('rest'))play(63,Math.max(.095,n*period/1000-.044))});t+=n*period});later(t,()=>pane.querySelectorAll('.notation .active').forEach(z=>z.classList.remove('active')))}
const G=[
[
()=>{title('Elephant feet','Play the same note twice. Keep the device volume comfortable. Which setting sounds more like an elephant?');let level=0,stage=0;const r=selectButtons(['Quiet','Bold'],i=>{level=i;msg(i?'Bold is selected. Choose the same key.':'Quiet is selected. Choose any key.');});r.firstChild.setAttribute('aria-pressed','true');let last,firstLevel;mark(0,2);keys(m=>{playDynamicsKey(m,level?.133:.061);if(stage===0){last=m;firstLevel=level;stage=1;mark(1,2);msg('Now use the same key at the other setting.')}else if(last!==m)msg('Try the same key as before so only the loudness changes.');else if(firstLevel!==level){mark(2,2);msg('That’s the same note at two levels. The bolder elephant sound is forte.')}else msg('That stayed at the same level. Try the other setting on the same key.')});reset(G[0][0])},
()=>{title('Mouse steps','Try two quiet settings on the same key. Then let your grown-up guess which kind of mouse they heard.');let v=0,firstMouseKey,heard=new Set();selectButtons(['Quiet · p','Very quiet · pp'],i=>{v=i;msg(i?'Very quiet, not silent.':'Quiet, but not as quiet as pp.')});keys(m=>{if(firstMouseKey===undefined)firstMouseKey=m;if(m!==firstMouseKey)return msg('Use the same key so only loudness changes.');playDynamicsKey(m,v?.046:.086);heard.add(v);mark(heard.size,2);msg(v?'Pianissimo: very quiet, but there is still a sound.':'Piano: quiet. Move to Very quiet when ready.')});mark(0,2);reset(G[0][1])},
()=>{title('Train into the tunnel','Listen to the gaps grow. Then make your own train: four taps, each with a little more room before the next.');const r=row();button('Listen to the train',()=>{stop();[0,230,610,1170].forEach(t=>later(t,()=>play(48,.12)));msg('Listen to how the gaps grow. Slowing down like this is rallentando.')},r);let t=[];mark(0,4);button('Tap a chuff',()=>{const now=performance.now();if(t.length>=4)t=[];t.push(now);play(48,.11);if(t.length<4)mark(t.length,4);if(t.length===4){const [a,b,c,d]=t;const good=b-a<c-b&&c-b<d-c;mark(good?4:3,4);msg(good?'The gaps opened up. You slowed for the tunnel!':'Try again: after each tap, leave more space than before.');if(!(b-a<c-b&&c-b<d-c)) mark(3,4)}else msg('Chuff '+t.length+' of 4.')},r);reset(G[0][2])},
()=>{title('The sound Hen kept','Start with quick train sounds. Leave a gap, then choose what sound to keep from the tunnel.');let x=0;const r=row();mark(0,3);button('Lively train',()=>{line([52,52,52,52],260);x=1;mark(1,3);msg('Allegro: a lively train. Let the train stop, then choose the gap.')},r);button('Leave a quiet space',()=>{if(x<1)return msg('Start with the train.');stop();x=2;mark(2,3);msg('A silent space, ready for the sound you kept.')},r);for(const [a,n] of [['Soft tunnel tap',60],['Tiny schoolroom squeak',75]])button(a,()=>{if(x<2)return msg('Try the train and the quiet space first.');play(n,.3,.024);mark(3,3);msg('You chose a quiet sound to finish. What changed after the train?')},r);reset(G[0][3])}
],
[
()=>{title('Penguin pause','Demonstrate two waddles and one silent beat. Then help the penguin do it without filling the silence.');const steps=sequence('Watch the three places.',['Waddle','Waddle','Rest']);const r=row();button('Show me',()=>{pulsePlay(steps,[1,1,0],720,2);msg('The third place still takes a full beat, but makes no sound.')},r);let i=0,resting=false;mark(0,3);function move(s){if(i>=3||resting)return;const rest=i===2;if(rest!==s)return msg(rest?'Leave this beat silent. Choose Rest.':'The penguin waddles on this beat. Choose Waddle.');steps.forEach(y=>y.classList.remove('active'));steps[i].classList.add('active');if(s){resting=true;msg('Watch the silent place for one beat.');later(720,()=>{i++;resting=false;mark(3,3);steps[2].classList.remove('active');msg('Two sounds, then one full beat of silence.')});return}play(63,.09);i++;mark(i,3);msg('Now try place '+(i+1)+'.')}button('Waddle',()=>move(false),r);button('Rest (no sound)',()=>move(true),r);holdCleanup=()=>{resting=false};reset(G[1][0])},
()=>{title('Fish on a string','Watch four steady beats. Choose four beats of sound, or two beats of sound followed by two silent beats.');const s=sequence('One steady count.',['1','2','3','4']);const r=row();let tried=new Set();function run(length){stop();for(let i=0;i<4;i++)later(i*620,()=>{s.forEach(x=>x.classList.remove('active'));s[i].classList.add('active')});playSustained(63,length*.62-.02,.05);later(2480,()=>{tried.add(length);s.forEach(x=>x.classList.remove('active'));mark(tried.size,2);msg(length===4?'Four beats of sound. Keep the same steady count.':'Two beats of sound, then two beats of silence.')});msg('Look for when the sound stops.')}button('Sound for all four',()=>run(4),r);button('Sound for two, rest for two',()=>run(2),r);mark(0,2);reset(G[1][1])},
()=>{title('Little-Little, Big','Keep two big, steady beats. Make two little taps during one beat and one tap during the other. Swap when you are ready.');const spots=sequence('Keep the big beats steady.',['First beat','Second beat']);const r=row();button('Show little-little, big',()=>{pulsePlay(spots,[2,1],840,2);msg('Two evenly spaced taps in the first beat; one tap in the second.')},r);button('Show big, little-little',()=>{pulsePlay(spots,[1,2],840,2);msg('One tap in the first beat; two evenly spaced taps in the second.')},r);button('Keep a beat for me',()=>{pulsePlay(spots,[1,1],840,4);msg('Use the steady ticks as your pulse; put your two little taps inside one beat.')},r);
let round=0,i=0,t=[0,0];const targets=[[2,1],[1,2]];const out=strip('Make the first beat.');mark(0,2);button('Tap a little step',()=>{if(round===2)return;if(t[i]>=2)return msg('Two little taps fit here. Move to the next beat.');t[i]++;play(67,.095,.047);out.textContent='Beat '+(i+1)+': '+t[i]+' tap'+(t[i]===1?'':'s')+'.'},r);button('Next beat',()=>{if(round===2)return;if(t[i]!==targets[round][i]){t[i]=0;out.textContent='Try beat '+(i+1)+' again.';return msg('Listen to the example and count how many steps fit in this beat.')}if(i===0){i=1;out.textContent='Make the second beat.';return}round++;mark(round,2);if(round===1){i=0;t=[0,0];out.textContent='Now swap: big, little-little.';msg('You made the first pattern. Try it the other way.')}else{out.textContent='Both patterns done.';msg('You matched both tap patterns. Try again with the demo to hear them on steady beats.')}},r);reset(G[1][2])},
()=>{title('Hold That Sound','Ask a grown-up to lift a hand whenever they like. Press and hold one sound. When you see the signal, let go. Swap roles after your go.');
const r=row();mark(0,1);
holdButton('Hold to sound',()=>{msg('Keep the sound going. Watch your grown-up’s hand.');return holdSustained(60,.056)},()=>{
 mark(1,1);msg('Did you stop together at the hand signal? Swap roles and have another go.');
},r);reset(G[1][3])}
],
[
()=>{title('Find another C','Find the first C just left of two black keys. Listen to it, then find the next C at the far right.');const r=row();button('Play the first C',()=>{play(60);msg('This C is the first white key. Where’s the next C?')},r);mark(0,1);keys(m=>{play(m);if(m===72){mark(1,1);msg('Same letter, higher sound. You found the next C.')}else msg('Keep moving right. On this piano, the next C is the last white key.')});reset(G[2][0])},
()=>{
 title('Bea’s treble clue','Start with Bea’s example. Watch the written note light up one piano key. Then use the stave to pick each new key.');
 const score=el('div','',pane,'score-column'),prompt=el('p','',pane,'strip'),ctl=row();
 const examples=[[-2,60,60],[0,64,60],[5,72,60],[9,79,72]];
 let i=0,base=60,turnPending=false;mark(0,examples.length);
 function paint(){const [pos,,octave]=examples[i];base=octave;kb.refreshLabels();score.textContent='';svgStaff('treble',[],[pos],score);prompt.textContent='Play the matching key. Piano starts on '+(base===60?'middle C.':'the C one octave above middle C.')}
 const show=button('Show this key',()=>{if(i>=examples.length)return;const [,m]=examples[i];play(m,.3);lightKey(kb,m);msg('Watch the lit key, then play it yourself.')},ctl);
 const kb=keys(m=>{if(i>=examples.length||turnPending)return;play(m);if(m!==examples[i][1])return msg('Not that key yet. Find the line or space, or ask for the example.');mark(i+1,examples.length);msg('That key matches the note on the stave.');i++;if(i===examples.length){show.disabled=true;prompt.textContent='You matched all four notes.';return}turnPending=true;later(370,()=>{turnPending=false;paint();focusPrompt(prompt)})},()=>base);
 holdCleanup=()=>{if(turnPending){turnPending=false;paint()}};
 paint();
},
()=>{title('Meet at middle C','Middle C has a short line below the treble stave and above the bass stave. Is it one piano key or two?');const pair=el('div','',pane,'dual-staves');pair.append(svgStaff('treble',[],[-2]),svgStaff('bass',[],[10]));const a=[['Do those two printed Cs use one piano key or two?',['One key','Two keys'],0],['The second line up in treble names which note?',['B','G'],1],['The second line up in bass names which note?',['B','G'],0]];repeatSteps(3,(i,next)=>{const[q,o,k]=a[i],p=el('div');el('p',q,p);choices(o,k,i===0?'Both notes are middle C.':'Correct. The clef tells you how to name the staff position.','Try again. Middle C is shared, but staff lines change their names with the clef.',()=>{play([60,67,47][i]);next()},p)});reset(G[2][2])},
()=>{title('Fix the last line','Play each printed note. A sharp can change a later F in the same bar. A natural cancels it. Watch the barline.');
const pattern=[66,66,67,65,65,64,65,60];
const stage=el('div','',pane,'row');
const spell=['F♯','F','G','F♮','F','E','F','C'];
const boxes=spell.map((label,i)=>{if(i===4)el('strong','│',stage);return el('span',label,stage,'pulse')});
const drawn=el('div','',pane,'score-column');pane.insertBefore(drawn,stage);
let step=0;function show(){
 boxes.forEach((e,i)=>e.classList.toggle('active',i===step));drawn.textContent='';
 svgStaff('treble',[],[1,1,2,1,1,0,1,-2].map((pos,i)=>({pos,x:84+i*30+(i>=4?8:0),acc:i===0?'♯':i===3?'♮':null,stem:true,active:i===step})),drawn,{time:'4/4',barlines:[198,323]});
}
mark(0,8);show();
keys(m=>{if(step>=8)return;if(m!==pattern[step])return msg(step===1?'There’s no new sign, so the F in this bar is still sharp.':step===3?'The natural returns F to the white key.':step===4?'After the barline, start afresh. This F is natural.':'Look at the highlighted note and any written sign.');play(m,.27);mark(++step,8);show();msg(step===8?'You played the whole line. The barline stopped the change carrying forward.':'Next note: '+spell[step]);});
const r=row();button('Hear the whole clue',()=>line(pattern,470),r);pane.insertBefore(r,drawn);
}
],
[
()=>{title('Kite Tail','Choose a written note that fits each glide. Listen to the sound while four equal beat boxes pass.');const r=row();r.classList.add('notation');const clips=[['Short glide · two beats',2],['Long glide · four beats',4],['Quick tug · one beat',1],['Two quick tugs fit one beat · choose one tug',.5],['Four tiny tugs fit one beat · choose one tug',.25]];const ns=[['semibreve',4],['minim',2],['crotchet',1],['quaver',.5],['semiquaver',.25]];mark(0,5);let i=0;const help=strip(clips[i][0]);for(const[k,n]of ns)noteButton(k,()=>{if(i>=5)return;play(64,n*.62-.033);if(n!==clips[i][1])return msg('That note fills '+n+' beat'+(n===1?'':'s')+'. Compare it with the glide.');mark(++i,5);msg('Right: '+k+' fills '+n+' beat'+(n===1?'':'s')+'.');help.textContent=i===5?'You matched all five written note lengths.':clips[i][0]},r);const model=el('div','',pane,'tool');el('p','Say the steady count as each glide begins.',model);const boxes=sequence('Four equal beat places.',['First','Second','Third','Fourth']);const demos=row();for(const[T,n]of [['Hear a long glide',4],['Hear a short glide',2]])button(T,()=>{stop();play(64,n*.58-.028);boxes.forEach((z,i)=>later(i*580,()=>{boxes.forEach(x=>x.classList.remove('active'));z.classList.add('active')}));later(2320,()=>boxes.forEach(x=>x.classList.remove('active'))) },demos);reset(G[3][0])},
()=>{title('Pack a Bar','Make exactly one bar. In 3/4 we’ve placed one crotchet: fill the two beats that are left with sounds or rests.');const r=row(),tiles=row(),ctl=row();tiles.classList.add('notation');ctl.classList.add('notation');let target=3,used=0,events=[];function barProgress(){mark(used*4,target*4);document.querySelector('.progress').textContent=used+' of '+target+' beats filled'}function add(k,n){if(used+n>target)return msg('That goes past the barline. Pick something shorter.');const node=notationTile(tiles,k);events.push({k,n,node});used+=n;barProgress();msg(used===target?'The bar fits. Listen to check the sounds and rests.':(target-used)+' beats left before the barline.')}
function begin(n,f){stop();target=n;used=0;events=[];tiles.textContent='';barProgress();const desc=pane.querySelector('.instructions');if(f){add('crotchet',1);desc.textContent='Make exactly one bar. In 3/4, one crotchet is already there. Fill the two beats that are left.'}else{desc.textContent='Make exactly one bar. Fill '+n+' crotchet beats with sounds or rests.';msg(n+' crotchet beats fit in this bar.')}}
for(const[t,n,f]of [['2/4',2,false],['3/4',3,true],['4/4',4,false],['C · common time',4,false]])button(t,()=>begin(n,f),r);for(const[k,n]of [['minim',2],['crotchet',1],['quaver',.5],['semiquaver',.25],['minim rest',2],['crotchet rest',1],['quaver rest',.5],['semiquaver rest',.25]])noteButton(k,()=>add(k,n),ctl);button('Make a whole-bar rest instead',()=>{begin(target,false);add('whole-bar rest',target);msg('One whole-bar rest keeps all '+target+' beats silent.')},r);const controls=row();button('Play my bar',()=>{if(used!==target)return msg('Fill every beat before playing.');beatRun(events)},controls);button('Clear this bar',()=>begin(target,target===3),controls);begin(3,true);reset(G[3][1])},
()=>{title('Give It a Dot','The dot after a notehead adds half the note’s value. Hear the same pitch with and without a dot.');const r=row();r.classList.add('notation');for(const[k,n]of [['minim',2],['dotted minim',3],['crotchet',1],['dotted crotchet',1.5],['quaver',.5],['dotted quaver',.75]])noteButton(k,()=>{stop();play(64,n*.65-.025);msg(k+' · '+n+' crotchet beat'+(n===1?'':'s')+'.')},r);
const questions=[['Where does the dotted minim’s extra beat go?',['Before the note','After the first two beats'],1,'The note sounds on through the extra beat.'],['Which lasts as long as three semiquavers?',['A quaver','A dotted quaver'],1,'The dot on the quaver adds one semiquaver.']];repeatSteps(2,(i,next)=>{const[q,o,k,m]=questions[i],z=el('div');el('p',q,z);choices(o,k,m,'Try listening to the two examples again.',next,z)});reset(G[3][2])},
()=>{
 title('Play the kite show','Listen for the one sound that stays through a barline. Then play that tie and wait through a whole silent bar.');
 const paper=el('div','',pane,'score-column'), count=el('p','Ready to hear the four bars.',pane,'strip');
 svgStaff('treble',[],[{pos:-2,x:96,stem:true},{pos:-2,x:125,stem:true},{pos:-2,x:156,stem:true},{pos:-2,x:180,stem:true},{pos:-2,x:198,stem:true},{pos:6,x:242,rest:true},{pos:-2,x:289,stem:true,hollow:true}],paper,{time:'2/4',barlines:[141,218,265,320,324],curve:[125,-2,156,-2],beams:[[180,198,-2]],label:'Two crotchets in bar 1. The second is tied to the first crotchet of bar 2. After two quavers, bar 3 is silent. A minim ends the tune.'});
 const panels=sequence('Follow these four bars.',['Two notes','Tie, two quavers','Whole-bar rest','One minim']);
 const demos=row(),p=635;let stage=0;
 function light(i){panels.forEach((x,j)=>x.classList.toggle('active',j===i))}
 function demo(ms){stop();const d=ms/1000;count.textContent='Listen and follow';light(0);play(60,d*.83);later(ms,()=>play(60,2*d-.03));later(2*ms,()=>light(1));later(3*ms,()=>play(60,d*.41));later(3.5*ms,()=>play(60,d*.41));later(4*ms,()=>light(2));later(6*ms,()=>{light(3);play(60,2*d-.04)});later(8*ms,()=>{light(-1);count.textContent='Ready for your turn.';msg('One attack across the tie, two beats silent, then the final held note.')})}
 button('Listen and follow',()=>demo(p),demos);button('Hear it slower',()=>demo(850),demos);pane.insertBefore(demos,paper);
 mark(0,4);const controls=row();strip('Your turn starts with the tied sound.');
 const tie=holdButton('Press and hold the tied sound',()=>{
  if(stage!==0)return;
  light(0);msg('Keep holding until you see “Let go”.');
  count.textContent='Holding before the barline.';
  later(p,()=>{light(1);count.textContent='Across the barline. Still holding.'});
  later(2*p,()=>{count.textContent='Let go.'});
  return heldTone(60,.052)
 },ms=>{
  stop();
  if(stage!==0)return;
  if(ms<2*p-45){msg('The sound stopped before the two tied beats ended. Try holding through the barline.');count.textContent='Ready to try the tie again.';return}
  stage=1;mark(1,4);tie.disabled=true;rest.disabled=false;rest.focus({preventScroll:true});count.textContent='The rest is next.';
  msg('One sound lasted through both tied beats. Now tap the silent bar.')
 },controls);
 // Stop/Mute/pagehide cancels a hold without credit and permits a fresh turn.
 const cancelHold=holdCleanup;
 holdCleanup=()=>{cancelHold();if(stage===2){stage=1;rest.disabled=false;mark(1,4);count.textContent='The rest is ready to try again.'}};
 const rest=button('Wait through the silent bar',()=>{
  if(stage!==1)return;
  stop();stage=2;rest.disabled=true;light(2);count.textContent='Silent beat 1.';
  later(p,()=>{count.textContent='Silent beat 2.';mark(2,4)});
  later(2*p,()=>{count.textContent='Two beats stayed silent.';mark(3,4);stage=3;last.disabled=false;last.focus({preventScroll:true});msg('Now play the very last sound.')});
 },controls);
 const last=button('Play the last sound',()=>{
  if(stage!==3)return;stage=4;light(3);play(60,2*p/1000-.03);mark(4,4);last.disabled=true;count.textContent='You reached the end.';msg('You held the tie and waited through the silent bar.');focusPrompt(status)
 },controls);
 rest.disabled=true;last.disabled=true;
}
],
[
()=>{title('Footstep builder','Start on C. Put a big step (tone) or a little step (semitone) in each gap.');const a=[2,2,1,2,2,2,1],r=row(),out=strip('C');let i=0,m=60;mark(0,7);for(const [label,n] of [['Big step · tone',2],['Little step · semitone',1]])button(label,()=>{if(i===7)return; if(n!==a[i])return msg('Try another step. The little gaps go between 3–4 and 7–8.');m+=n;out.textContent+=' · '+notes[i+1];play(m);mark(++i,7);msg(i===7?'You reached the next C using the major scale pattern.':'Footprint '+(i+1)+' is in place.')},r);reset(G[4][0])},
()=>{
 title('There and back','Choose a clef. Hear and play C major in that clef’s octave. Start from its lower C; go up, then come back.');
 const r=row(),banner=strip('Start on the first C.'),score=el('div','',pane,'score-column');
 let order=[],base=60,i=0;
 function set(c,listen=true){
  stop();i=0;base=c==='bass'?48:60;kb.refreshLabels();order=[...whites,...whites.slice(0,-1).reverse()].map(n=>n+base-60);
  mark(0,order.length);score.textContent='';svgStaff(c,[],c==='bass'?[3,4,5,6,7,8,9,10]:[-2,-1,0,1,2,3,4,5],score);
  banner.textContent=c==='bass'?'Bass: start on the C below middle C.':'Treble: start on middle C.';
  if(listen)line(order.slice(0,8),350)
 }
 const modes=selectButtons(['Treble','Bass'],idx=>set(idx?'bass':'treble'));r.append(...modes.children);modes.remove();r.firstChild.setAttribute('aria-pressed','true');
 const kb=keys(m=>{play(m);if(i>=order.length)return;if(m!==order[i])return msg('Follow the next white key '+(i<8?'to the right.':'to the left.'));mark(++i,order.length);banner.textContent=i===order.length?'Back home on C.':i===8?'At the high C. Head back down.':'Next footprint: '+i},()=>base);
 set('treble',false);
},
()=>{title('Door match','Match each key’s signature. The same signature changes the same note letters even when the clef changes.');const data=[['treble','G major',[['♯',8]],['F major','G major'],1],['bass','F major',[['♭',2]],['F major','G major'],0],['bass','G major',[['♯',6]],['F major','G major'],1],['treble','F major',[['♭',4]],['F major','G major'],0]];let graphic;repeatSteps(4,(i,next)=>{const[c,k,t,o,q]=data[i];graphic?.remove();graphic=svgStaff(c,t);const p=el('div');choices(o,q,k==='G major'?'G major uses F-sharp.':'F major uses B-flat.','Count the sign, then look at its shape and position.',()=>{line(k==='G major'?[64,66,67]:[69,70,72],390);p.remove();next()},p)});reset(G[4][2])},
()=>{title('Fix the sign','The natural lasts in this bar. After the barline, D major’s key signature is in charge again. Choose each C.');
const score=el('div','',pane,'score-column');
const pos=strip('1. Read the first C.');
const a=[60,60,61];let i=0;mark(0,3);
function paint(){score.textContent='';svgStaff('treble',keysig('D','treble'),[{pos:-2,x:118,acc:'♮',stem:true,active:i===0},{pos:-2,x:158,stem:true,active:i===1},{pos:-2,x:218,stem:true,hollow:true,active:i===2}],score,{time:'2/4',barlines:[184,256]});pos.textContent=['1. Read the first C.','2. Read the next C.','3. Read the C after the barline.','You read all three written Cs.'][i]}paint();
keys(m=>{play(m);if(i>=3)return;if(m!==a[i])return msg(i<2?'The natural still makes this a white C.':'The barline ends the natural. D major uses C-sharp now.');mark(++i,3);paint();msg(i===3?'C-natural, C-natural, then C-sharp.':'Now try the next C.');});
}
],
[
()=>{title('Count both stones','Start on home: C counts as 1. Walk up the keys to make a 2nd, a 3rd and a 4th.');strip('C (home) → D → E → F → G → A → B → C');const goals=[['2nd',62],['3rd',64],['4th',65]];let i=0;const clue=strip('Find a '+goals[i][0]+' above C.');mark(0,3);keys(m=>{if(i>=3)return;line([60,m],460);if(m!==goals[i][1])return msg('Count the first note as 1 as well.');mark(++i,3);clue.textContent=i===3?'You made all three intervals.':'Find a '+goals[i][0]+' above C.';msg('Good. Count both notes, not the spaces between them.')});reset(G[5][0])},
()=>{
 title('The bigger jumps','Start on the written home note. Select a stave position for the higher note. Count the home note as one, and use the key signature.');
 const data=[
  ['treble','G','5th',2,67,6,74,[4,6,7]],
  ['bass','F','6th',-1,41,4,50,[3,4,6]],
  ['treble','D','7th',-1,62,5,73,[4,5,6]],
  ['bass','C','octave',3,48,10,60,[8,9,10]]
 ];
 const diagram=el('div','',pane,'score-column'),question=el('p','',pane,'strip'),work=row(),actions=row();
 let i=0;mark(0,4);
 const continueButton=button('Try the next interval',()=>{i++;paint();focusPrompt(question)},actions);
 const replay=button('Hear this interval again',()=>{const d=data[i];line([d[4],d[6]],475)},actions);
 function paint(){
  const [clef,k,num,root,rootM,target,top,options]=data[i];diagram.textContent='';work.textContent='';
  const interval=(num==='octave'?'an ':'a ')+num;
  question.textContent=clef[0].toUpperCase()+clef.slice(1)+' clef · '+k+' major: place '+interval+' above '+k+'.';
  svgStaff(clef,keysig(k,clef),[{pos:root,x:100,stem:true}],diagram);
  continueButton.disabled=true;replay.disabled=true;
  choices(options.map(notePosition),options.indexOf(target),'You placed '+interval+'. Listen from the home note to the higher note.','Keep the tonic as 1 and count each line or space up to the requested interval.',()=>{
   diagram.textContent='';svgStaff(clef,keysig(k,clef),[{pos:root,x:100,stem:true},{pos:target,x:170,active:true,stem:true}],diagram);
   line([rootM,top],475);mark(i+1,4);replay.disabled=false;
   continueButton.disabled=i===data.length-1; if(!continueButton.disabled)continueButton.focus({preventScroll:true});else replay.focus({preventScroll:true})
  },work);
 }
 paint();
},
()=>{
 title('Build the ending','D is written as the lowest note. Add scale degrees 3 and 5 on the piano and watch the notes stack on the stave. Try both clefs.');
 const staff=el('div','',pane,'score-column'),modes=row(),prompt=el('p','',pane,'strip');
 let base=60,clef='treble',set=[62];const rootPos={treble:-1,bass:4},target=()=>[62,66,69].map(m=>m+base-60);
 function paint(){
  kb.refreshLabels();staff.textContent='';svgStaff(clef,keysig('D',clef),set.map((x,j)=>({pos:rootPos[clef]+j*2,x:130,active:j>0})),staff,{label:clef+' clef; D major; stacked notes: '+(['D','F-sharp','A'].slice(0,set.length).join(', '))});
  prompt.textContent='Home chord: '+['D','F♯','A'].slice(0,set.length).join(' · ');
  mark(set.length,3)
 }
 function change(c){stop();clef=c;base=c==='bass'?48:60;set=[target()[0]];paint();msg('Now build the same chord in '+c+' clef.')}
 const sw=selectButtons(['Treble clef','Bass clef'],i=>change(i?'bass':'treble'));modes.append(...sw.children);sw.remove();modes.firstChild.setAttribute('aria-pressed','true');
 const kb=keys(m=>{if(set.includes(m))return msg('That note is already in the chord.');if(m!==target()[set.length])return msg(set.length===1?'Count from D to the third, then remember the key signature.':'Now find the fifth letter above D, counting D as one.');play(m);set.push(m);paint();if(set.length===3)msg('D, F-sharp and A, with D lowest. You made the home chord!')},()=>base);
 button('Hear my chord',()=>{if(set.length!==3)return msg('Choose the third and fifth first.');stop();set.forEach(n=>play(n,.62,.033))});
 paint();
},
()=>{title('Finish the tune','Find the bar with all three home-chord pitches: G, B and D. Then hear the ending chord.');const tune=[[55,57,55],[59,57,55],[62,59,55],[57,54,55]],labels=['G A G','B A G','D B G','A F♯ G'];const r=row();labels.forEach((s,i)=>button('Hear bar '+(i+1)+' · '+s,()=>line(tune[i],330),r));mark(0,1);choices(['Bar 1','Bar 2','Bar 3','Bar 4'],2,'Bar 3 has D, B and G. Now hear the same pitches stacked G–B–D.', 'Look again for a bar with all three different home-chord notes.',()=>{mark(1,1);stop();[55,59,62].forEach(n=>play(n,.65,.034))});reset(G[5][3])}
],
[
()=>{
 title('Bring the sound down','Hear both hairpins. Choose the closing mark, then make the same piano note grow and fade yourself.');
 const demos=row();
 function swell(f){stop();f.forEach((v,i)=>later(i*430,()=>play(60,.25,v)))}
 button('Hear < opening',()=>swell([.025,.04,.06,.089]),demos);
 button('Hear > closing',()=>swell([.089,.06,.04,.025]),demos);
 mark(0,1);
 choices(['< crescendo','> diminuendo'],1,'Yes. Diminuendo means gradually quieter.','That marking opens up and means gradually louder.',()=>{mark(1,1);swell([.089,.06,.04,.025])});
 const playArea=el('section','',pane,'guided-play');
 el('h2','Make the moon rise and fall',playArea);
 el('p','Pick a level, then play the same C. Go one step at a time towards stronger, then reverse. Keep the device volume comfortable.',playArea);
 let level=0;const r=row(playArea),levels=['Very quiet','Quiet','A little stronger','Stronger'];
 const chosen=el('p','Selected: Very quiet.',playArea,'strip');
 levels.map((x,i)=>button(x,a=>{level=i;r.querySelectorAll('button').forEach((k,j)=>k.setAttribute('aria-pressed',String(j===i)));chosen.textContent='Selected: '+x+'.';msg('Play the moon note.')},r)).forEach((k,i)=>k.setAttribute('aria-pressed',String(i===0)));
 button('Play my moon note · C',()=>{stop();play(60,.31,[.018,.033,.052,.075][level]);msg('The pitch stayed the same. Can you choose the next level?')},playArea,'primary');
},
()=>{
 title('Back to the first pace','Hear the steady pace, a gradual slowing, and a return. Then give the signal yourself in the curtain game.');
 button('Hear all three parts',()=>{stop();[0,420,840,1260,1680,2190,2790,3490,4240,4660,5080,5500].forEach(t=>later(t,()=>play(64,.13)));msg('Listen for when the original tapping space returns.')});
 mark(0,1);choices(['Before any change','During gradual slowing','When the original pace returns'],2,'Right. A tempo brings back the previous pace.','A tempo is a return, not the original speed word or the instruction to slow down.',()=>mark(1,1));
 const playArea=el('section','',pane,'guided-play');
 el('h2','Give the curtain cue',playArea);el('p','Listen to the first pace. As it slows down, get ready to lift the blue card. The music waits for your signal.',playArea);
 const visual=el('p','Ready to start the curtain.',playArea,'strip'), r=row(playArea);
 visual.setAttribute('aria-live','polite');
 const start=button('Start the curtain music',()=>{
  stop();visual.textContent='The first pace: four even taps.'; cue.disabled=true;
  [0,420,840,1260,1680,2190,2790,3490].forEach((t,i)=>later(t,()=>{if(i===4)visual.textContent='The music is slowing down.';play(64,.13)}));
  later(4200,()=>{visual.textContent='Now you can lift the blue card.';cue.disabled=false})
 },r);
 const cue=button('Lift the blue card',()=>{
  stop();visual.textContent='A tempo: the first pace is back.';focusPrompt(visual);
  [0,420,840,1260].forEach(t=>later(t,()=>play(64,.13)));
 },r,'primary blue-cue');cue.disabled=true;
 holdCleanup=()=>{cue.disabled=true;visual.textContent='Ready to start the curtain.'}
},
()=>{
 title('Give the tune a voice','Listen to short, joined and tied sounds. Pick the musical marks, then play the little sounds yourself.');
 const demos=row();
 button('Hear short taps',()=>{stop();play(60,.1);later(380,()=>play(62,.1))},demos);
 button('Hear joined notes',()=>{stop();play(60,.38);later(365,()=>play(62,.4))},demos);
 button('Hear a tie',()=>{stop();play(60,.84)},demos);
 const tasks=[
  ['Which shows two short, detached sounds?',[{dot:true},{curve:true}],0,1],
  ['Which curve joins two different pitches smoothly?',[{curve:true,tied:true},{curve:true}],1,0],
  ['Which curve tells you to make one attack and hold?',[{curve:true,tied:true},{dot:true}],0,1]
 ];
 const prompt=el('p','',pane,'strip'),options=row(),learn=row(),tryArea=el('section','',pane,'guided-play');
 const next=button('Next music sign',()=>{i++;render();focusPrompt(prompt)},learn);
 let i=0,matched=false;mark(0,3);
 function sample(x){const n=x.tied?-2:-1;return [{pos:-2,x:103,stem:true,dot:!!x.dot},{pos:n,x:152,stem:true,dot:!!x.dot}]}
 function render(){
  const [q,a,h]=tasks[i];prompt.textContent=q;options.textContent='';options.classList.add('notation-options');next.disabled=true;matched=false;
  a.forEach((x,n)=>{const descriptor=x.dot?'Two notes with staccato dots':x.tied?'A curved line between notes of the same pitch':'A curved line between notes of different pitches';
   const b=button('Example '+(n+1),()=>{if(matched)return;if(h!==n)return msg('Try the other music marks; listen again if it helps.');matched=true;options.querySelectorAll('button').forEach(k=>k.disabled=true);mark(i+1,3);msg('That matches the sound.');if(i<2){next.disabled=false;next.focus({preventScroll:true})}else{next.hidden=true;focusPrompt(playHeading)}},options,'notation-option');
   b.setAttribute('aria-label','Example '+(n+1)+': '+descriptor);
   const pic=svgStaff('treble',[],sample(x),b,{curve:x.curve?[103,-2,152,x.tied?-2:-1]:null,label:descriptor});pic.setAttribute('aria-hidden','true');pic.setAttribute('viewBox','0 0 191 86');
  });
 }
 const playHeading=el('h2','Make the sounds',tryArea);
 el('p','Tap C and D with a small gap. On the tied C, press once and hold across both counts.',tryArea);
 const mini=row(tryArea);
 button('Short C',()=>play(60,.108,.045),mini);button('Short D',()=>play(62,.108,.045),mini);
 holdButton('Hold the tied C',()=>{msg('One sound. Keep holding through both counts.');later(420,()=>msg('Count two. Keep holding.'));return heldTone(60)},ms=>{stop();msg(ms>=780?'One attack, held through both counts.':'Try again. Hold through a second count without tapping again.')},mini);
 render();
},
()=>{title('Find the finish','Follow the four bars, then finish at Fine when you return to the beginning. Tap each bar in the order you would play it.');const bars=['1','2 · Fine','3','4 · D.C. al Fine'];const walk=[0,1,2,3,0,1];const pitches=[62,64,66,57];let i=0;mark(0,walk.length);const r=row();const trace=strip('Your route:');bars.forEach((s,n)=>button(s,()=>{if(i>=walk.length)return;if(walk[i]!==n)return msg(i===4?'D.C. means go back to the beginning.':'Move to the next bar unless a sign sends you back.');trace.textContent+=' '+(n+1);play(pitches[n]);mark(++i,walk.length);msg(i===walk.length?'Stop at Fine after going back. You found the route.':'Next: think about where the written instruction takes you.')},r));el('p','On the first trip, pass Fine. After D.C., return to bar 1 and stop at Fine.');reset(G[6][3])}
]
];
const run=G[b-1]?.[g-1];
if(run)run();
window.addEventListener('pagehide',stop);
document.querySelector('#another').addEventListener('click',()=>{stop();holdCleanup=()=>{};pane.textContent='';mark(0,0);msg('Ready to try again.');run();});
