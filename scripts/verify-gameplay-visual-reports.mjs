import assert from 'node:assert/strict';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { checkpoints, conditions, validateReport } from './gameplay-visual-probe.mjs';

import { games } from '../core.js';
import { publishedGames } from '../catalogue.js';
// Check the published catalogue against the explicit coverage inventory.
// A newly published title needs a named journey, not a silently omitted row.
const response=await fetch('https://southernadd-cmyk.github.io/switch/catalogue-index.json',{signal:AbortSignal.timeout(30000)});
assert.equal(response.status,200,'published catalogue index unavailable');
const discovered=await response.json();
assert.ok(Array.isArray(discovered),'malformed published catalogue index');
const liveIds=new Set([...games,...publishedGames,...discovered].map(g=>g.id));
assert.deepEqual([...liveIds].sort(),Object.keys(checkpoints).sort(),'Published catalogue and gameplay coverage differ');
const dir='hub-audit/gameplay-visual';
const reports=await Promise.all(Object.keys(checkpoints).map(async game=>{
 const report=validateReport(JSON.parse(await readFile(dir+'/'+game+'.json','utf8')),game);
 for(const sample of report.samples){
  const exact=dir+'/'+game+'-'+sample.checkpoint+'-'+sample.condition+'.png';
  assert.equal(sample.screenshot,exact,'mismatched screenshot path');
  assert.ok((await stat(exact)).size>0,'empty screenshot '+exact);
 }
 return report;
}));
const rows=reports.flatMap(r=>r.samples.map(({checkpoint,condition,summary,screenshot})=>({game:r.game,checkpoint,condition,summary,screenshot})));
const reviewKeys=['frameUnavailable','below24','outsideViewport','fullyOutsideViewport','noVisibleHit','clippedLabel','horizontalOverflow','verticalOverflow','missingFocus','focusNoVisibleHit','enlargementNotApplied'];
const findings=rows.filter(r=>reviewKeys.some(k=>r.summary[k]));
const byGame=Object.fromEntries(reports.map(r=>[r.game,{samples:r.samples.length,samplesWithReviewCandidates:findings.filter(f=>f.game===r.game).length}]));
const total=Object.values(checkpoints).reduce((n,list)=>n+list.length,0)*conditions.length;
assert.equal(rows.length,total);
await writeFile(dir+'/summary.json',JSON.stringify({
 scope:'WCAG-02a expanded all-public-game gameplay visual evidence. Counts are review candidates, not WCAG failures; scrolling, essential board surfaces, target-size exceptions and focus styling need human evaluation.',
 notes:['320 CSS px host viewport is a reflow approximation, not 400% browser zoom. Actual iframe size is recorded.','Text-200 is a CSS stress proxy on visible text nodes, not 200% browser or OS zoom.','Forced colours is Chromium emulation; no contrast-ratio or screen reader verdicts.','JSON retains control geometry and screenshot paths. No baseline findings are suppressed.','Original five journeys use native keyboard mode; the additional journeys use genuine visible switch-mode controls. Canvas-only targets, physical switches and audible speech need separate tests.'],
 totalSamples:rows.length,byGame,reviewCandidates:findings
},null,2));
console.log('WCAG-02a coverage verified:',total,'gameplay samples;',findings.length,'with review candidates',JSON.stringify(byGame));
