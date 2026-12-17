import {Mic,Square,Play,Pause,Volume2,Trash2} from 'lucide';

const native=location.protocol==='livebook:'&&window.webkit?.messageHandlers?.readingMic;
const limit=30;
const release=stream=>stream?.getTracks().forEach(track=>track.stop());

async function startBrowser(session,interrupted){
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error('unavailable');
  const stream=await navigator.mediaDevices.getUserMedia({audio:true});
  if(session.cancelled){release(stream);return;}
  session.stream=stream;
  const parts=[];
  const recorder=new MediaRecorder(stream);
  session.recorder=recorder;
  recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
  recorder.onerror=interrupted;
  stream.getAudioTracks()[0].onended=interrupted;
  session.finish=()=>new Promise((resolve,reject)=>{
    recorder.onstop=()=>resolve(new Blob(parts,{type:recorder.mimeType}));
    recorder.onerror=()=>reject(Error('unavailable'));
    recorder.stop();
    release(stream);
  });
  recorder.start();
}

async function startNative(session){
  await native.postMessage('start');
  session.finish=async()=>{
    const bytes=atob(await native.postMessage('stop'));
    return new Blob([Uint8Array.from(bytes,c=>c.charCodeAt(0))],{type:'audio/wav'});
  };
}

function cancel(session){
  if(!session)return;
  session.cancelled=true;
  if(native)native.postMessage('cancel').catch(()=>{});
  const recorder=session.recorder;
  if(recorder?.state==='recording')recorder.stop();
  release(session.stream);
}

// A sound level check can catch a silent take. It cannot assess pronunciation.
async function waveform(blob){
  const decoder=new OfflineAudioContext(1,1,16000);
  const track=await decoder.decodeAudioData(await blob.arrayBuffer());
  const samples=track.getChannelData(0),bars=[];
  let peak=0;
  for(let i=0;i<56;i++){
    const start=Math.floor(samples.length*i/56),end=Math.floor(samples.length*(i+1)/56);
    let energy=0;
    for(let j=start;j<end;j++)energy+=samples[j]*samples[j];
    const rms=Math.sqrt(energy/Math.max(1,end-start));
    bars.push(rms);peak=Math.max(peak,rms);
  }
  return {duration:track.duration,quiet:peak<.006,bars:bars.map(v=>Math.round(v/Math.max(.01,peak)*100))};
}

export function readingPractice({btn,tool,demonstrate}){
  const find=()=>document.querySelector('#practiceVoice');
  const player=new Audio();
  let session=null,recording=null,clock=null,note='',state='idle',sentence=-1,total=0;
  function silence(){
    player.onended=player.onerror=null;
    player.pause();
  }
  function discard(){
    silence();
    player.removeAttribute('src');
    if(recording)URL.revokeObjectURL(recording.url);
    recording=null;
  }
  function reset(){
    clearInterval(clock);cancel(session);session=null;
    discard();note='';state='idle';
  }
  function draw(){
    const box=find();
    if(!box||box.hidden)return;
    const busy=['pending','finishing','recording'].includes(state);
    const active=state==='recording';
    const labels={pending:'等待麦克风授权',recording:'正在录音',finishing:'正在处理录音',replay:'听听自己的声音'};
    const status=note||labels[state]||(recording?'再听一听，哪一个字可以读得更清楚？':'轮到你读了');
    const wave=recording?'<div class="wave" aria-hidden="true">'+recording.bars.map(v=>'<i style="height:'+Math.max(6,v)+'%"></i>').join('')+'</div>':'';
    box.dataset.state=state;
    box.innerHTML=`<div class="turn"><span>第 ${sentence+1} / ${total} 句</span>
      <progress value="${sentence+1}" max="${total}"></progress></div>
      <div class="takeFeedback"><div role="status">${status}</div>
        ${active?'<time>0 / 30 秒</time>':recording?wave+'<time>'+recording.duration.toFixed(1)+' 秒</time>':''}</div>
      <div class="row">
        ${btn('sampleVoice','听示范',Volume2,'',busy?'disabled':'')}
        ${active?btn('endTake','录好了',Square,'endTake'):state==='pending'?btn('cancelTake','取消',Square):btn('beginTake',recording?'重录':'录一遍',Mic,'primary',busy?'disabled':'')}
        ${btn('listenTake',state==='replay'?'暂停':'听自己',state==='replay'?Pause:Play,'',!recording||busy?'disabled':'')}
        ${recording?tool('deleteTake','删除录音',Trash2,busy?'disabled':''):''}
      </div>`;
  }
  function fail(s,message){
    if(session!==s)return;
    reset();note=message;draw();
  }
  async function start(){
    if(session)return;
    reset();
    const s=session={};
    state='pending';draw();
    try{
      if(native)await startNative(s);
      else await startBrowser(s,()=>fail(s,'录音中断了，可以再试一次'));
      if(session!==s)return;
      if(document.hidden){interrupt();return;}
      const started=performance.now();
      state='recording';draw();
      clock=setInterval(()=>{
        const secs=Math.floor((performance.now()-started)/1000);
        if(secs>=limit){finish();return;}
        const time=find()?.querySelector('time');
        if(time)time.textContent=secs+' / '+limit+' 秒';
      },200);
    }catch(error){
      const denied=/denied|NotAllowedError|SecurityError/i.test(String(error));
      fail(s,denied?'麦克风未获授权，仍可听示范跟读':'麦克风暂不可用，仍可听示范跟读');
    }
  }
  async function finish(){
    if(state!=='recording')return;
    clearInterval(clock);
    const s=session;
    state='finishing';draw();
    try{
      const blob=await s.finish();
      if(!blob.size)throw Error('empty');
      const data=await waveform(blob);
      if(session!==s)return;
      recording={...data,url:URL.createObjectURL(blob)};
      player.src=recording.url;
      session=null;state='ready';
      note=data.quiet?'声音很轻，靠近一点再读读看':data.duration<.45?'录音有点短，再试一次吧':'';
      draw();
    }catch{fail(s,'没能读出这段录音，请再录一次');}
  }
  function replay(){
    if(state==='replay'){silence();state='ready';draw();return;}
    if(!recording||session)return;
    const take=recording;
    const ended=failed=>{
      if(recording!==take||state!=='replay')return;
      if(failed)note='这段录音无法播放，请再录一次';
      state='ready';draw();
    };
    player.onended=()=>ended(false);
    player.onerror=()=>ended(true);
    state='replay';draw();
    player.play().catch(e=>{if(e.name!=='AbortError')ended(true);});
  }
  function interrupt(){
    if(session){reset();note='录音已取消';draw();}
    if(state==='replay'){silence();state='ready';draw();}
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt();});
  window.addEventListener('blur',()=>{if(state==='recording')interrupt();});
  document.addEventListener('reading-interrupt',interrupt);
  return {
    reset,interrupt,
    sync(enabled,waiting,index,count){
      const box=find();
      if(!box)return;
      if(sentence!==index||!enabled)reset();
      sentence=index;total=count;
      box.hidden=!enabled||!waiting;
      box.inert=box.hidden;
      if(box.hidden)box.replaceChildren();
      box.closest('.reading').classList.toggle('echoing',enabled);
      draw();
    },
    action(act){
      if(act==='beginTake')start();
      if(act==='endTake')finish();
      if(act==='cancelTake'||act==='deleteTake'){reset();draw();}
      if(act==='listenTake')replay();
      if(act==='sampleVoice'){silence();state=recording?'ready':'idle';demonstrate();}
    }
  };
}
