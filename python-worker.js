// User-authored code has browser privileges. Never autorun imported code.
self.onmessage=async ({data:{source,code}})=>{
  try{
    const indexURL='https://cdn.jsdelivr.net/pyodide/v0.27.7/full/';
    importScripts(indexURL+'pyodide.js');
    const py=await loadPyodide({indexURL});
    await py.loadPackage(['numpy','pandas']);
    await py.loadPackagesFromImports(code);
    py.globals.set('_source',source);
    py.globals.set('_script',code);
    const result=await py.runPythonAsync(`
import io, contextlib, json, pandas as pd, numpy as np
_console = io.StringIO()
with contextlib.redirect_stdout(_console), contextlib.redirect_stderr(_console):
    exec(compile(_script, 'workspace.py', 'exec'))
if not isinstance(df,pd.DataFrame) or df.empty or not df.columns.is_unique:
    raise ValueError('Return a nonempty DataFrame named df with unique columns.')
json.dumps(dict(log=_console.getvalue()[:12000],preview=df.head(10).to_string(index=False)[:12000],
                csv=df.to_csv(index=False),rows=len(df),columns=len(df.columns)))`);
    self.postMessage(JSON.parse(result));
  }catch(e){self.postMessage({error:String(e)})}
};
