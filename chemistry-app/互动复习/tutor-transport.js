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
      function cancel(){try{post({id:uid(),op:'cancel',target:id})}finally{reject(Error('已停止'))}}
      const timer=setTimeout(()=>{cancel()},op==='request'?250000:15000);
      function cleanup(){clearTimeout(timer);signal?.removeEventListener('abort',cancel);pending.delete(id)}
      pending.set(id,{resolve:v=>{cleanup();resolve(v)},reject:e=>{cleanup();reject(e)}});
      signal?.addEventListener('abort',cancel,{once:true});
      // An aborted JS call must settle even when the platform has not answered.
      const rejectOriginal=reject;
      reject=e=>{cleanup();rejectOriginal(e)};
      try{post({id,op,...params})}catch(e){reject(e)}
    });
  }
  function baseUrl(value) {
    const u=new URL(value.trim());
    if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)throw Error('请填写不含认证信息的 HTTPS Base URL');
    return u.href.replace(/\/+$/,'').replace(/\/(chat\/completions|responses)$/,'');
  }
  async function saveKey(profile,key){
    if(native)return rpc('saveKey',{profile,key});
    sessionKeys.set(profile.keyRef,{base:profile.baseUrl,key});
  }
  async function deleteKey(profile){
    if(native)return rpc('deleteKey',{profile});
    sessionKeys.delete(profile.keyRef);
  }
  async function request(profile,body,signal){
    if(native)return rpc('request',{profile,body},signal);
    if(profile.protocol==='codex_cli')throw Error('内置 Codex CLI 需要含 CLI 的手机安装包');
    const secret=sessionKeys.get(profile.keyRef);
    if(!secret||secret.base!==profile.baseUrl)throw Error('请在模型设置中重新输入本次网页会话的密钥');
    const suffix=profile.protocol==='responses'?'/responses':'/chat/completions';
    const res=await fetch(baseUrl(profile.baseUrl)+suffix,{method:'POST',headers:{Authorization:'Bearer '+secret.key,'Content-Type':'application/json',Accept:'application/json, text/event-stream'},body:JSON.stringify(body),signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
    if(!res.ok)throw Error('模型服务返回 HTTP '+res.status+(res.status===401?'，请核对密钥':''));
    return {raw:await res.text(),format:res.headers.get('content-type')?.includes('text/event-stream')?'sse':'json'};
  }
  return {uid,native,baseUrl,saveKey,deleteKey,request,appInfo:()=>rpc('appInfo'),cliAvailable:async()=>native && (await rpc('capabilities')).cli};
})();
