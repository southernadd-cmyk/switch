import {games,defaults,nextStop,switchModeHelp,preferences,trusted,acceptSwitch,profileState,selectProfile,gameDescriptionFields,gameDescriptionSpeech,gameCatalogueSummary,gameGenres,recentState,recordLaunch,milestones,achievementState,achievementEvent,earnedMilestones,gameAwardsState,unlockGameAward,progressState,recordGameProgress,supportSummary,clearPlayerProfile,saveIdentities,profileLaunchUrl,profileSaveKeys,deleteProfileDatabases,createSpeechController,createHybridSpeech,createGameSpeechBridge,speechNotice,spokenScanLabel,gameScanLabel,createNarrator,nextVoicePreference,voiceSelectionLabel,enhancedVoiceNames,switchCommand,switchKeyId,switchKeyLabel,usableSwitchKey,customSwitchKeys,assignSwitchKey,forwardSwitchKey,autoPause,needsModeCheck,needsProfileCheck,sendSwitchCommand,createMouseSwitch,mouseSwitchEvents} from './core.js';
import {launchPreferences,handleMessage,messages,scanState,voiceState} from './protocol.js';
import {loadCatalogue,extendRegistry,catalogueSize,cataloguePage,coverSources,catalogueGenres,filterCatalogue,byTitle,previewGames,hiddenGames,publishedGames,publicEntries,snapshotCatalogue,portraitCatalogueLayout} from './catalogue.js';
import {createOfflineManager,offlineSupported,offlinePaths,offlineSize} from './offline-games.js';
const home=document.querySelector('#home'),menu=document.querySelector('#menu'),settings=document.querySelector('#settings'),player=document.querySelector('#player'),back=document.querySelector('#back'),status=document.querySelector('#status'),hint=document.querySelector('#hint'),homeShortcut=document.querySelector('#home-shortcut');
let frame=document.querySelector('#game');
const welcome=document.querySelector('#welcome'),welcomeActions=document.querySelector('#welcome-actions'),welcomeFooter=document.querySelector('#welcome-footer');
const welcomeKey='switch-hub-welcome-dismissed-v1';
let supportFromWelcome=false;
let welcomeDismissed=false;try{welcomeDismissed=JSON.parse(localStorage.getItem(welcomeKey))===true}catch{}
const hintHome=hint.parentElement;
// Every save goes through here so a full or blocked browser store is visible
// to the player or their supporter until saving works again.
const saveWarning=document.querySelector('#save-warning'),unsaved=new Set();
function store(key,value){
 try{localStorage.setItem(key,JSON.stringify(value));unsaved.delete(key)}catch{unsaved.add(key)}
 saveWarning.hidden=!unsaved.size;
 return !unsaved.has(key);
}
let prefs=defaults;try{prefs=preferences(JSON.parse(localStorage.getItem('switch-hub-v1')))}catch{}
let profiles=profileState(null,prefs);
try{profiles=profileState(JSON.parse(localStorage.getItem('switch-hub-profiles-v1')),prefs)}catch{}
const newSaveId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
let saveIds=saveIdentities(null,profiles,newSaveId);
try{saveIds=saveIdentities(JSON.parse(localStorage.getItem('switch-hub-save-identities-v1')),profiles,newSaveId)}catch{}
let saveIdsStored=false;
const settingsControls=document.querySelector('#settings-controls');
const switchMode=document.querySelector('#switch-mode');
const profilePanel=document.querySelector('#profiles'),profileControls=document.querySelector('#profile-controls'),profileLabel=document.querySelector('#profile-label');
const infoPanel=document.querySelector('#game-info'),infoControls=document.querySelector('#info-controls'),infoContent=document.querySelector('#info-content');
const recentPanel=document.querySelector('#recent'),recentControls=document.querySelector('#recent-controls'),recentNote=document.querySelector('#recent-note');
const supportPanel=document.querySelector('#support'),supportTitle=document.querySelector('#support-title'),supportText=document.querySelector('#support-text'),supportControls=document.querySelector('#support-controls');
const offlinePanel=document.querySelector('#offline-game'),offlineTitle=document.querySelector('#offline-title'),offlineText=document.querySelector('#offline-text'),offlineControls=document.querySelector('#offline-controls'),offlineProgress=document.querySelector('#offline-progress'),downloadAnnouncement=document.querySelector('#download-announcement');
let offlineManager;
try{offlineManager=createOfflineManager({origin:location.origin,storage:window.caches,serviceWorker:navigator.serviceWorker,locks:navigator.locks,estimate:navigator.storage?.estimate?.bind(navigator.storage)})}catch{offlineManager=createOfflineManager({origin:location.origin})}
let downloads=new Map(),offlineContext=null,offlineOperation=null,offlineRelease=null,catalogueOffline=false,downloadRefresh=0,downloadsPage=0,clearing=false;
const offlineMode=()=>!navigator.onLine||catalogueOffline;
function offlineStatus(){return [...downloads.values()].some(r=>r.ready)?'Offline — downloaded games and Hub settings are available. Reconnect to see the full library.':'Offline — hub settings available; games require internet.'}
let catalogueLoading=true;
let history=recentState(null),catalogue=[],catalogueIndex=0,catalogueGenre=null,genrePage=0,returnChoice=null,infoReturn=null;
const genrePanel=document.querySelector("#genres"),genreControls=document.querySelector("#genre-controls");
try{history=recentState(JSON.parse(localStorage.getItem('switch-hub-recent-v1')),null)}catch{}
const advanced=document.querySelector('#advanced'),advancedControls=document.querySelector('#advanced-controls'),advancedTitle=document.querySelector('#advanced-title');
let advancedPage='display',enhancedPreview=null,previewBusy=false,previewEpoch=0;
async function restoreEnhanced(){
 if(!prefs.enhancedSpeech||enhancedPreview?.speechReady()||previewBusy)return;
 try{if(!window.caches||!await caches.has('pico-experiment-v1'))return;enhancedPreview??=await import('./pico/preview.mjs');await enhancedPreview.restorePreview();refreshVoicePicker()}catch{}
}
function cancelEnhanced(){previewEpoch++;enhancedPreview?.cancelPreview();previewBusy=false}
async function downloadEnhanced(){
 if(previewBusy)return;
 stop();const id=++previewEpoch;previewBusy=true;announceStatus('Downloading optional enhanced voices. Please keep this page open.');
 try{
  enhancedPreview??=await import('./pico/preview.mjs');
  await enhancedPreview.preparePreview();
  if(id!==previewEpoch)return;
  previewBusy=false;renderAdvanced();reset();announceStatus('Enhanced voices ready to preview.');
 }catch{if(id===previewEpoch){previewBusy=false;reset();announceStatus('Enhanced voices unavailable. Device speech still works.')}}
}
async function testEnhanced(){
 if(previewBusy)return;
 if(!enhancedPreview?.previewReady()){announceStatus('Download voices first.');return}
 stop();const id=++previewEpoch;previewBusy=true;announceStatus('Playing enhanced voice preview.');
 try{await enhancedPreview.previewVoice(prefs.enhancedVoice);if(id===previewEpoch){previewBusy=false;announceStatus('Voice preview complete.');schedule()}}
 catch{if(id===previewEpoch){previewBusy=false;announceStatus('Preview unavailable. Using device speech.');say('Welcome to the game hub.',schedule)}}
}

const tutorial=document.querySelector('#tutorial'),tutorialControls=document.querySelector('#tutorial-controls'),tutorialTitle=document.querySelector('#tutorial-title'),tutorialText=document.querySelector('#tutorial-text'),tutorialProgress=document.querySelector('#tutorial-progress');
let lesson=0,lessonMode=false,tutorialBackToSetup=false;
const autoMode=()=>panel===tutorial?lessonMode:prefs.autoScan;
// Session-only, deliberate opt-in. A reload restores switch scanning so a
// switch-only player cannot be locked out by another person's preference.
let keyboardNavigation=false;
const keyboardMode=()=>keyboardNavigation&&!active&&panel!==tutorial&&panel!==calibration&&!modeCheck?.explicit;

const achievementPanel=document.querySelector('#achievements'),achievementControls=document.querySelector('#achievement-controls'),achievementSummary=document.querySelector('#achievement-summary');
let achievementPage=0,achievementGame=null,gameListPage=0;
let gameProgress=progressState(null);try{gameProgress=progressState(JSON.parse(localStorage.getItem('switch-hub-game-progress-v1')))}catch{}
let gameAwards=gameAwardsState(null);try{gameAwards=gameAwardsState(JSON.parse(localStorage.getItem('switch-hub-game-awards-v1')))}catch{}
let achievements=achievementState(null,history);
try{achievements=achievementState(JSON.parse(localStorage.getItem('switch-hub-achievements-v1')),history)}catch{}
// The library has a direct link for returning visitors and preview URLs. The
// ordinary public entry point is the personalised Play Station.
const startupQuery=new URLSearchParams(location.search);
let pendingSharedGame=startupQuery.has('game')?startupQuery.get('game'):null;
const startsInLibrary=startupQuery.get('view')==='library'||startupQuery.has('preview')||startupQuery.has('game');
let rootPanel=startsInLibrary?menu:home,settingsFromInfo=false;
let panel=rootPanel,index=-1,timer=null,active=null,braked=false,parkAfterNarration=false,startAtGallery=false;
const calibration=document.querySelector('#calibration'), calibrationControls=document.querySelector('#calibration-controls'), report=document.querySelector('#switch-report');
const keysPanel=document.querySelector('#switch-keys'),keysControls=document.querySelector('#switch-keys-controls'),keysTitle=document.querySelector('#switch-keys-title'),keysText=document.querySelector('#switch-keys-text');
const modePanel=document.querySelector('#mode-check'),modeControls=document.querySelector('#mode-check-controls'),modeTitle=document.querySelector('#mode-check-title'),modeText=document.querySelector('#mode-check-text');
// Set while a new scanning mode is on trial. It is not saved until the player keeps it.
let modeCheck=null;
const switchSetup=document.querySelector('#switch-setup'),setupControls=document.querySelector('#switch-setup-controls'),setupText=document.querySelector('#switch-setup-text'),settingsMode=document.querySelector('#settings-mode-summary');
let setupOrigin=null,calibrationFromSetup=false;
// True only while a switch press is choosing the highlighted button.
let switchChoosing=false;
// Set while the game being played has turned on a mode the player may not be able to use.
let gameWatch=null,gamePress={command:null,at:-Infinity};
// Set while waiting for the player to press the switch they want to use.
let capture=null;
const nextName=()=>switchKeyLabel(prefs.nextKey),selectName=()=>switchKeyLabel(prefs.selectKey);
const scanSeconds=()=>prefs.scanInterval/1000+(prefs.scanInterval===1000?' second':' seconds');
const usesSwitch=(id,p=prefs)=>p.nextKey===id||p.selectKey===id;
// Buttons focused by the hub or a pointer, not by Tab/assistive technology: never an
// alternative to the scan highlight. Cleared as soon as focus really moves.
let passiveFocus=null;
function markPassive(b){passiveFocus=b;if(lastFocus?.button===b)lastFocus.passive=true}
// Accepted presses awaiting release, so the filter can also measure from release.
let held={};
let lastInput={},counts={Space:0,Enter:0,ignored:0},practiceHits=0,scanLoops=0,parked=false;
// Practice uses its own temporary mode, never the player's saved pause mapping.
const pauseEnabled=()=>panel!==tutorial&&autoPause(prefs);
const deviceSpeech=createSpeechController({engine:window.speechSynthesis,Utterance:window.SpeechSynthesisUtterance,online:()=>!offlineMode()&&!offlineRelease});
const speech=createHybridSpeech({device:deviceSpeech,enhanced:{ready:()=>enhancedPreview?.speechReady()===true,speak:(text,p)=>enhancedPreview.speakEnhanced(text,p),cancel:()=>enhancedPreview?.cancelPreview()}});
const narrator=createNarrator(speech);
const gameSpeech=createGameSpeechBridge({speech,preferences:()=>prefs,authorize:caller=>{try{return !!active&&caller===frame.contentWindow&&caller.location.origin===location.origin}catch{return false}}});
window.SwitchHubSpeech={version:1,speak:(caller,text,done)=>gameSpeech.speak(caller,text,done),cancel:caller=>gameSpeech.cancel(caller)};
function speechResult(reason,done){
 const notice=speechNotice(reason);
 if(notice&&!status.textContent.includes(notice))announceStatus([status.textContent,notice].filter(Boolean).join(' — '));
 done(reason);
}
function say(text,done=schedule){
 clearTimeout(timer);timer=null;narrator.cancel();
 narrator.read(text,prefs,reason=>speechResult(reason,()=>{if(parkAfterNarration){parkAfterNarration=false;parkScanning();}else done(reason)}));
}
function sayLabel(text,done){
 clearTimeout(timer);timer=null;narrator.cancel();
 speech.speak(text,prefs,reason=>speechResult(reason,done));
}
function stop(){cancelEnhanced();clearTimeout(timer);timer=null;parkAfterNarration=false;narrator.cancel()}
function schedule(){clearTimeout(timer);timer=null;if(!keyboardMode()&&autoMode()&&!active&&!braked&&!parked&&!capture&&!previewBusy&&!narrator.busy&&!document.hidden)timer=setTimeout(advance,prefs.scanInterval)}
const scanLinks='a[data-welcome-link],a[data-scan-link]';
function buttons(){return [...panel.querySelectorAll('button,'+scanLinks)]}
const scanControl=e=>e instanceof HTMLButtonElement||e instanceof HTMLAnchorElement&&e.matches(scanLinks);
function updateSwitchMode(){
 const single=panel===tutorial&&!active?lessonMode:prefs.autoScan&&!autoPause(prefs);
 switchMode.textContent=keyboardMode()?'Keyboard mode':single?'One switch mode':'Two switch mode';
}
// Keep visual status available in the accessibility tree without announcing
// every scan twice. With game speech disabled, announce concise scan labels.
const scanAnnouncement=document.querySelector('#scan-announcement');
const statusAnnouncement=document.querySelector('#status-announcement');
function announceStatus(message){updateHomeShortcut();status.textContent=message;scanAnnouncement.textContent='';if(statusAnnouncement.textContent!==message)statusAnnouncement.textContent=message}
function paint(){updateHomeShortcut();updateSwitchMode();if(keyboardMode()){buttons().forEach(b=>b.classList.remove('scanned'));if(panel===menu)updateLibraryPreview(document.activeElement);scanAnnouncement.textContent='';status.textContent=!offlineMode()?'Keyboard navigation — Tab to move, Enter or Space to select.':offlineStatus();hint.textContent='Tab / Shift+Tab · Enter / Space';return}buttons().forEach((b,i)=>b.classList.toggle('scanned',i===index));const choice=buttons()[index];if(panel===menu)updateLibraryPreview(choice);if(choice){statusAnnouncement.textContent='';choice.scrollIntoView({block:'nearest'})}status.textContent=index<0?(offlineMode()?offlineStatus():autoMode()?'Ready to scan':'Press Next switch to scan'):((panel===menu||panel===home)&&innerWidth<=360?choice?.querySelector('strong')?.textContent:choice?.dataset.status)||'';if(!prefs.ttsEnabled&&choice){const label=choice.dataset.speech||choice.textContent;if(scanAnnouncement.textContent!==label)scanAnnouncement.textContent=label}else scanAnnouncement.textContent='';hint.textContent=switchModeHelp(autoMode(),braked,parked,pauseEnabled());if((panel===keysPanel||panel===calibration)&&usesSwitch('MouseLeft'))hint.textContent+=' · Shift+click: normal click'}
function advance(){
 stop();
 const choices=buttons();
 const firstCard=startAtGallery?choices.findIndex(b=>b.classList.contains('comic-game')):-1;
 startAtGallery=false;
 index=firstCard>=0?firstCard:nextStop(index,choices.length);
 paint();
 if(index>=0){const text=choices[index].dataset.speech||choices[index].textContent;sayLabel(text,prefs.waitForSpeech?schedule:()=>{});if(!prefs.waitForSpeech)schedule()}
 else{scanLoops++;if(panel!==tutorial&&panel!==modePanel&&autoMode()&&prefs.parking==='auto'&&scanLoops>=prefs.loopsBeforeParking){parkScanning()}else schedule()}
}
function parkScanning(){stop();index=-1;parked=true;braked=false;scanLoops=0;paint();const message='Scanning parked. Press your switch to resume.';announceStatus(message);sayLabel(message,()=>{})}
// One page holds every screen, so its title names the one on show.
const homeTitle=document.title;
function updateTitle(){
 updateHomeShortcut();
 const title=active?active.title+' | Switch Game Hub':(panel===menu||panel===home)?homeTitle:panel.querySelector('h2').textContent.replace(/\s+/g,' ').trim()+' | Switch Game Hub';
 if(document.title!==title)document.title=title;
}
function reset(){updateTitle();stop();statusAnnouncement.textContent='';scanAnnouncement.textContent='';document.querySelectorAll('.scanned').forEach(b=>b.classList.remove('scanned'));index=-1;startAtGallery=false;braked=false;parked=false;scanLoops=0;restoreFocus();paint();schedule()}
// Redrawing a panel removes the focused button. Keyboard and screen-reader users
// continue from its replacement, or from the panel when there is no equivalent.
let lastFocus=null;
const focusKey=b=>b.dataset.focusKey||(b.dataset.returnRecent?'recent':b.dataset.game?'game-'+b.dataset.game:(b.dataset.speech||b.textContent||b.id).split(/[:.]/)[0]);
function focusPanel(){if(panel===welcome){document.querySelector('#welcome-title').focus({preventScroll:true});return}panel.tabIndex=-1;panel.focus({preventScroll:true})}
function restoreFocus(){
 const old=lastFocus;
 if(!old||old.button.isConnected||old.panel!==panel)return;
 lastFocus=null;
 const match=buttons().find(b=>focusKey(b)===old.key);
 if(!match){focusPanel();return}
 match.focus({preventScroll:true});
 if(old.passive)markPassive(match);
}
let controlLabelSerial=0;
function button(parent,label,action,description='',symbol=''){const b=document.createElement('button');b.type='button';b.dataset.speech=spokenScanLabel(label);b.dataset.status=[label,description].filter(Boolean).join(' — ');b.className='game';if(symbol){const icon=document.createElement('span');icon.className='symbol';icon.setAttribute('aria-hidden','true');icon.textContent=symbol;b.append(icon)}const title=document.createElement('strong');title.textContent=label;title.id='hub-control-label-'+(++controlLabelSerial);b.setAttribute('aria-labelledby',title.id);b.append(title);if(description){const d=document.createElement('small');d.textContent=description;d.id=title.id+'-description';b.setAttribute('aria-describedby',d.id);b.append(d)}b.addEventListener('click',action);parent.append(b);return b}
// Use the real scanner, not a second timer. Native modal isolation makes the
// background inaccessible; move the existing status and live regions inside
// the dialog while open, so speech and switch feedback stay in context.
function openWelcome(){
 if(welcome.open||active)return;
 stop();welcomeActions.replaceChildren();
 const enter=button(welcomeActions,'Enter the Hub',()=>dismissWelcome(false));enter.classList.add('welcome-primary');
 const never=button(welcomeActions,'Enter & don’t show again',()=>dismissWelcome(true));never.classList.add('welcome-secondary');never.dataset.speech='Enter and do not show again';never.dataset.status='Enter and do not show again';
 panel=welcome;lastFocus=null;
 welcomeFooter.append(hint,status,scanAnnouncement,statusAnnouncement);
 document.body.classList.add('welcome-open');welcome.showModal();
 reset();focusPanel();
 const intro=['Welcome. Play at your pace.',...['welcome-lead','welcome-note','welcome-credit','welcome-tab-note','welcome-practice'].map(id=>document.getElementById(id).textContent),'Choose Enter the Hub, or Enter and do not show again.'].join(' ');
 if(prefs.ttsEnabled){stop();say(intro,schedule)}
}
function closeWelcome(){
 stop();welcome.close();document.body.classList.remove('welcome-open');
 hintHome.append(hint);document.body.append(status,scanAnnouncement,statusAnnouncement);
}
function dismissWelcome(never){
 if(!welcome.open)return;
 if(never){welcomeDismissed=store(welcomeKey,true)}
 closeWelcome();show(rootPanel);
}
document.querySelector('#welcome-carers').addEventListener('click',()=>{
 if(!welcome.open)return;
 // This is an internal Hub screen, not a browser tab or a dismissal.
 closeWelcome();supportFromWelcome=true;openSupport();
});
welcome.addEventListener('cancel',event=>{event.preventDefault();dismissWelcome(false)});
for(const link of welcome.querySelectorAll('a[data-welcome-link]'))link.addEventListener('click',event=>{
 if(!navigator.onLine){event.preventDefault();announceStatus('Offline — links require internet.');say(status.textContent);return}
 // A chosen link opens a separate tab; the welcome stays in place. No navigation
 // is caused by focus or scanning alone. Visibility handling resumes safely.
 stop();announceStatus(link.dataset.status+' — opens in a new browser tab.');schedule();
});
const scanObservers=new Set(),voiceObservers=new Set();
function persist(){
 prefs=preferences(prefs);
 if(active)gameSpeech.reset();
 const root=document.documentElement;root.dataset.contrast=prefs.highContrast?'high':'normal';root.dataset.largeText=String(prefs.largeText);root.dataset.motion=prefs.reducedMotion?'reduced':'normal';root.dataset.highlight=prefs.highlight;
 profiles=profileState(profiles,prefs);saveIds=saveIdentities(saveIds,profiles,newSaveId);saveIdsStored=false;profileLabel.textContent='Player '+(profiles.selected+1);updateSwitchMode();
 saveIdsStored=store('switch-hub-save-identities-v1',saveIds);
 store('switch-hub-profiles-v1',profiles);store('switch-hub-v1',prefs);store('narbe-scan-settings',scanState(prefs));store('narbe-voice-settings',voiceState(prefs));
 for(const cb of scanObservers)cb(scanState(gamePrefs()));for(const cb of voiceObservers)cb(voiceState(prefs));
}
function updateShared(type,patch){
 const result=handleMessage({source:frame.contentWindow,origin:location.origin,data:{type,settings:patch}},frame.contentWindow,location.origin,prefs,active,assistedKeyboard());
 if(!result?.prefs)return;const before=prefs;prefs=result.prefs;persist();watchGameMode(before);
 if(active)for(const message of messages(gamePrefs()))frame.contentWindow.postMessage(message,location.origin);
 else {if(panel===settings)renderSettings();if(panel===profilePanel)renderProfiles();if(panel===advanced)renderAdvanced();reset()}
}
// Same-origin games detect a real hub by its public scan manager.
window.NarbeScanManager={getSettings:()=>scanState(gamePrefs()),updateSettings:p=>updateShared('narbe-scan-settings-changed',p),subscribe:cb=>scanObservers.add(cb),unsubscribe:cb=>scanObservers.delete(cb),setAutoScan:v=>updateShared('narbe-scan-settings-changed',{autoScan:v}),setScanSpeedIndex:v=>updateShared('narbe-scan-settings-changed',{scanSpeedIndex:v})};
window.NarbeVoiceManager={getSettings:()=>voiceState(prefs),updateSettings:p=>updateShared('narbe-voice-settings-changed',p),onSettingsChange:cb=>{voiceObservers.add(cb);return ()=>voiceObservers.delete(cb)}};
persist();
function save(){persist();if(panel===calibration)renderCalibration();else if(panel===keysPanel)renderSwitchKeys();else if(panel===advanced)renderAdvanced();else renderSettings();reset()}
function keyboardSetting(controls,render){
 const toggle=button(controls,'Keyboard navigation: '+(keyboardNavigation?'On':'Off'),()=>{
  // Moving this setting into the main scan sequence must not let an
  // accidental switch selection turn off a player's only way to navigate.
  if(!keyboardNavigation&&switchChoosing&&(document.activeElement!==toggle||passiveFocus===toggle)){
   const hint='To use keyboard navigation, Tab to this button and press Enter, or click it.';
   announceStatus(hint);say(hint,schedule);return;
  }
  keyboardNavigation=!keyboardNavigation;render();reset()
 },'For keyboard or screen reader users. Tab moves, Enter chooses. Reload to restore scanning.')
}
function modeLabel(p=prefs){return !p.autoScan?'Two switches — Next + Select':autoPause(p)?'Two switches — Select + Pause':'One switch — automatic scanning'}
function renderSettings(){settingsControls.replaceChildren();
 settingsMode.textContent='Saved switch mode: '+modeLabel()+'.'+(keyboardNavigation?' Keyboard navigation is on for this session.':'');
 button(settingsControls,'Set up switches',()=>openSwitchSetup(settings),'Choose one or two switches, test before keeping a change');
 button(settingsControls,prefs.autoScan?'Auto Scan: On':'Auto Scan: Off',()=>chooseMode({...prefs,autoScan:!prefs.autoScan}),'On: wait for the highlight. Off: Next switch moves the highlight.');button(settingsControls,'Scan: '+scanSeconds(),()=>{prefs={...prefs,scanInterval:prefs.scanInterval===5000?1000:prefs.scanInterval+1000};save()});button(settingsControls,'Speech: '+(prefs.ttsEnabled?'On':'Off'),()=>{prefs={...prefs,ttsEnabled:!prefs.ttsEnabled};save()});keyboardSetting(settingsControls,renderSettings);button(settingsControls,'Auto input: '+(prefs.autoInput==='dual'?'Select + Pause':'One switch')+(prefs.autoScan?'':' (auto only)'),()=>{
 const dual=prefs.autoInput!=='dual';
 chooseMode({...prefs,autoInput:dual?'dual':'single',spaceBrake:dual})
},prefs.autoScan?'One switch: either chooses. Select + Pause: Pause stops or resumes; Select chooses.':'Only used when automatic scanning is on.');button(settingsControls,'Test and calibrate switches',()=>openCalibration(false),'Check input and practise scanning');button(settingsControls,'Advanced accessibility',()=>{advancedPage='display';renderAdvanced();show(advanced)},'Display, speech and scanning');button(settingsControls,'Getting started',()=>openTutorial(),'Learn to scan and select');button(settingsControls,'Parents, teachers and carers',()=>{supportFromWelcome=false;openSupport()},'Game guide, options explained and research');if(downloads.size)button(settingsControls,'Manage downloads',()=>{downloadsPage=0;openDownloads()},'Remove or update offline games').dataset.focusKey='manage-downloads';button(settingsControls,settingsFromInfo?'Back to game information':'Back to games',()=>{if(settingsFromInfo){show(infoPanel);landOnChoice(infoControls.querySelector('[data-focus-key=info-settings]'))}else show(rootPanel)})}
function openSwitchSetup(origin){
 setupOrigin=origin;renderSwitchSetup();show(switchSetup);
}
function closeSwitchSetup(){
 const origin=setupOrigin??settings;setupOrigin=null;
 if(origin===tutorial){tutorialBackToSetup=false;lesson=0;lessonMode=prefs.autoScan;renderTutorial()}else renderSettings();
 show(origin);
}
function renderSwitchSetup(){
 setupControls.replaceChildren();
 setupText.textContent='Saved mode: '+modeLabel()+'. Choose how your switches should work. Two-switch choices are tested before saving. '+(keyboardNavigation?'Keyboard navigation is on for this session. ':'')+'Point and click: aim the pointer (or have a helper point), then left-click the intended control. Leave Left click unmapped for ordinary clicking. '+(usesSwitch('MouseLeft')?'Left click is currently mapped to a switch and acts on the highlighted choice, not the pointer. Choose Change mapped left click below, or a helper can hold Shift to click normally.':'Left click currently chooses the pointed control normally.');
 const modes=[
  ['One switch','The highlight moves automatically. Press your switch to choose.',{autoScan:true,autoInput:'single',spaceBrake:false}],
  ['Two switches — Next + Select','Recommended for two switches. Next moves the highlight; Select chooses.',{autoScan:false,autoInput:prefs.autoInput,spaceBrake:prefs.spaceBrake}],
  ['Two switches — Select + Pause','Optional automatic scanning. Pause stops or resumes the highlight; Select chooses.',{autoScan:true,autoInput:'dual',spaceBrake:true}]
 ];
 for(const [label,description,patch] of modes){
  const next={...prefs,...patch};const current=modeLabel(next)===modeLabel();
  const choice=button(setupControls,label,()=>{
   if(label==='One switch'){prefs=next;persist();renderSwitchSetup();reset();announceStatus('One-switch mode saved.');say(status.textContent,schedule);return}
   startModeCheck(next,null,{explicit:true});
  },description);
  choice.setAttribute('aria-pressed',String(current));
  choice.dataset.speech=label.replace(' — ','. ')+(current?'. Current mode':'');
 }
 button(setupControls,'Test and map switches',()=>openCalibration(true),'Check both input counters, practise and choose switch keys');
 if(usesSwitch('MouseLeft'))button(setupControls,'Change mapped left click',()=>{calibrationFromSetup=true;counts={Space:0,Enter:0,ignored:0};practiceHits=0;renderSwitchKeys();show(keysPanel);say(keysText.textContent,schedule)},'Restore ordinary pointing and clicking by changing the mapped button or resetting both keys');
 button(setupControls,'Practise without changing settings',()=>openTutorial(true),'Learn how to move and select');
 button(setupControls,'Back',closeSwitchSetup);
}
function openCalibration(fromSetup=false){
 calibrationFromSetup=fromSetup;counts={Space:0,Enter:0,ignored:0};practiceHits=0;renderCalibration();show(calibration);
 say('Switch practice. With one switch, wait for the highlight and press your switch to choose. In manual scanning, Next moves and Select chooses. In Select plus Pause, button one pauses and button two chooses.');
}
function updateReport(){
 report.textContent=nextName()+': '+counts.Space+' · '+selectName()+': '+counts.Enter+' · Filtered: '+counts.ignored+' · Practice selections: '+practiceHits;
}
function renderCalibration(){
 calibrationControls.replaceChildren();updateReport();
 button(calibrationControls,'Practice target',()=>{practiceHits++;award('practice');updateReport();say('Practice successful. '+practiceHits+' selections.',schedule)},'Select this target to practise.');
 button(calibrationControls,prefs.autoScan?(autoPause(prefs)?'Select + Pause':'One switch'):'Two switches',()=>chooseMode({...prefs,autoScan:!prefs.autoScan}),'Change scanning mode').dataset.focusKey='mode';
 button(calibrationControls,'Scan: '+scanSeconds(),()=>{prefs={...prefs,scanInterval:prefs.scanInterval===5000?1000:prefs.scanInterval+1000};save()},'Adjust automatic scan speed');
 button(calibrationControls,'Input filter: '+prefs.inputSensitivity+' ms',()=>{const values=[50,100,200,300];prefs={...prefs,inputSensitivity:values[(values.indexOf(prefs.inputSensitivity)+1)%values.length]};save()},'Ignore rapid repeat presses');
 button(calibrationControls,'Choose switch keys',()=>{renderSwitchKeys();show(keysPanel);say(keysText.textContent,schedule)},'Button 1: '+nextName()+' · Button 2: '+selectName());
 button(calibrationControls,'Reset counters',()=>{counts={Space:0,Enter:0,ignored:0};practiceHits=0;updateReport();say('Counters reset.',schedule)});
 button(calibrationControls,calibrationFromSetup?'Back to switch setup':'Back to settings',()=>{if(calibrationFromSetup){renderSwitchSetup();show(switchSetup)}else{renderSettings();show(settings)}});
}
// A mode that needs another switch would lock out a player who has only one, even after a
// reload. Chosen by switch, it is tried first, unsaved, and dropped unless the player can
// use it to choose Keep. A pointer or native keyboard can undo the change the same way.
function chooseMode(next){
 if(!switchChoosing||!needsModeCheck(prefs,next)){prefs=next;save();return}
 startModeCheck(next);
}
// Long enough for the instructions and a few slow scan steps.
const modeCheckSeconds=p=>30+4*p.scanInterval/1000;
// `players` is set when the settings on trial are another player's: which player to try.
function startModeCheck(next,players=null,{explicit=false,returnDownloadId=null}={}){
 const seconds=modeCheckSeconds(next)+(explicit&&next.ttsEnabled?Math.ceil(25/(next.rate||1)):0),was='Player '+(profiles.selected+1);
 modeCheck={previous:prefs,previousProfiles:profiles,was,players,explicit,returnDownloadId,nextUsed:false,origin:panel,timer:setTimeout(()=>finishModeCheck(false),seconds*1000)};
 prefs=next;
 modeTitle.textContent=next.autoScan?'Keep Select + Pause?':'Keep two-switch scanning?';
 modeText.textContent='This mode needs two switches. '+(next.autoScan?'Wait for the highlight to reach Keep this mode, then press Select switch.':'Press Next switch to move to Keep this mode, then press Select switch.')+' If you do not choose within '+seconds+' seconds, your old mode comes back.';
 if(explicit){
  modeTitle.textContent=next.autoScan?'Test Select + Pause':'Test Next + Select';
  modeText.textContent=(next.autoScan?'Press Pause switch to pause the highlight, then press it again to resume. Wait for Keep this mode to be highlighted and press Select switch.':'Press Next switch to highlight Keep this mode, then press Select switch.')+' Use both switches to keep the change. Go back or press Escape to cancel; your previous mode returns after '+seconds+' seconds.'+(keyboardNavigation?' Keyboard navigation is temporarily paused for this switch test.':'');
 }
 if(players){
  profiles=players;const name='Player '+(players.selected+1);
  modeTitle.textContent='Change to '+name+'?';
  modeText.textContent=name+(next.autoScan&&!autoPause(next)?' uses other switches. ':' uses two switches. ')+(next.autoScan?'Wait for the highlight to reach Keep '+name+', then press '+(autoPause(next)?'Select switch':'the switch that '+name+' uses')+'.':'Press Next switch to move to Keep '+name+', then press Select switch.')+' If you do not choose within '+seconds+' seconds, '+was+' comes back.';
 }
 modeControls.replaceChildren();
 button(modeControls,players?'Keep Player '+(players.selected+1):'Keep this mode',()=>{
  if(modeCheck?.explicit&&(!switchChoosing||!modeCheck.nextUsed)){
   const message='Use '+(prefs.autoScan?'Pause':'Next')+' switch first, then press Select switch on Keep this mode.';
   announceStatus(message);say(message,schedule);return;
  }
  finishModeCheck(true)
 });
 button(modeControls,'Go back',()=>finishModeCheck(false),'Return to '+(players?was:'your old mode'));
 show(modePanel);
 const message=modeTitle.textContent+' '+modeText.textContent;
 announceStatus(modeTitle.textContent);say(message,schedule);
}
function endModeCheck(keep=false){
 if(!modeCheck)return;
 clearTimeout(modeCheck.timer);
 if(!keep){prefs=modeCheck.previous;profiles=modeCheck.previousProfiles}
 modeCheck=null;
}
function finishModeCheck(keep){
 const {origin,players,was,returnDownloadId}=modeCheck;
 endModeCheck(keep);
 // The last press may still be held or bounce. Do not treat it as a choice.
 const now=performance.now();lastInput={Space:now,Enter:now};held={Space:true,Enter:true};
 persist();
 if(origin===calibration)renderCalibration();else if(origin===settings)renderSettings();else if(origin===profilePanel)renderProfiles();else if(origin===switchSetup)renderSwitchSetup();
 if(origin===offlinePanel&&returnDownloadId)openDownloads(returnDownloadId);else show(origin);
 const message=players?(keep?'Player '+(profiles.selected+1)+' selected.':was+' is back.'):keep?'New mode kept.':'Your old mode is back.';
 announceStatus(message);say(message,schedule);
}
// Games change the same setting, but own the screen. If a switch press turned on a mode
// that needs both buttons and only one is then used, put the old mode back.
const gameWatchMs=30000,gameWatchPresses=4;
function watchGameMode(before){
 if(gameWatch){if(!needsModeCheck(gameWatch.previous,prefs))endGameWatch();return}
 if(!active||!needsModeCheck(before,prefs)||performance.now()-gamePress.at>1500)return;
 gameWatch={previous:before,used:new Set([gamePress.command]),presses:0,expired:false,timer:null};
}
function endGameWatch(){clearTimeout(gameWatch?.timer);gameWatch=null}
function noteGamePress(command){
 gamePress={command,at:performance.now()};
 const watch=gameWatch;if(!watch)return;
 watch.used.add(command);watch.presses++;
 if(watch.used.size>1){endGameWatch();return}
 // Let this press finish in the mode it was made in before changing anything.
 const check=()=>{if(gameWatch===watch&&watch.expired&&watch.presses>=gameWatchPresses)restoreGameMode()};
 watch.timer??=setTimeout(()=>{watch.expired=true;check()},gameWatchMs);
 if(watch.expired)setTimeout(check);
}
const oldMode=({autoScan,autoInput,spaceBrake})=>({autoScan,autoInput,spaceBrake});
function restoreGameMode(){
 prefs={...prefs,...oldMode(gameWatch.previous)};endGameWatch();persist();
 if(!active)return;
 for(const message of messages(gamePrefs()))frame.contentWindow.postMessage(message,location.origin);
 announceStatus('Only one switch was used, so your old scanning mode is back.');
}
const roles={nextKey:'button 1, Next',selectKey:'button 2, Select'};
const keySummary=()=>'Button 1 is '+nextName()+'. Button 2 is '+selectName()+'.';
function renderSwitchKeys(){
 keysControls.replaceChildren();
 keysTitle.textContent='Choose switch keys';
 keysText.textContent=keySummary()+' Button 1 moves to the next choice, or pauses automatic scanning in Select + Pause mode. Button 2 selects. With one switch, either button chooses. If a helper points and the player left-clicks, leave Left click unmapped. '+(usesSwitch('MouseLeft')?'Left click is now a switch anywhere. Choose the button currently mapped to Left click to change it, or Use Space and Enter to reset both keys and restore ordinary clicking. Hold Shift for a normal click.':'Left click currently selects the pointed control normally.');
 button(keysControls,'Set both buttons',()=>startCapture(['nextKey','selectKey']),'Press each switch when asked');
 button(keysControls,'Button 1: '+nextName(),()=>startCapture(['nextKey']),'Next · Choose a different switch');
 button(keysControls,'Button 2: '+selectName(),()=>startCapture(['selectKey']),'Select · Choose a different switch');
 button(keysControls,'Use Space and Enter',()=>{prefs={...prefs,nextKey:defaults.nextKey,selectKey:defaults.selectKey};save();say(keySummary(),schedule)},'Return to the standard keys');
 button(keysControls,'Back to switch test',()=>{renderCalibration();show(calibration)});
}
const captureSeconds=20;
function startCapture(steps){
 stop();capture={steps,step:0,chosen:{},timer:null,readyAt:0};askForSwitch();
}
function askForSwitch(problem=''){
 const role=roles[capture.steps[capture.step]];
 // The press that got here may bounce. Do not take it as the answer.
 capture.readyAt=performance.now()+Math.max(300,prefs.inputSensitivity);
 clearTimeout(capture.timer);capture.timer=setTimeout(()=>finishCapture('No switch pressed. Your switch keys have not changed.'),captureSeconds*1000);
 keysTitle.textContent='Press the switch for '+role;
 keysText.textContent=(problem?problem+' ':'')+'Press it now. If nothing is pressed for '+captureSeconds+' seconds, nothing changes.';
 keysControls.replaceChildren();index=-1;
 button(keysControls,'Cancel',()=>finishCapture('Your switch keys have not changed.'),'Click here, or press Escape').classList.add('capture-cancel');
 lastFocus=null;updateTitle();focusPanel();
 const message=(problem?problem+' ':'')+keysTitle.textContent+'.';
 announceStatus(message);say(message,()=>{});
}
function endCapture(keep=false){
 if(!capture)return;
 clearTimeout(capture.timer);
 if(capture.previous&&!keep)prefs=capture.previous;
 capture=null;
}
// With left click as a switch the mouse can no longer point and click. Try it first,
// unsaved, and go back unless the player shows that button 2 works.
function tryLeftClick(previous){
 clearTimeout(capture.timer);
 capture={previous,readyAt:performance.now()+Math.max(300,prefs.inputSensitivity),timer:setTimeout(()=>finishCapture('Not confirmed. Your switch keys have not changed.'),captureSeconds*1000)};
 keysTitle.textContent='Press button 2 to keep these switches';
 keysText.textContent=keySummary()+' A left click anywhere now works as a switch. For a normal click, hold Shift. If button 2 is not pressed for '+captureSeconds+' seconds, your old switches come back.';
 keysControls.replaceChildren();index=-1;
 button(keysControls,'Cancel',()=>finishCapture('Your switch keys have not changed.'),'Press Escape, or hold Shift and click').classList.add('capture-cancel');
 lastFocus=null;updateTitle();focusPanel();
 announceStatus(keysTitle.textContent+'.');say(keysTitle.textContent+'. '+keysText.textContent,()=>{});
}
function finishCapture(message,keep=false){
 endCapture(keep);
 // The last press may still be held or bounce. Do not treat it as a choice.
 const now=performance.now();lastInput={Space:now,Enter:now};held={Space:true,Enter:true};
 save();focusPanel();announceStatus(message);say(message,schedule);
}
function captureKey(e){
 if(e.key==='Escape'){e.preventDefault();finishCapture('Your switch keys have not changed.');return}
 e.preventDefault();
 if(e.repeat||e.isComposing||performance.now()<capture.readyAt)return;
 if(capture.previous){if(switchCommand(e,prefs)==='Enter')finishCapture(keySummary(),true);return}
 const id=switchKeyId(e),role=capture.steps[capture.step];
 if(!usableSwitchKey(id)||e.ctrlKey||e.altKey||e.metaKey){askForSwitch('That key cannot be used.');return}
 if(Object.values(capture.chosen).includes(id)){askForSwitch('That is already button 1. Use a different switch.');return}
 capture.chosen[role]=id;
 if(++capture.step<capture.steps.length){askForSwitch(switchKeyLabel(id)+' chosen.');return}
 const previous=prefs;
 prefs=capture.steps.length===1?assignSwitchKey(prefs,role,id):{...prefs,...capture.chosen};
 if(usesSwitch('MouseLeft')&&!usesSwitch('MouseLeft',previous)){tryLeftClick(previous);return}
 finishCapture(keySummary(),true);
}
function renderProfiles(){
 profileControls.replaceChildren();
 profiles.slots.forEach((slot,i)=>{const current=i===profiles.selected;const b=button(profileControls,'Player '+(i+1)+(current?' — active':slot?'':' — new'),()=>{const players=selectProfile(profiles,i,prefs),next=preferences(players.slots[i]);
  // The next player's settings may need switches this player does not have.
  if(switchChoosing&&needsProfileCheck(prefs,next)){startModeCheck(next,players);return}
  profiles=players;prefs=next;persist();renderProfiles();reset();say('Player '+(i+1)+' selected.',schedule)},current?'Current preferences are saved automatically':slot?(slot.autoScan&&!autoPause(slot)?'One switch':'Two switches')+' · '+slot.scanInterval/1000+' s · Speech '+(slot.ttsEnabled?'on':'off'):'Create using current preferences');b.setAttribute('aria-pressed',String(current))});
 button(profileControls,'Back to games',()=>show(rootPanel));
}
function show(p){pendingSharedGame=null;checkingLaunch=null;if(p===home||p===menu){rootPanel=p;settingsFromInfo=false;}switchSetup.hidden=p!==switchSetup;home.hidden=p!==home;if(p===home)renderHome();endCapture();if(p!==modePanel)endModeCheck();modePanel.hidden=p!==modePanel;genrePanel.hidden=p!==genrePanel;keysPanel.hidden=p!==keysPanel;supportPanel.hidden=p!==supportPanel;achievementPanel.hidden=p!==achievementPanel;tutorial.hidden=p!==tutorial;advanced.hidden=p!==advanced;recentPanel.hidden=p!==recentPanel;if(p===menu)renderCatalogue(catalogue);infoPanel.hidden=p!==infoPanel;offlinePanel.hidden=p!==offlinePanel;profilePanel.hidden=p!==profilePanel;menu.hidden=p!==menu;settings.hidden=p!==settings;calibration.hidden=p!==calibration;panel=p;lastFocus=null;reset();scrollTo(0,0);focusPanel()}
let checkingLaunch=null;
// The logo is a native pointer/keyboard shortcut, not an extra switch stop.
// Keep it inert during a game, a modal or an in-progress change.
function canGoHome(){return !active&&!welcome.open&&!modeCheck&&!capture&&!offlineOperation&&!previewBusy&&!checkingLaunch&&!clearing}
function updateHomeShortcut(){const enabled=canGoHome();homeShortcut.setAttribute('aria-disabled',String(!enabled));homeShortcut.tabIndex=enabled?0:-1}
homeShortcut.addEventListener('click',()=>{if(!canGoHome())return;infoReturn=null;offlineContext=null;setupOrigin=null;show(home)});
async function checkSnapshotLaunch(g,source,homeKey){
 if(checkingLaunch)return;
 const attempt={panel,info:infoReturn,profile:profiles.selected};checkingLaunch=attempt;
 announceStatus('Checking '+g.title+'…');say(status.textContent);
 try{
  const [fresh]=await loadCatalogue(location.origin,fetch,[g.snapshotEntry]);
  if(checkingLaunch!==attempt||active||panel!==attempt.panel||infoReturn!==attempt.info||profiles.selected!==attempt.profile)return;
  if(fresh&&!fresh.unavailable){launch(fresh,source,homeKey);return}
  // An expired listing or unreachable manifest cannot launch.
  if(!fresh)catalogue=catalogue.filter(item=>item.id!==g.id);
  else catalogue=catalogue.map(item=>item.id===g.id?{...item,unavailable:true}:item);
  if(source==='home')show(home);else show(menu);
  const message=g.title+' could not be verified. It may be unavailable or no longer listed.';
  announceStatus(message);say(message,schedule);
 }finally{if(checkingLaunch===attempt){checkingLaunch=null;updateHomeShortcut()}}
}
function launch(g,source='catalogue',homeKey=null){
 if(offlineMode()||g.offlineInstalled){
  const record=downloads.get(g.id);
  if(record?.ready){void launchOffline(g,source,homeKey,record.version);return}
  announceStatus('This game requires an internet connection. Downloaded games and Hub settings remain available offline.');say(status.textContent);return
 }
 if(g.snapshotEntry){void checkSnapshotLaunch(g,source,homeKey);return}
 beginGame(g,source,homeKey);
}
async function launchOffline(g,source='catalogue',homeKey=null,version=downloads.get(g.id)?.version){
 if(checkingLaunch||active)return;
 const attempt={panel,info:infoReturn,profile:profiles.selected};checkingLaunch=attempt;
 announceStatus('Checking downloaded '+g.title+'…');say(status.textContent);
 try{
  const {record,release}=await offlineManager.beginPlay(g.id,version);
  if(checkingLaunch!==attempt||active||panel!==attempt.panel||infoReturn!==attempt.info||profiles.selected!==attempt.profile){release();return}
  beginGame(record.game,source,homeKey,{record,release});
 }catch(e){if(checkingLaunch===attempt){announceStatus(e.message||'Download unavailable. Check offline options.');say(status.textContent,schedule);void refreshDownloads()}}
 finally{if(checkingLaunch===attempt){checkingLaunch=null;updateHomeShortcut()}}
}
function beginGame(g,source,homeKey,offline=null){gameSpeech.reset();persist();if(g.profileSaves===1&&!saveIdsStored){offline?.release();announceStatus('Profile save storage unavailable. Check browser storage before playing.');say(status.textContent);return}offlineRelease=offline?.release??null;returnChoice={id:g.id,source,homeKey,page:catalogueIndex,genre:catalogueGenre};infoReturn=null;gamePress={command:null,at:-Infinity};infoPanel.hidden=true;offlinePanel.hidden=true;recentPanel.hidden=true;stop();active=g;const attempt={game:g,profile:profiles.selected,recorded:false,offline:offline?.record??null};launchAttempt=attempt;gameRoles={};home.hidden=true;menu.hidden=true;settings.hidden=true;player.hidden=false;announceStatus('Loading '+g.title);frame.title=g.title;player.setAttribute('aria-label','Playing '+g.title);document.querySelector('#game-exit-help').textContent=assistedKeyboard()?'Tab to buttons. Space moves the highlight. Enter chooses. Shift + Escape: Hub.':keyboardNavigation?'Keyboard: Shift + Escape returns to the Hub.':'Choose Return to Hub or Exit in the game to go back.';back.setAttribute('aria-label','Return to games from '+g.title);watchGameKeys();const launchUrl=new URL(profileLaunchUrl(offline?{...g,path:offlinePaths[g.id]+'index.html'}:g,location.origin,saveIds[profiles.selected],keyboardNavigation));if(offline){launchUrl.searchParams.set('hubOffline','1');launchUrl.searchParams.set('hubOfflineVersion',offline.record.version)}frame.src=launchUrl.href;updateTitle();frame.focus();clearTimeout(loadTimer);loadTimer=setTimeout(()=>{if(launchAttempt!==attempt||attempt.recorded)return;const page=framePage();if(!page||!page.ready)failLaunch();else checkLoaded()},30000)}
// Switch input belongs to the game frame, so a game that never starts would trap
// a switch-only player. Return to the hub when its page is missing or stalls.
let loadTimer=null,launchAttempt=null;
// A fresh frame per game: its first page adds no browser history, so Back cannot
// restart a closed game behind the menu. Removal still fires pagehide for saves.
function replaceFrame(){
 const next=frame.cloneNode(false);next.removeAttribute('src');next.title='Selected game';
 next.addEventListener('load',frameLoaded);
 frame.replaceWith(next);frame=next;
}
function framePage(){
 // Browser network-error pages are cross-origin and throw here.
 try{
  const w=frame.contentWindow,href=w.location.href;
  return {href,ready:href!=='about:blank'&&w.document.readyState!=='loading',status:w.performance.getEntriesByType('navigation')[0]?.responseStatus||0};
 }catch{return null}
}
function failLaunch(){
 const title=active.title,offline=!!launchAttempt?.offline;
 exit();
 announceStatus(offline?title+' could not load from the download. Reconnect to check or repair it.':title+' could not load. Select it to try again.');
 say(status.textContent,schedule);
}
function checkLoaded(){
 const attempt=launchAttempt,page=framePage();
 if(!attempt||attempt.recorded||page?.href==='about:blank')return;
 if(!page||page.status>=400){failLaunch();return}
 if(!page.ready)return;
 if(attempt.offline){
  try{
   const u=new URL(page.href),doc=frame.contentDocument,controller=frame.contentWindow.navigator.serviceWorker.controller;
   if(doc.contentType!=='text/html'||u.searchParams.get('hubOffline')!=='1'||u.searchParams.get('hubOfflineVersion')!==attempt.offline.version||controller?.scriptURL!==offlineManager.workerUrl(attempt.game.id)){failLaunch();return}
   announceLoaded(attempt);return
  }catch{failLaunch();return}
 }
 if(page.status){announceLoaded(attempt);return}
 // Guard the fallback request by both the unique launch and its document.
 // Exiting and immediately relaunching the same game must not credit a stale response.
 const doc=frame.contentDocument;
 if(attempt.checkingDoc===doc)return;attempt.checkingDoc=doc;
 const current=()=>launchAttempt===attempt&&frame.contentDocument===doc&&!attempt.recorded;
 fetch(page.href,{method:'HEAD',signal:AbortSignal.timeout(15000)}).then(r=>{
  if(!current())return;
  if(!r.ok)failLaunch();else announceLoaded(attempt);
 }).catch(()=>{if(current())failLaunch()});
}
// Only count a verified initial game document, once, for the launching profile.
// This is a successful page load, not a claim that every game asset is ready.
function announceLoaded(attempt){
 if(launchAttempt!==attempt||attempt.recorded)return;
 clearTimeout(loadTimer);attempt.recorded=true;
 const {game,profile}=attempt;
 achievements=achievementEvent(achievements,profile,'launch',game.id,catalogue);
 store('switch-hub-achievements-v1',achievements);
 history=recordLaunch(history,profile,game.id,catalogue);
 store('switch-hub-recent-v1',history);
 announceStatus('Playing '+game.title);
}
function exit(){
 if(!active)return;
 clearTimeout(loadTimer);
 // The press that left the game may still be held or bounce into the hub.
 const now=performance.now();lastInput={Space:now,Enter:now};held={Space:true,Enter:true};
 const target=returnChoice;returnChoice=null;
 // A game's change that was never shown to work is asked about here instead.
 let untried=null;
 if(gameWatch){untried=prefs;restoreGameMode()}
 gameSpeech.reset();active=null;launchAttempt=null;replaceFrame();offlineRelease?.();offlineRelease=null;player.hidden=true;
 if(target){catalogueIndex=target.page;catalogueGenre=target.genre}
 // Playing a stored game from Manage downloads is not a catalogue launch.
 // Preserve the manager's page and stable download identity even if new
 // history entries or changes to the download list alter the old positions.
 if(target?.source==='downloads'){
  settingsFromInfo=false; // gameplay cleared the previous information context
  openDownloads(target.id);
  if(untried)startModeCheck(untried,null,{returnDownloadId:target.id});
  return;
 }
 // Keep the catalogue page and restore by stable identity, not old numeric index:
 // a first launch inserts the Recently played button and shifts scan positions.
 show(target?.source==='home'?home:menu);
 if(untried){startModeCheck(untried);return}
 const all=buttons();
 if(target?.source==='home'){landOnChoice(all.find(b=>b.dataset.focusKey===target.homeKey)||all[0]);return}
 let choice=target?.source==='recent'?all.find(b=>b.dataset.returnRecent==='true'):all.find(b=>b.dataset.game===target?.id);
 if(!choice&&target){let list=visibleCatalogue(catalogue);let destination=pageForGame(list,target.id);
  if(destination<0){catalogueGenre=null;destination=pageForGame(visibleCatalogue(catalogue),target.id)}
  if(destination>=0){catalogueIndex=destination;renderCatalogue(catalogue);choice=buttons().find(b=>b.dataset.game===target.id)}
 }
 if(!choice)choice=buttons().find(b=>b.dataset.returnRecent==='true')||buttons()[0];
 if(!choice)return;
 landOnChoice(choice);
}
// Return the player to a choice they left, by stable identity: highlighted for
// switch scanning, focused for keyboard navigation, announced before scanning
// resumes. A completed game or a closed information screen lands here, so
// nobody scans the whole page again to get back to where they were.
function landOnChoice(choice){
 if(!choice)return false;
 stop();index=keyboardMode()?-1:buttons().indexOf(choice);paint();choice.focus({preventScroll:true});markPassive(choice);
 if(keyboardMode())return true;
 // Auto scanning resumes after its announcement and dwell; manual scanning
 // stays on the choice until the player moves.
 sayLabel(choice.dataset.speech||choice.textContent,prefs.waitForSpeech?schedule:()=>{});
 if(!prefs.waitForSpeech)schedule();
 return true;
}
// Keyboard users can leave a same-origin game even if its document has
// captured focus. Do not intercept the game's Space/Enter or plain Escape.
const boundGameDocuments=new WeakSet();
function bindFrameKeyboardExit(){
 try{
  const doc=frame.contentDocument;
  if(!doc||boundGameDocuments.has(doc))return;
  boundGameDocuments.add(doc);
  if(assistedKeyboard()){
   const style=doc.createElement('style');
   style.textContent='button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:3px solid #fff!important;outline-offset:0!important;box-shadow:0 0 0 6px #111!important}';
   doc.head?.append(style);
  }
  doc.addEventListener('keydown',e=>{
   if(!active||doc!==frame.contentDocument||e.repeat||e.isComposing)return;
   if(e.key==='Escape'&&e.shiftKey&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
    e.preventDefault();e.stopImmediatePropagation();exit();
   }
  },true);
 }catch{} // Game-origin restrictions must not prevent ordinary game play.
}
// Games listen for Space and Enter. Translate a player's own switch keys inside the
// game page. Bind before the game's own listeners where possible, and again after
// each page load; repeat binding is harmless. Standard keys pass through untouched
// unless one switch is doing both jobs.
let gameKeysTimer=null;
// Keep the game's two untimed commands on boards and canvases. When a
// player tabs to a real control, its activation takes priority over scanning.
function assistedKey(e){
 if(e.isComposing||e.ctrlKey||e.altKey||e.metaKey)return;
 const target=e.target;
 if(!target?.ownerDocument)return;
 if(e.key==='Tab'&&e.type==='keydown'){
  // Several switch menus deliberately remove their buttons from the tab
  // sequence. Restore only those menu choices, including after a redraw.
  for(const b of target.ownerDocument.querySelectorAll('button[tabindex="-1"]')){
   if(!b.disabled&&!b.closest('[inert],[aria-hidden="true"]'))b.tabIndex=0;
  }
  return;
 }
 if(e.key!=='Enter'&&e.key!==' ')return;
 if(target.isContentEditable||target.matches?.('input,textarea,select,a[href]')){
  e.stopImmediatePropagation();return;
 }
 if(!target.matches?.('button:enabled'))return;
 e.stopImmediatePropagation();
 // Preserve native activation, including Space on release, exactly once.
 if(e.repeat){e.preventDefault();return}
 if(e.type!=='keydown')return;
 const w=target.ownerDocument.defaultView;
 // These menus accept only direct pointer presses or clicks with a count.
 if(active.id==='headswap'&&target.matches('button[data-i],#pause')){
  e.preventDefault();
  target.dispatchEvent(new w.PointerEvent('pointerdown',{pointerType:'touch',bubbles:true,cancelable:true}));
 }else if(active.id==='thornmoot'&&target.matches('#menu button')){
  e.preventDefault();
  target.dispatchEvent(new w.MouseEvent('click',{detail:1,bubbles:true,cancelable:true}));
 }
}
function onGameKey(e){
 if(!active||e.currentTarget!==frame.contentWindow)return;
 if(gameInKeyboardMode()){
  if(assistedKeyboard())assistedKey(e);
  return;
 }
 forwardSwitchKey(e,prefs,gameRole);
}
// Keep the role assigned on keydown through keyup, even if a game changes scanning.
let gameRoles={};
function gameRole(command,{type,repeat=false}){
 if(type==='keydown'&&!repeat)noteGamePress(command);
 if(type==='keydown'&&!repeat)gameRoles[command]=command==='Space'&&prefs.autoScan&&!autoPause(prefs)?'Enter':command;
 return gameRoles[command]??command;
}
const gameInKeyboardMode=()=>keyboardNavigation&&!!active;
function assistedKeyboard(){return keyboardNavigation&&!!active&&active.keyboardNavigation!==1}
function gamePrefs(){return launchPreferences(prefs,assistedKeyboard())}
function pressInGame(id,type){
 try{const doc=frame.contentDocument;sendSwitchCommand(doc.activeElement??doc.body??doc,type,gameRole(switchCommand({code:id,key:id},prefs),{type}))}catch{}
}
const gameMouse=createMouseSwitch({claims:id=>!!active&&!gameInKeyboardMode()&&usesSwitch(id),press:pressInGame});
function onGameMouse(e){if(e.currentTarget===frame.contentWindow)gameMouse(e)}
function bindGameKeys(){
 try{
  const w=frame.contentWindow;
  for(const type of mouseSwitchEvents)w.addEventListener(type,onGameMouse,true);
  w.addEventListener('keydown',onGameKey,true);w.addEventListener('keyup',onGameKey,true);
  w.addEventListener('pagehide',nextGamePage);
 }catch{} // An error page from the browser is not readable.
}
// When one page leaves, look for its replacement without timer delays, so the
// hub is listening before the game's scripts arrive.
const pageTurn=new MessageChannel();
let leavingPage=null,pageTurnEnds=0;
function nextGamePage(e){leavingPage=e.target;pageTurnEnds=performance.now()+2000;watchGameKeys();pageTurn.port2.postMessage(0)}
pageTurn.port1.onmessage=()=>{
 if(!active)return;
 let page=null;try{page=frame.contentDocument}catch{}
 if(page&&page!==leavingPage)bindGameKeys();
 else if(performance.now()<pageTurnEnds)pageTurn.port2.postMessage(0);
};
function watchGameKeys(){
 clearInterval(gameKeysTimer);
 if(!active)return;
 bindGameKeys();
 gameKeysTimer=setInterval(()=>{if(active)bindGameKeys();else clearInterval(gameKeysTimer)},20);
}
back.addEventListener('click',exit);
// Show the first cover that loads, or report that the game has none.
function loadCover(image,g,missing){
 image.decoding='async';
 const sources=coverSources(g).map(path=>new URL(path,document.baseURI).href);
 const next=()=>{const src=sources.shift();if(src)image.src=src;else missing()};
 image.onerror=next;next();
}
// Reading information is a speech-only action; with speech deliberately off,
// acknowledge it visually instead of silently repeating nothing. Preserve the
// same scan stop, settings, focus, and automatic scanning cadence.
function repeatInformation(text){
 stop();
 if(!prefs.ttsEnabled){announceStatus('Speech is off. Information is shown above.');schedule();return}
 say(text,schedule);
}
function showGameInfo(g,source='catalogue',homeKey=null){
 infoReturn={id:g.id,source,homeKey,page:catalogueIndex,genre:catalogueGenre};
 document.querySelector('#info-title').textContent=g.title;
 const image=document.querySelector('#info-image');image.hidden=false;loadCover(image,g,()=>{image.hidden=true});
 infoContent.replaceChildren();
 for(const [label,value] of gameDescriptionFields(g)){
  const p=document.createElement('p');const strong=document.createElement('strong');strong.textContent=label+': ';p.append(strong,document.createTextNode(value));infoContent.append(p);
 }
 const saveNote=g.profileSaves===1?'Game progress is saved separately for this player.':'Game saves are shared on this browser.';
 const note=document.createElement('p');note.textContent=saveNote;infoContent.append(note);
 const spoken=gameDescriptionSpeech(g);
 infoControls.replaceChildren();
 const download=downloads.get(g.id);
 if(!offlineMode()&&!g.offlineInstalled)button(infoControls,'Play '+g.title,()=>launch(g,source,homeKey),'Launch game').dataset.speech=gameScanLabel(g,{action:'Play'});
 else if(download?.ready)button(infoControls,'Play offline',()=>launchOffline(g,source,homeKey,download.version),'Launch the installed game').dataset.speech=gameScanLabel(g,{action:'Play offline'});
 button(infoControls,'Read information',()=>repeatInformation(spoken),'Repeat spoken description');
 if(source==='home'&&homeKey==='home-surprise')button(infoControls,'Another suggestion',()=>suggestGame(g.id),'Choose a different game');
 button(infoControls,'Back to games',closeGameInfo);
 button(infoControls,'Home',()=>{infoReturn=null;show(home)},'Return to Play Station');
 if(offlineSupported(g.id)){
  note.append(document.createTextNode(download?.ready?' Downloaded for offline play.':download?' Download needs repair.':' Offline download available for compatible browsers.'));
  button(infoControls,'Offline options',()=>openOfflineGame(g,source,homeKey,()=>{showGameInfo(g,source,homeKey);landOnChoice(infoControls.querySelector('[data-focus-key=info-offline]'))}),download?.ready?'Play, update or remove download':'Download for offline play').dataset.focusKey='info-offline';
 }
 if(!g.hidden)button(infoControls,'Share / feedback',()=>openShareGame(g),'Copy a link or report a problem').dataset.focusKey='info-share';
 button(infoControls,'Accessibility settings',()=>{settingsFromInfo=true;renderSettings();show(settings)},'Adjust switches, display and speech').dataset.focusKey='info-settings';
 show(infoPanel);stop();say(spoken,schedule);
}
// Download management uses the normal switch scanner and neutral stop.
// Progress is text and a meter, never an additional scan stop.
async function refreshDownloads(){
 const revision=++downloadRefresh,next=await offlineManager.list();if(revision!==downloadRefresh)return;downloads=next;
 if(!active&&(panel===home||panel===menu)){
  if(offlineMode()){catalogue=offlineCatalogue();redrawRoot()}
  else if(panel===menu&&catalogueGenre==='downloaded')redrawMenu();
 }
}
function downloadedOnly(){return offlineMode()||catalogueGenre==='downloaded'}
function visibleCatalogue(list,genre=catalogueGenre){
 const readyOnly=offlineMode()||genre==='downloaded';
 const eligible=readyOnly?list.filter(g=>downloads.get(g.id)?.ready).map(g=>({...g,...downloads.get(g.id).game,offlineInstalled:true,offlineReady:true,unavailable:false})):list;
 return filterCatalogue(eligible,genre==='downloaded'?null:genre);
}
function offlineCatalogue(){
 const base=extendRegistry([]).map(g=>({...g,unavailable:true}));
 for(const record of downloads.values()){
  const g={...record.game,offlineInstalled:true,offlineReady:record.ready,unavailable:!record.ready};
  const found=base.findIndex(x=>x.id===g.id);
  if(found<0)base.push(g);else base[found]=g;
 }
 return base.sort(byTitle);
}
function offlineScreen(title,text,actions=[],{progress=null,speak=true}={}){
 offlineTitle.textContent=title;offlineText.textContent=text;downloadAnnouncement.textContent='';
 offlineProgress.hidden=progress===null;if(progress!==null){offlineProgress.max=100;offlineProgress.value=progress}
 offlineControls.replaceChildren();
 for(const [id,label,run,description,spoken] of actions){
  const choice=button(offlineControls,label,run,description);choice.dataset.focusKey='offline-'+id;
  if(spoken)choice.dataset.speech=spoken;
 }
 show(offlinePanel);if(speak){stop();say(text,schedule)}
}
function openDownloads(returnId=null){
 offlineContext=null;
 const records=[...downloads.values()].sort((a,b)=>byTitle(a.game,b.game));
 const perPage=4,pages=Math.max(1,Math.ceil(records.length/perPage));
 downloadsPage=Math.min(downloadsPage,pages-1);
 const position=records.findIndex(r=>r.gameId===returnId);
 if(position>=0)downloadsPage=Math.floor(position/perPage);
 const total=records.reduce((sum,r)=>sum+r.totalBytes,0),ready=records.filter(r=>r.ready).length;
 const actions=[['back','Back to settings',()=>{renderSettings();show(settings);landOnChoice(settingsControls.querySelector('[data-focus-key=manage-downloads]'))}]];
 for(const r of records.slice(downloadsPage*perPage,(downloadsPage+1)*perPage)){
  const detail=offlineSize(r.totalBytes)+(r.ready?' downloaded — ready to play':' — needs repair');
  actions.push([r.gameId,r.game.title,()=>openOfflineGame(r.game,'downloads',null,()=>openDownloads(r.gameId)),detail,r.game.title+'. '+detail]);
 }
 if(downloadsPage>0)actions.push(['previous','Previous downloads',()=>{downloadsPage--;openDownloads()}]);
 if(downloadsPage+1<pages)actions.push(['more','More downloads',()=>{downloadsPage++;openDownloads()}]);
 // Sum declared package sizes, not the browser's entire quota or cache overhead.
 const text=records.length?ready+' of '+records.length+' downloads ready. '+offlineSize(total)+' total package size'+(ready!==records.length?' (including downloads needing repair)':'')+'. Page '+(downloadsPage+1)+' of '+pages+'. Shared by all players; saves are separate.':'No game downloads on this browser. Open a game’s Offline options to download it.';
 offlineScreen('Downloaded games',text,actions);
 if(position>=0)landOnChoice(offlineControls.querySelector('[data-focus-key="offline-'+returnId+'"]'));
}
function leaveOffline(){
 if(offlineOperation)return;
 const back=offlineContext?.back;offlineContext=null;back?.();
}
function openOfflineGame(game,source,homeKey,back){
 offlineContext={game,source,homeKey,back};
 renderOfflineOptions();
 // A second tab may have installed or removed a release since the Hub opened.
 const context=offlineContext,revision=downloadRefresh;
 void offlineManager.state(game.id).then(record=>{
  if(revision!==downloadRefresh||offlineOperation)return;
  if(record)downloads.set(game.id,record);else downloads.delete(game.id);
  // Keep the player's scan position; do not replace the new screen if
  // nothing changed or the player is already choosing an operation.
  if(offlineContext===context&&panel===offlinePanel&&!offlineOperation&&offlineTitle.textContent==='Offline play — '+game.title&&context.shownRecord!==record?.version+':'+record?.ready)renderOfflineOptions();
 });
}
function renderOfflineOptions(message=''){
 const context=offlineContext;if(!context)return;
 const {game,source,homeKey}=context,record=downloads.get(game.id);
 context.shownRecord=record?.version+':'+record?.ready;
 const header='Offline play — '+game.title;
 const actions=[];
 let text=message||(!offlineManager.available?'This browser does not support safe offline downloads.':record?.ready?'Ready to play offline. ' + offlineSize(record.totalBytes)+' stored on this browser.':record?'This download is incomplete. Reconnect to repair it.':'Download this game once while connected, then play without internet.');
 if(offlineManager.available){
  if(record?.ready)actions.push(['play','Play offline',()=>launchOffline(game,source,homeKey,record.version),'Launch the verified download']);
  if(navigator.onLine)actions.push(['download',record?.ready?'Check for update':record?'Repair download':'Download for offline play',()=>inspectDownload(),'Check the release and download size']);
  if(record)actions.push(['remove','Remove download',confirmRemove,'Remove game files, not your saves']);
 }
 actions.push(['back','Back',leaveOffline]);
 offlineScreen(header,text,actions);
}
function cancelDownload(){
 if(!offlineOperation)return;
 offlineOperation.controller.abort();
 offlineText.textContent='Cancelling. Any existing verified download will be kept.';
 announceStatus(offlineText.textContent);
}
async function inspectDownload(){
 if(!offlineContext||offlineOperation)return;
 const context=offlineContext,{game}=context,controller=new AbortController();
 offlineOperation={controller};
 offlineScreen('Check download','Checking the verified release and its download size.',[['cancel','Cancel',cancelDownload]]);
 try{
  const result=await offlineManager.inspect(game.id,controller.signal);
  if(controller.signal.aborted)throw new DOMException('Download cancelled','AbortError');
  if(offlineContext!==context)return;
  const record=downloads.get(game.id);
  offlineOperation=null;
  if(record?.ready&&record.version===result.manifest.version){renderOfflineOptions('Your '+offlineSize(record.totalBytes)+' download is up to date.');return}
  // Consent is tied to the exact manifest hash and byte size. No assets are
  // downloaded until the player explicitly selects the confirmation.
  const size=offlineSize(result.manifest.totalBytes),label=record?'Update download':'Confirm download';
  offlineScreen('Confirm offline download',game.title+' requires '+size+'. Game files are stored on this browser for all players. '+(record?'Your previous working download stays available until the replacement is verified.':'Your game progress stays separate.'),[
   ['cancel','Cancel',()=>renderOfflineOptions()],['confirm',label,()=>installDownload(result.manifest.version,result.manifest.totalBytes),'Download '+size]
  ]);
 }catch(e){offlineOperation=null;if(offlineContext===context)renderOfflineOptions(controller.signal.aborted?'Download check cancelled.':e.message||'Download unavailable. Try again when connected.')}
}
function showTransfer(operation,{speak=true}={}){
 if(offlineOperation!==operation||operation.controller.signal.aborted)return;
 operation.confirming=false;
 offlineScreen('Downloading '+operation.title,operation.text,[['cancel','Cancel download',()=>askCancelTransfer(operation)]],{progress:operation.percent,speak});
}
function askCancelTransfer(operation){
 if(offlineOperation!==operation||operation.controller.signal.aborted||operation.confirming)return;
 operation.confirming=true;
 // The transfer continues while deciding. Keep downloading is first and the
 // neutral stop is preserved; a repeated selection cannot abort the transfer.
 offlineScreen('Cancel this download?','The download is still running. Cancelling discards this transfer. Any previous verified download and your saves are kept.',[
  ['keep','Keep downloading',()=>showTransfer(operation)],
  ['confirm-cancel','Yes, cancel download',()=>{if(offlineOperation!==operation||!operation.confirming)return;operation.confirming=false;cancelDownload();offlineScreen('Cancelling download','Cancelling. Any previous working download and your saves are kept.',[])}]
 ]);
}
async function installDownload(version,total){
 if(!offlineContext||offlineOperation)return;
 const context=offlineContext,{game}=context,controller=new AbortController();
 const operation={controller,title:game.title,text:'Downloading and verifying '+offlineSize(total)+'. Keep this page open.',percent:0,confirming:false};
 offlineOperation=operation;downloadRefresh++;
 showTransfer(operation);
 try{
  let shownStage='',shownPercent=-1,shownVerified=-1,shownAt=-Infinity,announcedPercent=0,announcedAt=performance.now(),announcedWorker=false;
  const record=await offlineManager.install(game.id,version,{signal:controller.signal,progress:({loaded,received,total,completed,fileCount,stage})=>{
   if(offlineContext!==context||controller.signal.aborted)return;
   // Show progress during a large asset, but only call it verified after
   // the hash and cache write finish. Avoid a DOM update per arriving chunk.
   const percentage=Math.floor(100*received/total),verified=Math.floor(100*loaded/total);
   const now=performance.now();
   if(stage===shownStage&&(percentage===shownPercent&&verified===shownVerified||now-shownAt<100))return;
   shownAt=now;shownStage=stage;shownPercent=percentage;shownVerified=verified;
   operation.percent=Math.min(completed===fileCount?100:99,percentage);
   operation.text=stage==='worker'?'Files verified. Preparing offline play…':'Received '+percentage+'% ('+offlineSize(received)+' of '+offlineSize(total)+'). '+completed+' of '+fileCount+' files verified.';
   if(operation.confirming)return;
   offlineProgress.value=operation.percent;offlineText.textContent=operation.text;
   // Screen readers hear useful milestones, not every file or visual update.
   // Do not interrupt the Hub narrator's selection speech.
   if(stage==='worker'&&!announcedWorker){
    announcedWorker=true;downloadAnnouncement.textContent='Files verified. Preparing offline play.';
   }else if(stage==='download'&&percentage>announcedPercent&&now-announcedAt>=5000&&(percentage>=announcedPercent+10||now-announcedAt>=15000)){
    announcedPercent=percentage;announcedAt=now;
    downloadAnnouncement.textContent='Download '+percentage+' percent received. '+verified+' percent verified.';
   }
  }});
  downloadRefresh++;downloads.set(game.id,{...record,ready:true});offlineOperation=null;
  if(offlineContext===context){renderOfflineOptions('Download verified. Ready to play offline. '+offlineSize(record.totalBytes)+' stored.');downloadAnnouncement.textContent='Download verified. Ready to play offline.';}
 }catch(e){offlineOperation=null;await refreshDownloads();if(offlineContext===context){renderOfflineOptions(controller.signal.aborted?'Download cancelled. Any previous working download is unchanged.':e.message||'Download failed. Please reconnect and try again.');downloadAnnouncement.textContent=offlineText.textContent;}}
}
function confirmRemove(){
 if(!offlineContext||offlineOperation)return;
 offlineScreen('Remove download?','Remove only the downloaded game files from this browser? Your saved progress and settings will not be deleted.',[
  ['cancel','Cancel',()=>renderOfflineOptions()],['confirm','Remove download',removeDownload]
 ]);
}
async function removeDownload(){
 if(!offlineContext||offlineOperation)return;
 const context=offlineContext,id=context.game.id;offlineOperation={controller:new AbortController()};downloadRefresh++;
 // The pointer deletion is short and atomic; do not offer a false Cancel
 // after a confirmed removal has started.
 offlineScreen('Removing download','Removing game files. Saved progress and settings are kept.',[]);
 try{await offlineManager.remove(id);downloadRefresh++;downloads.delete(id);offlineOperation=null;if(offlineMode())catalogue=offlineCatalogue();if(offlineContext===context)renderOfflineOptions('Download removed. Your saved progress is unchanged.')}
 catch(e){offlineOperation=null;await refreshDownloads();if(offlineContext===context)renderOfflineOptions(e.message||'Could not remove this download. Try again.')}
}
// The information screen is opened from a card, so leaving it returns there.
function closeGameInfo(){
 const target=infoReturn;infoReturn=null;
 show(target?.source==='home'?home:menu);
 if(!target)return;
 if(target.source==='home'){landOnChoice(buttons().find(b=>b.dataset.focusKey===target.homeKey)||buttons()[0]);return}
 const targetPage=pageForGame(visibleCatalogue(catalogue),target.id);
 if(targetPage>=0&&targetPage!==catalogueIndex){catalogueIndex=targetPage;renderCatalogue(catalogue)}
 const card=buttons().find(b=>b.dataset.game===target.id);
 if(card)landOnChoice(card);
}
const displayEnhancedVoice=v=>v[0].toUpperCase()+v.slice(1);
function voicePickerLabel(){
 if(prefs.enhancedSpeech)return 'Voice: '+displayEnhancedVoice(prefs.enhancedVoice)+' (Enhanced'+(prefs.pitch!==1?' — pitch requires device speech, using '+voiceSelectionLabel(speech.voices(),prefs):!enhancedPreview?.speechReady()?' — using '+voiceSelectionLabel(speech.voices(),prefs):'')+')';
 if(offlineMode()){
  const selected=voiceSelectionLabel(speech.voices(),prefs),local=speech.voices().filter(v=>v.localService===true);
  return 'Voice: '+selected+' (Device; '+(local.length?'offline uses a local voice':'speech unavailable offline')+')';
 }
 return 'Voice: '+voiceSelectionLabel(speech.voices(),prefs)+' (Device)';
}
async function cycleSpeechVoice(){
 if(previewBusy)return;
 const list=speech.voices();
 if(prefs.enhancedSpeech){
  const i=enhancedVoiceNames.indexOf(prefs.enhancedVoice);
  if(i<enhancedVoiceNames.length-1){prefs={...prefs,enhancedVoice:enhancedVoiceNames[i+1]};save();return}
  const first=nextVoicePreference(list,{voiceName:null});
  prefs={...prefs,...first,enhancedSpeech:false};save();return;
 }
 const next=nextVoicePreference(list,prefs);
 const currentName=voiceSelectionLabel(list,prefs);
 const wraps=!next||next.voiceIndex===0||next.voiceName===currentName;
 if(!wraps){prefs={...prefs,...next};save();return}
 if(!enhancedPreview?.previewReady()){
  if(next){prefs={...prefs,...next};save()}
  else {advancedPage='enhanced';renderAdvanced();reset();announceStatus('Download enhanced voices to add them to the voice selector.')}
  return;
 }
 stop();const id=++previewEpoch;previewBusy=true;
 try{
  await enhancedPreview.unlockAudio();
  if(id!==previewEpoch)return;
  prefs={...prefs,enhancedSpeech:true,enhancedVoice:'eleanor',pitch:1};save();
 }catch{if(id===previewEpoch){previewBusy=false;schedule();announceStatus('Enhanced audio unavailable. Device speech remains active.')}}
}
function renderAdvanced(){
 advancedControls.replaceChildren();
 advancedTitle.textContent=({display:'Display options',speech:'Speech options',enhanced:'Enhanced voice downloads',scan:'Advanced scanning'})[advancedPage];
 const toggle=(key,label)=>button(advancedControls,label+': '+(prefs[key]?'On':'Off'),()=>{prefs={...prefs,[key]:!prefs[key]};save()});
 const cycle=(key,values,label,format=String)=>button(advancedControls,label+': '+format(prefs[key]),()=>{prefs={...prefs,[key]:values[(values.indexOf(prefs[key])+1)%values.length]};save()});
 const nav=(page,label)=>button(advancedControls,label,()=>{advancedPage=page;renderAdvanced();reset()});
 if(advancedPage==='display'){
  toggle('highContrast','High contrast');toggle('largeText','Larger text');toggle('reducedMotion','Reduced motion');cycle('highlight',['yellow','cyan','white','pink'],'Highlight colour');
  nav('speech','Speech options');nav('scan','Scanning options');
 }else if(advancedPage==='speech'){
  const voiceButton=button(advancedControls,voicePickerLabel(),cycleSpeechVoice,'Cycle device and downloaded enhanced voices');
  voiceButton.dataset.voicePicker='true';
  cycle('rate',[0.5,0.75,1,1.25,1.5,2],'Speech speed',v=>v+'×');
  cycle('volume',[0.25,0.5,0.75,1],'Speech volume',v=>Math.round(v*100)+'%');
  cycle('pitch',[0.5,0.75,1,1.25,1.5],'Speech pitch');
  button(advancedControls,'Test speech',()=>{stop();say('Welcome to the game hub.',schedule)});
  nav('enhanced','Enhanced voices');
  nav('display','Display options');
 }else if(advancedPage==='enhanced'){
  cycle('enhancedVoice',enhancedVoiceNames,'Enhanced voice',v=>v[0].toUpperCase()+v.slice(1));
  button(advancedControls,'Enhanced hub speech: '+(prefs.enhancedSpeech?'On':'Off'),()=>{if(prefs.enhancedSpeech){prefs={...prefs,enhancedSpeech:false};save();return}if(!enhancedPreview?.previewReady()){announceStatus('Download voices first.');return}stop();const id=++previewEpoch;previewBusy=true;enhancedPreview.unlockAudio().then(()=>{if(id!==previewEpoch)return;prefs={...prefs,enhancedSpeech:true};save();announceStatus('Enhanced hub speech enabled.')},()=>{if(id!==previewEpoch)return;previewBusy=false;schedule();announceStatus('Audio unavailable. Device speech remains active.')})},'Uses device speech if enhanced audio is unavailable. Pitch other than 1 uses device speech.');
  if(enhancedPreview?.previewReady()){
   // A completed download is information, not another selectable scan stop.
   const note=document.createElement('p');note.textContent='Enhanced voices downloaded and ready to use.';
   note.setAttribute('role','status');note.className='enhanced-download-status';
   advancedControls.append(note);
  }else button(advancedControls,'Download enhanced voices',downloadEnhanced,'Optional download (up to 17 MB uncompressed).');
  button(advancedControls,'Preview selected voice',testEnhanced,enhancedPreview?.previewReady()?'Play sample':'Download voices first');
  nav('speech','Speech options');
 }else{
  if(prefs.enhancedSpeech)button(advancedControls,'Wait for speech: On',()=>say('Enhanced voices always finish speaking before automatic scanning advances.'),'Required for enhanced voices');else toggle('waitForSpeech','Wait for speech');cycle('parking',['off','chosen','auto'],'Scan parking');cycle('loopsBeforeParking',[1,2,3],'Loops before parking');
  keyboardSetting(advancedControls,renderAdvanced);
  nav('display','Display options');nav('speech','Speech options');
 }
 button(advancedControls,'Back to settings',()=>{renderSettings();show(settings)});
}
// Voice enumeration is asynchronous on several browsers. Update the label
// in place, without resetting focus, scan timing, or saved profile settings.
function refreshVoicePicker(){
 const b=advancedControls.querySelector('[data-voice-picker]');
 if(!b)return;
 const label=voicePickerLabel();
 b.querySelector('strong').textContent=label;
 b.dataset.speech=spokenScanLabel(label);
 b.dataset.status=label+' — Cycle device and downloaded enhanced voices';
}
try{window.speechSynthesis?.addEventListener?.('voiceschanged',refreshVoicePicker)}catch{}
function openTutorial(fromSetup=false){
 tutorialBackToSetup=fromSetup===true;lesson=0;lessonMode=prefs.autoScan;renderTutorial();show(tutorial);readLesson();
}
function readLesson(){stop();say(tutorialTitle.textContent+'. '+tutorialText.textContent,schedule)}
function goLesson(n){if(n===4&&lesson===3)award(lessonMode?'tutorial-one':'tutorial-two');lesson=n;renderTutorial();reset();readLesson()}
function renderTutorial(){
 tutorialControls.replaceChildren();tutorialProgress.textContent=lesson===0?'Choose a practice mode':lesson===4?'Practice complete':'Step '+lesson+' of 3';
 const add=(label,action,description='')=>button(tutorialControls,label,action,description);
 if(lesson===0){
  tutorialTitle.textContent='Learn your switches';tutorialText.textContent=tutorialBackToSetup?'Choose one-switch or two-switch practice. Practice does not change your saved controls.':'Choose Set up switches to change your controls, or practise without saving changes. Your current mode is used to choose a practice mode.';
  if(!tutorialBackToSetup)add('Set up switches',()=>openSwitchSetup(tutorial),'Choose and test the controls for your games');
  add('Practise one switch',()=>{lessonMode=true;goLesson(1)});
  add('Practise two switches',()=>{lessonMode=false;goLesson(1)});
 }else if(lesson===1){
  tutorialTitle.textContent='Find the target';tutorialText.textContent=lessonMode?'Wait for the highlight to reach Select me, then press your switch.':'Press Next switch to move the highlight to Select me, then press Select switch.';
  add('Select me',()=>goLesson(2));
 }else if(lesson===2){
  tutorialTitle.textContent='Choose the correct item';tutorialText.textContent='Find and select the target labelled Star. '+(lessonMode?'Wait for the highlight to move.':'Press Next switch to move the highlight.')+' If you select another item, try again.';
  const retry=()=>{stop();say('Try again. Select Star.',schedule)};
  add('Circle',retry);add('Star',()=>goLesson(3));add('Square',retry);
 }else if(lesson===3){
  tutorialTitle.textContent='Return safely';tutorialText.textContent=lessonMode?'The highlight cycles through the choices, including a blank stop. Wait for Finish practice to light up, then press your switch.':'The highlight cycles through the choices, including a blank stop. Press Next switch to move past the blank stop, then Select switch on Finish practice.';
  add('Finish practice',()=>goLesson(4));
 }else{
  tutorialTitle.textContent='Well done!';tutorialText.textContent='You have practised finding and selecting targets. Your saved accessibility settings have not changed. You can practise again or return to the games.';
  add('Practise again',()=>{lessonMode=prefs.autoScan;goLesson(0)});
 }
 add('Repeat instructions',readLesson);
 add(tutorialBackToSetup?'Back to switch setup':'Back to games',()=>{if(tutorialBackToSetup){renderSwitchSetup();show(switchSetup)}else show(rootPanel)});
}
function award(event,id){
 achievements=achievementEvent(achievements,profiles.selected,event,id,catalogue);
 store('switch-hub-achievements-v1',achievements);
}
function renderAchievements(){
 achievementControls.replaceChildren();
 const p=achievements[profiles.selected],earned=new Set(earnedMilestones(p).map(m=>m.id));
 achievementSummary.textContent=p.visible?'Your personal milestones. No scores, deadlines or competition.':'Milestones are hidden. You can show them again whenever you wish.';
 if(p.visible&&achievementGame!==null){
  renderGameAwards();return;
 }
 if(p.visible){
  for(const m of milestones.slice(achievementPage*3,achievementPage*3+3)){
   const label=m.title+' — '+(earned.has(m.id)?'Earned':'Not yet earned');
   button(achievementControls,label,()=>{stop();say(label+'. '+m.description,schedule)},m.description);
  }
  button(achievementControls,achievementPage+1<Math.ceil(milestones.length/3)?'More milestones':'First milestones',()=>{achievementPage=(achievementPage+1)%Math.ceil(milestones.length/3);renderAchievements();reset()}).dataset.focusKey='page';
 }
 if(p.visible&&catalogue.some(g=>g.achievements?.length))button(achievementControls,'Game achievements',()=>{achievementGame='';gameListPage=0;renderAchievements();reset()});
 button(achievementControls,p.visible?'Hide milestones':'Show milestones',()=>{award('visibility');achievementPage=0;renderAchievements();reset()}).dataset.focusKey='visibility';
 button(achievementControls,'Back to games',()=>show(rootPanel));
}
function renderGameAwards(){
 const entries=catalogue.filter(g=>!g.unavailable&&g.achievements?.length);
 const back=()=>{achievementGame=null;achievementPage=0;renderAchievements();reset()};
 if(!achievementGame){
  achievementSummary.textContent='Choose a game to view its achievements.';
  for(const g of entries.slice(gameListPage*3,gameListPage*3+3)){
   const count=g.achievements.filter(a=>gameAwards[profiles.selected].includes(g.id+':'+a.id)).length;
   button(achievementControls,g.title,()=>{achievementGame=g.id;achievementPage=0;renderAchievements();reset()},count+' of '+g.achievements.length+' earned').dataset.speech=gameScanLabel(g);
  }
  if(entries.length>3)button(achievementControls,'More games',()=>{gameListPage=(gameListPage+1)%Math.ceil(entries.length/3);renderAchievements();reset()});
  button(achievementControls,'Back to personal milestones',back);
  return;
 }
 const g=entries.find(x=>x.id===achievementGame);
 if(!g){back();return}
 achievementSummary.textContent=g.title+' — personal game achievements';
 for(const a of g.achievements.slice(achievementPage*3,achievementPage*3+3)){
  const label=a.title+' — '+(gameAwards[profiles.selected].includes(g.id+':'+a.id)?'Earned':'Not yet earned');
  button(achievementControls,label,()=>{stop();say(label+'. '+a.description,schedule)},a.description);
 }
 if(g.achievements.length>3)button(achievementControls,'More achievements',()=>{achievementPage=(achievementPage+1)%Math.ceil(g.achievements.length/3);renderAchievements();reset()});
 button(achievementControls,'Back to game achievements',()=>{achievementGame='';renderAchievements();reset()});
 button(achievementControls,'Back to personal milestones',back);
}
function sendGameAwards(){
 if(!active)return;
 frame.contentWindow.postMessage({type:'hub-achievements-state',unlocked:(active.achievements??[]).filter(a=>gameAwards[profiles.selected].includes(active.id+':'+a.id)).map(a=>a.id)},location.origin);
}
// Only the current player's history is consulted. In offline mode, an old
// online catalogue entry is not enough: the download must still be verified.
function recentPlayableEntries(){
 const available=visibleCatalogue(catalogue,null).filter(g=>!g.unavailable);
 return history[profiles.selected].map(id=>available.find(g=>g.id===id)).filter(Boolean);
}
function renderRecent(){
 recentControls.replaceChildren();
 const entries=recentPlayableEntries();
 recentNote.textContent=entries.length?'Launch a recently played game. Saved progress, if any, is managed by the game.':offlineMode()?'No recently played downloads are ready for this player. Choose a downloaded game or reconnect.':'No recently launched games for this player.';
 entries.forEach((g,i)=>{button(recentControls,(i===0?'Play again: ':'')+g.title,()=>launch(g,'recent'),i===0?'Most recently launched':'Launch game again').dataset.speech=gameScanLabel(g,{action:'Play again'});});
 button(recentControls,'Back to games',()=>show(rootPanel));
}
function renderGenres(){
 genreControls.replaceChildren();
 const genres=catalogueGenres(visibleCatalogue(catalogue,null));
 const pages=Math.max(1,Math.ceil(genres.length/4));genrePage=Math.min(genrePage,pages-1);
 // A filter change is a new gallery, so it starts at its first card in every
 // input mode, as paging does: nobody restarts at the top of the navigation and
 // presses through seven choices to reach the games they just filtered to.
 const choose=genre=>{
  catalogueGenre=genre;catalogueIndex=0;show(menu);
  const message=genre==='downloaded'||offlineMode()&&!genre?'Showing downloaded games.':genre?'Showing '+genre+' games.':'Showing all games.';
  const firstCard=buttons().find(b=>b.classList.contains('comic-game'));
  if(keyboardMode()){
   if(firstCard){lastFocus=null;firstCard.focus({preventScroll:true});markPassive(firstCard)}
   announceStatus(message);say(message,schedule);
  }else if(autoMode()){
   startAtGallery=true;announceStatus(message);say(message,schedule);
  }else{
   const position=firstCard?buttons().indexOf(firstCard):-1;
   if(position>=0){index=position;paint()}
   announceStatus(message);
   say(message,()=>{if(firstCard?.isConnected)sayLabel(firstCard.dataset.speech||firstCard.textContent,prefs.waitForSpeech?schedule:()=>{});else schedule()});
  }
 };
 button(genreControls,'All games',()=>choose(null),offlineMode()?'Show all playable downloaded games':'Show every game');
 if(!offlineMode()&&[...downloads.values()].some(r=>r.ready))button(genreControls,'Downloaded games',()=>choose('downloaded'),'Show games ready for offline play').setAttribute('aria-pressed',String(catalogueGenre==='downloaded'));
 for(const genre of genres.slice(genrePage*4,genrePage*4+4)){
  const n=visibleCatalogue(catalogue,genre).length;
  button(genreControls,genre,()=>choose(genre),n+' '+(n===1?'game':'games')).setAttribute('aria-pressed',String(catalogueGenre===genre));
 }
 if(genrePage>0)button(genreControls,'Previous genres',()=>{genrePage--;renderGenres();reset()}).dataset.focusKey='genre-prev';
 if(genrePage+1<pages)button(genreControls,'More genres',()=>{genrePage++;renderGenres();reset()}).dataset.focusKey='genre-next';
 button(genreControls,'Back to games',()=>show(rootPanel));
}

function openPendingSharedGame(final=false){
 if(pendingSharedGame===null)return;
 if(panel!==menu||active){pendingSharedGame=null;return}
 const game=visibleCatalogue(catalogue,null).find(g=>g.id===pendingSharedGame&&!g.hidden&&!g.unavailable);
 if(game){
  pendingSharedGame=null;catalogueGenre=null;catalogueIndex=Math.max(0,pageForGame(visibleCatalogue(catalogue),game.id));
  showGameInfo(game);
 }else if(final){
  pendingSharedGame=null;announceStatus('This shared game is unavailable. Choose a game from the library.');say(status.textContent,schedule);
 }
}
function openLibrary(){
 catalogueGenre=null;catalogueIndex=0;show(menu);
 // The initial library scan starts with the games, not the utilities.
 const first=buttons().find(b=>b.dataset.game);
 if(keyboardMode()){if(first)landOnChoice(first)}
 else if(autoMode()){startAtGallery=true;schedule()}
 else if(first)landOnChoice(first);
}
function suggestGame(exclude=null){
 const ready=catalogue.filter(g=>!g.unavailable&&g.id!==exclude);
 const unplayed=ready.filter(g=>!achievements[profiles.selected]?.played?.includes(g.id));
 const choices=unplayed.length?unplayed:ready;
 if(!choices.length){announceStatus(catalogueLoading?'Games are still loading. Try again shortly.':'No games are available for a suggestion.');say(status.textContent);return}
 showGameInfo(choices[Math.floor(Math.random()*choices.length)],'home','home-surprise');
}
function renderHome(){
 home.replaceChildren();
 const intro=document.createElement('div');intro.className='station-intro';
 const title=document.createElement('h2');title.id='home-title';title.textContent='Ready to play?';
 const subtitle=document.createElement('p');subtitle.textContent='Pick up where you left off, find a new game, or try something unexpected.';
 intro.append(title,subtitle);home.append(intro);
 const grid=document.createElement('div');grid.className='station-actions';home.append(grid);
 const lastId=history[profiles.selected][0],offline=offlineMode();
 const last=offline?recentPlayableEntries()[0]:catalogue.find(g=>g.id===lastId&&!g.unavailable);
 const card=(label,action,description,cls,kicker,icon,key)=>{
  const b=button(grid,label,action,description,icon);b.classList.add('station-card',cls);b.dataset.focusKey=key;b.dataset.status=label;
  const eyebrow=document.createElement('span');eyebrow.className='station-kicker';eyebrow.textContent=kicker;eyebrow.setAttribute('aria-hidden','true');b.prepend(eyebrow);
  const descriptionNode=b.querySelector('small');if(descriptionNode){b.insertBefore(document.createTextNode(' '),descriptionNode);b.setAttribute('aria-labelledby',b.getAttribute('aria-labelledby')+' '+descriptionNode.id);b.removeAttribute('aria-describedby')}
  return b;
 };
 if(last){
  const again=card(last.title,()=>{
   const g=recentPlayableEntries().find(c=>c.id===last.id);
   if(g){launch(g,'home','home-primary');return}
   renderRecent();show(recentPanel);
  },gameCatalogueSummary(last)+(offline?' Downloaded for offline play.':'')+' Continue your saved game if available.','station-primary','Continue playing','▷','home-primary');
  again.dataset.speech=gameScanLabel(last,{action:offline?'Play offline':'Play again'});
  card('Choose a game',openLibrary,'Browse the game library or find your favourite genre.','station-library','Discover','▤','home-library');
 }else if(offline&&!catalogueLoading){
  const ready=visibleCatalogue(catalogue,null).length>0;
  card('Choose a game',openLibrary,ready?'No recently played downloads are ready. Choose one from your downloaded games.':'No playable downloads. Reconnect to download or repair games.','station-primary','Downloaded games','▷','home-primary');
  card('Start here',openTutorial,'Set up or practise with one or two switches.','station-library','Learn your switches','▤','home-library');
 }else if(lastId){
  if(catalogueLoading){
   // No actionable or spoken placeholder: the real game becomes a switch stop
   // only when the validated catalogue supplies its title and launch route.
   const loading=document.createElement('div');loading.className='station-card station-primary station-loading';
   const kicker=document.createElement('span');kicker.className='station-kicker';kicker.textContent='Continue playing';
   const label=document.createElement('strong');label.textContent='Loading your last game…';
   const detail=document.createElement('small');detail.textContent='You can choose a game or use the player tools while we get it ready.';
   loading.append(kicker,label,detail);grid.append(loading);
  }else{
   card('Recently played',()=>{renderRecent();show(recentPanel)},'Your last game is unavailable. Check your recent games or choose another.','station-primary','Your games','▷','home-recent');
  }
  card('Choose a game',openLibrary,'Browse the game library or find your favourite genre.','station-library','Discover','▤','home-library');
 }else{
  card('Choose a game',openLibrary,'Browse the game library and find something you enjoy.','station-primary','Discover','▷','home-primary');
  card('Start here',openTutorial,'Set up or practise with one or two switches.','station-library','Learn your switches','▤','home-library');
 }
 card('Surprise me',()=>suggestGame(),'Find something different, starting with games you have not tried.','station-surprise','Something new','✧','home-surprise');
 const tools=document.createElement('nav');tools.className='station-tools';tools.setAttribute('aria-label','Player tools and help');home.append(tools);
 button(tools,'Select profile',()=>{renderProfiles();show(profilePanel)},'Choose your player');
 button(tools,'Achievements',()=>{achievementPage=0;achievementGame=null;gameListPage=0;renderAchievements();show(achievementPanel)},'Personal milestones');
 button(tools,'Accessibility settings',()=>{renderSettings();show(settings)},'Switch and speech preferences');
 button(tools,'About',openAbout,'Accessibility and feedback');
}
let libraryObserver=null;
function updatePreviewTabStop(preview){
 // This noninteractive preview is never a switch stop. If enlarged or spaced
 // text makes it scroll, native keyboard users can focus and scroll it.
 if(preview.getClientRects().length&&(preview.scrollHeight>preview.clientHeight||preview.scrollWidth>preview.clientWidth))preview.tabIndex=0;
 else preview.removeAttribute('tabindex');
}
function updateLibraryPreview(choice){
 const preview=menu.querySelector('.console-preview');if(!preview)return;
 const available=visibleCatalogue(catalogue);
 const candidate=choice?.dataset?.game&&available.find(g=>g.id===choice.dataset.game);
 const fallback=menu.querySelector('.comic-game')?.dataset.game;
 const game=candidate||available.find(g=>g.id===fallback);
 if(!game){preview.replaceChildren();const p=document.createElement('p');p.textContent=catalogueLoading?'Loading game library…':'Choose a genre or return Home.';preview.append(p);updatePreviewTabStop(preview);return}
 // Keep the last preview while navigating utility choices; a new title replaces
 // it, never stealing focus or extending the scan dwell.
 if((!candidate&&preview.dataset.previewGame)||preview.dataset.previewGame===game.id){updatePreviewTabStop(preview);return}
 preview.dataset.previewGame=game.id;
 preview.replaceChildren();
 const el=(tag,cls,text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n};
 preview.append(el('p','preview-kicker','In focus'));
 if(!game.unavailable&&consoleWide.matches){
  const stage=el('div','console-art-stage');const img=document.createElement('img');img.alt='';img.className='console-art';stage.append(img);preview.append(stage);img.onload=()=>stage.style.setProperty('--preview-background','url('+JSON.stringify(img.currentSrc||img.src)+')');loadCover(img,game,()=>stage.remove());
 }
 preview.append(el('h3','preview-title',game.title),el('p','preview-genres',gameGenres(game).join(' · ')),el('p','preview-description',game.unavailable?'Unavailable. Select to try again.':gameCatalogueSummary(game)));
 const hint=el('p','preview-hint',game.unavailable?'Select to retry.':'Choose a title to see game information →');preview.append(hint);
 libraryObserver?.disconnect();libraryObserver=new ResizeObserver(()=>updatePreviewTabStop(preview));libraryObserver.observe(preview);for(const child of preview.children)libraryObserver.observe(child);updatePreviewTabStop(preview);requestAnimationFrame(()=>updatePreviewTabStop(preview));
}
const narrowMenu=matchMedia('(max-width:600px)');
const roomyMenu=matchMedia('(min-width:1100px) and (min-height:760px)');
const microLandscape=matchMedia('(min-width:601px) and (max-width:720px) and (max-height:400px)');
const shortLandscape=matchMedia('(min-width:601px) and (max-height:500px)');
const consoleWide=matchMedia('(min-width:1001px) and (min-height:501px)');
const shortConsole=matchMedia('(min-width:1001px) and (min-height:501px) and (max-height:550px)');
const tinyLandscape=matchMedia('(min-width:601px) and (max-height:400px)');
const portraitLayout=()=>narrowMenu.matches?portraitCatalogueLayout(innerWidth,innerHeight,prefs.largeText):null;
const layoutKey=()=>JSON.stringify(portraitLayout());
const capacity=()=>narrowMenu.matches?portraitLayout().capacity:microLandscape.matches?2:tinyLandscape.matches||shortConsole.matches?4:roomyMenu.matches&&!prefs.largeText?9:6;
let galleryCapacity=capacity(),galleryLayoutKey=layoutKey();
function pageForGame(list,id){
 const position=list.findIndex(g=>g.id===id);
 return position<0?-1:Math.floor(position/catalogueSize(list.length,capacity()));
}
function renderCatalogue(list){
 const portrait=portraitLayout();
 galleryCapacity=capacity();galleryLayoutKey=layoutKey();
 libraryObserver?.disconnect();menu.replaceChildren();
 const last=history[profiles.selected].map(id=>list.find(g=>g.id===id&&!g.unavailable)).find(Boolean);
 const filtered=visibleCatalogue(list);
 const page=cataloguePage(filtered,catalogueIndex,galleryCapacity);catalogueIndex=page.index;
 const el=(tag,cls,text='')=>{const node=document.createElement(tag);node.className=cls;node.textContent=text;return node};
 // The first scan pass reaches play sooner: setup and genre choices first,
 // then the library, then less frequently used account/help tools.
 const nav=el('nav','comic-navigation library-quick');nav.setAttribute('aria-label','Start and browse');
 menu.append(nav);
 button(nav,'Start here',openTutorial,'Set up or practise with one or two switches','▷');
 button(nav,'Select profile',()=>{renderProfiles();show(profilePanel)},'Choose your player and saved preferences','♙');
 if(last)button(nav,'Recently played',()=>{renderRecent();show(recentPanel)},'Last played: '+last.title,'↻').dataset.returnRecent='true';
 if(list.length>6||catalogueGenre||!offlineMode()&&[...downloads.values()].some(r=>r.ready))button(nav,'Browse by genre',()=>{genrePage=0;renderGenres();show(genrePanel)},'Find games by type; choose All games to clear a filter','▤');
 const gallery=el('section','comic-gallery');gallery.setAttribute('aria-label','Browse games');
 const heading=el('div','library-heading');
 heading.append(el('h2','comic-heading',catalogueGenre==='downloaded'||offlineMode()&&!catalogueGenre?'Downloaded games':catalogueGenre?catalogueGenre+' games':'Your game library'));
 const count=el('p','library-count',catalogueLoading&&!filtered.length?'Loading games…':filtered.length+' '+(filtered.length===1?'game':'games')+(page.pages>1?' · Page '+(page.index+1)+' of '+page.pages:''));
 heading.append(count);gallery.append(heading);
 const consoleBody=el('div','console-body');gallery.append(consoleBody);
 const cards=el('div','comic-cards');cards.dataset.capacity=String(galleryCapacity);
 if(portrait){cards.dataset.density=portrait.density;cards.dataset.hideGenres=String(portrait.hideGenres)}
 consoleBody.append(cards);
 const preview=el('aside','console-preview');preview.setAttribute('aria-label','Game preview');consoleBody.append(preview);menu.append(gallery);
 for(const g of page.entries){
  const unavailable=g.unavailable?(navigator.onLine?'Unavailable. Select to try again':'Unavailable offline'):'';
  const downloaded=downloadedOnly()&&g.offlineReady;
   const fullSummary=g.offlineInstalled&&!g.offlineReady?'Download needs repair':unavailable||gameCatalogueSummary(g);
  const summary=!unavailable&&portrait?.density==='short'?fullSummary.split(/(?<=\.)\s+/)[0]:fullSummary;
  const b=button(cards,g.title,()=>{pendingSharedGame=null;if(g.unavailable&&!g.offlineInstalled){void retryGame(g);return}showGameInfo(g)},summary);
  b.classList.add('comic-game');b.dataset.ordinal=String(filtered.indexOf(g)+1).padStart(2,'0');b.dataset.game=g.id;b.dataset.status=g.title+(downloaded?' — Downloaded for offline play':unavailable?' — '+unavailable:'');if(g.unavailable)b.dataset.unavailable='true';b.dataset.speech=gameScanLabel(g,{unavailable:g.unavailable})+(g.offlineReady?'. Downloaded for offline play':g.offlineInstalled?'. Download needs repair':g.unavailable&&navigator.onLine?'. Select to try again':'');
   if(downloaded)b.querySelector('strong').append(' ',el('span','offline-badge','Offline'));
  const blurb=b.querySelector('small');if(blurb)blurb.className='game-blurb';
  b.removeAttribute('aria-describedby');
  const genres=gameGenres(g);
  // On compact cards, keep hidden genres as a description rather than inserting them between the visible title and summary in the accessible name.
  b.setAttribute('aria-description',g.unavailable?'Select to retry when online.':((portrait?.hideGenres&&genres.length)?'Genres: '+genres.join(', ')+'. ':'')+'Open game information.');
  if(blurb)b.insertBefore(document.createTextNode(' '),blurb);
  if(!g.unavailable&&!portrait?.hideGenres){
   // Include visible genre text in the accessible name after the title and summary (WCAG 2.5.3).
   if(gameGenres(g).length){const tags=el('span','genre-tags');const titleId=b.querySelector('strong').id;tags.append(...gameGenres(g).flatMap((name,i)=>{const tag=el('span','genre-tag',name);tag.id=titleId+'-genre-'+i;return [' ',tag]}));b.setAttribute('aria-labelledby',[b.getAttribute('aria-labelledby'),...[...tags.children].map(tag=>tag.id)].join(' '));b.insertBefore(tags,blurb);b.insertBefore(document.createTextNode(' '),blurb)}
  }
  if(blurb){const refs=b.getAttribute('aria-labelledby').split(' ');b.setAttribute('aria-labelledby',shortLandscape.matches?[refs[0],blurb.id,...refs.slice(1)].join(' '):[...refs,blurb.id].join(' '))}
 }
 if(page.pages>1){
  const paging=el('div','comic-paging');cards.append(paging);
  const go=offset=>{
   pendingSharedGame=null;catalogueIndex=(page.index+offset+page.pages)%page.pages;
   renderCatalogue(list);reset();
   // Every new page starts at its first card, in each input mode: automatic
   // scanning once the page announcement has been read (later scan cycles still
   // follow the full menu order), manual scanning and keyboard navigation now.
   const message='Page '+(catalogueIndex+1)+' of '+page.pages;
   const firstCard=buttons().find(b=>b.classList.contains('comic-game'));
   if(keyboardMode()){
    if(firstCard){lastFocus=null;firstCard.focus({preventScroll:true});markPassive(firstCard)}
    announceStatus(message);say(message,schedule);
   }else if(autoMode()){
    startAtGallery=true;
    announceStatus(message);say(message,schedule);
   }else{
    const position=firstCard?buttons().indexOf(firstCard):-1;
    if(position>=0){index=position;paint()}
    // With speech off the status line is all a player has until they press Next,
    // so name the card the highlight now sits on as well as the page.
    announceStatus(message+(firstCard?.dataset.speech?' — '+firstCard.dataset.speech:''));
    // Name the card now under the highlight, as automatic scanning does.
    say(message,()=>{if(firstCard?.isConnected)sayLabel(firstCard.dataset.speech||firstCard.textContent,prefs.waitForSpeech?schedule:()=>{});else schedule()});
   }
  };
  if(page.index>0)button(paging,'Previous games',()=>go(-1),'Previous page of games','←').classList.add('comic-prev');
  const lastPage=page.index===page.pages-1;
  button(paging,(lastPage?'Back to first page':'More games')+' ('+(page.index+1)+'/'+page.pages+')',()=>go(1),lastPage?'Back to the first page of games':'Next page of games','→').classList.add('comic-more');
 }else if(!page.entries.length){
  const message=catalogueLoading?'Loading games…':downloadedOnly()?(catalogueGenre&&catalogueGenre!=='downloaded'?'No downloaded games in this genre. Choose Browse by genre to return to all downloaded games.':'No playable downloads. Reconnect to download or repair games in Offline options.'):catalogueGenre?'No games in this genre. Choose Browse by genre to return to all games.':'No games available. Try reloading the Hub.';
  const notice=el('p','comic-future',message);notice.setAttribute('role','status');cards.append(notice);
 }
 

 const tools=el('nav','comic-navigation library-tools');tools.setAttribute('aria-label','Player tools and help');
 button(tools,'Achievements',()=>{achievementPage=0;achievementGame=null;gameListPage=0;renderAchievements();show(achievementPanel)},'Optional private milestones and game achievements','☆');
 button(tools,'Accessibility settings',()=>{renderSettings();show(settings)},'Switch and speech preferences','⚙');
 button(tools,'About',openAbout,'Accessibility and feedback','ⓘ');
 button(tools,'Home',()=>show(home),'Return to Play Station','⌂');
 menu.append(tools);
 updateLibraryPreview();
}

// Re-page only when the number of available slots changes. Keep the scanned or
// focused game visible through rotation; never reset the scan timer on resize.
function resizeCatalogue(){
 if(panel!==menu||active)return;
 if(galleryCapacity===capacity()){redrawMenu();return}
 const anchor=menu.querySelector('.comic-game.scanned')||menu.querySelector('.comic-game:focus')||menu.querySelector('.comic-game');
 if(anchor)catalogueIndex=Math.max(0,pageForGame(visibleCatalogue(catalogue),anchor.dataset.game));
 redrawMenu();
}
for(const query of [narrowMenu,roomyMenu,tinyLandscape,microLandscape,shortLandscape,consoleWide,shortConsole])query.addEventListener('change',resizeCatalogue);
window.addEventListener('resize',()=>{if(galleryLayoutKey!==layoutKey()||galleryCapacity!==capacity())resizeCatalogue()});
renderCatalogue([]);renderHome();home.hidden=startsInLibrary;menu.hidden=!startsInLibrary;
if('serviceWorker' in navigator)navigator.serviceWorker.register(new URL('offline-worker.js',document.baseURI)).catch(()=>{});
let catalogueEpoch=0;
// The catalogue can change at any moment. Keep the highlighted choice, pause and
// parking exactly as the player left them; pending timers and speech carry on.
function redrawRoot(){if(panel===menu)return redrawMenu();if(panel===home){const key=buttons()[index]&&focusKey(buttons()[index]);renderHome();restoreFocus();index=key?buttons().findIndex(b=>focusKey(b)===key):-1;paint();if(parked)announceStatus('Scanning parked. Press your switch to resume.');else if(braked)announceStatus('Scanning paused')}}
function redrawMenu(){
 const current=buttons()[index],key=current&&focusKey(current);
 renderCatalogue(catalogue);restoreFocus();
 index=key?buttons().findIndex(b=>focusKey(b)===key):-1;
 paint();
 if(parked)announceStatus('Scanning parked. Press your switch to resume.');
 else if(braked)announceStatus('Scanning paused');
}
// Games found by discovery have no details to show until their manifest arrives, so
// one that is slow is asked for again, more patiently, and joins the list then.
let slowGames=[],indexMissing=false;
const readIndex=(path,ms)=>fetch(new URL(path,document.baseURI),{cache:'no-store',signal:AbortSignal.timeout(ms)}).then(r=>{if(!r.ok)throw Error('Index unavailable');return r.json()}).catch(()=>null);
async function catalogueEntries(timeout){
 const [extra,coverIndex]=await Promise.all([readIndex('catalogue-index.json',timeout),readIndex('cover-index.json',Math.min(timeout,1500))]);
 const entries=publicEntries(extra,coverIndex,location.origin);
 return {entries:[...entries,...previewGames(location.search).filter(g=>!entries.some(e=>e.id===g.id))],missing:!Array.isArray(extra)};
}
async function findSlowGames(epoch,delays=[2000,5000,15000]){
 if(!delays.length||!slowGames.length&&!indexMissing)return;
 await new Promise(resolve=>setTimeout(resolve,delays[0]));
 if(!navigator.onLine||epoch!==refreshEpoch)return;
 let wanted=slowGames,missing=indexMissing;
 if(missing){
  const next=await catalogueEntries(15000);missing=next.missing;
  // Games already answered for, including any that opted out, are not asked again.
  wanted=[...wanted,...next.entries.filter(e=>!askedGames.has(e.id))];
 }
 const failed=[],found=await loadCatalogue(location.origin,fetch,wanted,{failed,timeout:15000});
 if(epoch!==refreshEpoch)return;
 wanted.forEach(e=>askedGames.add(e.id));slowGames=failed;indexMissing=missing;
 const fresh=found.filter(g=>!catalogue.some(c=>c.id===g.id));
 if(catalogueOffline&&found.some(g=>!g.unavailable)){catalogueOffline=false;void refreshCatalogue();return}
 if(fresh.length){catalogue=[...catalogue,...fresh].sort(byTitle);if(!active&&(panel===menu||panel===home))redrawRoot()}
 return findSlowGames(epoch,delays.slice(1));
}
let refreshEpoch=0,askedGames=new Set();
let triedSnapshot=false;
async function refreshCatalogue(){
 const epoch=++catalogueEpoch,refresh=++refreshEpoch,failed=[];
 // First visit: render the validated published snapshot before any individual
 // game request. The opt-in, current version and launch path are rechecked
 // in the background and on any launch that uses a snapshot button.
 if(!triedSnapshot&&navigator.onLine&&!new URLSearchParams(location.search).has('preview')){
  triedSnapshot=true;
  const raw=await readIndex('catalogue-snapshot.json',1500);
  if(epoch!==catalogueEpoch)return;
  const initial=snapshotCatalogue(raw,location.origin);
  if(initial){
   catalogueOffline=false;catalogueLoading=false;catalogue=initial;
   if(!active&&(panel===menu||panel===home))redrawRoot();
   openPendingSharedGame();
   await new Promise(resolve=>setTimeout(resolve,1200));
   if(epoch!==catalogueEpoch||!navigator.onLine)return;
  }
 }

 let list,asked=[],missing=false;
 if(!navigator.onLine){catalogueOffline=true;await refreshDownloads();list=offlineCatalogue()}
 else {
  ({entries:asked,missing}=await catalogueEntries(5000));
  list=await loadCatalogue(location.origin,fetch,asked,{failed});
  // navigator.onLine can remain true when the web host or DNS is actually
  // unreachable. Use only verified downloads if discovery and every live
  // listing failed; never resurrect an opted-out game in a healthy catalogue.
  catalogueOffline=(missing||failed.length>0)&&list.every(g=>g.unavailable===true);
  if(catalogueOffline){await refreshDownloads();list=offlineCatalogue()}
 }
 if(epoch!==catalogueEpoch)return;
 const changed=catalogueLoading||JSON.stringify(catalogue.map(({snapshotEntry,...g})=>g))!==JSON.stringify(list);
 catalogueLoading=false;catalogue=list;slowGames=failed;indexMissing=missing;askedGames=new Set(asked.map(g=>g.id));
 void findSlowGames(refresh);
 if(changed&&!active&&(panel===menu||panel===home))redrawRoot();
 openPendingSharedGame(true);
 // One quiet retry covers a brief network fault; after that the player chooses.
 if(navigator.onLine&&list.some(g=>g.unavailable))setTimeout(async()=>{
  if(epoch!==catalogueEpoch||!await reloadUnavailable())return;
  if(!active&&(panel===menu||panel===home))redrawRoot();
 },2000);
}
// Re-request only the missing games. True when the catalogue changed.
async function reloadUnavailable(){
 const epoch=++catalogueEpoch;
 const entries=catalogue.filter(g=>g.unavailable).map(({unavailable,...entry})=>entry);
 const fresh=await loadCatalogue(location.origin,fetch,entries);
 if(epoch!==catalogueEpoch)return false;
 if(catalogueOffline){if(fresh.some(g=>!g.unavailable)){catalogueOffline=false;void refreshCatalogue()}return false}
 const before=catalogue.length;
 catalogue=catalogue.flatMap(g=>g.unavailable?fresh.find(f=>f.id===g.id)??[]:[g]);
 return catalogue.length!==before||fresh.some(g=>!g.unavailable);
}
let retrying=false;
async function retryGame(g){
 if(!navigator.onLine){announceStatus('Offline — games require internet.');say(status.textContent);return}
 announceStatus('Trying to load '+g.title+' again.');say(status.textContent);
 if(retrying)return;
 retrying=true;
 let changed=false;
 try{changed=await reloadUnavailable()}finally{retrying=false}
 if(active||panel!==menu)return;
 if(changed){renderCatalogue(catalogue);restoreFocus()}
 // Keep the player on the game they asked for, unless scanning has parked.
 const position=parked?-1:buttons().findIndex(b=>b.dataset.game===g.id);
 if(position>=0)index=position;
 paint();
 const ready=catalogue.some(x=>x.id===g.id&&!x.unavailable);
 announceStatus(g.title+(ready?' is ready.':' is still unavailable. Select it to try again.'));
 say(status.textContent);
}
window.addEventListener('offline',()=>{catalogueOffline=true;void refreshCatalogue();if(!active){announceStatus(offlineStatus());sayLabel(status.textContent,schedule)}});
window.addEventListener('online',()=>{catalogueOffline=false;void refreshDownloads();void refreshCatalogue()});
window.addEventListener('focus',()=>{void refreshDownloads()});
queueMicrotask(()=>{if(navigator.onLine)void refreshDownloads();void refreshCatalogue()});
function frameLoaded(event){if(event.currentTarget!==frame)return;gameSpeech.reset({preserveCurrentDocument:true});if(active){for(const message of messages(gamePrefs()))frame.contentWindow.postMessage(message,location.origin);sendGameAwards();checkLoaded();if(active&&framePage()?.ready){bindFrameKeyboardExit();clearInterval(gameKeysTimer);bindGameKeys()}}}
frame.addEventListener('load',frameLoaded);
window.addEventListener('message',e=>{if(!active)return;const result=handleMessage(e,frame.contentWindow,location.origin,prefs,active,assistedKeyboard());if(!result)return;if(result.progress){
 gameProgress=recordGameProgress(gameProgress,profiles.selected,active,result.progress.eventId,result.progress.occurrenceId);
 for(const a of active.achievements??[])if(a.progress&&(gameProgress[profiles.selected][active.id+':'+a.progress.event]?.length??0)>=a.progress.target)gameAwards=unlockGameAward(gameAwards,profiles.selected,active,a.id);
 store('switch-hub-game-progress-v1',gameProgress);store('switch-hub-game-awards-v1',gameAwards);sendGameAwards()
 }else if(result.achievementId){gameAwards=unlockGameAward(gameAwards,profiles.selected,active,result.achievementId);store('switch-hub-game-awards-v1',gameAwards);sendGameAwards()}else if(result.achievementRequest)sendGameAwards();else if(result.exit)exit();else if(result.reply)frame.contentWindow.postMessage(result.reply,location.origin);else if(result.prefs){const before=prefs;prefs=result.prefs;persist();watchGameMode(before)}});
// Leaving or reloading the page must not save a mode the player could not use.
window.addEventListener('pagehide',()=>{if(gameWatch)restoreGameMode()});
document.addEventListener('focusin',e=>{
 passiveFocus=null;
 lastFocus=scanControl(e.target)&&panel.contains(e.target)?{button:e.target,panel,key:focusKey(e.target),passive:false}:null;
 if(panel===menu&&e.target instanceof HTMLButtonElement&&e.target.dataset.game&&(keyboardMode()||index<0))updateLibraryPreview(e.target);
});
document.addEventListener('click',e=>{
 // detail is 0 for keyboard, scanner and assistive-technology activation.
 if(e.detail>0)markPassive(e.target.closest?.('button,a[data-welcome-link]')??null);
 void restoreEnhanced();
},{capture:true});
document.addEventListener('keyup',switchUp);
document.addEventListener('keydown',switchDown);
function switchUp(e){
 const key=switchCommand(e,prefs);
 if(key&&held[key]){held[key]=false;lastInput[key]=performance.now()}
}
function switchDown(e){
 if(switchCommand(e,prefs))void restoreEnhanced();
 if(capture){captureKey(e);return}
 if(modeCheck?.explicit&&e.key==='Escape'){e.preventDefault();finishModeCheck(false);return}
 if(active){if(e.key==='Escape'){e.preventDefault();exit()}return}
 // Tab is ordinary keyboard navigation, never a switch command. Clear only
 // pointer/passive focus ownership; do not alter the scanner's timing or index.
 if(e.key==='Tab'){
  passiveFocus=null;
  if(panel===welcome){
   const choices=buttons(),focus=document.activeElement;
   if(e.shiftKey&&(focus===choices[0]||!choices.includes(focus))){e.preventDefault();choices.at(-1)?.focus()}
   else if(!e.shiftKey&&focus===choices.at(-1)){e.preventDefault();choices[0]?.focus()}
  }
  return
 }
 if(document.hidden)return;
 const key=switchCommand(e,prefs);
 // Browser shortcuts such as Ctrl+R are not presses of a chosen letter switch.
 if((e.ctrlKey||e.altKey||e.metaKey)&&!switchCommand(e))return;
 if(!key)return;
 // Native buttons own both activation keys in explicit keyboard mode. Do
 // not move the switch cursor, apply switch debounce, or duplicate clicks.
 if(keyboardMode()){if(e.repeat)e.preventDefault();return}
 // Tab/assistive-technology focus can differ from the internal switch cursor.
 // Preserve the native button activation path when a real focused button is
 // outside the scan highlight. Do not change ordinary Space/Enter HID scanning.
 const focused=document.activeElement;
 if(key==='Enter'&&scanControl(focused)&&(panel.contains(focused)||focused===homeShortcut&&canGoHome())&&focused!==passiveFocus&&!focused.classList.contains('scanned')&&!e.repeat){
  const now=performance.now();
  if(!acceptSwitch(lastInput[key],now,prefs.inputSensitivity,false)){e.preventDefault();return}
  lastInput[key]=now;held[key]=true;
  // Only a real Enter presses the focused button by itself.
  if(e.key!=='Enter'){e.preventDefault();focused.click()}
  return;
 }
 e.preventDefault();
 const now=performance.now(),allowed=acceptSwitch(lastInput[key],now,prefs.inputSensitivity,e.repeat);
 if(panel===calibration){counts[allowed?key:'ignored']++;updateReport()}
 if(!allowed)return;
 lastInput[key]=now;held[key]=true;
 // An accepted press dismisses detailed narration, never activates a choice.
 if(previewBusy){stop();paint();schedule();return}
 if(narrator.busy){
  const shouldPark=parkAfterNarration;
  stop();
  if(shouldPark){parkScanning();return}
  paint();schedule();return;
 }
 // Any switch resumes a parked scan: the parked message says "Press your switch
 // to resume", and a player with one switch may have only this one.
 if(parked){parked=false;braked=false;scanLoops=0;advance();return}
 // A press while scanning is paused resumes it without selecting anything, so
 // the paused message stays true for whichever switch the player has.
 if(braked){braked=false;stop();paint();announceStatus('Scanning resumed');speech.cancel();schedule();return}
 // Manual scanning moves one stop for each press of the Next switch.
 if(key==='Space'&&!autoMode()){if(modeCheck?.explicit)modeCheck.nextUsed=true;advance();return}
 // Never infer Select from the length or timing of a sequence of pauses.
 if(key==='Space'&&pauseEnabled()){
  if(modeCheck?.explicit)modeCheck.nextUsed=true;
  braked=true;stop();paint();
  announceStatus('Scanning paused');
  sayLabel('Scanning paused',()=>{});
  return
 }
 if(index<0)return;
 const choice=buttons()[index];
 if(!choice)return;
 stop();switchChoosing=true;try{choice.click()}finally{switchChoosing=false}
 if(previewBusy||capture||modeCheck)return;
 if(panel!==tutorial&&autoMode()&&prefs.parking==='chosen'&&!active){
  if(narrator.busy)parkAfterNarration=true;else parkScanning();
 }else if(!prefs.waitForSpeech||!speech.busy)schedule();
}
// While choosing, any click is an answer except a left click on Cancel. Otherwise only
// the chosen buttons are switches. Over the hub's own edges during a game, a switch
// click still belongs to the game.
const hubMouse=createMouseSwitch({
 claims:(id,e)=>capture&&!capture.previous?id!=='MouseLeft'||!e.target.closest?.('button'):usesSwitch(id)&&!(active?gameInKeyboardMode():keyboardMode()),
 press:(id,type)=>{
  if(active){pressInGame(id,type);return}
  const e={code:id,key:id,repeat:false,preventDefault(){}};
  if(type==='keydown')switchDown(e);else switchUp(e);
 }
});
for(const type of mouseSwitchEvents)window.addEventListener(type,hubMouse,true);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){gameSpeech.reset();if(capture)finishCapture('Your switch keys have not changed.');if(modeCheck)finishModeCheck(false);stop();return}
 if(active)return;
 // Resume a full interval, not a stale callback or an accidental unpark.
 if(parked){announceStatus('Scanning parked. Press your switch to resume.');return}
 if(braked){announceStatus('Scanning paused');return}
 paint();schedule();
});
if(!startsInLibrary&&!welcomeDismissed)openWelcome();else reset();
function supportView(title,text){
 supportTitle.textContent=title;supportText.textContent=text;supportControls.replaceChildren();
 supportPanel.classList.remove('about-accessibility');
}
function openShareGame(game){
 const url=new URL('.',document.baseURI);url.searchParams.set('game',game.id);
 const link=url.href,title='Share '+game.title;
 supportView(title,'Share this link to open the game information, or report a problem. The link does not start the game or share your player data.');
 const address=document.createElement('p');address.textContent=link;address.className='share-address';supportText.append(address);
 button(supportControls,'Back to game information',()=>{show(infoPanel);landOnChoice(infoControls.querySelector('[data-focus-key=info-share]'))});
 button(supportControls,'Copy game link',async()=>{
  let message='Copy the address shown above.';
  try{await navigator.clipboard.writeText(link);message='Game link copied.'}catch{}
  if(panel===supportPanel&&supportTitle.textContent===title){announceStatus(message);say(message,schedule)}
 });
 const a=document.createElement('a'),label=document.createElement('strong'),note=document.createElement('small');
 const mode=keyboardNavigation?'Keyboard navigation':prefs.autoScan?autoPause(prefs)?'Two switches (Select + Pause)':'One switch (automatic scanning)':'Two switches (manual scanning)';
 const subject='Switch Game Hub feedback: '+game.title;
 const lines=['Game: '+game.title,'Version: '+(game.version||'Not available'),'Control mode: '+mode,'Release: '+(game.offlineInstalled?'Downloaded copy':'Online listing'),'','What happened?','','What did you expect to happen?','','Please do not include personal information.'];
 // This is an ordinary editable email draft, not a submission or telemetry.
 // No URL, profile ID, save data or private browser details are included.
 a.className='game';a.dataset.scanLink='';a.href='mailto:southernadd@googlemail.com?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(lines.join('\r\n'));
 label.textContent='Report a problem';note.textContent='Opens an email draft for you to review and send';a.append(label,' ',note);
 a.dataset.speech='Report a problem. Opens an email draft.';a.dataset.status='Report a problem — Opens an email draft';
 a.addEventListener('click',()=>{stop();announceStatus(a.dataset.status);schedule()});
 a.addEventListener('keydown',e=>{if(e.key===' '&&keyboardMode()){e.preventDefault();if(!e.repeat)a.click()}});
 supportControls.append(a);
 show(supportPanel);
}
function openAbout(){
 const intro="All games are in development. Please send bugs or ideas with the game title.";
 const points=["One or two switches: automatic or manual scanning with clear feedback.","Adjust scan speed, filtering, speech, pause and repeat.","Large, readable controls, visible focus and information beyond colour.","Choice-based play reduces aiming, rapid presses and complex combinations.","Practice, relaxed or turn-based play where available; optional achievements."];
 supportView('About Switch Game Hub','');
 supportPanel.classList.add('about-accessibility');
 const paragraph=document.createElement('p');paragraph.textContent=intro;
 const list=document.createElement('ul');
 const labels=['One or two switches','Adjustable controls','Accessible presentation','Simplified interaction','Flexible pacing'];
 for(const [i,point] of points.entries()){
  const item=document.createElement('li'),label=document.createElement('strong');
  label.textContent=labels[i]+': ';
  item.append(label,document.createTextNode(i===0?point.replace(/^One or two switches: /,''):point));
  list.append(item)
 }
 const email='southernadd@googlemail.com';
 paragraph.append(' Email '+email+'.');
 supportText.replaceChildren(paragraph,list);
 button(supportControls,'Read information',()=>repeatInformation([paragraph.textContent,...[...list.children].map(item=>item.textContent)].join(' ')));
 button(supportControls,'Back to games',()=>show(rootPanel));
 button(supportControls,'Email feedback',()=>{location.href='mailto:'+email+'?subject='+encodeURIComponent('Switch Game Hub feedback')});
 button(supportControls,'Accessibility statement',()=>openStatement(0));
 button(supportControls,'Welcome screen',openWelcome);
 show(supportPanel);
}
const statementPages=[
 'The Switch Game Hub is designed to meet the Web Content Accessibility Guidelines (WCAG) 2.2 at level AA. This includes WCAG 2.1 level AA, the standard set for public bodies in the United States under the Americans with Disabilities Act. This statement covers the hub screens. Each game also has its own controls and settings.',
 'One switch: wait for the highlight, then press your switch. Manual scan: use Next and Select. In Select + Pause, one switch pauses and the other selects. Keyboard, touch and mouse also work. Change scanning, speech, text size, contrast, highlight colour and motion in Accessibility settings.',
 'If something is hard to use, please tell us. Email southernadd@googlemail.com, or use Email feedback on the About page. Please say which screen or game it was, and what you use to play. You do not need to send any personal information.'
];
function openStatement(page){
 supportView('Accessibility statement — '+(page+1)+' of '+statementPages.length,statementPages[page]);
 button(supportControls,'Read statement',()=>{stop();say(statementPages[page],schedule)});
 if(page>0)button(supportControls,'Previous page',()=>openStatement(page-1));
 if(page+1<statementPages.length)button(supportControls,'Next page',()=>openStatement(page+1));
 button(supportControls,'Back to About',openAbout);
 show(supportPanel);
}
// The words for this area are loaded when it is first opened, to keep the hub quick to start.
let carers=null;
const carersTitle='Parents, teachers and carers',backToCarers='Back to parents, teachers and carers';
async function withCarers(use){
 if(!carers){
  const origin=supportTitle.textContent;announceStatus('Opening…');
  try{carers=await import('./carers.js')}catch{announceStatus('This guide could not load. Check your connection and try again.');say(status.textContent,schedule);return}
  // The player may have moved on while it loaded.
  if(panel!==supportPanel||supportTitle.textContent!==origin)return;
 }
 use(carers);
}
function supportBackButton(){
 if(supportFromWelcome)button(supportControls,'Back to welcome',openWelcome);
 else button(supportControls,'Back to settings',()=>{renderSettings();show(settings)});
}
function openSupport(){
 supportView(carersTitle,'Find a game that suits the player, learn what each option does, and see the research behind the hub.');
 const list=(title,text,guides,description,label=title)=>button(supportControls,label,()=>withCarers(c=>openGuideList({title,text,guides:c[guides],back:openSupport,backLabel:backToCarers})),description);
 button(supportControls,'Game guide',()=>withCarers(openGameLevels),'Challenge, possible obstacles and tips');
 list('Accessibility options explained','Choose a topic to find out what each option means and when it may help.','optionGuides','What each one means','Accessibility options');
 list('Research behind the hub','These studies are about play, choice and switch access in general, not about this hub. Each one links to its source.','researchGuides','Studies that support these ideas','Research');
 list('Practical advice','Setting up, planning a session, fixing problems and privacy.','practicalGuides','Set-up, sessions, problems and privacy');
 button(supportControls,'Player summaries',()=>openSupportPlayers(),'View existing local player slots');
 button(supportControls,'Manage profiles',openProfileAdmin,'Clear individual local hub profiles');
 supportBackButton();
 show(supportPanel);
}
// Six to a page keeps a round of scanning short.
const guidesPerPage=6;
function openGuideList(list,page=0){
 const count=Math.ceil(list.guides.length/guidesPerPage);
 supportView(list.title+(count>1?' — '+(page+1)+' of '+count:''),list.text);
 for(const guide of list.guides.slice(page*guidesPerPage,(page+1)*guidesPerPage))button(supportControls,guide.title,()=>openGuide(guide,0,()=>openGuideList(list,page)),guide.description);
 if(page+1<count)button(supportControls,'Next page',()=>openGuideList(list,page+1));
 if(page>0)button(supportControls,'Previous page',()=>openGuideList(list,page-1));
 button(supportControls,list.backLabel,list.back);
 show(supportPanel);
}
function openGameLevels(c){
 const listed=catalogue.filter(g=>c.gameGuides[g.id]).map(g=>({...c.gameGuides[g.id],title:g.title}));
 supportView('Game guide',listed.length?'Choose a level of challenge, or see every game. Levels describe how much there is to think about, not age or ability. The player’s own interests matter most.':'The list of games has not loaded. Connect to the internet and try again.');
 const open=(title,text,guides)=>button(supportControls,title,()=>openGuideList({title,text,guides,back:()=>openGameLevels(c),backLabel:'Back to game guide'}),guides.length+(guides.length===1?' game':' games'));
 for(const [level,name] of Object.entries(c.challengeLevels)){
  const guides=listed.filter(g=>g.level===Number(level));
  if(guides.length)open(name,c.levelNotes[level],guides);
 }
 if(listed.length)open('All games','Every game in alphabetical order, with its level of challenge.',listed);
 button(supportControls,backToCarers,openSupport);
 show(supportPanel);
}
function openGuide(guide,page,back){
 const last=page+1===guide.pages.length,name=guide.pageNames?.[page];
 supportView(guide.title+' — '+(name?name+', ':'')+(page+1)+' of '+guide.pages.length,guide.pages[page]);
 if(guide.source&&last){
  const source=document.createElement('p');source.className='guide-source';source.textContent='Source: '+guide.source;
  supportText.append(source);
 }
 button(supportControls,'Read guidance',()=>{stop();say(carers.guideSpeech(guide,page),schedule)});
 if(page>0)button(supportControls,'Previous page',()=>openGuide(guide,page-1,back));
 if(!last)button(supportControls,'Next page',()=>openGuide(guide,page+1,back));
 if(guide.url)sourceLink(supportControls,guide.url);
 button(supportControls,'Back to list',back);
 show(supportPanel);
}
// A real link, reached by scanning like any other choice.
function sourceLink(parent,url){
 const a=document.createElement('a'),title=document.createElement('strong'),note=document.createElement('small');
 a.className='game';a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.dataset.scanLink='';
 title.textContent='Open the source';note.textContent='Opens in a new browser tab';a.append(title,' ',note);
 a.dataset.speech='Open the source. Opens in a new browser tab.';a.dataset.status='Open the source — Opens in a new browser tab';
 a.addEventListener('click',e=>{
  if(!navigator.onLine){e.preventDefault();announceStatus('Offline — links require internet.');say(status.textContent);return}
  stop();announceStatus(a.dataset.status);schedule();
 });
 // Keyboard mode promises that Space works as well as Enter.
 a.addEventListener('keydown',e=>{if(e.key===' '&&keyboardMode()){e.preventDefault();if(!e.repeat)a.click()}});
 parent.append(a);
}
function openSupportPlayers(){
 supportView('Player summaries','Read-only summaries on this browser. Player slots are not private accounts.');
 profiles.slots.forEach((slot,index)=>{if(slot)button(supportControls,'Player '+(index+1),()=>openSupportSummary(index),index===profiles.selected?'Active player':'Saved player').dataset.speech='Player '+(index+1)+(index===profiles.selected?', active':'')});
 button(supportControls,backToCarers,openSupport);
 show(supportPanel);
}
function openSupportSummary(index,page=0){
 const s=supportSummary(index,profiles,history,achievements,gameAwards,catalogue);
 if(!s)return openSupportPlayers();
 const details=[s.mode+'. Scan interval: '+s.scan+'. Speech: '+s.speech+'.',s.recent.length?'Recently launched: '+s.recent.join(', ')+'.':'No recent games recorded.',s.visible?'Personal milestones: '+s.milestones+'. Game achievements: '+s.gameAwards+'. These are optional milestones, not assessment scores.':'Personal milestones are hidden by this player.'];
 supportView(s.title+' — '+(page+1)+' of '+details.length,details[page]);
 button(supportControls,'Read summary',()=>{stop();say(details[page],schedule)});
 if(page>0)button(supportControls,'Previous page',()=>openSupportSummary(index,page-1));
 if(page+1<details.length)button(supportControls,'Next page',()=>openSupportSummary(index,page+1));
 button(supportControls,'Back to player summaries',openSupportPlayers);
 show(supportPanel);
}

function openProfileAdmin(){
 supportView('Manage profiles','Choose a player to clear their local hub profile. Other players and shared standalone game saves will not be affected.');
 profiles.slots.forEach((slot,i)=>{
  if(slot)button(supportControls,'Player '+(i+1),()=>confirmProfileClear(i),i===profiles.selected?'Active player':'Saved profile').dataset.speech='Manage player '+(i+1)+(i===profiles.selected?', active':'');
 });
 button(supportControls,backToCarers,openSupport);
 show(supportPanel);
}
function confirmProfileClear(i){
 if(!profiles.slots[i])return openProfileAdmin();
 const name='Player '+(i+1);
 const warning='Clear '+name+'? This permanently removes their hub preferences, recently played games, milestones and game achievement progress and separate profile game saves. Shared standalone game saves are not deleted. '+(i===profiles.selected?'The active player will return to default access settings.':'The slot will become available for a new player.');
 supportView('Clear '+name+'?',warning);
 button(supportControls,'Cancel',openProfileAdmin,'Keep all saved information');
 button(supportControls,'Read warning',()=>{stop();say(warning,schedule)});
 button(supportControls,'Confirm clear '+name,()=>commitProfileClear(i),'Permanently clear this profile only');
 show(supportPanel);
 stop();say(warning,schedule);
}
async function commitProfileClear(i){
 if(clearing)return;
 const next=clearPlayerProfile({profiles,history,achievements,gameAwards,gameProgress},i);
 if(!next)return openProfileAdmin();
 // Persist all affected records before reporting success. Keep unrelated storage untouched.
 const records={
  'switch-hub-profiles-v1':next.profiles,
  'switch-hub-recent-v1':next.history,
  'switch-hub-achievements-v1':next.achievements,
  'switch-hub-game-awards-v1':next.gameAwards,
  'switch-hub-game-progress-v1':next.gameProgress
 };
 const nextIds=saveIds.slice();nextIds[i]=null;
 const updatedIds=saveIdentities(nextIds,next.profiles,newSaveId);
 records['switch-hub-save-identities-v1']=updatedIds;
 const activeReset=i===profiles.selected;
 if(activeReset){
  const fresh=next.profiles.slots[i];
  records['switch-hub-v1']=fresh;
  records['narbe-scan-settings']=scanState(fresh);
  records['narbe-voice-settings']=voiceState(fresh);
 }
 const previous=new Map(),oldId=saveIds[i];
 try{
  const saveKeys=saveIds[i]?profileSaveKeys(localStorage,saveIds[i]):[];
  for(const key of [...Object.keys(records),...saveKeys])previous.set(key,localStorage.getItem(key));
  for(const [key,value] of Object.entries(records))localStorage.setItem(key,JSON.stringify(value));
  for(const key of saveKeys)localStorage.removeItem(key);
 }catch{
  for(const [key,value] of previous){try{if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value)}catch{}}
  supportView('Profile could not be cleared','The browser could not save the changes. Check local storage availability before trying again.');
  button(supportControls,'Back to manage profiles',openProfileAdmin);
  show(supportPanel);return;
 }
 ({profiles,history,achievements,gameAwards,gameProgress}=next);saveIds=updatedIds;saveIdsStored=true;
 if(activeReset){prefs=preferences(profiles.slots[i]);persist()}
 // Games with large saves keep them in a database under the same player name.
 // No choice is offered while they go, so a press cannot leave a half-finished clear.
 clearing=true;stop();
 supportView('Clearing Player '+(i+1)+'…','This takes a moment.');announceStatus('Clearing Player '+(i+1));
 let gone=true;
 try{gone=!oldId||await deleteProfileDatabases(globalThis.indexedDB,oldId,[...games,...hiddenGames,...publishedGames,...catalogue].map(g=>g.id))}finally{clearing=false}
 const name='Player '+(i+1);
 const message=name+' has been cleared. '+(gone?'':'Some old game saves could not be deleted from this browser. No player can open them. ')+(activeReset?'Default accessibility settings are now active.':'The slot is available for a new player.')+' Other profiles and shared standalone saves are unchanged.';
 supportView('Profile cleared',message);
 button(supportControls,'Back to manage profiles',openProfileAdmin);
 supportBackButton();
 show(supportPanel);stop();say(message,schedule);
}
