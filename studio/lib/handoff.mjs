import {HttpError,createProject,saveProject,splitScenes} from './project.mjs';

export function checkedScript(text){
  if(typeof text !== 'string' || text.length > 200000)
    throw new HttpError(400,'Split scripts over 200,000 characters into chapters.');
  return text;
}

// A handoff creates an unapproved draft. Never copy credentials, paths or approval flags.
export async function importScript(pack){
  if(pack?.schema!=='diajem.studio.v1' || !['DGBN','DSN'].includes(pack.brand)
    || ![pack.storyId,pack.scriptId].every(id=>typeof id==='string' && /^[a-zA-Z0-9_.:-]{1,256}$/.test(id))
    || !checkedScript(pack.script).trim() || typeof pack.title!=='string')
    throw new HttpError(400,'Choose a Diajem newsroom script package.');
  const scenes=splitScenes(pack.script);
  const p=await createProject({title:pack.title,brand:pack.brand,storyType:pack.brand==='DSN'?'football':'present'});
  p.newsroom={storyId:pack.storyId,scriptId:pack.scriptId,brand:pack.brand};
  p.script=pack.script;
  p.scenes=scenes;
  return saveProject(p);
}
