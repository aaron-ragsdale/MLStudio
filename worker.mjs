import {run,examples,evaluate} from './training.mjs';
self.onmessage=({data})=>{
  try {
    if(data.model){
      const {model,file}=data;
      const keys=['mode','space','frames','sampleHz','ids','minVisibility','poseModel','featureSchema'];
      if(keys.some(k=>JSON.stringify(model.input[k]??null)!==JSON.stringify(file.input[k]??null)))
        throw Error('Recording settings differ from model inputs.');
      const scores=evaluate(model,file.takes.map((t,i)=>({take:i,label:t.label.trim(),xs:examples(t,file.input)})));
      self.postMessage({scores});
    } else self.postMessage({result:run(data)});
  } catch(e){self.postMessage({error:e.message})}
};
