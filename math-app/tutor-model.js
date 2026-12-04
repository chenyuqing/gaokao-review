// Math tutor requests use the same Responses, Chat Completions and native CLI bridge as Chemistry.
const MathTutorModel = (() => {
  const instruction = '你是面向广东高考考生的数学助教。先回应学生当前卡住的点，再按步骤解释推理。严格区分题目已知条件、推导和结论；公式使用规范 LaTeX，行间公式写成独立的 $$...$$。优先结合本轮附带的页面、章节或题目上下文回答，不要求学生重复提供已经附带的内容。题目或答案信息不足时，明确指出缺少什么，不编造广东真题、年份、题号、评分标准或资料出处。遇到选择题时先说明判断依据，再给结论；鼓励学生理解方法，不只报答案。用简体中文和 Markdown，避免无关的长篇铺垫。';

  function responseReply(obj) {
    if (obj.status && obj.status !== 'completed') throw Error('Responses 未完整返回');
    const content = obj.output_text || (Array.isArray(obj.output) ? obj.output
      .filter(item => item.type === 'message')
      .flatMap(item => item.content || [])
      .map(part => part.text || part.refusal || '')
      .join('') : '');
    if (!content && !obj.refusal) throw Error('模型没有返回正文');
    return String(content || obj.refusal);
  }

  function chatReply(obj) {
    const choice = obj.choices?.[0];
    if (!choice?.message || choice.finish_reason !== 'stop') throw Error('模型回答中断，请重试');
    const content = choice.message.content;
    if (typeof content === 'string' && content.trim()) return content;
    if (Array.isArray(content)) {
      const text = content.map(part => part.text || '').join('');
      if (text.trim()) return text;
    }
    if (choice.message.refusal) return String(choice.message.refusal);
    throw Error('模型没有返回正文');
  }

  function parse(raw, format, protocol) {
    if (format === 'cli') {
      const obj = JSON.parse(raw);
      if(typeof obj.content!=='string'||!obj.content.trim()||!Array.isArray(obj.tool_calls)||obj.tool_calls.length)throw Error('Codex CLI 没有返回完整回答');
      return obj.content;
    }
    const responses = protocol === 'responses';
    if (format !== 'sse') return responses ? responseReply(JSON.parse(raw)) : chatReply(JSON.parse(raw));

    let done = false, finish = null, response = null, text = '', refusal = '';
    for (const block of raw.replace(/\r\n/g, '\n').split('\n\n')) {
      const payload = block.split('\n').filter(line => line.startsWith('data:'))
        .map(line => line.slice(5).trimStart()).join('\n');
      if (!payload) continue;
      if (payload === '[DONE]') { done = true; break; }
      const event = JSON.parse(payload);
      if (event.error || ['response.failed', 'response.incomplete', 'error'].includes(event.type)) {
        throw Error('模型服务中断了回答');
      }
      if (responses) {
        if (event.type === 'response.completed') response = event.response;
        continue;
      }
      const choice = event.choices?.find(item => !item.index);
      if (!choice) continue;
      const delta = choice.delta || {};
      if (typeof delta.content === 'string') text += delta.content;
      else if (Array.isArray(delta.content)) text += delta.content.map(part => part.text || '').join('');
      refusal += delta.refusal || '';
      if (choice.finish_reason) finish = choice.finish_reason;
    }
    if (responses && response) return responseReply(response);
    if (!responses && done && finish === 'stop' && (text || refusal)) return text || refusal;
    throw Error('连接在回答完成前中断，请重试');
  }

  function validateImagePath(src) {
    if(!/^book\/(?:practice-a\/|practice-b\/|answers\/|extension\/|innovation\/)?pages\/\d{3}\.webp$/.test(src))throw Error('原页路径无效');
  }
  async function pageImage(src,signal) {
    validateImagePath(src);
    if(TutorTransport.native)return (await TutorTransport.pageImage(src,signal)).dataUrl;
    const response=await fetch(src,{signal});if(!response.ok)throw Error('原页图片未加载，请先打开原页或下载本册后重试。');
    const blob=await response.blob();if(blob.size>2*1024*1024||!blob.type.startsWith('image/'))throw Error('原页图片格式或大小无效');
    return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('无法读取原页图片'));reader.readAsDataURL(blob);});
  }
  async function buildBody(profile,messages,context,signal) {
    const system=instruction+TutorPersonas.instruction(profile.persona)+(context?'\n\n本轮正在查看的页面内容：\n'+context:'');
    const isResponses=profile.protocol==='responses';
    const images=messages.filter(m=>m.role==='user'&&m.image).slice(-3),turns=[];
    for(const message of messages){
      if(signal?.aborted)throw Error('已停止');
      let text=message.content+(message.role==='user'&&message.context?'\n\n【本次提问附带的页面内容】\n'+message.context+'\n【页面内容结束】':'');
      let content=text;
      if(message.role==='user'&&message.image){
        validateImagePath(message.image.src);
        if(images.includes(message)){
          const url=message.imageDataSource===message.image.src&&message.imageData||await pageImage(message.image.src,signal);
          if(!/^data:image\/(webp|png|jpeg);base64,/.test(url))throw Error('无法读取原页图片');
          message.imageData=url;
          message.imageDataSource=message.image.src;
          content=isResponses?[{type:'input_text',text},{type:'input_image',image_url:url,detail:'high'}]:[{type:'text',text},{type:'image_url',image_url:{url,detail:'high'}}];
        }else{delete message.imageData;delete message.imageDataSource;content+='\n较早轮次的原页图片已省略，需要时请重新打开该页。';}
      }
      turns.push({role:message.role,content});
    }
    const body=isResponses?{model:profile.model,instructions:system,input:turns,store:false,stream:true}:{model:profile.model,messages:[{role:'system',content:system},...turns],stream:true};
    if(profile.protocol==='codex_cli')body.tools=[];
    if(profile.effort){if(isResponses)body.reasoning={effort:profile.effort};else body.reasoning_effort=profile.effort;}
    if(new TextEncoder().encode(JSON.stringify(body)).length>8*1024*1024)throw Error('本次上下文过大，请减少附带内容。');
    return body;
  }
  async function run(profile,messages,context,signal,imageTools=false){
    const body=await buildBody(profile,messages,context,signal);
    if(signal.aborted)throw Error('已停止');
    const result=await TutorTransport.request(profile,imageTools?TutorImages.toolBody(body,profile.protocol):body,signal);
    if(signal.aborted)throw Error('已停止');
    const imageReply=imageTools?TutorImages.toolReply(result,profile.protocol):null;
    if(imageReply){if(imageReply.otherCalls.length)throw Error('模型请求了未知工具');return imageReply;}
    return parse(result.raw,result.format,profile.protocol);
  }
  return {run,buildBody};
})();
