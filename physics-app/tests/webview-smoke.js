(async()=>{try{
        const checks=[];
        const assert=(ok,name)=>{if(!ok)throw Error(name);checks.push(name);};
        const click=selector=>{const el=document.querySelector(selector);assert(Boolean(el),'found-'+selector);el.click();};
        for(let attempt=0;attempt<60&&!document.querySelector('#tabbar button');attempt++)await new Promise(resolve=>setTimeout(resolve,50));
        assert(typeof PhysicsContent==='object' && document.querySelector('#tabbar button'),'app-initialized');
        click('[data-action="nav"][data-route="today"]');
        assert(PhysicsContent.nodes.length===32 && PhysicsContent.questions.length===64,'course-counts');
        for(const path of ['assets/icons/physics-192.png','assets/icons/physics-1024.png','assets/icons/tutor-avatar.png','assets/icons/tutor-avatar-female.png']){
          const image=new Image();image.src=path;await image.decode();assert(image.naturalWidth>0,'image-'+path);
        }
        const formula=TutorRender.render('速度关系：$v^2 = v_0^2 + 2ax$');
        assert(formula.includes('katex')&&!formula.includes('tutor-math-error'),'offline-equations');
        assert(!TutorRender.render('<script>alert(1)</script>').includes('<script>'),'assistant-html-escaped');
        click('[data-action="nav"][data-route="tree"]');click('[data-action="node"][data-id="kinematics"]');if(document.querySelector('[data-action="again"]'))click('[data-action="again"]');
        click('[data-action="choose"][data-field="answer"][data-index="0"]');
        const work=document.querySelector('#work');work.value='取向右为正';work.dispatchEvent(new Event('input',{bubbles:true}));
        click('[data-action="mode"][data-mode="transfer"]');
        assert(document.querySelectorAll('.choice[aria-pressed=true]').length===0,'variant-is-independent');
        assert(document.querySelector('#work').value==='','variant-has-own-draft');
        click('[data-action="mode"][data-mode="basic"]');
        assert(document.querySelector('#work').value==='取向右为正','basic-draft-restored');
        click('[data-action="choose"][data-field="reason"][data-index="1"]');
        click('[data-action="submit"]');
        assert(document.querySelector('.result')&&!document.querySelector('.result.needs-work'),'double-layer-correct');
        const data=JSON.parse(localStorage.getItem('gaokao.physics.progress.v1.test'));
        assert(PhysicsProgress.status(data,'kinematics').delayed===0,'immediate-answer-not-delayed');
        click('[data-action="other-mode"]');
        const panel=document.querySelector('#method-panel');panel.open=true;
        await new Promise(resolve=>setTimeout(resolve,30));
        const hinted=JSON.parse(localStorage.getItem('gaokao.physics.progress.v1.test'));
        assert(hinted.drafts['kinematics:transfer'].hint,'viewing-method-marks-hint');
        assert(document.querySelectorAll('.formula-card .katex').length>3,'method-card-equations-and-symbols');
        assert(!document.querySelector('[data-math-error]'),'method-equations-no-errors');
        click('[data-action="nav"][data-route="lab"]');
        for(const id of Object.keys(PhysicsLabs.specs)){
          click('[data-action="open-lab"][data-id="'+id+'"]');
          assert(document.querySelector('#lab-diagram svg')!==null,'lab-diagram-'+id);
          const slider=document.querySelector('[data-lab-param]');slider.value=slider.max;slider.dispatchEvent(new Event('input',{bubbles:true}));
          assert(!document.querySelector('#lab-values').textContent.includes('NaN'),'lab-finite-'+id);
          assert(document.querySelector('#lab-chart svg')!==null,'chart-'+id);
          assert(document.querySelector('#chart-guide').getAttribute('fill')==='none','no-filled-cursor-'+id);
          const timeline=document.querySelector('#chart-time');
          if(timeline){
            timeline.value=.5;timeline.dispatchEvent(new Event('input',{bubbles:true}));
            assert(document.querySelector('#lab-time').value==='0.5','chart-scrub-sync-'+id);
            click('[data-lab-speed="0.25"]');click('[data-lab-play]');
            for(let frame=0;frame<40&&Number(document.querySelector('#lab-time').value)<=.5;frame++)await new Promise(resolve=>setTimeout(resolve,50));
            click('[data-lab-play]');
            assert(Number(document.querySelector('#lab-time').value)>.5,'animation-advances-'+id);
          }
          click('[data-action="labs"]');
        }
        click('[data-action="nav"][data-route="tutor"]');
        click('[data-tutor="settings"]');
        for(let attempt=0;attempt<80&&!document.querySelector('[data-tutor="persona"][data-persona="spicy"]');attempt++)await new Promise(resolve=>setTimeout(resolve,50));
        click('[data-tutor="persona"][data-persona="spicy"]');
        assert(document.querySelector('.tutor-tab-avatar').getAttribute('src').includes('female'),'persona-tab-sync');
        assert(document.querySelector('[name="protocol"]')!==null,'model-protocols-present');
        // Import uses an in-app dialog, including in WKWebView without a UI delegate.
        click('[data-action="nav"][data-route="today"]');
        click('[aria-label="学习设置"]');
        const beforeImport=localStorage.getItem('gaokao.physics.progress.v1.test');
        const importData={app:'gaokao-physics',progress:JSON.parse(beforeImport)};
        importData.progress.minutes=importData.progress.minutes===15?30:15;
        const chooseFile=()=>{const transfer=new DataTransfer();transfer.items.add(new File([JSON.stringify(importData)],'physics-test.json',{type:'application/json'}));const input=document.querySelector('#import-file');input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));};
        const waitFor=async predicate=>{for(let i=0;i<100;i++){if(predicate())return;await new Promise(resolve=>setTimeout(resolve,10));}throw Error('Import UI did not settle');};
        chooseFile();await waitFor(()=>document.querySelector('#confirm-dialog').open);
        click('#confirm-dialog button[value="cancel"]');
        await waitFor(()=>document.querySelector('#import-file').files.length===0);
        assert(localStorage.getItem('gaokao.physics.progress.v1.test')===beforeImport,'import-cancel-keeps-records');
        chooseFile();await waitFor(()=>document.querySelector('#confirm-dialog').open);
        click('#confirm-dialog button[value="confirm"]');
        await waitFor(()=>!document.querySelector('#confirm-dialog').open&&document.querySelector('#import-file').files.length===0);
        assert(JSON.parse(localStorage.getItem('gaokao.physics.progress.v1.test')).minutes===importData.progress.minutes,'import-confirm-replaces-records');
        assert(localStorage.getItem('gaokao.physics.progress.v1.test.backup')===beforeImport,'import-backs-up-original');
        window.qaResult={status:'PASS',checks,origin:location.href,engine:'Android emulator WebView; isolated test storage'};
        }catch(e){window.qaResult={status:'FAIL',message:e.message,stack:e.stack}}})()