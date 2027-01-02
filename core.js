export const games=[{id:'office',title:'THE OFFICE - Wrestling Management',displayTitle:'THE OFFICE - Wrestling Management',description:'Wrestling management',symbol:'🏆',path:'/wrestler/switch/'},{id:'taxi',title:'Switch Cab',description:'Taxi driving',symbol:'🚕',path:'/taxi/'},{id:'deadsignal',title:'Dead Signal',description:'Space adventure',symbol:'🚀',path:'/deadsignal/'},{id:'pipes',title:'Oh No, Pipes!',description:'Pipe puzzle',symbol:'🔧',path:'/pipes/'},{id:'merlin',title:'MERLIN - The Battle of Camlann',displayTitle:'MERLIN - The Battle of Camlann',description:'Wizard strategy',symbol:'✨',path:'/merlin/'}];
export const enhancedVoiceNames=Object.freeze(['eleanor','edith','otis','frank']);
export const defaults={autoScan:true,autoInput:'single',scanInterval:2000,ttsEnabled:true,spaceBrake:true,inputSensitivity:50,waitForSpeech:true,parking:'off',loopsBeforeParking:2,voiceIndex:0,voiceName:null,enhancedSpeech:false,enhancedVoice:'eleanor',rate:1,pitch:1,volume:1,highContrast:false,largeText:false,reducedMotion:false,highlight:'yellow',nextKey:'Space',selectKey:'Enter'};
// Player-facing switch roles never depend on the underlying keyboard mapping.
export function switchModeHelp(auto,braked=false,parked=false,dual=false){
 if(parked)return 'Scanning parked · Press your switch to resume';
 if(!auto)return 'Next switch: move · Select switch: choose';
 if(braked)return 'Scanning paused · Press your switch to resume';
 if(dual)return 'Auto scan · Pause switch: pause · Select switch: choose';
 return 'Auto scan · Press your switch to choose';
}
export function nextStop(index,count){return index>=count-1?-1:index+1}
export function preferences(raw){const p={...defaults};for(const k of ['autoScan','ttsEnabled','enhancedSpeech','spaceBrake','waitForSpeech','highContrast','largeText','reducedMotion'])if(typeof raw?.[k]==='boolean')p[k]=raw[k];for(const [k,allowed] of Object.entries({autoInput:['single','dual'],scanInterval:[1000,2000,3000,4000,5000],inputSensitivity:[50,100,200,300],parking:['off','chosen','auto'],loopsBeforeParking:[1,2,3],highlight:['yellow','cyan','white','pink'],enhancedVoice:enhancedVoiceNames}))if(allowed.includes(raw?.[k]))p[k]=raw[k];for(const [k,min,max] of [['rate',0.5,2],['pitch',0,2],['volume',0,1]])if(Number.isFinite(raw?.[k])&&raw[k]>=min&&raw[k]<=max)p[k]=raw[k];if(Number.isInteger(raw?.voiceIndex)&&raw.voiceIndex>=0&&raw.voiceIndex<1000)p.voiceIndex=raw.voiceIndex;if(raw?.voiceName===null)p.voiceName=null;if(typeof raw?.voiceName==='string'&&raw.voiceName.length<=200)p.voiceName=raw.voiceName;if(usableSwitchKey(raw?.nextKey)&&usableSwitchKey(raw?.selectKey)&&raw.nextKey!==raw.selectKey){p.nextKey=raw.nextKey;p.selectKey=raw.selectKey}if(p.enhancedSpeech)p.waitForSpeech=true;return p}
export function trusted(event,frame,origin){return event.source===frame&&event.origin===origin}

export function acceptSwitch(previous,now,interval,repeat=false){return !repeat&&(previous===undefined||now-previous>=interval)}

// Switch keys are stored by physical key (event.code), so layout and Caps Lock
// do not matter. Button 1 acts as Space and button 2 as Enter everywhere else.
const reservedKeys=/^(Escape|Tab|CapsLock|NumLock|ScrollLock|Fn|FnLock|ContextMenu|PrintScreen|Power|Sleep|WakeUp|Unidentified|Dead|Process|F5|F11|F12|(Shift|Control|Alt|Meta|OS|Browser|Launch)\w*)$/;
export const usableSwitchKey=id=>typeof id==='string'&&/^[A-Za-z][A-Za-z0-9]{0,39}$/.test(id)&&!reservedKeys.test(id);
export function switchKeyId(e){
 if(e.key==='Enter'||e.code==='NumpadEnter')return 'Enter';
 return e.code||(e.key===' '?'Space':e.key)||'';
}
/** The hub command for a key press: 'Space', 'Enter' or null. Space and Enter keep
 *  working unless given to the other button, so nobody can be locked out. */
export function switchCommand(e,p=defaults){
 const id=switchKeyId(e);
 return id===p.selectKey?'Enter':id===p.nextKey?'Space':id==='Space'||id==='Enter'?id:null;
}
export const customSwitchKeys=p=>p.nextKey!=='Space'||p.selectKey!=='Enter';
const mouseSwitches=['MouseLeft','MouseMiddle','MouseRight'];
export function switchKeyLabel(id){
 if(mouseSwitches.includes(id))return id.slice(5)+' click';
 return id.replace(/^(?:Key|Digit)(?=.$)/,'').replace(/^Arrow(\w+)$/,'$1 arrow').replace(/([a-z])([A-Z0-9])/g,'$1 $2').replace(/^./,c=>c.toUpperCase());
}
/** Change one button. A key already used by the other button swaps the two. */
export function assignSwitchKey(p,button,id){
 const other=button==='nextKey'?'selectKey':'nextKey';
 return {...p,[button]:id,...(p[other]===id?{[other]:p[button]}:{})};
}
export const mouseSwitchEvents=['pointerdown','pointerup','mousedown','mouseup','click','auxclick','dblclick','contextmenu'];
/** Listener that turns mouse buttons into switch presses. A claimed press is hidden
 *  from the page completely, so it cannot also click whatever is under the pointer.
 *  Shift always gives an ordinary click. Touch is left alone: it has no Shift. */
export function createMouseSwitch({claims,press}){
 let touch=false;const down=new Set(),hidden=new Set();
 return e=>{
  if(e.type==='pointerdown')touch=e.pointerType==='touch';
  const id=mouseSwitches[e.button];
  // Keyboard and assistive-technology activation arrives as a click with no detail.
  if(!e.isTrusted||touch||!id||e.type==='click'&&!e.detail||e.type==='contextmenu'&&id!=='MouseRight')return;
  const starts=e.type==='pointerdown'||e.type==='mousedown';
  if(starts)hidden.delete(id);
  // The rest of a claimed press stays hidden even if that press changed the keys.
  if(!hidden.has(id)&&(e.shiftKey||!claims(id,e)))return;
  if(starts)hidden.add(id);
  e.stopImmediatePropagation();
  // Cancelling pointerdown would stop the mousedown this relies on.
  if(e.type!=='pointerdown')e.preventDefault();
  if(e.type==='mousedown'&&!down.has(id)){down.add(id);press(id,'keydown',e)}
  if(e.type==='mouseup'&&down.delete(id))press(id,'keyup',e);
 };
}
const forwardedKeys=new WeakSet();
let spaceTarget=null;
const isTextField=el=>el?.isContentEditable||el?.tagName==='TEXTAREA'||el?.tagName==='INPUT'&&!/^(button|submit|reset|image|checkbox|radio|range|color|file)$/.test(el.type);
// A player's hardware setup is a profile choice, never inferred from input history.
// Both buttons must work as Select for a lone switch, including after a helper's press.
export function autoPause(p){return p.autoScan&&p.autoInput==='dual'}
/** True when a change asks more of the player's switches than before: automatic One switch
 *  needs any button, Select + Pause needs button 2, and manual scanning needs both. */
export function needsModeCheck(from,to){
 const demand=p=>!p.autoScan?2:autoPause(p)?1:0;
 return demand(to)>demand(from);
}
/** True when another player's settings might not answer to the switches in use now: they
 *  ask for more buttons, or ignore a key that works for the current player. */
export function needsProfileCheck(from,to){
 return needsModeCheck(from,to)||[from.nextKey,from.selectKey].some(id=>!switchCommand({code:id,key:id},to));
}
/** Replace a player's chosen switch key inside a game with the Space or Enter it expects. */
/** role(command,event) may give a press the other button's job; it is asked once per event. */
export function forwardSwitchKey(e,p,role=command=>command){
 if(forwardedKeys.has(e)||e.isComposing||e.ctrlKey||e.altKey||e.metaKey)return false;
 const pressed=switchCommand(e,p),standard=switchCommand(e);
 if(!pressed)return false;
 const target=e.composedPath()[0]??e.target;
 // Typing a name must still type.
 if(isTextField(target)&&(standard||e.key.length===1))return false;
 const command=role(pressed,e);
 if(command===standard)return false;
 e.preventDefault();e.stopImmediatePropagation();
 sendSwitchCommand(target,e.type,command,e);
 return true;
}
/** Give a game one Space or Enter event, as if it came from the keyboard. */
export function sendSwitchCommand(target,type,command,{repeat=false,shiftKey=false}={}){
 const doc=target.ownerDocument??target.document??target;
 const code=command==='Space'?32:13,Event=doc.defaultView.KeyboardEvent;
 const copy=new Event(type,{key:command==='Space'?' ':'Enter',code:command,keyCode:code,which:code,repeat,shiftKey,bubbles:true,cancelable:true,composed:true,view:doc.defaultView});
 if(copy.keyCode!==code)for(const name of ['keyCode','which'])Object.defineProperty(copy,name,{value:code});
 forwardedKeys.add(copy);
 const proceed=target.dispatchEvent(copy);
 // Browsers do not press the focused button for a script-made key, so do it here:
 // on Enter going down, or on Space coming up, unless the game handled the key.
 const pressable=target.closest?.('button,summary,input:is([type=button],[type=submit],[type=reset],[type=image])'+(command==='Enter'?',a[href]':',input:is([type=checkbox],[type=radio])'));
 if(command==='Enter'){if(type==='keydown'&&proceed&&!repeat)pressable?.click()}
 else if(type==='keydown'){if(!repeat)spaceTarget=proceed?pressable:null}
 else{const armed=spaceTarget;spaceTarget=null;if(proceed&&armed&&armed===pressable)armed.click()}
}

export function profileState(raw,current){
 const slots=Array.from({length:4},(_,i)=>raw?.slots?.[i]&&typeof raw.slots[i]==='object'&&!Array.isArray(raw.slots[i])?preferences(raw.slots[i]):null);
 const selected=Number.isInteger(raw?.selected)&&raw.selected>=0&&raw.selected<4&&slots[raw.selected]?raw.selected:0;
 slots[selected]=preferences(current??slots[selected]??defaults);
 return {selected,slots};
}
export function selectProfile(state,index,current){
 if(!Number.isInteger(index)||index<0||index>=4)return state;
 const next=profileState(state,current);
 next.slots[index]??=preferences(current);
 next.selected=index;
 return next;
}

const descriptions={
'clockwork-nightingale':[
'At dawn, birds sing in each other’s silences. Each one has its own rhythm of singing and resting, and you decide when it comes in.',
'Fill every beat, and let nobody sing over anybody. There are 24 choruses in four gardens, and the birds fly in and perform each one you solve.',
'Nothing is timed, and you can move any bird as often as you like.'
],
 'the-goblins-rest':[
  'You run a goblin tavern in a fantasy town. The King expects tribute at his feast in twelve days, and your regulars belong to rival factions.',
  'Buy supplies, serve meals, make friends, bargain for strange treasures and improve the tavern. Save 300 shards and find a legendary prize for the King.',
  'Play one day at a time. Nothing is timed, and progress is saved each morning and after the day is counted.'
 ],

 civ2:[
  'Lead a people from their first settlers to the space age. Found cities, explore the map and choose what your scholars discover next.',
  'Grow your cities and deal with rival leaders. Will you build a wonder, raise an army or make peace? Win by conquest or by reaching Alpha Centauri first.',
  'Play one turn at a time, for as long as you like. The game waits while you choose. Save from the Menu.'
 ],
 unremembered:[
  'On the longest night of the year, a silent bell steals memories across a snowy valley. You command Lanternhold, the last SCP Foundation base still standing.',
  'Send commanders to find supplies and recruit allies. Who will defend the base while Ren carries the missing clapper back to the bell?',
  'Give orders by day and see what happens overnight.'
 ],
 office:[
  'You manage a team of professional wrestlers. Before each show, you negotiate with promoters and agree how the match should end.',
  'Sign and train wrestlers, then guide them from ringside. If the crowd goes quiet, do you call for a big move or stick to the plan?',
  'Follow a match or build a career week by week.'
 ],
 taxi:[
  'You’re a cab driver on a city shift. Pick up a passenger, check where they want to go and choose which way to turn at each junction.',
  'Earn fares by getting passengers to their destinations. Watch out for police and a rival cab, or choose Relaxed for a quieter shift.',
  'Drive one fare at a time. The city waits while you decide.'
 ],
 deadsignal:[
  'It’s 2187. The network linking the stars has gone silent. You captain the salvage ship Wayfarer on a voyage to find out what happened.',
  'Plot a course, search wrecks and keep your crew alive. With fuel running low, is it worth a detour to answer a distress call?',
  'Explore one encounter at a time in a turn-based expedition.'
 ],
 pipes:[
  'Build your pipeline from the orange arrow. Pick a square for the gold pipe, then look at the next four pieces to plan your route.',
  'In round one, water starts moving when you place your fifth pipe. Get it through at least five pipes before it hits a gap. Wet pipes lock in place.',
  'Play one board at a time. Water waits while you choose.'
 ],
 merlin:[
  'In the age of King Arthur, you play Merlin at the Battle of Camlann. Face up to seven rival wizards on a magical battlefield.',
  'Move across the board and summon creatures to be the last wizard standing. If you suspect an enemy monster is an illusion, cast Disbelieve to make it vanish.',
  'Play one battle in turns against the computer.'
 ],
 'hell-descent':[
  'Harrow Deep, a drilling station, has broken through into something hollow. You are its lift engineer, and the trouble is at the very bottom.',
  'Explore seven levels in first person. Rescue survivors, solve puzzles and choose your shots carefully, because ammunition is limited. Is that loose panel hiding something useful?',
  'Take one turn at a time. The creatures wait while you decide, and your game saves as you play.'
 ],
 'swamp-gate':[
  'You guard the only gate out of King Gremplin’s swamp. He has locked your little sister Tilly in his tower, and there is one boat hidden in the reeds.',
  'Check each toad against the king’s rules, and slip your friends past him. There are not enough seats for everyone. Who do you save, and who do you leave behind?',
  'Play one night at a time, seven in all. Nothing is timed. Who is in the boat decides the ending, so play again to find a happy ending for everyone.'
 ],
 headswap:[
  'You’re a robot with a television for a head, fighting through a city of other robots. Punch one until it glitches, then rip its head off and wear it.',
  'Every head brings its own attack, from hot dogs to tidal waves. Rip a new one while yours still has power and the two fuse into a remix. Hit too hard and the head pops, so how much is enough?',
  'You make one move, then the robots make theirs. The game waits while you choose, and you can carry on later from the start of your last fight.'
 ],
 broom:[
  'You’re a wizard’s apprentice, and two enchanted brooms are flooding the workshop. Both obey the same spell, but they stand in different places, so one word can do two different things.',
  'Work out the missing words so that every tub is exactly full. Later the spells go round and round, and one broom hears left as right. Can you find the one spell that works?',
  'Solve one room at a time. Solving any two opens the next chapter. Nothing is timed. If a spell goes wrong, change a word and try again.'
 ],
 scree:[
  'You’re Rivet, a goblin who owes the King 40 shards. Win street races through Goblin Town to pay him back, but a manticore is listening, and it eats the loudest.',
  'Drive, floor it, creep or throw a chicken. Going fast is loud. You can see what every rival will do next, and each choice shows who the manticore would grab.',
  'Six races make a season, with choices between them that lead to eight endings. A practice lap teaches you first. Nothing is timed, and you can carry on later.'
 ],
 bass:[
  'You’re Robert Foster, snatched from your home and brought to a city run by a machine. Find out why it wants you, with help from your sarcastic robot friend Joey.',
  'Pick things in the picture by name, then use them, look at them, or try something you carry. When you meet people, choose what to say. The original 1994 voices are here.',
  'The game saves by itself. Foster can die, but you can go back to an earlier moment and try again. The first visit takes a little while to load.'
 ],
 browsercol:[
  'You lead a nation settling the New World. Sail west, go ashore, found colonies and meet the people who already live there.',
  'Choose where to settle, give people work and sell what they make in Europe. Other nations are settling too. Will you trade, make peace or fight?',
  'Play one turn at a time. A whole game is long, and winning independence is not ready for switches yet. Your game is saved when you leave.'
 ],
 scrapzilla:[
  'You’re Scrapzilla, a robot built from whatever is lying about. Break open a wreck, bolt on its part, then fight your way through five scrapyards.',
  'Every turn shows what will happen before you choose. Shove rivals into the crusher, over the edge or into each other, and match your parts to the yard.',
  'A run is five yards, with a boss in the last one. Nothing is timed. If you lose, you keep your parts and can try again. Your run is saved between yards.'
 ],
 'far-lantern':[
  'Your aunt has left you a small round ship and a bag of pears. Carry goods between the stars, take odd jobs, and find out what she was up to.',
  'The galaxy is huge, and some of its people are frogs. Trade, mine, smuggle or run errands. Fights stop after every order and show your chances first.',
  'Nothing is timed, and you cannot lose for good. If things go wrong, friends tow you home. Your journey is saved as you play.'
 ],
 thornmoot:[
  'Six goblins run the town, and one of them is the tyrant it buried, wearing a borrowed face. Question them, vote on who makes the laws, and find him.',
  'Goblins bluff, but every reason they give really happened. Your notebook keeps the votes and the stories that don’t match. Can you tell who is lying?',
  'Nothing is timed. A guided first game tells the story and teaches the rules. You can also play as the tyrant. Your game is saved as you play.'
 ],
 'dr-gary-pringle':[
  'You are one of four hundred and one Dr Gary Pringles, and the building has locked you all in. Solve 36 rooms to find the way out.',
  'Place two linked gateways and step into one to come out of the other. Fall for speed, send shots back, and work with recordings of yourself.',
  'The world only moves when you do, and any turn can be undone. A tutorial teaches one idea at a time. Your game is saved as you play.'
 ],
 'ink-ember':[
  'You drop stones into a tower to make lines of four, playing against a rival. It is four in a row in three dimensions.',
  'A line of four scores, and the first to two lines wins. Will you complete your line, or block your rival first?',
  'Play one match at a time, or try one of the nine puzzles. Your game is saved after every move, so you can stop and continue later.'
 ],
 'football-manager':[
  'Manage a football club in England’s 1990–91 season. Choose a formation and pick your starting eleven, then watch the match unfold.',
  'Spend your transfer budget on a new striker or strengthen the defence. Keep an eye on fitness as you chase points and climb the league table.',
  'Take charge one match at a time across a league season.'
 ]
};
/** Short catalogue blurbs: two distinct, easy-to-scan sentences. Full instructions live on the information page. */
const catalogueBlurbs={
 'clockwork-nightingale':'Arrange a dawn chorus. Fit every bird’s song into the rhythm without any overlap.',
 'the-goblins-rest':'Run a fantasy tavern. Serve goblins, trade treasures and earn the King’s tribute.',
 civ2:'Build a civilisation from its first city. Explore, research and outwit rival leaders.',
 unremembered:'A bell is stealing memories. Command an SCP base and save a snowbound valley.',
 office:'Manage a wrestling stable. Sign talent, plan matches and build your reputation.',
 taxi:'Drive a city cab. Plan your routes, pick up passengers and earn your fares.',
 deadsignal:'Captain the Wayfarer through silent stars. Investigate wrecks and keep your crew alive.',
 pipes:'Connect a winding pipeline. Plan ahead before the water reaches an open end.',
 merlin:'Become Merlin on a magical battlefield. Summon creatures and defeat rival wizards.',
 'hell-descent':'Explore a ruined drilling station. Fight creatures, rescue survivors and solve puzzles.',
 'swamp-gate':'Guard the king’s swamp gate. Check papers and decide who escapes in your boat.',
 headswap:'Battle rival robots and steal their heads. Fuse their powers for new attacks.',
 broom:'Two enchanted brooms obey one spell. Find the commands that fill every tub.',
 scree:'Race through Goblin Town to pay a debt. Go fast, but don’t attract the manticore.',
 bass:'Escape a city ruled by a machine. Solve mysteries with your robot friend Joey.',
 browsercol:'Sail to the New World. Found colonies, trade goods and guide your settlers.',
 scrapzilla:'Build a robot from scrap. Battle rival machines and adapt your parts across five yards.',
 'far-lantern':'Inherit a tiny spaceship. Trade, take odd jobs and uncover your aunt’s secrets.',
 thornmoot:'One goblin is a hidden tyrant. Question, vote and work out who is lying.',
 'dr-gary-pringle':'Escape a laboratory full of your own clones. Bend space with linked gateways.',
 'ink-ember':'Play four in a row in 3D. Build two winning lines before your rival does.',
 'football-manager':'Manage a club in England’s 1990–91 season. Pick your team, tactics and transfers.'
};
export const gameCatalogueSummary=game=>catalogueBlurbs[game.id]??game.description;

/** One or two genres per game, from one short shared list so that the same word always means the same thing. */
export const genreNames=Object.freeze(['Action','Adventure','Board game','Driving','Management','Puzzle','RPG','Sports','Story','Strategy']);
const genres={
 'the-goblins-rest':['Management','Strategy'],
'clockwork-nightingale':['Puzzle'],
 office:['Management','Sports'],taxi:['Driving','Strategy'],deadsignal:['Adventure','Strategy'],pipes:['Puzzle'],merlin:['Strategy'],
 civ2:['Strategy'],'football-manager':['Management','Sports'],'hell-descent':['Adventure','RPG'],'ink-ember':['Board game'],
 unremembered:['Strategy','Story'],'swamp-gate':['Story','Puzzle'],headswap:['Action','Strategy'],broom:['Puzzle'],scree:['Driving','Strategy'],bass:['Adventure','Puzzle'],browsercol:['Strategy','Management'],scrapzilla:['Action','Strategy'],'far-lantern':['Adventure','Strategy'],thornmoot:['Puzzle','Strategy'],'dr-gary-pringle':['Puzzle','Story']
};
export const gameGenres=game=>genres[game.id]??[];
// Short, informal content guidance for the information page, condensed from
// the carers guide's Good to know and Possible obstacles pages. This is not
// an age rating; keep it aligned with the guide when game content changes.
const contentGuidance=Object.freeze({
 taxi:'Police chases and getaway passengers.',
 pipes:'Gentle, nonviolent pipe puzzles.',
 broom:'Comic floods and a grumpy master; gentle puzzles.',
 'swamp-gate':'Arrests, betrayal and disappearances; no fighting shown. Preview for younger players.',
 scree:'Comic manticore, debt, illness and bribery; no injuries shown.',
 'clockwork-nightingale':'Calm birdsong and visual rhythm puzzles.',
 office:'Staged fighting, injuries, insults and feuds. Preview for younger players.',
 deadsignal:'Eerie setting, space battles, crew deaths and moral choices. Preview for younger players.',
 merlin:'Fantasy fighting, skeletons, zombies and vampires.',
 'ink-ember':'Nonviolent board puzzles.',
 'football-manager':'Football injuries, red cards and losing.',
 headswap:'Cartoon robot fighting, explosions, shaking and flashes. Calm effects available.',
 scrapzilla:'Robot combat, fires, explosions, shaking and flashes. Reduced motion helps.',
 'the-goblins-rest':'Ale, wine, comic brawls, stolen goods and blackmail. Preview for younger players.',
 'far-lantern':'Pirate fights, optional smuggling, family quarrels and dying.',
 civ2:'Historical war, captured cities and nuclear weapons; no gore shown.',
 unremembered:'Eerie creatures, battles, lost memories and sad family letters; no gore shown.',
 'hell-descent':'Horror, guns, monsters, bodies and demons. Preview for younger or easily frightened players.',
 bass:'Adventure for older players; characters can die. Preview for younger players.',
 thornmoot:'Spooky tyrant, deception and banishment; no killing shown.',
 'dr-gary-pringle':'Comic clone mishaps and first-person motion; motion off may help.'
});
export function gameInformation(game){
 const [overview,challenge,session]=Object.hasOwn(descriptions,game.id)?descriptions[game.id]:[game.description,'Varies','Varies'];
 return {overview,challenge,session,controls:'One-switch automatic or two-switch manual scanning. '+(game.keyboardNavigation===1?'Keyboard mode: navigate between controls and choose.':'Keyboard mode: move the highlight or focus a control and choose.'),content:Object.hasOwn(contentGuidance,game.id)?contentGuidance[game.id]:'No content guide yet; preview the game before offering it to younger players.'};
}

export function gameDescriptionFields(game){
 const info=gameInformation(game);
 return [['About',info.overview],['Challenge',info.challenge],['Session',info.session],...(gameGenres(game).length?[['Genre',gameGenres(game).join(' and ')]]:[]),['Controls',info.controls],['Age and content (not a rating)',info.content]];
}

export function gameDescriptionSpeech(game){
 const save=game.profileSaves===1?'Game progress is saved separately for this player.':'Game saves are shared on this browser.';
 return [game.title,...gameDescriptionFields(game).map(([label,value])=>label+': '+value),save].map(s=>/[.!?]$/.test(s.trim())?s.trim():s.trim()+'.').join(' ');
}

export function recentState(raw,entries=games){
 return Array.from({length:4},(_,i)=>Array.isArray(raw?.[i])?[...new Set(raw[i].filter(id=>entries===null?validAchievementId(id):entries.some(g=>g.id===id)))].slice(0,5):[]);
}
export function recordLaunch(raw,player,id,entries=games){
 const next=recentState(raw,null);
 if(Number.isInteger(player)&&player>=0&&player<4&&entries.some(g=>g.id===id))next[player]=[id,...next[player].filter(x=>x!==id)].slice(0,5);
 return next;
}

export const milestones=[
 {id:'first-game',title:'First adventure',description:'Launch your first game.'},
 {id:'three-games',title:'Explorer',description:'Launch three different games.'},
 {id:'five-games',title:'Arcade explorer',description:'Launch five different games.'},
 {id:'ten-games',title:'Seasoned explorer',description:'Launch ten different games.'},
 {id:'fifteen-games',title:'Arcade adventurer',description:'Launch fifteen different games.'},
 {id:'practice',title:'Switch practice',description:'Select a target in switch calibration.'},
 {id:'tutorial-one',title:'One-switch learner',description:'Complete the one-switch tutorial.'},
 {id:'tutorial-two',title:'Two-switch learner',description:'Complete the two-switch tutorial.'}
];
export function achievementState(raw,history){
 const recent=recentState(history,null);
 return Array.from({length:4},(_,i)=>{
  const r=raw?.[i],played=[...new Set([...(Array.isArray(r?.played)?r.played:[]),...recent[i]].filter(id=>typeof id==='string'&&/^[a-z0-9][a-z0-9_-]{0,79}$/i.test(id)))];
  return {played,practice:r?.practice===true,one:r?.one===true,two:r?.two===true,visible:r?.visible!==false};
 });
}
export function achievementEvent(raw,player,event,id,entries=games){
 const state=achievementState(raw);
 if(!Number.isInteger(player)||player<0||player>=4)return state;
 const p=state[player];
 if(event==='launch'&&entries.some(g=>g.id===id)&&!p.played.includes(id))p.played.push(id);
 if(event==='practice')p.practice=true;
 if(event==='tutorial-one')p.one=true;
 if(event==='tutorial-two')p.two=true;
 if(event==='visibility')p.visible=!p.visible;
 return state;
}
export function earnedMilestones(p){
 return milestones.filter(m=>({'first-game':p.played.length>=1,'three-games':p.played.length>=3,'five-games':p.played.length>=5,'ten-games':p.played.length>=10,'fifteen-games':p.played.length>=15,practice:p.practice,'tutorial-one':p.one,'tutorial-two':p.two})[m.id]);
}

export const validAchievementId=id=>typeof id==='string'&&/^[a-z0-9][a-z0-9_-]{0,79}$/.test(id);
export function gameAwardsState(raw){
 return Array.from({length:4},(_,i)=>[...new Set((Array.isArray(raw?.[i])?raw[i]:[]).filter(key=>typeof key==='string'&&key.split(':').length===2&&key.split(':').every(validAchievementId)))]);
}
export function unlockGameAward(raw,player,game,id){
 const state=gameAwardsState(raw);
 if(Number.isInteger(player)&&player>=0&&player<4&&validAchievementId(game?.id)&&game.achievements?.some(a=>a.id===id)){
  const key=game.id+':'+id;if(!state[player].includes(key))state[player].push(key);
 }
 return state;
}

export function progressState(raw){
 return Array.from({length:4},(_,i)=>Object.fromEntries(Object.entries(raw?.[i]??{}).filter(([key,value])=>key.split(':').length===2&&key.split(':').every(validAchievementId)&&Array.isArray(value)).map(([key,value])=>[key,[...new Set(value.filter(v=>typeof v==='string'&&v.length>0&&v.length<=120))].slice(0,1000)])));
}
export function recordGameProgress(raw,player,game,event,id){
 const state=progressState(raw);
 if(!Number.isInteger(player)||player<0||player>=4||!validAchievementId(game?.id)||!validAchievementId(event)||typeof id!=='string'||!id.length||id.length>120||!game.achievements?.some(a=>a.progress?.event===event))return state;
 const key=game.id+':'+event,values=state[player][key]??[];
 if(!values.includes(id)&&values.length<1000)state[player][key]=[...values,id];
 return state;
}

export function supportSummary(index,profiles,history,achievements,awards,catalogue){
 const slot=profiles.slots[index];if(!slot)return null;
 const p=achievements[index],visible=p?.visible!==false;
 return {title:'Player '+(index+1),mode:slot.autoScan&&!autoPause(slot)?'One switch':'Two switches',scan:slot.scanInterval/1000+(slot.scanInterval===1000?' second':' seconds'),speech:slot.ttsEnabled?'On':'Off',recent:(history[index]??[]).map(id=>catalogue.find(g=>g.id===id&&!g.unavailable)?.title).filter(Boolean),milestones:visible?earnedMilestones(p).length:null,gameAwards:visible?(awards[index]??[]).length:null,visible};
}

/** Reset one local hub profile without touching game saves or other profiles. */
export function clearPlayerProfile(state,player){
 if(!Number.isInteger(player)||player<0||player>=4||!state.profiles.slots[player])return null;
 const profiles={selected:state.profiles.selected,slots:state.profiles.slots.slice()};
 const history=recentState(state.history,null);
 const achievements=achievementState(state.achievements);
 const gameAwards=gameAwardsState(state.gameAwards);
 const gameProgress=progressState(state.gameProgress);
 profiles.slots[player]=player===profiles.selected?preferences(defaults):null;
 history[player]=[];
 achievements[player]=achievementState(null)[player];
 gameAwards[player]=[];
 gameProgress[player]={};
 return {profiles,history,achievements,gameAwards,gameProgress};
}

// A save identity is independent of the numbered slot. Clearing a slot never reuses its ID.
export const validSaveId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
export function saveIdentities(raw,profiles,makeId){
 const used=new Set();
 return profiles.slots.map((slot,i)=>{
  if(!slot)return null;
  let id=raw?.[i];
  if(!validSaveId(id)||used.has(id)){id=makeId();if(!validSaveId(id)||used.has(id))throw Error('Invalid new save identity')}
  used.add(id);return id;
 });
}
export function profileSavePrefix(id){if(!validSaveId(id))throw Error('Invalid save identity');return 'switch-hub-save-v1:'+id+':'}
export function profileLaunchUrl(game,origin,id,keyboardNavigation=false){
 const url=new URL(game.path,origin);
 for(const [key,value] of Object.entries(game.launchQuery??{}))url.searchParams.set(key,value);
 if(game.profileSaves===1){profileSavePrefix(id);url.searchParams.set('hubProfile',id)}
 if(keyboardNavigation===true&&game.keyboardNavigation===1)url.searchParams.set('hubKeyboard','1')
 return url.href;
}
export function profileSaveKeys(storage,id){
 const prefix=profileSavePrefix(id),keys=[];
 for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key?.startsWith(prefix))keys.push(key)}
 return keys;
}

/** Delete the databases kept under one cleared player's prefix. True when none is left. */
export async function deleteProfileDatabases(idb,id,gameIds=[],wait=3000){
 if(!idb)return true;
 const prefix=profileSavePrefix(id);
 // Browsers that cannot list databases still delete the documented name of each known game.
 const names=new Set(gameIds.map(game=>prefix+game+':files'));
 try{for(const {name} of await idb.databases())if(name?.startsWith(prefix))names.add(name)}catch{}
 const results=await Promise.all([...names].map(name=>new Promise(done=>{
  const timer=setTimeout(()=>done(false),wait),end=ok=>{clearTimeout(timer);done(ok)};
  try{const request=idb.deleteDatabase(name);request.onsuccess=()=>end(true);request.onerror=()=>end(false)}catch{end(false)}
 })));
 return results.every(Boolean);
}


// Hub-local speech lifecycle. Inject platform and clock for deterministic tests.
// Cancellation deliberately does not call the obsolete request's continuation.
export function createSpeechController({engine,Utterance,online=()=>true,setTimer=setTimeout,clearTimer=clearTimeout}={}){
 let current=null;
 function nativeCancel(){try{engine?.cancel()}catch{}}
 function voices(){try{return Array.from(engine?.getVoices()??[])}catch{return []}}
 function cancel(){
  if(current){const old=current;current=null;old.release()}
  nativeCancel();
 }
 function speak(text,prefs,done=()=>{}){
  cancel();
  if(!prefs.ttsEnabled||!String(text??'').trim()){done('disabled');return}
  if(!engine||typeof Utterance!=='function'){done('unavailable');return}
  // Network voices may never start when offline. Only a declared local
  // voice is safe to attempt; the user's saved voice preference is unchanged.
  const available=voices(),local=!online();
  const voice=resolveVoice(local?available.filter(v=>v.localService===true):available,prefs);
  if(local&&!voice){done('unavailable');return}
  let utterance,startTimer,endTimer,settled=false;
  const request={release(){
   settled=true;clearTimer(startTimer);clearTimer(endTimer);
   if(utterance){utterance.onstart=null;utterance.onend=null;utterance.onerror=null}
  }};
  current=request;
  function finish(reason,stopNative=false){
   if(settled||current!==request)return;
   current=null;request.release();
   if(stopNative)nativeCancel();
   done(reason);
  }
  try{
   utterance=new Utterance(String(text));
   utterance.rate=prefs.rate;utterance.pitch=prefs.pitch;utterance.volume=prefs.volume;
   if(voice)utterance.voice=voice;
   const rate=Math.max(.5,Number(prefs.rate)||1);
   const duration=Math.min(90000,Math.max(6000,3000+Math.ceil(String(text).length/(10*rate)*1000)));
   function started(){if(current===request&&!settled){clearTimer(startTimer)}}
   utterance.onstart=started;
   utterance.onend=()=>finish('ended');
   // Keep the engine's own error code: an interrupted or blocked utterance is
   // not the same as a browser with no working speech.
   utterance.onerror=event=>{const code=event&&typeof event.error==='string'?event.error:'';finish(code||'error',true)};
   // Missing onstart must not freeze a scan. Some engines expose speaking
   // without an onstart event; in that case retain the completion watchdog.
   startTimer=setTimer(()=>{if(current!==request)return;try{if(engine.speaking)return}catch{}finish('failed-to-start',true)},4000);
   endTimer=setTimer(()=>finish('timeout',true),duration);
   engine.speak(utterance);
  }catch{finish('error',true)}
 }
 return {speak,cancel,voices,get busy(){return current!==null}};
}


// What the player is told when speech stops. A replaced or cancelled utterance is
// normal, and a browser that blocks speech until the first switch press recovers by
// itself, so neither earns the fault notice. Only a real failure does.
export function speechNotice(reason){
 if(!reason||['ended','disabled','interrupted','canceled','cancelled'].includes(reason))return '';
 if(reason==='not-allowed')return 'Speech starts after your first switch press. Use the displayed information.';
 return 'Speech unavailable or interrupted. Use the displayed information.';
}


// Speech-only formatting. Never shorten arbitrary titles or remove meaningful state.
export function spokenScanLabel(label){
 return String(label??'').trim()
  .replace(/\s+/g,' ')
  .replace(/^Auto Scan:/i,'Automatic scanning:')
  .replace(/^Scan: (\d+) seconds?$/i,(_,n)=>'Scan interval: '+n+' '+(n==='1'?'second':'seconds'))
  .replace(/^(Input filter: \d+) ms$/i,'$1 milliseconds')
  .replace(/^(Speech speed: [\d.]+)×$/,'$1 times')
  .replace(/^(Speech volume: \d+)%$/,'$1 percent')
  .replace(/^More games \((\d+)\/(\d+)\)$/,'More games. Page $1 of $2')
  .replace(/^Back to first page \((\d+)\/(\d+)\)$/,'Back to first page. Page $1 of $2')
  .replace(/\s+—\s+/g,'. ');
}
export function gameScanLabel(game,{action='',unavailable=false}={}){
 const title=String({merlin:'Merlin',office:'The Office'}[game?.id]??game?.title??'').trim();
 return [action,title,unavailable?'unavailable':''].filter(Boolean).join(' ');
}


// Intentional narration uses small utterances; scan labels remain single utterances.
export function narrationChunks(text,rate=1){
 const limit=Math.max(60,Math.floor(180*Math.min(1,Math.max(.5,rate))));
 const words=String(text??'').trim().split(/\s+/).filter(Boolean);
 const chunks=[];let part='';
 for(const word of words){
  if(part&&part.length+1+word.length>limit){chunks.push(part);part=''}
  part+=(part?' ':'')+word;
  if(/[.!?]$/.test(word)&&part.length>=limit/2){chunks.push(part);part=''}
 }
 if(part)chunks.push(part);
 return chunks;
}
export function createNarrator(speech){
 let current=null;
 function cancel(){current=null;speech.cancel()}
 function read(text,prefs,done=()=>{}){
  cancel();
  const chunks=narrationChunks(text,prefs.rate);
  if(!chunks.length){done('disabled');return}
  const request={index:0};current=request;
  function next(reason){
   if(current!==request)return;
   if(reason!=='ended'||request.index===chunks.length){current=null;done(reason);return}
   speech.speak(chunks[request.index++],prefs,next);
  }
  next('ended');
 }
 return {read,cancel,get busy(){return current!==null}};
}


// Match the Narbe English voice list and zero-based index convention.
// A saved name is authoritative: a missing voice is a temporary playback
// fallback, not a reason to overwrite the player's selection.
export function compatibleVoices(available){
 const list=Array.from(available??[]).filter(v=>v&&typeof v.name==='string');
 const english=list.filter(v=>v.lang?.startsWith('en-')||v.lang==='en'||/english/i.test(v.name));
 if(english.length)return english;
 const otherEnglish=list.filter(v=>v.lang?.startsWith('en'));
 return otherEnglish.length?otherEnglish:list.slice(0,1);
}
export function resolveVoice(available,prefs){
 const list=compatibleVoices(available);
 // Preserve an explicitly selected legacy voice if it is still installed.
 const exact=Array.from(available??[]).find(v=>v.name===prefs.voiceName);
 return exact??(prefs.voiceName?list[0]:list[prefs.voiceIndex]??list[0])??null;
}
export function nextVoicePreference(available,prefs){
 const list=compatibleVoices(available);
 if(!list.length)return null;
 const index=list.findIndex(v=>v.name===prefs.voiceName);
 const next=index<0?0:(index+1)%list.length;
 return {voiceName:list[next].name,voiceIndex:next};
}
export function voiceSelectionLabel(available,prefs){
 const voice=resolveVoice(available,prefs);
 if(prefs.voiceName&&!Array.from(available??[]).some(v=>v.name===prefs.voiceName))
  return prefs.voiceName+' unavailable. Using '+(voice?.name??'system default')+' instead';
 return voice?.name??'System default';
}

// Opt-in neural routing: cancellation never completes an obsolete scan step.
// Device speech remains the immediate fallback for unsupported or unavailable voices.
export function createHybridSpeech({device,enhanced,setTimer=setTimeout,clearTimer=clearTimeout}){
 let request=null;
 function cancel(){
  const old=request;request=null;if(old)clearTimer(old.timer);
  try{enhanced.cancel()}catch{}device.cancel();
 }
 function speak(text,prefs,done=()=>{}){
  cancel();
  if(!prefs.ttsEnabled||!String(text??'').trim()){done('disabled');return}
  const r={};request=r;
  const complete=reason=>{if(request!==r)return;request=null;clearTimer(r.timer);done(reason)};
  const fallback=()=>{if(request!==r||r.fallback)return;r.fallback=true;clearTimer(r.timer);try{enhanced.cancel()}catch{}device.speak(text,prefs,complete)};
  if(!prefs.enhancedSpeech||!enhanced.ready()||prefs.pitch!==1){fallback();return}
  // If neural playback stalls, keep switch scanning recoverable.
  r.timer=setTimer(fallback,Math.min(90000,Math.max(6000,3000+Math.ceil(String(text).length/(10*Math.max(.5,prefs.rate||1))*1000))));
  Promise.resolve().then(()=>request===r&&!r.fallback?enhanced.speak(text,prefs):'cancelled').then(result=>{
   if(request!==r||r.fallback)return;
   if(result==='played')complete('ended');else fallback();
  },fallback);
 }
 return {speak,cancel,voices:()=>device.voices(),get busy(){return request!==null}};
}


// Same-origin embedded games may borrow the existing hub speech controller.
// A false return means the game must use its own native controller.
export function createGameSpeechBridge({speech,preferences,authorize}){
 let current=null;
 function reset({preserveCurrentDocument=false}={}){
  if(!current)return;
  if(preserveCurrentDocument){try{if(current.document&&current.caller.document===current.document)return}catch{}}
  const old=current;current=null;speech.cancel();
  try{old.done('cancelled')}catch{}
 }
 function cancel(caller){
  if(!authorize(caller)||current?.caller!==caller)return false;
  reset();return true;
 }
 function speak(caller,text,done){
  if(!authorize(caller)||typeof text!=='string'||!text.trim()||text.length>2000||typeof done!=='function')return false;
  const prefs=preferences();
  if(!prefs.enhancedSpeech)return false;
  reset();
  let document;try{document=caller.document}catch{}
  const request={caller,done,document};current=request;
  try{
   speech.speak(text,prefs,reason=>{
    if(current!==request)return;
    current=null;
    if(authorize(caller)){try{done(reason)}catch{}}
   });
   return true;
  }catch{if(current===request){current=null;speech.cancel()}return false}
 }
 return {speak,cancel,reset};
}
