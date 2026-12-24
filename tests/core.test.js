import test from 'node:test';import assert from 'node:assert/strict';import {games,nextStop,preferences,trusted,acceptSwitch,profileState,selectProfile,gameInformation} from '../core.js';
test('five unique games with separate absolute paths',()=>{assert.equal(games.length,5);assert.equal(new Set(games.map(g=>g.id)).size,5);assert.ok(games.every(g=>g.path.startsWith('/')&&g.path.endsWith('/')))});
test('blank stop between cycles',()=>{assert.deepEqual([-1,0,1,2].map(i=>nextStop(i,3)),[0,1,2,-1])});
test('invalid preferences fall back safely',()=>{assert.equal(preferences({scanInterval:0,autoScan:'yes'}).scanInterval,2000);assert.equal(preferences({autoScan:'yes'}).autoScan,true)});
test('message checks source and origin',()=>{const f={};assert.equal(trusted({source:f,origin:'https://example.com'},f,'https://example.com'),true);assert.equal(trusted({source:{},origin:'https://example.com'},f,'https://example.com'),false);assert.equal(trusted({source:f,origin:'https://other.com'},f,'https://example.com'),false)});
test('switch input filters repeated and rapid presses without rejecting first press',()=>{assert.equal(acceptSwitch(undefined,0,100),true);assert.equal(acceptSwitch(0,99,100),false);assert.equal(acceptSwitch(0,100,100),true);assert.equal(acceptSwitch(0,500,100,true),false)});

test('profiles migrate existing preferences, copy new slots and keep settings independent',()=>{let state=profileState(null,{scanInterval:3000,ttsEnabled:false});assert.equal(state.slots[0].scanInterval,3000);state=selectProfile(state,1,state.slots[0]);assert.equal(state.selected,1);assert.equal(state.slots[1].ttsEnabled,false);state=selectProfile(state,0,{scanInterval:5000,ttsEnabled:true});assert.equal(state.slots[0].scanInterval,3000);assert.equal(state.slots[1].scanInterval,5000);assert.equal(state.slots[1].ttsEnabled,true);assert.equal(selectProfile(state,8,state.slots[0]),state)});
test('corrupt profile storage falls back safely',()=>{const state=profileState({selected:9,slots:[null,42]},{scanInterval:1000});assert.equal(state.selected,0);assert.equal(state.slots[0].scanInterval,1000);assert.equal(state.slots[1],null)});

test('all games have distinct information and shared control guidance',()=>{const info=games.map(gameInformation);assert.equal(new Set(info.map(i=>i.overview)).size,5);assert.ok(info.every(i=>i.challenge&&i.session&&i.controls.includes('One-switch')&&!Object.hasOwn(i,'difficulty')))});

import {recentState,recordLaunch} from '../core.js';
test('recent games are unique, most recent first and isolated by player',()=>{let h=recordLaunch(null,0,'office');h=recordLaunch(h,1,'pipes');h=recordLaunch(h,0,'taxi');h=recordLaunch(h,0,'office');assert.deepEqual(h,[['office','taxi'],['pipes'],[],[]]);assert.deepEqual(recordLaunch(h,0,'bad'),h);assert.deepEqual(recentState([['bad','office','office'],null]),[['office'],[],[],[]])});

test('advanced visual preferences are validated and preserved by profiles',()=>{const p=preferences({highContrast:true,largeText:true,reducedMotion:true,highlight:'cyan'});assert.equal(p.highContrast,true);assert.equal(p.largeText,true);assert.equal(p.reducedMotion,true);assert.equal(p.highlight,'cyan');assert.equal(preferences({highlight:'invalid'}).highlight,'yellow');assert.equal(profileState(null,p).slots[0].highlight,'cyan')});

import {achievementState,achievementEvent,earnedMilestones} from '../core.js';
test('personal milestones derive from unique launches and completed practice per player',()=>{let a=achievementState(null,[['office'],[],[],[]]);assert.deepEqual(earnedMilestones(a[0]).map(m=>m.id),['first-game']);for(const id of ['taxi','pipes','merlin','deadsignal','office'])a=achievementEvent(a,0,'launch',id);a=achievementEvent(a,1,'practice');a=achievementEvent(a,1,'tutorial-two');assert.deepEqual(earnedMilestones(a[0]).map(m=>m.id),['first-game','three-games','five-games']);assert.deepEqual(earnedMilestones(a[1]).map(m=>m.id),['practice','tutorial-two']);a=achievementEvent(a,1,'visibility');assert.equal(a[1].visible,false);assert.equal(a[0].visible,true);assert.equal(achievementState(a)[1].two,true)});

test('fixed exploration milestones survive catalogue growth and removed games',()=>{const a=achievementState([{played:Array.from({length:10},(_,i)=>'game-'+i)}]);assert.deepEqual(earnedMilestones(a[0]).map(m=>m.id),['first-game','three-games','five-games','ten-games']);assert.equal(achievementState(a)[0].played.length,10)});

import {gameAwardsState,unlockGameAward} from '../core.js';
test('game unlocks are deduplicated, namespaced and isolated per player',()=>{
 const g={id:'taxi',achievements:[{id:'first-fare'}]};
 let s=unlockGameAward(null,0,g,'first-fare');
 s=unlockGameAward(s,0,g,'first-fare');s=unlockGameAward(s,1,g,'unknown');
 s=unlockGameAward(s,1,{...g,id:'future-game'},'first-fare');
 assert.deepEqual(s,[['taxi:first-fare'],['future-game:first-fare'],[],[]]);
 assert.deepEqual(gameAwardsState(s),s);
});

import {progressState,recordGameProgress} from '../core.js';
test('match events counted once per profile and game',()=>{const g={id:'office',achievements:[{id:'ring-general',progress:{event:'match-complete',target:10}}]};let s=recordGameProgress(null,0,g,'match-complete','match1');s=recordGameProgress(s,0,g,'match-complete','match1');s=recordGameProgress(s,1,g,'match-complete','match2');s=recordGameProgress(s,0,g,'unknown','match3');assert.deepEqual(s,[{'office:match-complete':['match1']},{'office:match-complete':['match2']},{},{}]);assert.deepEqual(progressState(s),s)});

test('discovered games retain launch milestones and recent history across reload',()=>{const entries=[...games,{id:'new-game'}];const h=recordLaunch(null,0,'new-game',entries);assert.deepEqual(recentState(h,null)[0],['new-game']);assert.deepEqual(achievementEvent(null,0,'launch','new-game',entries)[0].played,['new-game']);assert.deepEqual(recordLaunch(h,0,'unknown',entries),h)});

import {supportGuides,supportSummary} from '../core.js';
test('support summaries preserve player visibility and do not mix slots',()=>{
 const profiles={slots:[defaultsForTest(),defaultsForTest(),null,null]};
 const a=achievementState([{played:['office'],visible:false},{played:['taxi']}]);
 const h=[['office'],['taxi'],[],[]],awards=[['office:first-bell'],['taxi:first-fare'],[],[]];
 const first=supportSummary(0,profiles,h,a,awards,games),second=supportSummary(1,profiles,h,a,awards,games);
 assert.equal(first.gameAwards,null);assert.equal(first.milestones,null);assert.deepEqual(first.recent,['THE OFFICE - Wrestling Management']);
 assert.equal(second.gameAwards,1);assert.deepEqual(second.recent,['Switch Cab']);assert.equal(supportSummary(2,profiles,h,a,awards,games),null);
 assert.equal(supportGuides.length,4);assert.ok(supportGuides.every(g=>g.pages.length===3));
});
function defaultsForTest(){return preferences({})}

test('new installations default to auto scan while explicit manual preferences persist',()=>{assert.equal(preferences(null).autoScan,true);assert.equal(preferences({autoScan:false}).autoScan,false);assert.equal(profileState(null,{autoScan:false}).slots[0].autoScan,false)});

import {clearPlayerProfile} from '../core.js';
test('clearing an inactive profile removes all five records without changing other players',()=>{
 const profiles={selected:0,slots:[preferences({autoScan:false}),preferences({scanInterval:4000}),null,null]};
 const state={profiles,history:[['office'],['taxi'],[],[]],achievements:achievementState([{played:['office']},{played:['taxi'],practice:true,visible:false}]),gameAwards:[['office:first-bell'],['taxi:first-fare'],[],[]],gameProgress:[{'office:match-complete':['m1']},{'taxi:fare-delivered':['f1']},{},{}]};
 const before=structuredClone(state),next=clearPlayerProfile(state,1);
 assert.deepEqual(state,before);assert.equal(next.profiles.selected,0);assert.equal(next.profiles.slots[1],null);
 assert.deepEqual(next.history[1],[]);assert.deepEqual(next.achievements[1],achievementState(null)[1]);assert.deepEqual(next.gameAwards[1],[]);assert.deepEqual(next.gameProgress[1],{});
 for(const key of ['history','achievements','gameAwards','gameProgress'])assert.deepEqual(next[key][0],state[key][0]);
 assert.deepEqual(next.profiles.slots[0],profiles.slots[0]);
 assert.equal(clearPlayerProfile(state,4),null);assert.equal(clearPlayerProfile(state,2),null);
});
test('clearing the active slot resets it to defaults and retains selection',()=>{
 const state={profiles:{selected:1,slots:[preferences({scanInterval:3000}),preferences({autoScan:false,ttsEnabled:false}),null,null]},history:[['office'],['taxi'],[],[]],achievements:achievementState(null,[['office'],['taxi']]),gameAwards:[[],['taxi:first-fare'],[],[]],gameProgress:[{},{'taxi:fare-delivered':['f1']},{},{}]};
 const next=clearPlayerProfile(state,1);
 assert.equal(next.profiles.selected,1);assert.deepEqual(next.profiles.slots[1],preferences(null));assert.deepEqual(next.profiles.slots[0],state.profiles.slots[0]);
 assert.deepEqual(earnedMilestones(next.achievements[1]),[]);assert.deepEqual(next.history[1],[]);assert.deepEqual(next.gameAwards[1],[]);assert.deepEqual(next.gameProgress[1],{});
});

import {saveIdentities,profileLaunchUrl,profileSavePrefix,profileSaveKeys} from '../core.js';
test('save identities persist, isolate players and rotate on cleared slots',()=>{
 let n=0;const make=()=>String(++n).padStart(32,'0');
 const profiles={selected:0,slots:[preferences(null),preferences(null),null,null]};
 const ids=saveIdentities(null,profiles,make);assert.notEqual(ids[0],ids[1]);assert.deepEqual(saveIdentities(ids,profiles,make),ids);
 const next=saveIdentities([null,ids[1],null,null],profiles,make);assert.notEqual(next[0],ids[0]);assert.equal(next[1],ids[1]);
 const game={path:'/pipes/',profileSaves:1};assert.equal(new URL(profileLaunchUrl(game,'https://example.com',ids[0])).searchParams.get('hubProfile'),ids[0]);
 assert.equal(profileLaunchUrl({path:'/pipes/'},'https://example.com',ids[0]),'https://example.com/pipes/');
 const keys=[profileSavePrefix(ids[0])+'pipes:run',profileSavePrefix(ids[1])+'pipes:run','tideworksArcade','narbe-scan-settings'];
 assert.deepEqual(profileSaveKeys({length:keys.length,key:i=>keys[i]},ids[0]),[keys[0]]);
 assert.throws(()=>profileSavePrefix('invalid'));
});

test('session keyboard launch mode requires manifest support and preserves profile identity',()=>{const id='a'.repeat(32),origin='https://example.com',game={path:'/pipes/',profileSaves:1,keyboardNavigation:1};const native=new URL(profileLaunchUrl(game,origin,id,true));assert.equal(native.searchParams.get('hubKeyboard'),'1');assert.equal(native.searchParams.get('hubProfile'),id);assert.equal(new URL(profileLaunchUrl(game,origin,id,false)).searchParams.has('hubKeyboard'),false);assert.equal(new URL(profileLaunchUrl({...game,keyboardNavigation:undefined},origin,id,true)).searchParams.has('hubKeyboard'),false);assert.equal(new URL(profileLaunchUrl({path:'/pipes/',keyboardNavigation:1},origin,id,true)).searchParams.get('hubKeyboard'),'1');});
