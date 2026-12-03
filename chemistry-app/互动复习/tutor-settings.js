/* Shared model discovery UI: the same source is shipped in mathematics and chemistry. */
const TutorSettings=(()=>{
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function fields(p){return '<label>模型<select name="model" data-base="'+esc(p?.baseUrl||'')+'" required><option value="">先获取模型列表</option>'+(p?.model?'<option selected value="'+esc(p.model)+'">'+esc(p.model)+'</option>':'')+'</select></label><button type="button" data-tutor="fetch-models">获取模型列表</button><p class="model-list-status" role="status"></p><details class="model-manual"><summary>服务未提供列表？手动输入</summary><input name="manualModel" maxlength="160" placeholder="可选：模型 ID" aria-label="手动输入模型 ID"></details><p class="tutor-settings-note">支持本机或局域网 HTTP 网关。手机上的 127.0.0.1 指手机自身；连接电脑网关时请填写电脑的局域网地址。无密钥的本地网关可留空。</p>';}
 async function fetchModels(form,profiles){
  const button=form.querySelector('[data-tutor="fetch-models"]'),status=form.querySelector('.model-list-status'),select=form.elements.model;
  const base=TutorTransport.baseUrl(form.elements.baseUrl.value),old=profiles.find(p=>p.id===form.querySelector('#tutor-pick').value&&p.baseUrl===base),key=form.elements.key.value.trim();
  const profile={...(old||{}),id:old?.id||TutorTransport.uid(),keyRef:old?.keyRef||TutorTransport.uid(),baseUrl:base,noAuth:!key&&(old?.noAuth||(!old&&TutorTransport.localBase(base)))};
  button.disabled=true;status.textContent='正在获取模型…';
  try{const models=await TutorTransport.listModels(profile,key);if(!form.isConnected||TutorTransport.baseUrl(form.elements.baseUrl.value)!==base)return;
   const previous=select.value;select.replaceChildren();for(const m of models){const option=document.createElement('option');option.value=m.id;option.textContent=m.name===m.id?m.id:m.name+' · '+m.id;select.append(option);}if(models.some(m=>m.id===previous))select.value=previous;
   select.dataset.base=base;form._availableModels=models;form.elements.manualModel.value='';select.required=true;status.textContent='已获取 '+models.length+' 个模型，请选择后保存。';chooseProtocol(form);
  }catch(e){if(form.isConnected)status.textContent=e.message||'获取模型失败';}finally{if(button.isConnected)button.disabled=false;}
 }
 function chooseProtocol(form){const m=form._availableModels?.find(m=>m.id===form.elements.model.value);if(!m)return;if(form.elements.protocol.value==='codex_cli'&&!TutorTransport.localBase(form.elements.baseUrl.value))return;const endpoints=m.endpoints;if(endpoints.includes('/v1/chat/completions'))form.elements.protocol.value='chat_completions';else if(endpoints.includes('/v1/responses'))form.elements.protocol.value='responses';else if(TutorTransport.localBase(form.elements.baseUrl.value))form.elements.protocol.value='chat_completions';}
 function bind(root,getProfiles){root.addEventListener('click',async e=>{if(e.target.closest('[data-tutor="fetch-models"]')){const form=e.target.closest('form');try{await fetchModels(form,getProfiles());}catch(err){form.querySelector('.model-list-status').textContent=err.message;}}});
 root.addEventListener('input',e=>{const form=e.target.closest('#tutor-settings');if(!form)return;if(e.target.name==='manualModel'){form.elements.model.required=!e.target.value.trim();}if(e.target.name==='baseUrl'&&form.elements.model.dataset.base){delete form._availableModels;form.elements.model.replaceChildren(new Option('地址已更改，请重新获取模型',''));delete form.elements.model.dataset.base;}});
 root.addEventListener('change',e=>{if(e.target.name==='model'){const form=e.target.closest('#tutor-settings');if(form){form.elements.manualModel.value='';form.elements.model.required=true;chooseProtocol(form);}}});}
 return {fields,bind};
})();
