const TutorTransport = (() => {
  const sessionKeys=new Map(), pending=new Map();
  const native=Boolean(window.webkit?.messageHandlers?.tutor || window.TutorNative);
  const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
  function post(message) {
    if(window.webkit?.messageHandlers?.tutor) window.webkit.messageHandlers.tutor.postMessage(message);
    else window.TutorNative.postMessage(JSON.stringify(message));
  }
  window.tutorNativeEvent=({id,error,result})=>{
    const item=pending.get(id);
    if(!item)return;
    error?item.reject(Error(error)):item.resolve(result);
  };
  function rpc(op,params={},signal) {
    const id=uid();
    if(signal?.aborted)return Promise.reject(Error('已停止'));
    return new Promise((resolve,reject)=>{
      function stop(message){try{post({id:uid(),op:'cancel',target:id})}finally{reject(Error(message))}}
      function cancel(){stop('已停止')}
      // A first CLI call also installs its bundled runtime before inference starts.
      const timeout=op==='saveImage'?600000:op==='downloadImage'?65000:op==='request'?(params.profile?.protocol==='images'?310000:params.profile?.protocol==='codex_cli'?330000:250000):op==='shareProgress'?600000:op==='models'?35000:15000;
      const timer=setTimeout(()=>{stop('等待模型服务超时，请检查网络后重试这次提问')},timeout);
      function cleanup(){clearTimeout(timer);signal?.removeEventListener('abort',cancel);pending.delete(id)}
      pending.set(id,{resolve:v=>{cleanup();resolve(v)},reject:e=>{cleanup();reject(e)}});
      signal?.addEventListener('abort',cancel,{once:true});
      // An aborted JS call must settle even when the platform has not answered.
      const rejectOriginal=reject;
      reject=e=>{cleanup();rejectOriginal(e)};
      try{post({id,op,...params})}catch(e){reject(e)}
    });
  }
  function localHost(host){
    const h=host.toLowerCase().replace(/^\[|\]$/g,'');
    if(h==='localhost'||h.endsWith('.localhost')||h.endsWith('.local')||h==='::1'||/^(fc|fd)[0-9a-f]{2}:/.test(h)||/^fe[89ab][0-9a-f]:/.test(h))return true;
    const n=h.split('.').map(Number);return n.length===4&&n.every(v=>Number.isInteger(v)&&v>=0&&v<=255)&&(n[0]===127||n[0]===10||(n[0]===192&&n[1]===168)||(n[0]===172&&n[1]>=16&&n[1]<=31)||(n[0]===169&&n[1]===254));
  }
  function baseUrl(value){
    let u;try{u=new URL(value.trim());}catch(_){throw Error('请输入完整接口地址，例如 http://127.0.0.1:3425/v1');}
    if(!['https:','http:'].includes(u.protocol)||u.username||u.password||u.search||u.hash)throw Error('接口地址需为 HTTP 或 HTTPS，且不含认证信息、查询参数或锚点');
    if(u.protocol==='http:'&&!localHost(u.hostname))throw Error('HTTP 仅用于本机或局域网网关，公网服务请使用 HTTPS');
    return u.href.replace(/\/+$/,'').replace(/\/(chat\/completions|responses|models|images\/generations)$/,'');
  }
  function localBase(value){try{return localHost(new URL(baseUrl(value)).hostname);}catch(_){return false;}}
  function headers(profile,key){const h={Accept:'application/json'};if(key)h.Authorization='Bearer '+key;return h;}
  function savedKey(profile){if(profile.noAuth)return '';const secret=sessionKeys.get(profile.keyRef);if(!secret||secret.base!==profile.baseUrl)throw Error('请在模型设置中重新输入本次网页会话的密钥');return secret.key;}
  function parseModels(raw){
    let obj;try{obj=JSON.parse(raw);}catch(_){throw Error('模型列表不是有效 JSON，请核对 Base URL');}
    const list=Array.isArray(obj.data)?obj.data:Array.isArray(obj.models)?obj.models:Array.isArray(obj)?obj:[];
    const ids=new Set(),models=list.map(m=>typeof m==='string'?{id:m}:m).filter(m=>m&&typeof m.id==='string'&&m.id.trim()&&!ids.has(m.id)&&ids.add(m.id)).map(m=>({id:m.id,name:String(m.display_name||m.name||m.id),endpoints:Array.isArray(m.native_endpoints)?m.native_endpoints:[],reasoningLevels:m.reasoning_levels||[],modalities:m.modalities||{}}));
    if(!models.length)throw Error('服务未返回可用模型，请核对地址和密钥');return models;
  }
  let previewRelay;
  async function relayAvailable(){
    if(!previewRelay)previewRelay=fetch('api/local-gateway',{credentials:'omit',signal:AbortSignal.timeout(2500)}).then(r=>r.ok?r.json():null).then(r=>r?.localGateway===true&&r.schema===1).catch(()=>false);
    return previewRelay;
  }
  async function webRequest(profile,key,op,body,signal){
    const local=localBase(profile.baseUrl)&&await relayAvailable();
    const suffix=op==='models'?'/models':profile.protocol==='images'?'/images/generations':profile.protocol==='responses'?'/responses':'/chat/completions';
    const url=local?'api/local-gateway':baseUrl(profile.baseUrl)+suffix;
    const requestBody=local?JSON.stringify({op,baseUrl:baseUrl(profile.baseUrl),protocol:profile.protocol,key,...(body?{body}:{})}):body?JSON.stringify(body):undefined;
    const h=local?{Accept:'application/json, text/event-stream'}:headers(profile,key);
    if(requestBody)h['Content-Type']='application/json';
    return fetch(url,{method:requestBody?'POST':'GET',headers:h,body:requestBody,signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
  }
  async function listModels(profile,key,signal){
    const base=baseUrl(profile.baseUrl),p={...profile,baseUrl:base};let raw;
    if(native){raw=(await rpc('models',{profile:p,...(key?{key}:{} )},signal)).raw;}
    else {let token=key||'';if(!token&&!p.noAuth)token=savedKey(p);let response;try{response=await webRequest(p,token,'models',null,signal||AbortSignal.timeout(30000));}catch(e){if(e.name==='AbortError')throw e;throw Error('无法连接网关。请检查地址、端口和跨域设置；手机请填写网关所在电脑的局域网地址。');}if(!response.ok)throw Error('获取模型失败：HTTP '+response.status);raw=await response.text();}
    return parseModels(raw);
  }
  async function saveKey(profile,key){
    if(native)return rpc('saveKey',{profile,key});
    sessionKeys.set(profile.keyRef,{base:profile.baseUrl,key});
  }
  async function deleteKey(profile){
    if(native)return rpc('deleteKey',{profile});
    sessionKeys.delete(profile.keyRef);
  }
  async function serviceError(res, token) {
    let detail='';
    try {
      const raw=(await res.text()).slice(0,16000),obj=JSON.parse(raw),error=obj.error||obj;
      detail=[error.message,error.code,error.param].filter(v=>typeof v==='string').join(' · ');
    } catch (_) {}
    if(token)detail=detail.split(token).join('[密钥已隐藏]');
    detail=detail.replace(/Bearer\s+[^\s"'<>]+/gi,'Bearer [密钥已隐藏]').replace(/\bsk-[A-Za-z0-9_-]{8,}/g,'[密钥已隐藏]').replace(/[\s\u0000-\u001f]+/g,' ').slice(0,500);
    return Error('模型服务返回 HTTP '+res.status+(detail?'：'+detail:res.status===401?'，请核对密钥':''));
  }
  async function request(profile,body,signal){
    if(native)return rpc('request',{profile,body},signal);
    if(profile.protocol==='codex_cli')throw Error('内置 Codex CLI 需要含 CLI 的手机安装包');
    const token=savedKey(profile);
    const res=await webRequest(profile,token,'request',body,signal);
    if(!res.ok)throw await serviceError(res,token);
    return {raw:await res.text(),format:res.headers.get('content-type')?.includes('text/event-stream')?'sse':'json'};
  }

  async function downloadImage(url,signal){
    const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password)throw Error('图片下载地址无效');
    if(native)return rpc('downloadImage',{url:u.href},signal);
    let response;try{response=await fetch(u.href,{signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});}catch{throw Error('无法下载图片，服务需允许跨域；可将生图返回格式改为Base64');}
    if(!response.ok)throw Error('图片下载失败：HTTP '+response.status);
    if(Number(response.headers.get('content-length'))>16777216)throw Error('图片超过16 MB');
    const reader=response.body.getReader(),chunks=[];let total=0;
    try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>16777216){await reader.cancel();throw Error('图片超过16 MB');}chunks.push(value);}}finally{reader.releaseLock();}
    const blob=new Blob(chunks);const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('图片读取失败'));r.readAsDataURL(blob);});return {base64:String(data).split(',')[1]};
  }
  return {downloadImage,saveImage:dataUrl=>rpc('saveImage',{dataUrl}),localBase,listModels,parseModels,uid,native,baseUrl,saveKey,deleteKey,request,shareProgress:json=>rpc('shareProgress',{json}),appInfo:()=>rpc('appInfo'),cliAvailable:async()=>native && (await rpc('capabilities')).cli};
})();
