import assert from 'node:assert/strict';
import {importScript,checkedScript} from './lib/handoff.mjs';
import {loadProject,createProject,projectDir} from './lib/project.mjs';
import fs from 'node:fs/promises';
const pack={schema:'diajem.studio.v1',title:'Pilot',storyId:'story1',scriptId:'script1',script:'A'.repeat(200000),brand:'DSN',approved:true,productionNotes:{b_roll_suggestions:['Market'],on_screen_text:['Accra'],approved:true}};
const made=[];
try {
  for(const brand of ['DSN','DGBN']){
    const p=await importScript({...pack,brand});made.push(p.id);
    const saved=await loadProject(p.id);
    assert.equal(saved.script,pack.script);
    assert.equal(saved.brand,brand);
    assert.equal(saved.approved,undefined);
    if(brand==='DGBN'){
      assert.deepEqual(saved.productionNotes.shots,['Market']);
      assert.deepEqual(saved.productionNotes.captions,['Accra']);
      assert.equal(saved.productionNotes.approved,undefined);
    }else assert.equal(saved.productionNotes,undefined);
    assert.equal(saved.narratorId,brand==='DSN'?'carabau':undefined);
  }
  const pod=await createProject({brand:'DGBN',programme:'podcast'});made.push(pod.id);
  assert.equal(pod.narratorId,'carabau');
  assert.throws(()=>checkedScript(pack.script+'!'));
  await assert.rejects(importScript({...pack,brand:'unknown'}));
  await assert.rejects(importScript({...pack,scriptId:'../bad'}));
  console.log('Passed: both brands, script length, narrator defaults, invalid imports and approval isolation.');
}finally{for(const id of made)await fs.rm(projectDir(id),{recursive:true,force:true});}
