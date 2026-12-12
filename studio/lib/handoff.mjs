import crypto from 'node:crypto';
import {HttpError,newDraft,loadProject,saveProject,splitScenes} from './project.mjs';

export function checkedScript(text){
  if(typeof text !== 'string' || text.length > 200000)
    throw new HttpError(400,'Split scripts over 200,000 characters into chapters.');
  return text;
}

// A handoff creates an unapproved draft. Never copy credentials, paths or approval flags.
export async function importScript(pack, retrySafe=false){
  if(pack?.schema!=='diajem.studio.v1' || !['DGBN','DSN'].includes(pack.brand)
    || ![pack.storyId,pack.scriptId].every(id=>typeof id==='string' && /^[a-zA-Z0-9_.:-]{1,256}$/.test(id))
    || !checkedScript(pack.script).trim() || typeof pack.title!=='string')
    throw new HttpError(400,'Choose a Diajem newsroom script package.');
  const scenes=splitScenes(pack.script);
  const p=newDraft({format:['BULLETIN','LONG_FORM'].includes(pack.route)?'long':'short',title:pack.title,brand:pack.brand,storyType:pack.brand==='DSN'?'football':'present'});
  p.newsroom={storyId:pack.storyId,scriptId:pack.scriptId,brand:pack.brand};
  if(retrySafe){
    p.id=crypto.createHash('sha256').update(JSON.stringify(p.newsroom)).digest('hex').slice(0,12);
    try{
      const saved=await loadProject(p.id);
      if(JSON.stringify(saved.newsroom)!==JSON.stringify(p.newsroom))throw new Error('Studio ID conflict');
      return saved;
    }catch(e){if(e.status!==404 && e.statusCode!==404)throw e}
  }
  if(p.format==='long')p.orientation='LANDSCAPE';
  const notes=pack.productionNotes;
  if(p.brand==='DGBN' && notes && typeof notes==='object'){
    const lines=(key)=>Array.isArray(notes[key])?notes[key].filter(v=>typeof v==='string').slice(0,20).map(v=>v.slice(0,4000)):[];
    p.productionNotes={run:String(notes.run_id||'').slice(0,120),headline:String(notes.headline||'').slice(0,500),
      captions:lines('on_screen_text'),lowerThirds:lines('lower_thirds'),shots:lines('b_roll_suggestions')};
  }
  p.script=pack.script;
  p.scenes=scenes;
  return saveProject(p);
}
