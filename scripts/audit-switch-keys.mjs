// Chooses switch keys the way a player does, then uses only those keys in the hub
// and inside a fixture game whose listeners would reject anything but Space/Enter.
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import assert from 'node:assert/strict';
import {games} from '../core.js';
const root=resolve('site'),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml','.webp':'image/webp','.json':'application/json'};
// The first listener is the hard case: window capture, from the first script in the page.
const fixture=`<!doctype html><html lang="en"><title>Fixture</title><script>
window.log=[];for(const t of ['keydown','keyup'])addEventListener(t,e=>log.push(t+':'+e.code+':'+e.key+':'+e.keyCode),true);
for(const t of ['pointerdown','mousedown','pointerup','mouseup','auxclick','contextmenu'])addEventListener(t,()=>log.push(t),true);
</script><h1>Fixture</h1><button id="b" onclick="log.push('click')">Go</button><input id="name"><script>
addEventListener('keydown',e=>{if(e.code==='Enter'&&window.leave)parent.postMessage({action:'closeApp'},location.origin)});
</script></html>`;
const server=createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname,game=games.find(g=>path.startsWith(g.path));
 if(game){
  const manifest=path.endsWith('hub.config.json');
  res.writeHead(200,{'Content-Type':manifest?'application/json':'text/html'});
  res.end(manifest?JSON.stringify({schemaVersion:1,id:game.id,title:game.title,description:'Fixture',version:'1',launchPath:'./',standalone:true,hubs:{switch:true,benny:true}}):fixture);return;
 }
 try{
  const file=resolve(root,path.replace(/^\/switch\//,'')||'index.html');
  if(!path.startsWith('/switch/')||!file.startsWith(root+sep))throw Error('scope');
  const data=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});res.end(data);
 }catch{res.writeHead(404);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/switch/?view=library';
const browser=await chromium.launch();
async function open(prefs={},{clock=false}={}){
 const page=await(await browser.newContext({viewport:{width:1280,height:720},serviceWorkers:'block'})).newPage();
 page.setDefaultTimeout(10000);
 // Before the page loads: timers set by the real clock could not be cancelled later.
 if(clock)await page.clock.install();
 await page.addInitScript(p=>{if(window===top&&!localStorage.getItem('switch-hub-v1'))localStorage.setItem('switch-hub-v1',JSON.stringify(p))},{autoScan:false,ttsEnabled:false,...prefs});
 await page.goto(url);await page.waitForFunction(()=>document.querySelectorAll('#menu .comic-game').length===5);
 return page;
}
const saved=page=>page.evaluate(()=>{const p=JSON.parse(localStorage.getItem('switch-hub-v1'));return [p.nextKey,p.selectKey]});
const click=(page,panel,name)=>page.locator(panel+' button').filter({hasText:name}).first().evaluate(b=>b.click());
const press=async(page,key)=>{await page.waitForTimeout(350);await page.keyboard.press(key)};
async function scanTo(page,panel,name,next){
 for(let i=0;i<20;i++){
  if(await page.locator(panel+' button.scanned').filter({hasText:name}).count())return;
  await page.waitForTimeout(100);await page.keyboard.press(next);
 }
 throw Error('Scan never reached '+name);
}
const openKeys=async page=>{await click(page,'#menu','Accessibility settings');await click(page,'#settings','Test and calibrate');await click(page,'#calibration-controls','Choose switch keys')};
async function play(page){await page.locator('#menu .comic-game[data-game=taxi]:not([data-unavailable])').evaluate(b=>b.click());await click(page,'#info-controls','Play');await page.frameLocator('#game').locator('h1').waitFor();return page.frames()[1]}
let failures=0;
// Close each check's windows: left open, they slow the later ones until the browser runs out of resources.
async function check(name,run){try{await run();console.log('PASS '+name)}catch(e){failures++;console.error('FAIL '+name+': '+e.message)}finally{for(const context of browser.contexts())await context.close()}}
try{
 await check('a switch player chooses both keys, then uses only those keys',async()=>{
  const page=await open();await openKeys(page);
  await scanTo(page,'#switch-keys-controls','Set both buttons','Space');
  await page.waitForTimeout(100);await page.keyboard.press('Enter');
  await page.keyboard.press('Enter'); // Contact bounce is not an answer.
  assert.match(await page.locator('#switch-keys-title').textContent(),/button 1/);
  await press(page,'a');assert.match(await page.locator('#switch-keys-title').textContent(),/button 2/);
  await press(page,'a');assert.match(await page.locator('#switch-keys-text').textContent(),/already button 1/);
  assert.deepEqual(await saved(page),['Space','Enter'],'Nothing is saved half way');
  await press(page,'F8');assert.deepEqual(await saved(page),['KeyA','F8']);
  await scanTo(page,'#switch-keys-controls','Back to switch test','a');
  await page.waitForTimeout(100);await page.keyboard.press('F8');
  await page.locator('#calibration').waitFor();
  assert.match(await page.locator('#switch-report').textContent(),/^A: \d+ · F8: /);
  await page.reload();assert.deepEqual(await saved(page),['KeyA','F8']);
 });
 await check('cancel, unusable keys and no press leave the keys alone',async()=>{
  const page=await open();await openKeys(page);
  await click(page,'#switch-keys-controls','Button 2');await press(page,'Tab');
  assert.match(await page.locator('#switch-keys-text').textContent(),/cannot be used/);
  await page.keyboard.press('Escape');assert.equal(await page.locator('#switch-keys-title').textContent(),'Choose switch keys');
  await click(page,'#switch-keys-controls','Set both buttons');await press(page,'b');
  await page.waitForFunction(()=>document.querySelector('#switch-keys-title').textContent==='Choose switch keys',null,{timeout:23000});
  assert.deepEqual(await saved(page),['Space','Enter']);
 });
 await check('choosing the other button’s key swaps them, and can be undone',async()=>{
  const page=await open();await openKeys(page);
  await click(page,'#switch-keys-controls','Button 2');await press(page,'Space');
  assert.deepEqual(await saved(page),['Enter','Space']);
  await click(page,'#switch-keys-controls','Use Space and Enter');assert.deepEqual(await saved(page),['Space','Enter']);
 });
 for(const [next,select,nextKey,selectKey] of [['KeyA','F8','a','F8'],['Enter','Space','Enter','Space']])await check('games receive Space and Enter from '+next+' and '+select,async()=>{
  const page=await open({nextKey:next,selectKey:select}),game=await play(page);
  await game.locator('#b').focus();await game.evaluate(()=>{log.length=0});
  await page.keyboard.press(nextKey);
  assert.deepEqual(await game.evaluate(()=>log.splice(0)),['keydown:Space: :32','keyup:Space: :32','click']);
  await page.keyboard.press(selectKey);
  assert.deepEqual(await game.evaluate(()=>log.splice(0)),['keydown:Enter:Enter:13','click','keyup:Enter:Enter:13']);
  await game.locator('#name').focus();await page.keyboard.type('a a');assert.equal(await game.locator('#name').inputValue(),'a a');
  await game.locator('#b').focus();
  // A page change inside the game keeps the chosen keys.
  await game.evaluate(()=>{location.search='?second'});await page.waitForTimeout(500);
  await game.locator('#b').focus();await game.evaluate(()=>{log.length=0});
  await page.keyboard.press(nextKey);assert.equal((await game.evaluate(()=>log.splice(0)))[0],'keydown:Space: :32');
  await game.evaluate(()=>{leave=true});await page.keyboard.press(selectKey);
  await page.locator('#menu').waitFor();
  const before=await page.locator('.scanned').textContent();await page.waitForTimeout(100);await page.keyboard.press(nextKey);
  assert.notEqual(await page.locator('.scanned').textContent().catch(()=>''),before);
 });
 const cancelTitle=page=>page.locator('#switch-keys-title').textContent();
 const mouse=async(page,button='left',x=640,y=690)=>{await page.waitForTimeout(350);await page.mouse.click(x,y,{button})};
 await check('left click is saved only after button 2 confirms it, then counts anywhere',async()=>{
  const page=await open();await openKeys(page);
  await page.locator('#switch-keys-controls button').filter({hasText:'Set both'}).click();
  // The pointer is still where Set both was: that must not be Cancel.
  await page.waitForTimeout(350);await page.mouse.down();await page.mouse.up();
  assert.match(await cancelTitle(page),/button 2/);
  await mouse(page,'right');
  assert.match(await cancelTitle(page),/to keep these/);assert.deepEqual(await saved(page),['Space','Enter']);
  await mouse(page,'left');assert.match(await cancelTitle(page),/to keep these/,'Button 1 does not confirm');
  await mouse(page,'right');assert.deepEqual(await saved(page),['MouseLeft','MouseRight']);
  assert.match(await page.locator('#hint').textContent(),/Shift\+click/);
  // The pointer rests on one choice while the highlight is on another.
  const box=await page.locator('#switch-keys-controls button').first().boundingBox();
  for(let i=0;i<8&&!await page.locator('.scanned').filter({hasText:'Back to switch test'}).count();i++)await mouse(page,'left',box.x+20,box.y+20);
  await mouse(page,'right',box.x+20,box.y+20);await page.locator('#calibration').waitFor();
  await page.locator('#calibration-controls button').filter({hasText:'Back to settings'}).click({modifiers:['Shift']});
  await page.locator('#settings').waitFor();
 });
 await check('unconfirmed left click goes back, and Cancel still clicks',async()=>{
  const page=await open();await openKeys(page);
  await click(page,'#switch-keys-controls','Button 2');await mouse(page);assert.match(await cancelTitle(page),/to keep these/);
  await page.keyboard.press('Escape');assert.equal(await cancelTitle(page),'Choose switch keys');
  assert.deepEqual(await saved(page),['Space','Enter']);
  await click(page,'#switch-keys-controls','Button 2');await page.waitForTimeout(350);
  await page.locator('.capture-cancel').click();assert.equal(await cancelTitle(page),'Choose switch keys');
  assert.deepEqual(await saved(page),['Space','Enter']);
 });
 await check('games receive one Space or Enter for each click, and no click',async()=>{
  const page=await open({nextKey:'MouseLeft',selectKey:'MouseRight'}),game=await play(page);
  await game.evaluate(()=>{document.activeElement.blur();log.length=0});
  const box=await game.locator('#b').boundingBox(),x=box.x+5,y=box.y+5;
  await mouse(page,'left',x,y);await mouse(page,'right',x,y);
  assert.deepEqual(await game.evaluate(()=>log.splice(0)),['keydown:Space: :32','keyup:Space: :32','keydown:Enter:Enter:13','keyup:Enter:Enter:13']);
  // The hub's own Return button is not pressed by a switch, but is by Shift+click.
  const back=await page.locator('#back').boundingBox();
  await mouse(page,'left',back.x+5,back.y+5);
  assert.deepEqual(await game.evaluate(()=>log.splice(0)),['keydown:Space: :32','keyup:Space: :32']);
  await game.locator('#b').click({modifiers:['Shift']});assert.ok((await game.evaluate(()=>log.splice(0))).includes('click'));
  await page.locator('#back').click({modifiers:['Shift']});await page.locator('#menu').waitFor();
 });
 await check('one switch chooses inside a game whichever key it sends, and two switches keep pause',async()=>{
  const page=await open({autoScan:true,scanInterval:5000}),game=await play(page);
  const codes=async key=>{await page.waitForTimeout(100);await page.keyboard.press(key);return (await game.evaluate(()=>log.splice(0))).filter(l=>l.startsWith('key')).map(l=>l.split(':').slice(0,2).join(':'))};
  const chosen=['keydown:Enter','keyup:Enter'],paused=['keydown:Space','keyup:Space'];
  await game.evaluate(()=>{document.activeElement.blur();log.length=0});
  assert.deepEqual(await codes('Space'),chosen);assert.deepEqual(await codes('Space'),chosen,'Every press chooses');
  assert.deepEqual(await codes('Enter'),chosen);
  assert.deepEqual(await codes('Space'),chosen,'A helper cannot change the mapping');
  await game.locator('#name').focus();await page.keyboard.type('a b');assert.equal(await game.locator('#name').inputValue(),'a b');
  // The game can turn automatic scanning off; Next must then move, never choose.
  await page.evaluate(()=>NarbeScanManager.updateSettings({autoScan:false}));
  await game.evaluate(()=>{document.activeElement.blur();log.length=0});
  assert.deepEqual(await codes('Space'),paused);
  await page.evaluate(()=>NarbeScanManager.updateSettings({autoScan:true}));
  await game.evaluate(()=>{leave=true});await page.waitForTimeout(100);await page.keyboard.press('Space');
  await page.locator('#menu').waitFor();
 });
 await check('Select + Pause never converts a pause to Select in a game',async()=>{
  const page=await open({autoScan:true,autoInput:'dual',nextKey:'KeyA',selectKey:'F8'}),game=await play(page);
  await game.evaluate(()=>{document.activeElement.blur();log.length=0});
  for(let i=0;i<10;i++)await page.keyboard.press('a');
  assert.deepEqual(await game.evaluate(()=>log.splice(0)),Array(10).fill(['keydown:Space: :32','keyup:Space: :32']).flat());
  await page.keyboard.press('F8');
  assert.deepEqual(await game.evaluate(()=>log.splice(0)),['keydown:Enter:Enter:13','keyup:Enter:Enter:13']);
 });
 await check('one chosen key or click chooses inside a game as either button',async()=>{
  for(const nextKey of ['KeyA','MouseLeft']){
   const page=await open({autoScan:true,scanInterval:5000,nextKey,selectKey:'F8'}),game=await play(page);
   await game.evaluate(()=>{document.activeElement.blur();log.length=0});
   if(nextKey==='KeyA')await page.keyboard.press('a');else await mouse(page);
   assert.deepEqual(await game.evaluate(()=>log.splice(0)),['keydown:Enter:Enter:13','keyup:Enter:Enter:13'],nextKey);
  }
 });
 await check('standard keys reach games untouched',async()=>{
  const page=await open(),game=await play(page);
  await game.evaluate(()=>{window.trusted=[];addEventListener('keydown',e=>trusted.push(e.isTrusted))});
  await game.locator('#b').focus();await page.keyboard.press('Enter');assert.deepEqual(await game.evaluate(()=>trusted),[true]);
 });
 const mode=page=>page.evaluate(()=>{const p=JSON.parse(localStorage.getItem('switch-hub-v1'));return p.autoScan?p.autoInput:'manual'});
 const shown=(page,id)=>page.waitForFunction(id=>!document.querySelector(id).hidden,id);
 // Chosen by switch through automatic scanning: only that route needs the check.
 const scanChoose=async(page,panel,name)=>{
  for(let i=0;i<60;i++){if(await page.locator(panel+' button.scanned').filter({hasText:name}).count()){await page.keyboard.press('Enter');return}await page.clock.runFor(250)}
  throw Error('Scan never reached '+name);
 };
 const askFor=async(page,name)=>{await click(page,'#menu','Accessibility settings');await scanChoose(page,'#settings',name);await shown(page,'#mode-check')};
 await check('one switch cannot be locked out by a scanning mode',async()=>{
  for(const [name,key] of [['Auto Scan','Space'],['Auto Scan','Enter'],['Auto input','Space']]){
   const page=await open({autoScan:true,autoInput:'single',scanInterval:1000},{clock:true});await askFor(page,name);
   for(let i=0;i<12;i++){await page.clock.runFor(1500);await page.keyboard.press(key)}
   assert.equal(await page.locator('#mode-check').isVisible(),true,name+' '+key+' cannot keep a mode it cannot use');
   assert.equal(await mode(page),'single','A mode on trial is not saved');
   await page.clock.fastForward(20000);await shown(page,'#settings');assert.equal(await mode(page),'single');
   await page.waitForFunction(()=>/One switch mode/.test(document.querySelector('#switch-mode').textContent));
  }
 });
 await check('two switches keep a new scanning mode',async()=>{
  const page=await open({autoScan:true,autoInput:'single',scanInterval:1000},{clock:true});await askFor(page,'Auto Scan');
  await page.clock.runFor(500);await page.keyboard.press('Space');await page.clock.runFor(500);
  assert.match(await page.locator('#mode-check .scanned').innerText(),/Keep this mode/);
  await page.keyboard.press('Enter');await shown(page,'#settings');assert.equal(await mode(page),'manual');
  await page.clock.fastForward(60000);assert.equal(await mode(page),'manual');
  const dual=await open({autoScan:true,autoInput:'single',scanInterval:1000},{clock:true});await askFor(dual,'Auto input');
  await dual.clock.runFor(1200);assert.match(await dual.locator('#mode-check .scanned').innerText(),/Keep this mode/);
  await dual.keyboard.press('Enter');await shown(dual,'#settings');assert.equal(await mode(dual),'dual');
 });
 await check('leaving the check or using a pointer never strands the player',async()=>{
  const page=await open({autoScan:true,autoInput:'single'},{clock:true});await askFor(page,'Auto input');
  await page.reload();assert.equal(await mode(page),'single');
  await click(page,'#menu','Accessibility settings');const input=page.locator('#settings button').filter({hasText:'Auto input'});
  await input.focus();await page.keyboard.press('Enter');assert.equal(await mode(page),'dual','Native keyboard choices apply at once');
  await click(page,'#settings','Back to games');
  await click(page,'#menu','Accessibility settings');await page.locator('#settings button').filter({hasText:'Auto Scan'}).click();
  assert.equal(await page.locator('#mode-check').isVisible(),false);assert.equal(await mode(page),'manual');
 });
 // Player 1 plays with one switch; player 2 is already saved with other settings.
 const withPlayers=(first,second)=>open({autoScan:true,autoInput:'single',scanInterval:1000,...first},{clock:true}).then(async page=>{
  await page.evaluate(second=>{const p=JSON.parse(localStorage.getItem('switch-hub-v1'));localStorage.setItem('switch-hub-profiles-v1',JSON.stringify({selected:0,slots:[p,{...p,nextKey:'Space',selectKey:'Enter',...second},null,null]}))},second);
  await page.reload();await page.waitForFunction(()=>document.querySelectorAll('#menu .comic-game').length===5);return page;
 });
 const player=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-profiles-v1')).selected+1);
 const choosePlayer=async(page,name,key='Enter')=>{
  await click(page,'#menu','Select profile');
  for(let i=0;i<60;i++){if(await page.locator('#profiles button.scanned').filter({hasText:name}).count()){await page.keyboard.press(key);return}await page.clock.runFor(250)}
  throw Error('Scan never reached '+name);
 };
 await check('choosing another player cannot lock out one switch',async()=>{
  for(const [first,second,key] of [[{},{autoScan:false},'Space'],[{},{autoScan:false},'Enter'],[{},{autoInput:'dual',spaceBrake:true},'Space'],[{nextKey:'KeyA',selectKey:'Enter'},{},'a']]){
   const page=await withPlayers(first,second);await choosePlayer(page,'Player 2',key);await shown(page,'#mode-check');
   for(let i=0;i<10;i++){await page.clock.runFor(1500);await page.keyboard.press(key)}
   assert.equal(await player(page),1,'A player on trial is not saved');
   await page.clock.fastForward(30000);await shown(page,'#profiles');assert.equal(await player(page),1);assert.equal(await mode(page),'single');
   const slot=await page.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-profiles-v1')).slots[1]);
   assert.equal(slot.autoScan,second.autoScan??true,'The other player keeps their own settings');
  }
 });
 await check('two switches keep another player, and an ordinary change is not questioned',async()=>{
  const page=await withPlayers({},{autoScan:false});await choosePlayer(page,'Player 2');await shown(page,'#mode-check');
  await page.clock.runFor(500);await page.keyboard.press('Space');await page.clock.runFor(500);
  assert.match(await page.locator('#mode-check .scanned').innerText(),/Keep Player 2/);
  await page.keyboard.press('Enter');await shown(page,'#profiles');assert.equal(await player(page),2);assert.equal(await mode(page),'manual');
  await page.clock.fastForward(60000);assert.equal(await player(page),2);
  const same=await withPlayers({},{scanInterval:3000});await choosePlayer(same,'Player 2');await same.waitForTimeout(100);
  assert.equal(await same.locator('#mode-check').isVisible(),false);assert.equal(await player(same),2);
 });
 const gameTurnsScanOff=game=>game.evaluate(()=>{document.activeElement.blur();const off=()=>{removeEventListener('keydown',off);parent.postMessage({type:'narbe-scan-settings-changed',settings:{autoScan:false}},location.origin)};addEventListener('keydown',off)});
 await check('one switch recovers when a game turns automatic scanning off',async()=>{
  for(const key of ['Space','Enter']){
   const page=await open({autoScan:true,autoInput:'single'},{clock:true});const game=await play(page);await gameTurnsScanOff(game);
   await page.keyboard.press(key);await page.waitForTimeout(100);assert.equal(await mode(page),'manual');
   for(let i=0;i<5;i++){await page.clock.runFor(1000);await page.keyboard.press(key)}
   assert.equal(await mode(page),'manual','Not before the player has had time');
   await page.clock.fastForward(31000);assert.equal(await mode(page),'single',key);
  }
 });
 await check('two switches keep a mode chosen inside a game, and an untried one is asked about on leaving',async()=>{
  const page=await open({autoScan:true,autoInput:'single'},{clock:true});const game=await play(page);await gameTurnsScanOff(game);
  await page.keyboard.press('Enter');await page.waitForTimeout(100);
  for(let i=0;i<6;i++){await page.clock.runFor(500);await page.keyboard.press('Space')}
  await page.clock.fastForward(60000);assert.equal(await mode(page),'manual');
  const other=await open({autoScan:true,autoInput:'single'},{clock:true});const second=await play(other);await gameTurnsScanOff(second);
  await other.keyboard.press('Space');await other.waitForTimeout(100);assert.equal(await mode(other),'manual');
  await other.locator('#back').click();await shown(other,'#mode-check');assert.equal(await mode(other),'single');
  await other.clock.fastForward(60000);await shown(other,'#menu');assert.equal(await mode(other),'single');
 });
}finally{await browser.close();server.close()}
process.exitCode=failures?1:0;
