const motion = (() => {
  const names={centroid:'Nearest centroid',knn:'K-nearest neighbors',random_forest:'Random forest'};
  const pct=n=>(100*n).toFixed(1)+'%';
  const table=(cols,rows)=>'<div class="scroll"><table><thead><tr>'+cols.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  const button=(action,label,primary=false)=>'<button data-motion="'+action+'" class="'+(primary?'primary':'')+'">'+label+'</button>';
  const input=(key,value,caption)=>'<input aria-label="'+esc(caption)+'" data-edit="'+key+'" value="'+esc(value)+'" placeholder="'+esc(caption)+'">';
  const options=(values,current)=>values.map(v=>'<option '+(current===v?'selected':'')+' value="'+esc(v)+'">'+esc(v)+'</option>').join('');
  let files=[],by='participant',holdout='',title='Gesture comparison',runs=[],current=null,worker=null,error='',replay=null;
  const count=()=>runs.length*3;
  const summary=()=>runs.length?runs.length+' saved motion experiments · Latest → '+esc(runs[0].title):'Start with a motion experiment or export a notebook from Data.';
  const key='motion-run:';
  async function restore(){
    try {
      const db=await dbPromise;
      const ids=await new Promise((resolve,reject)=>{
        const req=db.transaction('files').objectStore('files').getAllKeys(IDBKeyRange.bound(key,key+'\uffff'));
        req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
      });
      for(const id of ids){
        const r=await fileStore('readonly',id);
        if(r && !runs.some(x=>x.id===id))runs.push(info(r));
      }
      runs.sort((a,b)=>b.time-a.time);
      if(['Home','Experiments','Models','Deploy'].includes(page))render();
    } catch {toast('Local history unavailable. Download results before leaving.')}
  }
  const info=({id,time,title,by,holdout,models})=>({id,time,title,by,holdout,best:Math.max(...models.map(m=>m.evaluation.macroF1))});
  function demo(){
    return [1,2,3].map(p=>({
      synthetic:true,name:'Synthetic '+p,participant:'P0'+p,session:'S0'+p,
      input:{mode:'pose',poseModel:'lite',space:'image',ids:[19],frames:9,sampleHz:30,featureSchema:'selected-xyzm-presence-v2',minVisibility:0.5},
      takes:Array.from({length:12},(_,i)=>({label:['Left','Right','Still'][i%3],
        samples:Array.from({length:9},(_,j)=>({t:j*1000/30,pts:{19:{image:{raw:[.5+(i%3===2?0:i%3?1:-1)*(j-4)*.055+p*.009+i*.001,.45+.03*Math.sin(j+i+p),0]}}}}))}))
    }));
  }
  async function readFile(f){
    const d=JSON.parse(await f.text());
    if(d?.format!=='motionlab-dataset-v2'||!d.input?.ids?.length||!Array.isArray(d.takes)||!d.takes.length||
      d.takes.some(t=>typeof t?.label!=='string'||!Array.isArray(t.samples)))throw Error('Choose a MotionLab v2 dataset with labeled takes.');
    return {name:f.name,input:d.input,takes:d.takes,participant:String(d.participant??''),session:String(d.session??'')};
  }
  const projectName='01 · One-finger swipe recognition';
  const gestures=['Left','Right','Idle'];
  let guided=false;
  function startSwipe(){
    if(files.length || worker){toast('Finish the current run and clear recordings first.');go('Motion');return}
    guided=true; title=projectName; by='session'; holdout='B';
    if(!state.projects.some(p=>p.id==='swipe-01')){
      state.projects.unshift({id:'swipe-01',kind:'Motion',name:projectName});save();
    }
    error='';current=null;go('Motion');
  }
  function checkSwipe(f){
    const c=f.input;
    if(c.mode!=='pose'||c.ids.length!==1||c.ids[0]!==20||c.space!=='image'||c.frames!==18||c.sampleHz!==30)
      throw Error(f.name+' • Choose Body pose, Right index only, Image normalized and a 600 ms dynamic window.');
    if(f.takes.some(t=>!gestures.includes(t.label.trim())))throw Error('Use the exact labels Left, Right and Idle. Edit the take labels below.');
    if(gestures.some(label=>f.takes.filter(t=>t.label.trim()===label).length<6))
      throw Error(f.name+' • Record at least six examples per class in each session.');
  }
  function guide(){
    return card('<span class="eyebrow">First training project · Solo pilot</span><h2>'+projectName+'</h2>'+
      '<p>Can one fingertip distinguish intentional swipes from everyday motion when you come back for a new session?</p>'+
      '<ol><li>Open <a target="_blank" rel="noopener" href="https://aaron-ragsdale.github.io/MotionLab/">MotionLab ↗</a> and enable the camera. Choose Body pose and select only Right index (20).</li>'+
      '<li>Under Machine Learning Studio choose Selected recording landmarks, Dynamic movement, 600 ms and Image normalized. Keep settings fixed.</li>'+
      '<li>Enter a class name and press Record example. After the countdown, move your right hand once. Reset between takes. Repeat each class six times.</li></ol>'+
      table(['Class name','Action','Takes per session'],[
        ['Left','Swipe toward your own left',6],['Right','Swipe toward your own right',6],['Idle','Two holds, two small adjustments, two vertical reaches',6]])+
      '<p>Vary starting positions so left and right swipes sometimes end at the same point. Keep your finger visible. Export the dataset, then reset it and step away before each new session.</p>'+
      '<p class="strip">A · Train &nbsp; / &nbsp; B · Validate &nbsp; / &nbsp; C · Final test<br>Save three separate files. Add A first, then B. Keep C aside for Deploy. Verify the suggested session IDs.</p>'+
      '<p>Compare macro F1 and look for Idle errors. Export one model before opening C. This tests repeat sessions for one person. Test new people separately.</p>'+
      button('exit','Leave guided mode'));
  }
  function setup(){
    const groups=[...new Set(files.map(f=>f[by].trim()).filter(Boolean))].sort();
    if(!groups.includes(holdout))holdout=groups.at(-1)||'';
    let html=(guided?guide():files.length?'':card(button('swipe','Start project 01 · Swipe recognition',true)))+card('<span class="eyebrow">01 · Recordings</span><h2>Bring labeled movements</h2>'+
      '<p>Export one dataset per person and session from <a target="_blank" rel="noopener" href="https://aaron-ragsdale.github.io/MotionLab/">MotionLab</a>. Keep capture settings identical. Use pseudonyms and unique session IDs.</p>'+
      '<div class="tools"><label>Add MotionLab v2 JSON<input type="file" multiple accept=".json" id="recordings"></label>'+
      (files.length?button('clear','Clear recordings'):guided?'':button('demo','Try synthetic data'))+'</div>'+
      '<p class="muted">Processing stays in this browser. Download edits to keep a copy of each labeled dataset.</p>'+
      (files.length?table(['File','Participant','Session','Takes','Actions'],files.map((f,i)=>[
        esc(f.name),input(i+'-participant',f.participant,'Participant ID'),input(i+'-session',f.session,'Session ID'),f.takes.length,
        button('savefile-'+i,'Download')+' '+button('remove-'+i,'Remove')
      ]))+'<details><summary>Review and edit take labels</summary>'+table(['File','Take','Samples','Class'],files.flatMap((f,i)=>f.takes.map((t,j)=>[esc(f.name),j+1,t.samples.length,input(i+'-label-'+j,t.label,'Class')])))+'</details>':''));
    if(!files.length)return html;
    const labels=[...new Set(files.flatMap(f=>f.takes.map(t=>t.label.trim())))].sort();
    const n=(label,val)=>files.filter(f=>(f[by].trim()===holdout)===val).reduce((a,f)=>a+f.takes.filter(t=>t.label.trim()===label).length,0);
    html+=card('<span class="eyebrow">02 · Split before training</span><h2>Who stays out of training?</h2>'+
      '<div class="tools"><label>Experiment'+input('title',title,'Run name')+'</label><label>Group by<select id="groupBy">'+options(['participant','session'],by)+'</select></label>'+
      '<label>Validation group<select id="held">'+options(groups,holdout)+'</select></label></div>'+
      '<p class="strip">'+(by==='participant'?'All sessions from the selected person stay together.':'Session splits can include the same person on both sides. Use them to test repeat sessions only.')+' Keep a separate, untouched recording for final testing.</p>'+
      (groups.length<2||files.some(f=>!f[by].trim())?'<p>Assign at least two distinct '+by+' IDs and fill every '+by+' field.</p>':
      table(['Class','Training takes','Validation takes'],labels.map(l=>[esc(l),n(l,false),n(l,true)]))+
      '<p>Compare nearest centroid, K-nearest neighbors and random forest on the same takes.</p>'+button('train','Train 3 models →',true)));
    return html;
  }
  function details(classes,s){
    return '<p>Accuracy '+pct(s.accuracy)+' · Macro F1 '+s.macroF1.toFixed(3)+' · '+s.predictions.length+' takes</p>'+
      table(['Actual ↓ / predicted →',...classes,'Precision','Recall','F1'],s.matrix.map((r,i)=>[esc(classes[i]),...r.map((n,j)=>'<span class="'+(i===j?'hit':n?'miss':'')+'">'+n+'</span>'),...[s.perClass[i].precision,s.perClass[i].recall,s.perClass[i].f1].map(pct)]))+
      '<details><summary>Inspect predictions</summary>'+table(['Manifest row','Actual','Predicted'],s.predictions.map(p=>[p.take+1,esc(p.label),esc(p.predicted)]))+'</details>';
  }
  function results(r){
    const {models,classes,rows}=r;
    return card('<span class="eyebrow">Validation · '+esc(r.by)+' '+esc(r.holdout)+'</span><h2>'+esc(r.title)+'</h2>'+
      '<p>'+rows.filter(x=>x.split==='train').length+' training examples · '+rows[0].x.length+' features · '+new Date(r.time).toLocaleString()+'</p>'+
      table(['Classifier','Accuracy','Macro F1','P95 / input','JSON size',''],models.map((m,i)=>[names[m.algorithm],pct(m.evaluation.accuracy),m.evaluation.macroF1.toFixed(3),m.evaluation.p95ms.toFixed(3)+' ms',(new Blob([JSON.stringify(m)]).size/1024).toFixed(1)+' KB',button('model-'+i,'Export model')]))+
      '<p class="muted">Each take counts once. Timing covers classifier calls only. Browser timer precision can produce zeros. KNN exports contain training vectors.</p>'+
      models.map(m=>'<details><summary>'+names[m.algorithm]+' · confusion matrix</summary>'+details(classes,m.evaluation)+'</details>').join('')+
      '<div class="tools">'+button('report','Evaluation JSON')+button('features','Feature data JSON')+'<a href="baseline.py" download>Python baseline</a>'+button('test','Test a model →')+'</div>'+
      '<p class="muted">The report includes filenames and group IDs. The feature file includes movement vectors. Keep both private.</p>');
  }
  function view(p){
    let body='';
    if(worker) body=card('<h2 role="status">Running in this browser…</h2>'+button('cancel','Cancel'));
    else if(p==='Motion')body=setup();
    else if(p==='Deploy')body=card('<h2>Test an exported classifier</h2><p>Choose a MotionLab v2 model and a fresh labeled dataset with matching inputs. Use unseen recordings for final evaluation.</p>'+
      '<div class="tools"><label>Classifier JSON<input id="classifier" type="file" accept=".json"></label><label>Test recording<input id="testFile" type="file" accept=".json"></label>'+button('replay','Run test',true)+'</div>'+
      (replay?'<h3>'+esc(replay.name)+'</h3>'+details(replay.classes,replay.scores)+button('testReport','Download test report'):'')+
      '<p>For live use, import the classifier in MotionLab with matching landmark settings. This format targets MotionLab v2.</p>');
    else body=card('<h2>Local motion runs</h2>'+(runs.length?table(['Experiment','Date','Validation','Best macro F1',''],runs.filter(r=>match(r.title)).map(r=>[esc(r.title),new Date(r.time).toLocaleString(),esc(r.by+' '+r.holdout),r.best.toFixed(3),button('open-'+r.id,p==='Models'?'View models':'View results')+' '+button('delete-'+r.id,'Delete')])):'<p>Train a classifier to save your first comparison.</p>')+button('start','Open Motion'));
    return '<div id="motion"><h1>'+(p==='Motion'?'Motion training':p)+'</h1>'+(error?'<p role="alert" class="danger">'+esc(error)+'</p>':'')+(current&&!worker&&p!=='Deploy'?results(current):'')+body+'</div>';
  }
  function refresh(){error='';current=null;render()}
  function fail(e){error=e.message||'Operation failed';render();toast(error)}
  function download(name,x){downloadText(name+'.json',JSON.stringify(x),'application/json')}
  function start(data,name){
    const w=new Worker('worker.mjs',{type:'module'});
    worker=w;error='';current=null;replay=null;
    w.onerror=e=>{w.terminate();worker=null;fail(Error(e.message||'Training module unavailable. Reload the page.'))};
    w.onmessage=async({data:out})=>{
      w.terminate();worker=null;
      if(out.error)return fail(Error(out.error));
      if(out.scores){
        replay={name,classes:data.model.classes,scores:out.scores};
        go('Deploy');return;
      }
      const r={...out.result,title:title.trim()||'Motion run',time:Date.now(),id:key+crypto.randomUUID(),version:2};
      current=r;
      try{await fileStore('readwrite',r.id,r);runs.unshift(info(r))}
      catch{error='Run could not be saved. Download the models and results now.'}
      go('Motion');window.scrollTo(0,0);
    };
    w.postMessage(data);render();
  }
  document.addEventListener('input',e=>{
    const k=e.target.dataset.edit;
    if(!k)return;
    const [i,field,j]=k.split('-');
    if(k==='title')title=e.target.value;
    else if(field==='label')files[i].takes[j].label=e.target.value;
    else files[i][field]=e.target.value;
  });
  document.addEventListener('change',async e=>{
    const el=e.target;
    try{
      if(el.id==='recordings'){
        const batch=await Promise.all(Array.from(el.files,readFile));
        if(files.some(f=>f.synthetic))throw Error('Clear the synthetic sample before importing recordings.');
        if(guided){
          if(files.length+batch.length>2)throw Error('Use only A and B here. Save C for Deploy.');
          batch.forEach((f,i)=>{
            f.participant||='P01';
            f.session||=files.length ? (files[0].session==='A'?'B':'A') : ['A','B'][i];
          });
          holdout='B';
        }
        files.push(...batch);refresh();
      } else if(el.id==='groupBy'){by=el.value;holdout='';refresh()}
      else if(el.id==='held'){holdout=el.value;refresh()}
      else if(el.dataset.edit && el.dataset.edit!=='title'){
        // Replace only the split preview so tabbing between editable fields keeps focus.
        const temp=document.createElement('div');temp.innerHTML=setup();
        const cards=document.querySelectorAll('#motion section');
        cards[cards.length-1].replaceWith(temp.lastElementChild);
      }
    }catch(err){fail(err)}
  });
  document.addEventListener('click',async e=>{
    const action=e.target.closest('[data-motion]')?.dataset.motion;
    if(!action)return;
    const [op,...rest]=action.split('-'),i=rest.join('-');
    error='';
    try{
      if(op==='swipe')startSwipe();
      if(op==='exit'){guided=false;title='Gesture comparison';refresh()}
      if(op==='demo'){files=demo();title='Synthetic gestures';by='participant';refresh()}
      if(op==='clear'){files=[];title=guided?projectName:'Gesture comparison';refresh()}
      if(op==='remove'){files.splice(+i,1);refresh()}
      if(op==='savefile')download('labeled-'+i,{format:'motionlab-dataset-v2',participant:files[i].participant,session:files[i].session,input:files[i].input,takes:files[i].takes});
      if(op==='train'){
        if(guided){
          files.forEach(checkSwipe);
          if(by!=='session'||holdout!=='B'||!files.some(f=>f.session.trim()==='A')||
             files.some(f=>!f.participant.trim())||new Set(files.map(f=>f.participant.trim())).size!==1)
            throw Error('Use the same participant ID, sessions A and B, and validate on session B.');
        }
        start({files,by,holdout});
      }
      if(op==='cancel'){worker?.terminate();worker=null;refresh()}
      if(op==='open'){current=await fileStore('readonly',i);render();window.scrollTo(0,0)}
      if(op==='delete'&&confirm('Delete this local run and its three models?')){
        await fileStore('readwrite',i);runs=runs.filter(x=>x.id!==i);if(current?.id===i)current=null;render();
      }
      if(op==='model')download(current.models[i].algorithm,current.models[i]);
      if(op==='report'){
        const {rows,models,...meta}=current;
        download('evaluation',{...meta,models:models.map(({algorithm,evaluation})=>({algorithm,evaluation}))});
      }
      if(op==='features'){const {models,...data}=current;download('features',data)}
      if(op==='start'){current=null;go('Motion')}
      if(op==='test')go('Deploy');
      if(op==='testReport')download('test-report',replay);
      if(op==='replay'){
        const a=$('#classifier').files[0],b=$('#testFile').files[0];
        if(!a||!b)throw Error('Choose both files.');
        start({model:JSON.parse(await a.text()),file:await readFile(b)},a.name+' • '+b.name);
      }
    }catch(err){fail(err)}
  });
  return {view,count,summary,restore,startSwipe};
})();
