import test from 'node:test';
import assert from 'node:assert/strict';
import {preferences,switchCommand,switchKeyId,switchKeyLabel,usableSwitchKey,assignSwitchKey,customSwitchKeys,profileState,createMouseSwitch,autoPause,needsModeCheck,needsProfileCheck} from '../core.js';
import {scanState,messages} from '../protocol.js';
const key=(code,k=code)=>({code,key:k});
test('standard keys are the default and need no translation',()=>{
 const p=preferences(null);
 assert.equal(customSwitchKeys(p),false);
 assert.equal(switchCommand(key('Space',' '),p),'Space');assert.equal(switchCommand(key('NumpadEnter','Enter'),p),'Enter');
 assert.equal(switchCommand(key('KeyA','a'),p),null);
});
test('chosen keys act as Space and Enter, which stay available as a fallback',()=>{
 const p=preferences({nextKey:'KeyA',selectKey:'F8'});
 assert.equal(switchCommand(key('KeyA','A'),p),'Space');assert.equal(switchCommand(key('F8'),p),'Enter');
 assert.equal(switchCommand(key('Space',' '),p),'Space');assert.equal(switchCommand(key('Enter'),p),'Enter');
});
test('a key used by the other button swaps the two',()=>{
 const p=preferences(assignSwitchKey(preferences(null),'selectKey','Space'));
 assert.equal(switchCommand(key('Space',' '),p),'Enter');assert.equal(switchCommand(key('Enter'),p),'Space');
});
test('reserved, malformed and duplicate keys fall back to the standard pair',()=>{
 for(const id of ['Escape','Tab','ShiftLeft','ControlRight','MetaLeft','CapsLock','F5','Unidentified','',null,5,'<b>'])assert.equal(usableSwitchKey(id),false,String(id));
 for(const raw of [{nextKey:'KeyA',selectKey:'KeyA'},{nextKey:'Tab',selectKey:'KeyB'},{nextKey:'KeyA'}])assert.equal(customSwitchKeys(preferences({...raw,scanInterval:3000})),false);
 assert.equal(switchKeyId({code:'',key:' '}),'Space');
});
test('key names are readable',()=>{
 assert.deepEqual(['Space','Enter','KeyA','Digit1','ArrowLeft','Numpad4','F8','BracketLeft'].map(switchKeyLabel),['Space','Enter','A','1','Left arrow','Numpad 4','F8','Bracket Left']);
});
test('keys belong to the player and are not sent to games',()=>{
 const p=preferences({nextKey:'KeyA',selectKey:'KeyB'});
 assert.equal(profileState(null,p).slots[0].nextKey,'KeyA');
 assert.ok(!('nextKey' in scanState(p)));assert.ok(!JSON.stringify(messages(p)).includes('KeyA'));
});

test('automatic input roles are explicit, validated and local to a player',()=>{
 for(const autoInput of [null,'auto',false,2,undefined,'single'])assert.equal(autoPause(preferences({autoInput,spaceBrake:true})),false);
 const dual=preferences({autoInput:'dual'});
 assert.equal(autoPause(dual),true);
 assert.equal(autoPause({...dual,autoScan:false}),false);
 assert.equal(autoPause(profileState(null,dual).slots[0]),true);
 assert.ok(!('autoInput' in scanState(dual)),'A game cannot change the physical input mode');
});

test('only a mode that asks more of the switches needs checking first',()=>{
 const one=preferences({}),dual=preferences({autoInput:'dual'}),manual=preferences({autoScan:false});
 for(const [from,to] of [[one,dual],[one,manual],[dual,manual]]){assert.equal(needsModeCheck(from,to),true);assert.equal(needsModeCheck(to,from),false)}
 for(const p of [one,dual,manual])assert.equal(needsModeCheck(p,{...p,scanInterval:5000}),false);
 assert.equal(needsModeCheck(manual,preferences({autoScan:false,autoInput:'dual'})),false);
});

test('a claimed mouse press is hidden to its end, once, and Shift, touch and keyboard clicks are not',()=>{
 let claim=true;const presses=[],handler=createMouseSwitch({claims:()=>claim,press:(id,type)=>{presses.push(id+':'+type);claim=false}});
 const send=(type,extra={})=>{let blocked=false;handler({type,button:0,detail:1,isTrusted:true,pointerType:'mouse',preventDefault(){},stopImmediatePropagation(){blocked=true},...extra});return blocked};
 const all=['pointerdown','mousedown','pointerup','mouseup','click'];
 assert.deepEqual(all.map(t=>send(t)),[true,true,true,true,true],'Still hidden after the press changed the keys');
 assert.deepEqual(presses,['MouseLeft:keydown','MouseLeft:keyup']);
 claim=true;
 assert.ok(!all.some(t=>send(t,{shiftKey:true})));
 assert.equal(send('click',{detail:0}),false);assert.equal(send('mousedown',{button:3}),false);
 assert.ok(!all.some(t=>send(t,{pointerType:'touch'})));
 assert.equal(presses.length,2);
 assert.deepEqual(['MouseLeft','MouseRight'].map(switchKeyLabel),['Left click','Right click']);
});

test('normal switch hints name switch roles, not physical keyboard keys',async()=>{
 const {switchModeHelp}=await import('../core.js');
 assert.equal(switchModeHelp(true),'Auto scan · Press your switch to choose');
 assert.equal(switchModeHelp(false),'Next switch: move · Select switch: choose');
 assert.match(switchModeHelp(true,false,true),/your switch to resume/);
 assert.match(switchModeHelp(true,true),/your switch to resume/);
 assert.doesNotMatch(switchModeHelp(true,true),/Pause switch/,'One switch is named, not a second one');
 for(const state of [[true],[false],[true,true],[true,false,true]])assert.doesNotMatch(switchModeHelp(...state),/\b(?:Space|Enter|Tab|Escape)\b/);
});
test('changing player is checked when the switches in use might stop working',()=>{
 const one=preferences({autoScan:true,autoInput:'single'}),two=preferences({autoScan:false}),dual=preferences({autoScan:true,autoInput:'dual'});
 assert.equal(needsProfileCheck(one,two),true);assert.equal(needsProfileCheck(one,dual),true);
 assert.equal(needsProfileCheck(two,one),false);assert.equal(needsProfileCheck(one,{...one,scanInterval:4000}),false);
 const own={...one,nextKey:'KeyA'};
 assert.equal(needsProfileCheck(own,one),true,'KeyA does nothing for the other player');
 assert.equal(needsProfileCheck(one,own),false,'Space and Enter still work for the other player');
});
