(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const clips = {bowed:'/string-room/bowed-c5.mp3',plucked:'/string-room/plucked-c5.mp3'};
  const status = el('audio-status'), retry = el('retry-audio');
  const feedback = el('quiz-feedback'), answers = [...document.querySelectorAll('[data-answer]')];
  const again = el('hear-again'), next = el('next-mystery');
  let context, volume, bank, loading, playing, serial=0, mystery=null, answered=false, heard=false, correct=0, total=0, sequence=[], quizEpoch=0;
  let lastRequest=null;
  const labels = {bowed:'bowed violin',plucked:'plucked violin'};
  function setStatus(text,error=false){status.textContent=text;status.classList.toggle('error',error);retry.hidden=!error;}
  function stop(notice=true){
    serial++;
    if (playing){playing.onended=null;try{playing.stop();}catch{}playing=null;}
    if(notice)setStatus('Stopped. Choose a sound whenever you are ready.');
  }
  async function prepare(){
    if (!context){
      const AC=window.AudioContext||window.webkitAudioContext;
      if(!AC)throw Error('Audio is not supported in this browser');
      context=new AC();
      volume=context.createGain();volume.connect(context.destination);volume.gain.value=Number(el('listen-volume').value)/100;
    }
    // Resume inside the user action before the network fetch.
    await context.resume();
    if(bank)return bank;
    if(!loading){
      loading=Promise.all(Object.entries(clips).map(async ([name,url])=>{
        const resp=await fetch(url,{cache:'force-cache'});
        if(!resp.ok)throw Error('Sound file could not be loaded');
        const bytes=await resp.arrayBuffer();
        const buffer=await context.decodeAudioData(bytes);
        if(!buffer.length)throw Error('Sound file was empty');
        return [name,buffer];
      })).then(entries=>{bank=Object.fromEntries(entries);return bank;}).finally(()=>{loading=null;});
    }
    return await loading;
  }
  async function play(kind,hidden=false){
    stop(false);
    const ticket=serial;
    lastRequest={kind,hidden};
    setStatus('Getting the real violin sounds ready…');
    try{
      const buffers=await prepare();
      if(ticket!==serial)return false;
      const source=context.createBufferSource();source.buffer=buffers[kind];source.connect(volume);playing=source;
      source.onended=()=>{if(playing!==source)return;playing=null;setStatus(hidden?'Mystery sound finished. Choose how it was played.':'Sound finished. You can hear either recording again.');};
      source.start();
      setStatus(hidden?'Playing mystery sound…':'Playing '+labels[kind]+'…');
      return true;
    }catch(error){
      if(ticket===serial)setStatus('Could not load the real violin sounds. Check your connection or tap Retry sounds.',true);
      return false;
    }
  }
  function chooseKind(){
    // One of each in randomly ordered pairs; never reveal the order in the interface.
    if(!sequence.length)sequence=Math.random()<.5?['bowed','plucked']:['plucked','bowed'];
    return sequence.shift();
  }
  function updateButtons(){
    again.disabled=!mystery;
    answers.forEach(a=>a.disabled=!mystery||!heard||answered);
    next.disabled=!answered;
  }
  async function startMystery(){
    const epoch=++quizEpoch; mystery=chooseKind();answered=false;heard=false;
    answers.forEach(a=>a.setAttribute('aria-pressed','false'));
    feedback.textContent='Listen carefully.';
    updateButtons();
    const kind=mystery;
    const ok=await play(kind,true);
    if(quizEpoch===epoch&&mystery===kind&&!answered){heard=ok;updateButtons();feedback.textContent=ok?'Choose how the violin was played.':'The sound could not play. Tap Hear again or Retry sounds.';}
  }
  async function repeatMystery(){
    if(!mystery)return;
    const kind=mystery,epoch=quizEpoch;
    const ok=await play(kind,true);
    if(quizEpoch===epoch&&mystery===kind&&!answered){heard=ok||heard;updateButtons();}
  }
  function leaveMystery(){
    // Labelled sounds are teaching examples. A fresh mystery must be heard before guessing.
    quizEpoch++;mystery=null;heard=false;answered=false;answers.forEach(a=>a.setAttribute('aria-pressed','false'));
    feedback.textContent='Listen to both examples, then press Mystery sound to start again.';
    updateButtons();
  }
  el('play-bowed').addEventListener('click',()=>{leaveMystery();play('bowed');});
  el('play-plucked').addEventListener('click',()=>{leaveMystery();play('plucked');});
  el('stop-sound').addEventListener('click',()=>stop());
  el('mystery-sound').addEventListener('click',startMystery);
  next.addEventListener('click',startMystery);
  again.addEventListener('click',repeatMystery);
  answers.forEach(a=>a.addEventListener('click',()=>{
    if(!mystery||!heard||answered)return;
    answered=true;
    const right=a.dataset.answer===mystery;
    total++;if(right)correct++;
    a.setAttribute('aria-pressed','true');
    feedback.textContent=(right?'Well done! ':'Good try! ')+(mystery==='bowed'?'That was bowed — the bow kept the sound going.':'That was plucked — the finger released the string.');
    el('quiz-score').textContent=correct+' correct out of '+total;
    // Continue until the current recording ends; feedback is not overwritten.
    updateButtons();
  }));
  el('listen-volume').addEventListener('input',e=>{
    const val=Number(e.target.value);
    el('volume-value').textContent=val+'%';
    if(volume)volume.gain.setTargetAtTime(val/100,context.currentTime,.018);
  });
  retry.addEventListener('click',async()=>{
    if(!lastRequest)return;
    const {kind,hidden}=lastRequest;
    if(hidden&&mystery===kind){await repeatMystery();return;}
    await play(kind,hidden);
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop(false);});
  window.addEventListener('pagehide',()=>stop(false));
  updateButtons();
})();
