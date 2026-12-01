import fs from 'node:fs';

const file = process.argv[2] || 'jobs/samples/dgbn-faceless-v1.json';
const job = JSON.parse(fs.readFileSync(file, 'utf8'));
const fail = message => { throw new Error('DGBN faceless validation failed: ' + message); };

const LABELS = ['AI-GENERATED ILLUSTRATION', 'ILLUSTRATIVE FOOTAGE', 'EDITORIAL IMAGE', 'ILLUSTRATIVE IMAGE', 'FILE IMAGE', 'FILE FOOTAGE', 'ARCHIVE', 'GRAPHIC'];
const AI_LABEL = 'AI-GENERATED ILLUSTRATION';
// Drafts are only accepted when the local Studio explicitly allows them. CI never sets this.
// Studio shorts and long videos may carry unresolved rights (recorded in the sources text); website-format and CI jobs may not.
const relaxedRights = ['short', 'long'].includes(job.studio?.format);
const draftAllowed = process.env.ALLOW_DRAFT === '1' && job.draft === true && job.qualityPolicy === 'DRAFT';

const BRANDS = Object.keys(JSON.parse(fs.readFileSync(new URL('../config/brands.json', import.meta.url), 'utf8')));

if (job.version !== 'DGBN_FACELESS_V1' || !BRANDS.includes(job.brand)) fail('wrong job version or brand');
if (job.aspectRatio !== undefined && !['9:16', '16:9'].includes(job.aspectRatio)) fail('unsupported aspect ratio');
for (const slot of ['intro', 'outro']) {
  const clip = job[slot];
  if (clip === undefined) continue;
  if (!/^assets\/studio\/[a-f0-9]{12}\/(intro|outro)\.(mp4|webm|mov)$/.test(String(clip?.src || ''))) fail(slot + ' clip path is invalid');
  if (!(Number(clip.durationSec) >= 0.5 && Number(clip.durationSec) <= 30)) fail(slot + ' clip must be between 0.5 and 30 seconds');
}
if (job.qualityPolicy !== 'PRODUCTION' && !draftAllowed) fail('only production jobs may be rendered by this workflow');
if (!job.storyId || !job.sourceScriptArtifactId || !job.narrationArtifactId) fail('approved source lineage is missing');
if (!job.script || !job.headline || !job.audio?.voiceoverSrc) fail('script and narration are required');
if (job.audio.voiceoverStatus !== 'APPROVED' && !draftAllowed) fail('approved narration is required');
if (!Array.isArray(job.visuals) || (!job.visuals.length && !job.bulletin) || job.visuals.length > 40) fail('one to forty reviewed visuals are required');
if (job.presenterSpine || job.heygenJob) fail('a faceless job cannot contain a presenter or HeyGen job');
for (const visual of job.visuals) {
  if (!visual.assetId || !visual.src || !['image', 'video'].includes(visual.kind)) fail('visual is missing its reviewed asset and type');
  if (!LABELS.includes(visual.label)) fail('visual disclosure is missing');
  if (job.studio) {
    const ai = visual.label === AI_LABEL;
    if (ai && visual.rights !== 'ai_labelled') fail('AI-generated visual ' + visual.assetId + ' must have rights status ai_labelled');
    if (!ai && visual.rights === 'ai_labelled') fail('visual ' + visual.assetId + ' is marked ai_labelled but is not labelled as AI-generated');
    if (!draftAllowed && !relaxedRights && !['cleared', 'ai_labelled'].includes(visual.rights)) fail('visual ' + visual.assetId + ' has unresolved rights (' + visual.rights + ')');
    if (visual.rights === 'cleared' && !String(visual.rightsNote || '').trim()) fail('cleared visual ' + visual.assetId + ' has no rights note');
  }
}
if (job.bulletin) {
  const {stories, outroStart} = job.bulletin;
  if (!['16:9', '9:16'].includes(job.aspectRatio) || !Array.isArray(stories) || !stories.length
    || !Number.isFinite(outroStart) || outroStart >= 1) fail('invalid bulletin timeline');
  let end = 0;
  for (const story of stories) {
    if (!story.headline || !Number.isFinite(story.start) || !Number.isFinite(story.end)
      || story.start < end || story.end <= story.start || story.end > outroStart) fail('invalid bulletin story window');
    end = story.end;
  }
  for (const visual of job.visuals) {
    if (!Number.isFinite(visual.startRatio) || !Number.isFinite(visual.endRatio)
      || visual.endRatio <= visual.startRatio
      || !(stories.some(s => s.storyId === visual.storyId && visual.startRatio >= s.start && visual.endRatio <= s.end)
        || (String(visual.assetId || '').endsWith('-open') && visual.startRatio >= 0 && visual.endRatio <= stories[0].start + 1e-6)))
      fail('visual timing must stay within its own story');
  }
}
if (job.visuals.some(v => v.startSec !== undefined)) {
  let last = 0;
  for (const v of job.visuals) {
    if (!Number.isFinite(v.startSec) || !Number.isFinite(v.endSec) || v.endSec <= v.startSec || v.startSec < last - 0.01) fail('visual timing is invalid');
    last = v.endSec;
  }
}
if (job.staged && !(Number(job.durationSec) > 3 && Number(job.durationSec) < 600)) fail('staged narration duration is invalid');
console.log('DGBN_FACELESS_V1 validation passed:', file);
