import {trusted,preferences,validAchievementId} from './core.js';
export const SCAN='narbe-scan-settings',VOICE='narbe-voice-settings',DISPLAY='switch-hub-display-settings';
export function scanState(p){return {autoScan:p.autoScan,scanInterval:p.scanInterval,scanSpeedIndex:[1000,2000,3000,4000,5000].indexOf(p.scanInterval),inputSensitivity:p.inputSensitivity,inputSensitivityIndex:[50,100,200,300].indexOf(p.inputSensitivity),spaceBrake:p.spaceBrake&&p.autoInput==='dual',waitForSpeech:p.waitForSpeech,parking:p.parking,loopsBeforeParking:p.loopsBeforeParking}}
export function voiceState(p){return {ttsEnabled:p.ttsEnabled,voiceIndex:p.voiceIndex,voiceName:p.voiceName,rate:p.rate,pitch:p.pitch,volume:p.volume}}
export function displayState(p){return {highContrast:p.highContrast,largeText:p.largeText,reducedMotion:p.reducedMotion,highlight:p.highlight}}
export function messages(p){return [{type:SCAN+'-changed',settings:scanState(p)},{type:VOICE+'-changed',settings:voiceState(p)},{type:DISPLAY+'-changed',settings:displayState(p)}]}
// A keyboard session can ask a switch game to wait for the player, but
// must never leave the next one-switch player in manual mode.
const manualKeys={autoScan:false,parking:'off',spaceBrake:false};
export function launchPreferences(p,assisted){
 return assisted?{...p,...manualKeys}:p;
}
export function handleMessage(event,frame,origin,p,activeGame,assisted=false){
 if(!frame||!trusted(event,frame,origin)||!event.data||typeof event.data!=='object'||Array.isArray(event.data))return null;
 const {type,action,settings}=event.data;
 if(type==='hub-achievement-progress'){
  const {eventId,occurrenceId}=event.data;
  if(!validAchievementId(eventId)||typeof occurrenceId!=='string'||!occurrenceId.length||occurrenceId.length>120||!activeGame?.achievements?.some(a=>a.progress?.event===eventId))return null;
  return {progress:{eventId,occurrenceId}};
 }
 if(type==='hub-achievement-unlocked'){
  const id=event.data.achievementId;
  if(!validAchievementId(id)||!activeGame?.achievements?.some(a=>a.id===id&&!a.progress))return null;
  return {achievementId:id};
 }
 if(type==='hub-achievements-request'){
  return activeGame?{achievementRequest:true}:null;
 }
 if(action==='closeApp'||action==='focusBackButton')return {exit:true};
 if(type===SCAN+'-request')return {reply:messages(launchPreferences(p,assisted))[0]};
 if(type===VOICE+'-request')return {reply:messages(p)[1]};
 if(type===DISPLAY+'-request')return {reply:messages(p)[2]};
 if(!settings||typeof settings!=='object'||Array.isArray(settings))return null;
 const keys=type===SCAN+'-changed'?Object.keys(scanState(p)):type===VOICE+'-changed'?Object.keys(voiceState(p)):null;
 if(!keys)return null;
 const patch={};for(const key of keys)if(Object.hasOwn(settings,key))patch[key]=settings[key];
 if(type===SCAN+'-changed'){if(!Object.hasOwn(patch,'scanInterval')&&[0,1,2,3,4].includes(patch.scanSpeedIndex))patch.scanInterval=[1000,2000,3000,4000,5000][patch.scanSpeedIndex];if(!Object.hasOwn(patch,'inputSensitivity')&&[0,1,2,3].includes(patch.inputSensitivityIndex))patch.inputSensitivity=[50,100,200,300][patch.inputSensitivityIndex]}
 // Reject malformed values individually rather than letting normalization reset
 // the player's existing access preferences to defaults.
 if(assisted&&type===SCAN+'-changed'){
  for(const key of Object.keys(manualKeys))delete patch[key];
 }
 const valid={};
 for(const key of Object.keys(scanState(p)).concat(Object.keys(voiceState(p)))){
  if(!Object.hasOwn(patch,key)||!Object.hasOwn(p,key))continue;
  const value=patch[key];
  // Normalize with the enhanced-speech constraint disabled for validation only.
  // The final merge below still enforces speech-safe scanning.
  const normalized=preferences({...p,enhancedSpeech:false,[key]:value});
  if(Object.is(normalized[key],value)&&(
   typeof value===typeof p[key]||key==='voiceName'&&(value===null||typeof value==='string')
  ))valid[key]=value;
 }
 if(!Object.keys(valid).length)return null;
 const next=preferences({...p,...valid});
 if(Object.keys(next).every(key=>Object.is(next[key],p[key])))return null;
 return {prefs:next};
}
