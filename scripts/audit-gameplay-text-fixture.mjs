import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { applyTextProbe,restoreTextProbe,captureRenderedGameplay } from './gameplay-visual-probe.mjs';

// A deterministic iframe check before expensive live-game journeys. Include
// author stylesheet priority, inline important, nested text, and cleanup.
const browser=await chromium.launch();
try{
 const page=await browser.newPage({viewport:{width:800,height:600}});
 await page.setContent('<iframe id="game" style="width:720px;height:480px" srcdoc="<style>#specific{font-size:24px!important}#outer{font-size:20px}#inner{font-size:.75em}</style><button id=specific>Specific</button><button id=inline style=\'font-size:18px!important;color:red\'>Inline</button><button id=outer>Outer <span id=inner>Inner</span></button>"></iframe>');
 const frame=await page.locator('#game').elementHandle().then(e=>e.contentFrame());
 await frame.locator('#specific').waitFor();
 const snapshot=()=>frame.evaluate(()=>Object.fromEntries(['specific','inline','outer','inner'].map(id=>{
  const e=document.getElementById(id);return [id,{font:getComputedStyle(e).fontSize,inline:e.style.getPropertyValue('font-size'),priority:e.style.getPropertyPriority('font-size'),color:e.style.color,hasStyle:e.hasAttribute('style')}];
 })));
 const before=await snapshot();
 const probe=await frame.evaluateHandle(applyTextProbe);
 try{
  const after=await snapshot();
  for(const id of Object.keys(before))assert.equal(parseFloat(after[id].font),parseFloat(before[id].font)*2,id+' not doubled');
  const measured=await captureRenderedGameplay(page,frame);
  assert.equal(measured.enlargedElements,4);
  assert.equal(measured.enlargedVerified,4);
  assert.equal(measured.enlargedControlVerified,4);
 }finally{await probe.evaluate(restoreTextProbe);await probe.dispose()}
 assert.deepEqual(await snapshot(),before,'probe restores original declarations and attributes');
 assert.equal(await frame.locator('[data-wcag02-probe-size]').count(),0);
 const spacing=await frame.addStyleTag({content:'*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}'});
 try{
  const {bodyStyle}=await captureRenderedGameplay(page,frame);
  const size=parseFloat(bodyStyle.fontSize);
  assert.ok(parseFloat(bodyStyle.lineHeight)>=1.5*size-.1&&parseFloat(bodyStyle.letterSpacing)>=.12*size-.1&&parseFloat(bodyStyle.wordSpacing)>=.16*size-.1,JSON.stringify(bodyStyle));
 }finally{await spacing.evaluate(e=>e.remove())}
 console.log('PASS controlled iframe font enlargement, important cascade, nested baseline and exact cleanup');
}finally{await browser.close()}
