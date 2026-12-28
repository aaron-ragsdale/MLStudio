import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const ctx=vm.createContext({document:{addEventListener(){},querySelector(){return {addEventListener(){}}}},TextEncoder,btoa});
vm.runInContext(readFileSync('index.html','utf8').split('<script>')[1].split('</script>')[0],ctx);
vm.runInContext(readFileSync('python.js','utf8'),ctx);
const cwd=mkdtempSync(join(tmpdir(),'ml-test-'));
try{
  vm.runInContext(`selected='1';state.datasets=[{id:'1',name:'derived.csv'}];activeTable={profile:[{numeric:true,h:'speed'}]}`,ctx);
  for(const provider of ['colab','kaggle','script']){
    const notebook=vm.runInContext(`pythonStudio.portable({name:'source.csv'},"df=df.dropna()\\n# %%\\ndf['speed']=df.x*2",'${provider}',makeNotebook('${provider}',{features:['speed'],target:'label',scale:false,missing:'impute',task:'classification',train:60,val:20,split:'ordered',seed:42}))`,ctx);
    if(provider!=='script')assert.equal(notebook.nbformat,4);
    const result=execFileSync('python',['-c',`
import json,sys,os
obj=json.load(sys.stdin)
open('source.csv','w').write('x,label\\n'+'1,a\\n2,b\\n'*20)
cells=[obj] if isinstance(obj,str) else [c['source'] for c in obj['cells'] if c['cell_type']=='code']
for cell in cells:
    code=''.join(cell).replace('/content/source.csv','source.csv').replace('/kaggle/input/YOUR-DATASET/source.csv','source.csv')
    if 'import torch' not in code: exec(code)
assert pd.read_csv('mlstudio_processed.csv').speed.sum()==120
if not isinstance(obj,str):assert os.path.isfile('mlstudio_model.joblib')
`],{cwd,input:JSON.stringify(notebook)});
    console.log(provider,'passed');
  }
}finally{rmSync(cwd,{recursive:true})}
