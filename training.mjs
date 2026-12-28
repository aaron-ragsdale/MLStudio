import {selectedFrame, selectedWindow, trainClassifier, predict, validateUnified} from './runtime.mjs';

export function examples(t, input) {
  if (!Array.isArray(t.samples) || !t.samples.length ||
      t.samples.some((s,i) => !Number.isFinite(s?.t) || (i && s.t < t.samples[i-1].t)))
    throw Error('Each take needs ordered timestamps in milliseconds.');
  const xs = input.frames === 1
    ? t.samples.filter((_,i) => i%3 === 0).map(s => selectedFrame(s,input))
    : [selectedWindow(t.samples,t.samples.at(-1).t,input)];
  const valid = xs.filter(x => x?.some((v,i) => i%4 === 3 && v === 1));
  if (!valid.length) throw Error('No usable window. Check recording length, gaps and landmark selection.');
  return valid;
}

export function prepare({files,by,holdout}) {
  if (!['participant','session'].includes(by) || !holdout) throw Error('Select a validation group.');
  const input = files[0]?.input;
  const rows = [], manifest = [], seen = new Map();
  const classes = [...new Set(files.flatMap(f => f.takes.map(t => t.label.trim())))].sort();
  if (classes.length < 2 || classes.length > 20 || classes.includes('')) throw Error('Provide 2–20 nonempty classes.');
  const config = c => JSON.stringify(['mode','space','ids','frames','sampleHz','poseModel','minVisibility','featureSchema'].map(k=>c?.[k]));
  for (const f of files) {
    if (config(f.input)!==config(input)) throw Error('Match detector, landmarks, visibility, space and window settings across files.');
    for (const [i,t] of f.takes.entries()) {
      const group = f[by].trim(), label = t.label.trim();
      if (!group) throw Error('Assign a group to every recording.');
      const split = group === holdout ? 'validation' : 'train';
      const take = manifest.length;
      try {
        const xs = examples(t,input);
        // Reject repeated source recordings across partitions, even when relabeled.
        const fingerprint = JSON.stringify(t.samples.map(s=>[s.t,selectedFrame(s,input)]));
        if (seen.has(fingerprint) && seen.get(fingerprint)!==split) throw Error('Duplicate recording across splits.');
        seen.set(fingerprint,split);
        manifest.push({file:f.name, participant:f.participant.trim(), session:f.session.trim(), index:i+1,label,split,examples:xs.length});
        for (const x of xs) rows.push({take,split,x,y:classes.indexOf(label)});
      } catch(e) { throw Error(f.name+' • take '+(i+1)+' • '+e.message); }
    }
  }
  for (const split of ['train','validation']) {
    const missing = classes.filter(label=>!manifest.some(t=>t.split===split && t.label===label));
    if (missing.length) throw Error('Missing from '+split+' • '+missing.join(', ')+'. Record more takes or change groups.');
  }
  return {input,classes,rows,manifest,by,holdout};
}

export function metrics(matrix) {
  const sum = a => a.reduce((s,x)=>s+x,0);
  const perClass = matrix.map((row,i)=>{
    const support=sum(row), predicted=sum(matrix.map(r=>r[i])), tp=row[i];
    return {support,precision:tp/(predicted||1),recall:tp/(support||1),f1:2*tp/(support+predicted||1)};
  });
  return {matrix,perClass,accuracy:sum(matrix.map((r,i)=>r[i]))/sum(matrix.flat()),
    macroF1:sum(perClass.map(c=>c.f1))/matrix.length};
}

export function evaluate(model,takes) {
  const {classes,input} = validateUnified(model);
  const matrix = classes.map(()=>classes.map(()=>0)), predictions=[], times=[];
  for (const {label,xs,take} of takes) {
    const actual=classes.indexOf(label);
    if (actual<0) throw Error('Unknown class '+label);
    const votes=classes.map(()=>0);
    for (const x of xs) {
      const start=performance.now();
      const result=predict(model,x);
      times.push(performance.now()-start);
      votes[classes.indexOf(result.label)]++;
    }
    const winner=votes.indexOf(Math.max(...votes));
    matrix[actual][winner]++;
    predictions.push({take,label,predicted:classes[winner]});
  }
  times.sort((a,b)=>a-b);
  return {...metrics(matrix),predictions,p95ms:times[Math.ceil(times.length*.95)-1],
    inferenceMs:times.reduce((s,v)=>s+v,0)/times.length,testExamples:times.length,method:'one vote per take'};
}

export function run(request) {
  const data=prepare(request);
  const {rows,classes,input,manifest}=data;
  const train=rows.filter(r=>r.split==='train');
  const validation=manifest.map((t,take)=>({...t,take,xs:[]})); 
  for (const r of rows) if(r.split==='validation') validation[r.take].xs.push(r.x);
  const models=['centroid','knn','random_forest'].map(algorithm=>{
    const model={format:'motionlab-classifier-v2',algorithm,classes,input,...trainClassifier(train,classes,algorithm)};
    const scores=evaluate(model,validation.filter(t=>t.xs.length));
    model.evaluation=scores;
    return model;
  });
  return {...data,models};
}
