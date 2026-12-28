const pythonStudio=(()=>{
  const templates={
    'Inspect data': 'print(df.shape)\nprint(df.dtypes)\nprint(df.head())',
    'Clean rows': 'df = df.drop_duplicates().dropna().reset_index(drop=True)',
    'Velocity by take': `# Adjust column names. Times in milliseconds.
groups = ['participant','session','take']
df = df.sort_values(groups + ['time_ms'])
g = df.groupby(groups)
dt = g['time_ms'].diff() / 1000
df['velocity'] = g['x'].diff() / dt.where(dt > 0)`,
    'FFT by take': `# Uniform samples in chronological order. Set the actual rate.
rate = 30
def spectrum(x):
    x = np.asarray(x, dtype=float)
    if len(x)<3 or not np.isfinite(x).all():
        raise ValueError('Check sample length and missing values')
    mag = np.abs(np.fft.rfft(x-x.mean()))
    freq = np.fft.rfftfreq(len(x), 1/rate)
    return freq[1+np.argmax(mag[1:])] if mag[1:].max() else 0
df = df.groupby(['participant','session','take','label'])['x'].agg(peak_hz=spectrum).reset_index()`,
    'MFCC from waveform': `# One clip of mono audio samples in a column named amplitude
from scipy.fft import dct
sr = 16000  # set the true sample rate
x = df['amplitude'].to_numpy(dtype=float)
width, hop = int(.025*sr), int(.010*sr)
frames = np.lib.stride_tricks.sliding_window_view(x,width)[::hop]
power = abs(np.fft.rfft(frames*np.hanning(width)))**2 / width
hz = np.fft.rfftfreq(width,1/sr)
edges = 700*(10**np.linspace(0,np.log10(1+sr/1400),28)-1)
bank = np.array([np.maximum(0,np.minimum((hz-a)/(b-a),(c-hz)/(c-b)))
                 for a,b,c in zip(edges,edges[1:],edges[2:])])
coeff = dct(np.log(np.maximum(power @ bank.T,1e-12)),norm='ortho')[:,:13]
df = pd.DataFrame(coeff,columns=[f'mfcc_{i}' for i in range(13)])
df.insert(0,'time_s',np.arange(len(df))*hop/sr)`
  };
  const drafts=new Map();
  let worker=null,output=null;
  function panel(d){
    if(typeOf(d)!=='table')return '';
    const code=drafts.get(d.id)??d.pythonDraft??templates['Inspect data'];
    return '<details id="pyPanel" style="margin:18px 0;padding:16px;background:#edf5ff;border-radius:14px">'+
      '<summary style="cursor:pointer;font-weight:700">Python workspace · Clean data & extract features</summary>'+
      '<p>Edit df with pandas and NumPy. Use print() for output. Each run starts from the original file. Separate notebook cells with # %% on its own line.</p>'+
      '<p class="muted">Run only trusted Python. Workers can access browser storage and the network. The first run downloads Pyodide and packages. The app does not send your dataset to the runtime provider.</p>'+
      '<select id="pyTemplate" aria-label="Feature template">'+Object.keys(templates).map(k=>'<option>'+k+'</option>').join('')+'</select> <button data-py="insert">Append cell</button>'+
      '<textarea id="pyCode" aria-label="Python code" spellcheck="false" style="display:block;width:100%;min-height:230px;resize:vertical;background:#14243b;color:#deedff;border:0;border-radius:12px;padding:16px;font:14px/1.6 monospace;margin:14px 0">'+esc(code)+'</textarea>'+
      '<div style="display:flex;gap:8px;flex-wrap:wrap">'+
      (d.external||d.rows||d.size>SMALL_LIMIT||/\.parquet$/i.test(d.name)?'<span>Export only for external, legacy, Parquet or large files</span>':'<button class="primary" data-py="run">Run all</button><button data-py="stop">Stop</button>')+
      '<button data-py="save">Save script</button><button data-py="script">Python .py</button><button data-py="colab">Colab .ipynb</button><button data-py="kaggle">Kaggle .ipynb</button></div>'+
      '<pre id="pyLog" role="status" style="max-height:350px;overflow:auto"></pre><div id="pyOut"></div>'+
      (d.lineage?'<details><summary>Processing history</summary>'+d.lineage.map(l=>'<p>'+esc(l.name)+' · '+esc(l.date)+'</p><pre style="overflow:auto">'+esc(l.code)+'</pre>').join('')+'</details>':'')+'</details>';
  }
  function loader(name,browser){
    const ext=name.split('.').pop().toLowerCase();
    const src=browser?'io.StringIO(_source)':'DATA_PATH';
    const expr=ext==='json'?'pd.read_json('+src+')':ext==='parquet'?'pd.read_parquet('+src+')':"pd.read_csv("+src+", sep="+(ext==='tsv'?"'\\t'":"','")+")";
    return 'import io, pandas as pd, numpy as np\ndataset = '+expr+'\ndf = dataset.copy()\n';
  }
  function portable(d,code,provider,training){
    const name=d.name.split(/[\\/]/).pop();
    const base=provider==='kaggle'?'/kaggle/input/YOUR-DATASET/':provider==='colab'?'/content/':'';
    const setup='# Set DATA_PATH to the attached original file\nDATA_PATH = '+JSON.stringify(base+name)+'\n'+loader(name,false);
    const parts=[setup,...code.split(/^# %%[ \t]*\r?$/m), "df.to_csv('mlstudio_processed.csv', index=False)\nprint(df.shape)"];
    if(provider==='script')return parts.join('\n\n# %%\n');
    const note=provider==='kaggle'?'Attach your private dataset and replace YOUR-DATASET with its mounted folder.':'Upload the original file in Files or set DATA_PATH to a mounted Drive file.';
    const cells=[{cell_type:'markdown',metadata:{},source:'# MLStudio feature pipeline\n'+note+' Review code and paths before running. Fit learned transforms on training data only.'},
      ...parts.map(source=>({cell_type:'code',metadata:{},outputs:[],execution_count:null,source}))];
    if(training){
      // Keep the existing preparation, evaluation and joblib export cells.
      const setupCell=training.cells[1].source.join('').split("if payload['source']")[0];
      cells.push({cell_type:'code',metadata:{},outputs:[],execution_count:null,source:setupCell},...training.cells.slice(2));
    }
    return {nbformat:4,nbformat_minor:4,metadata:{kernelspec:{display_name:'Python 3',language:'python',name:'python3'}},cells};
  }
  function stop(){
    worker?.terminate();worker=null;output=null;
    if($('#pyOut'))$('#pyOut').replaceChildren();
  }
  async function run(d,code){
    stop();
    const log=$('#pyLog');
    log.textContent='Loading Python and running cells…';
    const file=await fileStore('readonly',d.id);
    if(!file)throw Error('Source file unavailable');
    const source=await file.text();
    if(!log.isConnected||$('#pyCode').value!==code)return;
    const w=worker=new Worker('python-worker.js');
    w.onerror=e=>{stop();log.textContent=e.message||'Worker unavailable. Export a notebook to run elsewhere.'};
    w.onmessage=({data})=>{
      if(w!==worker)return;
      stop();
      if(data.error){log.textContent=data.error;return}
      output={...data,id:d.id,code};
      log.textContent=data.log+'\n'+data.rows+' rows × '+data.columns+' columns\n'+data.preview;
      $('#pyOut').innerHTML='<button data-py="csv">Download CSV</button> <button data-py="add">Save as new dataset</button><p>Open the new dataset to configure a training notebook.</p>';
    };
    w.postMessage({source,code:loader(d.name,true)+code});
  }
  document.addEventListener('input',e=>{
    if(e.target.id!=='pyCode')return;
    drafts.set(selected,e.target.value);stop();$('#pyLog').textContent='';
  });
  document.addEventListener('click',async e=>{
    const action=e.target.closest('[data-py]')?.dataset.py;
    if(!action)return;
    const d=state.datasets.find(x=>x.id===selected),editor=$('#pyCode'),code=editor.value;
    try{
      if(action==='insert'){
        editor.value+='\n\n# %%\n'+templates[$('#pyTemplate').value];
        editor.dispatchEvent(new Event('input',{bubbles:true}));editor.focus();editor.scrollTop=editor.scrollHeight;
      }
      if(action==='save'){
        const old=d.pythonDraft;d.pythonDraft=code;
        if(save())toast('Script saved on this device');else d.pythonDraft=old;
      }
      if(action==='stop'){stop();$('#pyLog').textContent='Stopped'}
      if(action==='run')await run(d,code);
      if(action==='script')downloadText('features.py',portable(d,code,action),'text/plain');
      if(['kaggle','colab'].includes(action))downloadText('features-'+action+'.ipynb',JSON.stringify(portable(d,code,action)),'application/x-ipynb+json');
      if(action==='csv'||action==='add'){
        if(output?.id!==d.id||output.code!==code)throw Error('Run this script again first.');
        if(action==='csv')return downloadText('mlstudio_processed.csv',output.csv,'text/csv');
        const f=new File([output.csv],d.name.replace(/\.[^.]+$/,'')+'-processed.csv',{type:'text/csv'});
        if(f.size<=SMALL_LIMIT)await parseTable(f);
        const id=crypto.randomUUID();
        await fileStore('readwrite',id,f);
        state.datasets.unshift({id,type:'table',name:f.name,size:f.size,mime:f.type,
          lineage:[...(d.lineage||[]),{name:d.name,id:d.id,code,date:new Date().toISOString()}]});
        if(!save()){state.datasets.shift();await fileStore('readwrite',id);return}
        selected=id;render();toast('Processed copy saved');
      }
    }catch(err){toast(err.message)}
  });
  return {panel,portable,stop};
})();
