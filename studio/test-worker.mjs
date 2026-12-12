import {collect} from './lib/worker.mjs';
import {loadProject,saveProject,projectDir,newId} from './lib/project.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const env={STUDIO_NEWSROOM_URL:'https://example.org',STUDIO_DSN_TOKEN:'x'.repeat(36)};
const draft={schema:'diajem.studio.v1',storyId:newId(),scriptId:newId(),brand:'DSN',route:'LONG_FORM',title:'Test',script:'An approved script.'};
let id;
async function mock(url,options){
  assert.equal(options.redirect,'error');
  if(url.endsWith('/next'))return Response.json({draft});
  const body=JSON.parse(options.body);
  if(!id){id=body.projectId;throw new Error('lost receipt')}
  assert.equal(body.projectId,id);
  return Response.json({status:'IMPORTED'});
}
try{
  await assert.rejects(collect('DSN',env,mock),/lost receipt/);
  const saved=await loadProject(id);
  assert.equal(saved.orientation,'LANDSCAPE');
  saved.title='Local changes'; await saveProject(saved);
  assert.equal(await collect('DSN',env,mock),id);
  assert.equal((await loadProject(id)).title,'Local changes');
  await assert.rejects(collect('DSN',env,async()=>Response.json({draft:{...draft,brand:'DGBN'}})),/Wrong brand/);
  assert.equal(await collect('DSN',{},mock),false);
  console.log('Worker retry, brand isolation, offline and landscape checks passed');
}finally{if(id)await fs.rm(projectDir(id),{recursive:true,force:true})}
