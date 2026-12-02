const AppInfo = (() => {
  let info=TutorTransport.native?null:{version:'1.3',build:'8',platform:'网页'};
  function label(){return info?'版本 '+info.version+' · 构建 '+info.build:'版本与关于'}
  async function load(){
    if(TutorTransport.native){try{info=await TutorTransport.appInfo()}catch{info=null}}
    document.querySelectorAll('[data-app-version]').forEach(node=>node.textContent=label()+'　›');
  }
  function open(){
    show('about','<button class="back activity-back" data-go="home">‹　复习首页</button><h1>高考化学复习</h1>'+
      '<p class="moduleintro">版本与关于</p><dl class="app-info">'+
      (info?[['版本号',info.version],['构建号',info.build],['运行平台',info.platform]].map(([name,value])=>'<div><dt>'+name+'</dt><dd>'+esc(value)+'</dd></div>').join(''):
      '<p>暂时无法读取安装包版本，请重新打开应用后查看。</p>')+'</dl><p class="fine">复习记录保存在当前设备。助教使用你在模型设置中配置的服务。</p>');
  }
  return {load,label,open};
})();
