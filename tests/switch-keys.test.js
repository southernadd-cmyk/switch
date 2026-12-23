import test from 'node:test';
import assert from 'node:assert/strict';
import {preferences,switchCommand,switchKeyId,switchKeyLabel,usableSwitchKey,assignSwitchKey,customSwitchKeys,profileState} from '../core.js';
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
