import {importScript} from './handoff.mjs';

export async function collect(brand, env=process.env, request=fetch){
  const key=env['STUDIO_'+brand+'_TOKEN'];
  if(!['DGBN','DSN'].includes(brand)||!key) return false;
  const url=new URL(env.STUDIO_NEWSROOM_URL);
  if(url.protocol!=='https:'||url.username||url.password||key.length<32) throw new Error('Check Studio configuration');
  const call=async (action,body)=>{
    const response=await request(url.origin+'/api/studio-worker/'+brand+'/'+action,{
      method:body?'POST':'GET', redirect:'error', signal:AbortSignal.timeout(20000),
      headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:body?JSON.stringify(body):undefined});
    if(!response.ok) throw new Error('Transfer HTTP '+response.status);
    return response.json();
  };
  const {draft}=await call('next');
  if(!draft)return false;
  if(draft.brand!==brand)throw new Error('Wrong brand');
  const p=await importScript(draft,true);
  await call('receipt',{storyId:draft.storyId,scriptId:draft.scriptId,projectId:p.id});
  return p.id;
}

export function startWorker(){
  if(!process.env.STUDIO_NEWSROOM_URL)return;
  async function poll(){
    for(const brand of ['DGBN','DSN']){
      try{
        const id=await collect(brand);
        if(id)console.log(brand+' draft collected '+id);
      }catch(e){console.warn(brand+' Studio sync failed. Check configuration and queue.',e.name)}
    }
    setTimeout(poll,60000).unref();
  }
  void poll();
}
