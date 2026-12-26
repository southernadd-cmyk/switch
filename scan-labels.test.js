import test from 'node:test';
import assert from 'node:assert/strict';
import {spokenScanLabel,gameScanLabel} from './core.js';
test('scan settings read units and page numbers naturally',()=>{
 for(const [input,expected] of [['Auto Scan: On','Automatic scanning: On'],['Scan: 1 seconds','Scan interval: 1 second'],['Scan: 3 seconds','Scan interval: 3 seconds'],['Input filter: 50 ms','Input filter: 50 milliseconds'],['Speech speed: 0.75×','Speech speed: 0.75 times'],['Speech volume: 75%','Speech volume: 75 percent'],['More games (2/3)','More games. Page 2 of 3'],['Back to first page (4/4)','Back to first page. Page 4 of 4']])assert.equal(spokenScanLabel(input),expected);
});
test('meaningful states, names and destructive action labels remain intact',()=>{
 for(const [input,expected] of [['Player 2 — active','Player 2. active'],['Player 3 — new','Player 3. new'],['Explorer — Not yet earned','Explorer. Not yet earned'],['Confirm clear Player 4','Confirm clear Player 4'],['Voice: Microsoft Sonia Online (Natural)','Voice: Microsoft Sonia Online (Natural)']])assert.equal(spokenScanLabel(input),expected);
});
test('game speech uses short familiar name only for Merlin and The Office and retains action and availability',()=>{
 assert.equal(gameScanLabel({id:'merlin',title:'MERLIN - The Battle of Camlann'},{action:'Play'}),'Play Merlin');
 assert.equal(gameScanLabel({id:'office',title:'THE OFFICE - Wrestling Management'},{unavailable:true}),'The Office unavailable');
 assert.equal(gameScanLabel({id:'new',title:'A very long new game name'},{action:'Play again'}),'Play again A very long new game name');
});
