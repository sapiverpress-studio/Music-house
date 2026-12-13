'use strict';
(() => {
  const raw = document.getElementById('activity-config');
  if (!raw) return;
  const cfg = JSON.parse(raw.textContent);
  const $ = (id) => document.getElementById(id);
  const status = (text) => { const target=$('status'); if(target) target.textContent=text; };
  let ctx, token=0, timers=[], voices=new Set(), current=-1, running=false, held=null;
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
  function readyAudio() {
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return null;
      ctx ||= new Audio();
      if (ctx.state==='suspended') ctx.resume().catch(() => {});
      return ctx;
    } catch { return null; }
  }
  function voice(freq,duration=.145,kind='sine',level=.11,finish=null) {
    if (!ctx || ctx.state!=='running') return null;
    const osc=ctx.createOscillator(), gain=ctx.createGain(), now=ctx.currentTime;
    osc.frequency.setValueAtTime(freq,now);
    if (finish) osc.frequency.exponentialRampToValueAtTime(finish,now+Math.min(duration || .2,.21));
    osc.type=kind;
    gain.gain.setValueAtTime(.0001,now);
    gain.gain.exponentialRampToValueAtTime(level,now+.018);
    if (duration) gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
    osc.connect(gain).connect(ctx.destination);
    voices.add(osc);
    osc.onended=() => {voices.delete(osc); osc.disconnect(); gain.disconnect();};
    osc.start(now);
    if (duration) osc.stop(now+duration+.015);
    return {osc,gain};
  }
  function beginHeld() { if(!held) held=voice(220,0,'triangle',.09); }
  function release() {
    if (!held) return;
    const t=ctx.currentTime, h=held; held=null;
    try {h.gain.gain.cancelScheduledValues(t); h.gain.gain.setTargetAtTime(.0001,t,.025); h.osc.stop(t+.12);} catch {}
  }
  function after(ms,fn) {
    const t=token;
    timers.push(setTimeout(() => {if(t===token) fn();},ms));
  }
  function clearVisual() {
    document.querySelectorAll('.step.active').forEach((x)=>x.classList.remove('active'));
    current=-1;
  }
  function clean() {
    token++; timers.forEach(clearTimeout); timers=[];
    release();
    voices.forEach((v)=>{try{v.stop();}catch{}});
    clearVisual(); running=false;
    if($('reset')) $('reset').hidden=true;
    if($('tap')) delete $('tap').dataset.quiet;
    $('cue-play')?.classList.remove('playing');
    $('face')?.classList.remove('go');
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden && (running || held)){clean();status('Paused. Choose a play button when you’re ready.');}});
  window.addEventListener('pagehide',clean);
  function sound(name,pace=1) {
    if(name==='rest') return;
    if(name==='chuff' || name==='train') return voice(185,.18,'triangle',.09,103);
    if(name==='tunnel') return voice(150,.32,'sine',.058,95);
    if(name==='lion') return voice(111,.44,'triangle',.095,79);
    if(name==='double' || name==='penguin'){
      voice(485,.095,'triangle',.072,330);
      after(210*pace,()=>voice(515,.095,'triangle',.072,345));
      return;
    }
    return voice(300,.13,'sine',.107,180);
  }
  const active=(i,selector='.step[data-i]')=>{
    clearVisual();const node=document.querySelector(selector+'[data-i="'+i+'"]');
    if(node) node.classList.add('active'); current=i;
  };
  function connectPiano(){
    const target=$('piano-embed'), button=$('launch-piano');
    if(!target || !button) return;
    let iframe;
    button.addEventListener('click',()=>{
      if (iframe) {iframe.focus(); target.scrollIntoView({block:'nearest',behavior:reduce.matches?'auto':'smooth'});return;}
      iframe=document.createElement('iframe');
      iframe.title='Hen and Bea’s interactive Music House piano';
      iframe.src='/keyboard/';
      iframe.addEventListener('load',()=>{
        try{
          const d=iframe.contentDocument;
          if(!d?.querySelector('#interactiveKeyboard')) return;
          const s=d.createElement('style');
          const volume=['p05','p07','p09'].includes(cfg.id);
          // Scoped to this game’s frame. The normal piano keeps its full page, tabs and controls.
          s.textContent=`
            .site-header,.page-hero,.keyboard-section ~ .section,footer,.keyboard-game-controls,.keyboard-help,.keyboard-mode-tabs,.volume-note,.piano-fullscreen-button{display:none!important}
            ${volume?'':' .volume-control{display:none!important}'}
            body{margin:0!important;background:#faf0e0!important}
            .keyboard-section{width:100%!important;max-width:none!important;padding:6px!important;margin:0!important}
            .keyboard-card{margin:0!important;padding:0!important;max-width:none!important;border:0!important;box-shadow:none!important;background:none!important}
            .piano-console{margin:0!important}
          `;
          d.head.append(s);
          const scene=d.querySelector('.keyboard-section');
          const size=()=>{iframe.style.height=Math.max(225,(scene?.getBoundingClientRect().height || 330)+10)+'px';};
          if(typeof ResizeObserver==='function' && scene) new ResizeObserver(size).observe(scene);
          size();
        }catch{/* If the piano cannot be framed, the Full piano link is always present. */}
        target.scrollIntoView({block:'nearest',behavior:reduce.matches?'auto':'smooth'});
      },{once:true});
      target.append(iframe);
      button.textContent='Go to the piano';
    });
  }
  function connectSequence(){
    const groups=cfg.groups;
    const announce=cfg.listen;
    function run(type,pace) {
      clean();readyAudio();running=true;$('reset').hidden=false;
      status(type==='guide'&&!announce?'Watch the lit stone. Make your sounds as it passes.':type==='slow'?'Listening at a slower pace.':'Listen and watch the stones.');
      const rounds=cfg.rounds||1;
      let at=300*pace;
      for(let round=0;round<rounds;round++){
        groups.forEach((kind,i)=>{
          after(at,()=>{
            active(i);
            if(type!=='guide'||announce) sound(kind,pace);
            if(kind==='rest') $('tap').dataset.quiet='true'; else delete $('tap').dataset.quiet;
          });
          at+=(cfg.gaps[i]||740)*pace;
        });
      }
      after(at,()=>{clean();delete $('tap').dataset.quiet;status('That’s the end. Play it again or try it your way.');});
    }
    $('listen').addEventListener('click',()=>run('listen',1));
    $('slow').addEventListener('click',()=>run('slow',1.5));
    $('guide').addEventListener('click',()=>run('guide',1));
    $('reset').addEventListener('click',()=>{clean();delete $('tap').dataset.quiet;status('Stopped. Take another go when you’re ready.');});
    let taps=0;
    $('tap').addEventListener('click',() => {
      readyAudio();
      if (announce) {
        status(current>=0 && groups[current]==='double'?'There are the two penguin steps!':'Keep listening for the two quick steps.');
      }else if($('tap').dataset.quiet){
        status('That stone is the rest. Leave it silent next time.');
      }else{
        const group=current>=0?groups[current]:groups.find(x=>x!=='rest');
        if(group==='chuff') sound('chuff');
        else if(group==='double') voice(485+(++taps%2)*30,.091,'triangle',.072,330);
        else sound('step');
      }
    });
  }
  function connectCue(){
    const core=$('cue-label'), face=$('face'), play=$('cue-play');
    const kind=cfg.kind,end=kind==='end'||kind==='partner', conductor=kind==='conductor';
    let go=false;
    function signal(text,bright){core.textContent=text;face.classList.toggle('go',bright);go=bright;}
    function chorus(){
      voice(262,.52,'sine',.062);
      voice(330,.52,'triangle',.047);
      voice(392,.52,'sine',.045);
    }
    function run(demo,pace){
      clean();readyAudio();go=false;running=true;
      if(conductor){
        if(demo){
          signal('Ready…',false);status('Listen for the three sounds together.');
          after(1100*pace,()=>{signal('Nod!',true);chorus();});
          after(2200*pace,()=>{clean();signal('Three friends are ready',false);status('Now you can give the cue.');});
        }else{
          signal('The players are ready',false);status('Nod, then touch the large button to bring in all three sounds.');
        }
        return;
      }
      signal(end?'Hold the sound':'Ready…',false);
      status(end?'Start holding, then watch for Bea’s hands to go up.':'Wait until you see Bea’s nod.');
      const wait=end?2100:1350;
      if(demo&&end) after(120*pace,beginHeld);
      after(wait*pace,()=>{
        signal(end?'Hands up — let go':'Nod — play now',true);
        if(demo){if(end) release();else sound('step');}
      });
      after((wait+1650)*pace,()=>{
        release();running=false;
        signal(end?'Bea is ready':'Ready for another turn',false);
        status('You can try again whenever you’re ready.');
      });
    }
    $('cue-demo').addEventListener('click',()=>run(true,1));
    $('cue-slow').addEventListener('click',()=>run(true,1.55));
    $('cue-start').addEventListener('click',()=>run(false,1));
    if(end){
      const start=(e)=>{
        readyAudio();
        if (e.type==='pointerdown') play.setPointerCapture?.(e.pointerId);
        play.classList.add('playing');
        // AudioContext sometimes resumes on the next tick after the first gesture.
        ctx?.resume().then(()=>{if(play.classList.contains('playing'))beginHeld();}).catch(()=>{});
        if (kind==='partner') status('Keep the sound going until your partner lifts their hand.');
        else if(!running) {play.classList.remove('playing');status('Choose My turn for Bea’s signal, then hold.');}
      };
      const stop=()=>{
        if(!play.classList.contains('playing'))return;
        play.classList.remove('playing');
        release();status(kind==='partner'||go?'You let the sound go. Try it again with your partner.':'You let the sound go. On the next turn, watch for Bea’s hands.');
      };
      play.addEventListener('pointerdown',start);
      play.addEventListener('pointerup',stop);
      play.addEventListener('pointercancel',stop);
      play.addEventListener('lostpointercapture',stop);
      play.addEventListener('keydown',(e)=>{if(['Enter',' '].includes(e.key)&&!e.repeat){e.preventDefault();start(e);}});
      play.addEventListener('keyup',(e)=>{if(['Enter',' '].includes(e.key)){e.preventDefault();stop();}});
      play.addEventListener('blur',stop);
    }else{
      play.addEventListener('click',()=>{
        readyAudio();
        if(conductor){ctx?.resume().then(chorus).catch(()=>{});signal('All together!',true);status('Three sounds, one signal. Give them another nod whenever you like.');return;}
        if(go){ctx?.resume().then(()=>sound('step')).catch(()=>{});status('That’s Bea’s cue. It’s your turn to start.');}
        else status('Wait for the picture to say “Nod — play now”.');
      });
    }
  }
  function connectPattern(){
    const stones=[...$('pattern').querySelectorAll('button')];let set=[true,false,true,false];
    function paint(){
      stones.forEach((a,i)=>{a.setAttribute('aria-pressed',String(set[i]));a.querySelector('strong').textContent=set[i]?'Sound':'Rest';a.querySelector('.step-symbol').textContent=set[i]?'●':'○';});
    }
    function play(pace){
      clean();readyAudio();running=true;
      status('Listen to your pattern play twice.');
      const s=[...set];
      s.concat(s).forEach((yes,i)=>after(220+i*560*pace,()=>{active(i%4); if(yes)sound('step');}));
      after(220+8*560*pace,()=>{clean();status('Two turns. Change one stone and hear what happens.');});
    }
    stones.forEach((a,i)=>a.addEventListener('click',()=>{clean();set[i]=!set[i];paint();status('Stone '+(i+1)+': '+(set[i]?'sound.':'rest.'));}));
    $('repeat').addEventListener('click',()=>play(1));
    $('pattern-slow').addEventListener('click',()=>play(1.5));
    $('clear-pattern').addEventListener('click',()=>{clean();set=[true,false,true,false];paint();status('Back to the starting pattern.');});
  }
  function connectPhrase(){
    const n=cfg.target.length;
    const slots=[...$('phrase').querySelectorAll('[data-slot]')];
    const names={penguin:'Penguin',lion:'Lion',train:'Train',tunnel:'Tunnel'};
    let notes=[];
    function paint(){slots.forEach((x,i)=>x.querySelector('strong').textContent=names[notes[i]]||'Empty');}
    function play(pace){
      if(!notes.length){status('Choose at least one animal or sound first.');return;}
      clean();readyAudio();running=true;
      status('Listen to your sounds in the order you chose.');
      const placed=[...notes];
      placed.forEach((x,i)=>after(220+i*800*pace,()=>{clearVisual();slots[i].classList.add('active');sound(x,pace);}));
      after(220+placed.length*800*pace,()=>{
        clean();
        const same=placed.length===n&&placed.every((x,i)=>x===cfg.target[i]);
        status(same?'That’s the book’s order. Now make it your own.':'That’s your version. You can move sounds and listen again.');
      });
    }
    document.querySelectorAll('.piece').forEach((a)=>a.addEventListener('click',()=>{
      if(notes.length===n){status('All the places are filled. Undo one or clear them to try again.');return;}
      clean();notes.push(a.dataset.piece);paint();status(names[a.dataset.piece]+' is in place '+notes.length+'.');
    }));
    $('play-phrase').addEventListener('click',()=>play(1));
    $('slow-phrase').addEventListener('click',()=>play(1.5));
    $('undo-phrase').addEventListener('click',()=>{clean();notes.pop();paint();status('The last place is empty again.');});
    $('clear-phrase').addEventListener('click',()=>{clean();notes=[];paint();status('All places are empty. Choose your first sound.');});
  }
  ({piano:connectPiano,sequence:connectSequence,cue:connectCue,pattern:connectPattern,phrase:connectPhrase})[cfg.mode]?.();
})();
