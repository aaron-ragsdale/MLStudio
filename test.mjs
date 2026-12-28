import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import vm from 'node:vm';
import {run,prepare,metrics} from './training.mjs';
import {validateUnified} from './runtime.mjs';

const listeners={},elements={};
const document={
  addEventListener(type,fn){(listeners[type]??=[]).push(fn)},
  querySelector(selector){return elements[selector]??={style:{},addEventListener(){},querySelectorAll(){return []}}}
};
const ctx=vm.createContext({document,console,Blob,crypto,navigator:{},setTimeout,clearTimeout});
const read=p=>readFileSync(p,'utf8');
const main=read('index.html').split('<script>')[1].split('</script>')[0];
vm.runInContext(main,ctx);
vm.runInContext(read('motion.js'),ctx);
vm.runInContext("render();go('Motion')",ctx);
assert.match(elements['#main'].innerHTML,/Try synthetic data/);
await listeners.click.at(-1)({target:{closest:()=>({dataset:{motion:'demo'}})}});
assert.match(elements['#main'].innerHTML,/Train 3 models/);
let request;
ctx.Worker=class {postMessage(x){request=structuredClone(x)}};
await listeners.click.at(-1)({target:{closest:()=>({dataset:{motion:'train'}})}});
const result=run(request);
assert.equal(result.models.length,3);
assert.equal(result.manifest.filter(t=>t.split==='validation').length,12);
assert.equal(result.rows.length,36);
assert.deepEqual(run(request).models.map(m=>m.trees),result.models.map(m=>m.trees));
let output;
globalThis.self={postMessage:r=>output=r};
await import('./worker.mjs');
for (const original of result.models) {
  const model=validateUnified(JSON.parse(JSON.stringify(original)));
  assert.equal(model.evaluation.accuracy,1);
  self.onmessage({data:{model,file:request.files[2]}});
  assert.deepEqual(output.scores.matrix,model.evaluation.matrix);
}
const copy=()=>structuredClone(request);
let d=copy();
d.files[2].takes[0]=d.files[0].takes[0];
assert.throws(()=>prepare(d),/Duplicate/);
d=copy();d.files[2].input.ids=[1];assert.throws(()=>prepare(d),/Match detector/);
d=copy();d.files[2].takes=d.files[2].takes.slice(0,1);assert.throws(()=>prepare(d),/Missing/);
d=copy();d.files[1].participant='P03';
assert.equal(prepare(d).rows.filter(r=>r.split==='validation').length,24);
d.by='session';d.holdout='S03';
for(const f of d.files) f.input.frames=1;
const staticRun=run(d);
assert.equal(staticRun.rows.length,108);
assert.equal(staticRun.models[1].neighbors.length,72);
assert.equal(staticRun.models[1].evaluation.predictions.length,12);
assert.equal(metrics([[1,1],[0,2]]).accuracy,.75);
assert.equal(metrics([[1,1],[0,2]]).macroF1,(2/3+4/5)/2);
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(result));
console.log('Motion smoke, grouping, metrics, static and dynamic round trips passed');
