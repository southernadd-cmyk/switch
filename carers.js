// Words for the Parents, teachers and carers area. Every entry is a short set of pages, so
// that each one fits a screen, can be read aloud and can be reached with one switch.
import {narrationChunks} from './core.js';

/** Practical advice for setting up and running a session. */
export const practicalGuides=[
 {id:'setup',title:'Set up switches',description:'Connect, test and choose a scan mode',pages:[
 'Select the correct player profile first. Connect the switches and use Test and calibrate switches to check input. Manual scanning uses the Next switch to move and the Select switch to choose.',
 'For one switch, enable automatic scanning and press your switch to choose. For automatic scanning with a second switch, choose Auto input: Select + Pause in Accessibility settings. The pause switch never chooses.',
 'Allow time for the blank scan stop and speech. Adjust input filtering if a single press registers twice. Ask the player which settings work best.' ]},
 {id:'session',title:'Plan a play session',description:'Starting, breaks and letting the player lead',pages:[
 'Ask the player what they would like to play. Start with Getting started or a short practice session if they want to learn the controls.',
 'Use the Game guide to find something that suits the player’s interests and the time you have. Broom, Stop!, Dawn Chorus and Oh No, Pipes! work well for short sessions, one room, puzzle or board at a time. The story and strategy games are made to be played over many visits.',
 'Offer breaks and repeat information when requested. Let the player make their own choices. Progress and achievements are optional, not assessment scores.' ]},
 {id:'trouble',title:'Troubleshooting',description:'When a switch, speech or a game goes wrong',pages:[
 'If a switch does not respond, test it in calibration. Check the configured key mapping in Choose switch keys, and whether the selected scan mode matches the device.',
 'If scanning is too quick or slow, change the scan interval. If speech overlaps scanning, try Wait for speech. Check sound and speech preferences separately.',
 'If a game does not load, return to the hub and retry when connected. Game options may differ. Not every game supports every display preference. Check its own accessibility settings if needed.' ]},
 {id:'privacy',title:'Privacy and shared devices',description:'What is stored on this browser',pages:[
 'The four player slots store hub preferences, recent games and milestones on this browser. They are not accounts, passwords or private access controls.',
 'Games with profile-save support keep progress separate. Other games still share saves; check the game information before starting a new battle or career. Do not enter sensitive learner information.',
 'Summaries show launches and optional milestones, not ability, engagement, time played or clinical progress. Nothing in this area uploads a learner report.' ]}
];

export const challengeLevels=Object.freeze({
 1:'Gentle start',
 2:'Some planning',
 3:'Big challenge'
});

export const levelNotes=Object.freeze({
 1:'Clear goals and few choices at a time. Good first games, and most of them get harder later.',
 2:'More to plan, compare or read. Most have an easier setting or a way to recover from mistakes.',
 3:'Long stories, many rules or tricky puzzles. Good for players who enjoy a big challenge, or for playing together.'
});

/**
 * One entry for each listed game: [level, challenge, possible obstacles, good to know, how to help].
 * Written from each game's own code and README in December 2026. Update a game's entry when its
 * difficulty settings, saving or content change. Names in the text match the game's own screens.
 */
const notes={
 taxi:[1,
  'Choose which way to turn at each junction to pick people up and drop them off. It uses left and right, simple route planning and comparing numbers. Choices are few. Difficulty is Relaxed, Normal or Tough, and Learn to drive teaches the basics.',
  'Left and right can be confusing as the cab turns. In Normal and Tough, fuel runs low and three strikes end the shift. Relaxed has no police patrols, rival cab or fuel limit, but some passengers can still set off a chase. How to Play is one long passage.',
  'Nothing is timed unless you turn on the option for the cab to follow the GPS by itself. There are police chases and getaway passengers. The game saves after each turn, and a shift can stop at any point.',
  'Start with Learn to drive, then a Relaxed shift. In the options, set Police chase to Off and GPS to Full. Motion: Reduced and Driving display: Simple make a calmer picture.'],
 pipes:[1,
  'Place pipes to carry water across a board. It uses planning ahead and matching shapes. The next pieces are always shown. You choose a row, then a column. There are no difficulty levels, but each round asks for a longer pipe.',
  'Pipes cannot be turned round, and wet pipes lock in place. The shapes are small, so use Inspect board to hear what is on it. Every third round has no retry. Choosing to run the water clears Undo.',
  'Nothing is timed. Water moves only when a pipe is placed. Boards are short, and the run is saved. There is nothing violent or upsetting in it.',
  'Do the practice board in How to play first. Then try Waterworks, which has three set jobs and unlimited retries. Undo can be used again and again, so experimenting is safe.'],
 broom:[1,
  'Fill in the missing words of a spell so that two brooms fill every tub. It uses order, left and right, and thinking ahead, much like early coding. There are 42 rooms. The first are simple, and the later chapters are hard.',
  'Each room has just one answer, so some players will get stuck. Later spells repeat in loops, and one broom swaps left and right. When a spell runs, it plays by itself, with Pause as the only choice.',
  'Nothing is timed and there is very little reading. It is gentle and funny, with floods and a grumpy master. Solved rooms and unfinished spells are saved. One room makes a good short session.',
  'Use Step to run the spell one move at a time and ask where each broom will go next. The menu has two hints for each room, and the second gives part of the answer. Solving any two rooms opens the next chapter.'],
 'swamp-gate':[1,
  'Check each toad’s papers against the rules, then decide who passes and who gets a seat in the boat. It uses careful looking, comparing and remembering rules. There are about six choices at the gate. Choose Gentle, Standard or Tricky.',
  'There is a lot of story to read or hear. Some clues are small details in the picture. A seat cannot be taken back once it is given. Not everyone can be saved in one game, which some players find hard.',
  'Nothing is timed. The story includes a sister locked in a tower, arrests, betrayal and people who are never seen again. No fighting is shown. There are seven nights, saved after each decision.',
  'Choose Gentle, where Look closely points out what is wrong. Turn on Describe every toad for anyone who finds the pictures hard to see. Talk about who to save, but let the player decide.'],
 scree:[1,
  'Race a goblin kart without being the loudest. It uses weighing risks, guessing what rivals will do and small numbers. There are four or five choices each turn, and each one says what will happen. Choose Gentle or Wild.',
  'The race screen is busy. Rivals’ plans are shown on screen but only spoken if you choose More, then Hear the race. Season races cannot be replayed, so a poor result stays. The garage between races has more choices.',
  'Nothing is timed. A manticore grabs the loudest kart and sets it back, but nobody is shown being hurt. The story includes debt, a friend’s illness and offers of bribes. It is saved every turn.',
  'Start with the practice lap, then a Single race, which can be tried again freely. Avoid any choice that says the manticore gets you. Flat pictures can be easier to follow.'],
 'clockwork-nightingale':[1,
  'Decide when each bird starts singing, so that every gap is filled and none overlap. It is like a jigsaw in one line, with counting up to 18. There are 24 puzzles. The first can be solved by trying things out, and the last are very hard.',
  'Choosing a starting beat can mean scanning up to about a dozen places. It is possible to reach a dead end and need to move a bird. Later puzzles add a spare bird that is not needed.',
  'Nothing is timed. It is calm, with real birdsong, and the patterns can be seen as well as heard. Every placed bird is saved. One puzzle makes a good short session.',
  'Look for a gap that only one bird can fill. Hint can be used freely and names a bird to move. If choosing a beat feels slow, try a faster scan. Any puzzle can be opened from Choose a chorus.'],
 office:[2,
  'Run a wrestling team: sign people, agree deals and plan matches. It uses planning, budgeting and a lot of reading. Choose a standard or relaxed career. Guided management, which is already on, handles some of the detail.',
  'There is a lot of text and wrestling language. In a standard career, running too far into debt ends the game. Wrestlers do not always do as they are told. A planned loss can be a success, which may need explaining.',
  'There is staged fighting, with injuries, insults and feuds. Matches play by themselves but wait for decisions and can be paused. The career and any unfinished match are saved.',
  'Start a relaxed career, where the team cannot go bankrupt. Set Choice descriptions to Short once the player knows the game. The Condensed broadcast keeps matches brief.'],
 deadsignal:[2,
  'Captain a spaceship: plan a route, look after the crew and make choices in tense moments. It uses planning, reading and weighing chances. Choose Relaxed, Story, Standard or Hard. There is a tutorial, and hints can be turned on.',
  'There is a lot to read and many things to track, such as fuel, power and repairs. Menus open inside other menus. Outside Relaxed, crew members can die and the ship can be lost. A new voyage replaces the saved one.',
  'Nothing is timed. It has space battles, crew deaths, loneliness and hard moral choices, in an eerie setting. A short expedition takes about 10 to 15 minutes, longer with slow scanning. It saves after each decision.',
  'Play the tutorial, then choose Relaxed and a Short expedition. The game offers the full campaign unless you change it. Combat has Undo last order. Reduced motion keeps the camera still.'],
 merlin:[2,
  'A battle of wizards on a board. It uses planning, reading and judging chances shown as percentages. Set the computer level from 1 to 8 and choose one to seven rivals. Safe Mode means that Merlin cannot be killed.',
  'There are many spells to read, three to a page, and a large board to scan. Spells can fail through bad luck. Rival turns play by themselves, though a switch press pauses them. A battle can be long.',
  'Decisions are not timed. It is fantasy fighting, with skeletons, zombies and vampires. The battle is saved as you play.',
  'Begin with the interactive tutorial. Then choose one rival, computer level 1 and Safe Mode on. Spell Trials are short puzzles with hints. Quick creature moves cuts down the number of presses.'],
 'ink-ember':[2,
  'Four in a row, in three dimensions. It uses planning, blocking and picturing lines in space. Choose a rival: the Gardener is the easiest and the Monk the hardest. Two players can also share the device. There are nine puzzles.',
  'Lines that slope up through the tower are hard to see. Some matches add special pieces with extra rules. An unfinished puzzle is not saved, though matches are.',
  'Nothing is timed, and nothing in it is violent or upsetting. The board can take a moment to load. Matches are saved at the start of each of your turns.',
  'Start on the flat board against the Gardener. Lines to watch and Describe board explain what matters. Take back undoes a move in a match. Clear print makes the lettering plainer.'],
 'football-manager':[2,
  'Run a football club in 1990. It uses planning, comparing numbers and managing money. There are no difficulty levels. The division you choose changes the challenge, and Division 4 is the classic place to start.',
  'Lists of players and clubs are long and take many presses. There are lots of names and numbers. Spending too much stops you signing players, and a poor season can mean relegation. There is one saved career.',
  'Injuries, red cards and losing are part of the game. A match at Standard speed lasts about 11 minutes, but you can speed it up or skip to the end. It saves as you play, even during a match.',
  'Start in Division 4 and use Auto pick for the team. Set Match pictures to Key moments, and plan on one match each session. A player who loves football will often manage the numbers.'],
 headswap:[2,
  'A robot fighting game played in turns. It uses planning, small sums and matching strengths such as fire and water. Choose Easy, Normal, Hard or Brutal. Practice trials have hints and unlimited retries.',
  'The screen is busy, and hitting too hard destroys the head you want. On Normal and above, running out of retries ends the run. One option, Never stops, makes the game run in real time.',
  'Cartoon robots fight and heads are pulled off. No blood is shown. There are explosions, shaking and flashes. Set Shake and effects to Calm to reduce them, although a brief white flash on hits remains.',
  'Choose Easy, with unlimited retries. Damage you take can be set to Half or None. Keep Time on Stops while you pick. If you stop, you can carry on from the start of the current fight.'],
 scrapzilla:[2,
  'Build a robot from scrap and fight on a line of nine spaces. It uses thinking a turn or two ahead and comparing parts. There are five choices at most in a fight, and the result is shown before you choose. There are no difficulty levels.',
  'There are many parts, rivals and hazards to learn, and only one page of help. Fuel limits how many turns a fight can last. Later yards are harder. It is a large download and needs a fairly modern device.',
  'Nothing is timed. Robots smash, burn and explode, but no people are hurt. The camera shakes and there are soft flashes. Reduced motion stops both. It saves between yards, so leaving during a fight restarts that yard.',
  'Before each choice, ask which spaces are red, because those are dangerous. Losing is safe: the player keeps their parts, and the game can suggest what to fit next.'],
 'the-goblins-rest':[2,
  'Run a tavern for twelve days. It uses money sums, planning ahead and remembering what customers like. There are up to six choices on a screen. There are no difficulty levels, but there is a tutorial day, and helpful notes are on to begin with.',
  'This game has a lot of reading and numbers, and some jokes are subtle. Luck plays a part. Leaving in the middle of a day means playing that day again from the morning.',
  'Nothing is timed. Characters drink ale and wine. There are comic brawls, and the player can choose to deal in stolen goods or blackmail. If you miss the target, the ending is still a kind one.',
  'Play the tutorial day first, then one day at a time, stopping after the day is counted. A Standing price policy in the settings cuts the number of presses for each customer.'],
 'far-lantern':[2,
  'Fly a small ship, trade goods and follow a story at your own pace. It uses planning, reading and comparing prices, and the game works out many of the sums. There are no difficulty levels.',
  'There is a lot to read, and no one tells you what to do next, which some players find puzzling. Stations can have about nine choices. Some jobs have a due day in the game, and late ones pay half.',
  'Nothing is timed. Fights with pirates are played in turns, and smuggling is optional. The story touches on ageing, family quarrels and dying. Losing costs cargo or money but never ends the journey. It saves often.',
  'Agree one small goal for each session, such as one delivery. The Story and Carry on to choices show where to go next. Where to sell takes the guesswork out of trading.'],
 civ2:[3,
  'Build a civilisation over thousands of years. It uses long-term planning, maps, reading and lots of numbers. Difficulty runs from Chieftain, the easiest, to Deity. Quick Play sets up a small, easy world.',
  'Each turn has many decisions, with menus inside menus. A full game takes many sessions. Your civilisation can be destroyed. The first visit downloads about 50 megabytes, so it can be slow to open.',
  'Nothing is timed. The subject is history, including war, captured cities and nuclear weapons, shown without gore. Leaving can lose progress that has not been saved.',
  'Do the tutorial, then use Quick Play. Save by hand before going back to the hub. When you return, Turn briefing explains what is happening. It can be a good game to share.'],
 unremembered:[3,
  'Defend a snowy valley by sending commanders out by day and seeing what happens at night. It uses long-term planning, maps and a lot of reading. In Story campaign you cannot lose. In Full campaign, losses are permanent.',
  'There are many new words, and several people and places to track. The Actions list often has about ten choices. It can be hard to know what to do first.',
  'Nothing is timed. It is an eerie story about lost memories, with creatures, battles and sad letters about family. No gore is shown. It saves as you go.',
  'Play the training first, which takes about 15 minutes, or longer with slow scanning. Then choose Story campaign and keep Hints on. Objectives and Hear it again help when the player loses the thread.'],
 'hell-descent':[3,
  'Explore a ruined drilling station in first person, with fights in turns and puzzles to solve. It uses finding your way, saving ammunition and working out clues. Choose Story, Standard or Hard. Story makes enemies much weaker.',
  'The corridors look alike and it is easy to get lost. Wrong puzzle answers can cost health. Dying returns you to the start of that level, so progress can be lost.',
  'Creatures move only when you do. This is a horror game, with guns, monsters, dead bodies and demons. Try it yourself before offering it to anyone young or easily frightened. It saves after each action.',
  'Choose Story. Use Map and Go to, which save many presses and help with finding the way. Reduced motion in the hub removes the flash when guns fire.'],
 bass:[3,
  'A classic adventure from 1994. Explore, talk to people and work out which object solves each puzzle. It uses memory, reading and trying ideas. There are no difficulty levels, and the game does not offer hints.',
  'It is easy to get stuck, because the puzzles can be obscure. People move about, so a choice may be gone when you pick it. Using an object takes several steps. The first visit is a large download, of about 80 megabytes.',
  'It was made for older players. Foster and other characters can die. Try it yourself before offering it to someone young. It has the original voices and subtitles. It saves by itself and you can go back to an earlier moment.',
  'Play it together and keep notes about places and people. Save before trying something risky. Repeat last line helps if speech was missed. If you are stuck for a long time, an online walkthrough is fine to use.'],
 thornmoot:[3,
  'Six goblins make laws, and one is secretly the tyrant. Question them, vote and work out who is lying. It uses reasoning about other people and living with uncertainty. There are usually five to eight choices.',
  'Characters bluff, and even honest ones can look guilty. There is a lot of talk, and the roles have unusual names. The player can be voted out and then only watch. Some people find being lied to upsetting.',
  'Nothing is timed. It is slightly spooky, with a tyrant who has risen from the grave. Goblins are banished, not killed. Full games are saved after each move, but the guided first game is not.',
  'Start with the guided first moot, then choose to play as Hearthfolk. Ask whose story does not match. The Notebook remembers votes and mismatches, so the player does not have to.'],
 'dr-gary-pringle':[3,
  'Solve 36 rooms by linking two gateways and stepping through them. It uses picturing space, cause and effect, and planning several turns ahead. The first rooms teach one idea at a time. Later rooms are among the hardest puzzles in the hub.',
  'Left and right change as you turn, and it can be hard to picture where you are. Menus inside menus mean many presses. Room descriptions are long. There is no hint button. It needs a fairly modern device.',
  'The world moves only when you do. It is a comedy about clones, who get zapped or fall in oil and then try again. Moving in first person can make some people feel sick. Motion off helps.',
  'Play the tutorial rooms in order. Looking around costs nothing, so look first. Undo can be used as often as you like. See the room, then How it works, explains each new idea.']
};
const pageNames=['Challenge','Possible obstacles','Good to know','How to help'];
/** Every game that has a guide, by hub id. */
export const gameGuides=Object.freeze(Object.fromEntries(Object.entries(notes).map(([id,[level,...pages]])=>[id,Object.freeze({
 id,level,description:challengeLevels[level],pageNames,pages:Object.freeze(pages)
})])));

/** What each accessibility option does and who it may help. Labels match the settings screens. */
export const optionGuides=[
 {id:'scanning',title:'Ways to scan',description:'One switch, two switches, or pause and choose',pages:[
  'Scanning means the choices light up one at a time, and the player presses a switch when the right one is lit. There is a short blank stop at the end of each round, so nothing is chosen by accident while the player gets ready.',
  'Auto Scan: On. The highlight moves by itself. The player waits, then presses once to choose. This suits someone with one reliable movement. It does need them to watch or listen, and to press before the highlight moves on.',
  'Auto Scan: Off. The player moves the highlight with one switch and chooses with the other. Nothing moves until they press. This suits someone who can use two switches and finds waiting for the right moment hard. It takes more presses.',
  'Auto input is for automatic scanning. One switch: either button chooses. Select + Pause: button 1 pauses or restarts the highlight and button 2 chooses. Pausing gives a player with a second switch extra time to think.'
 ]},
 {id:'timing',title:'Speed and timing',description:'Scan speed, input filter, speech and parking',pages:[
  'Scan sets how long each choice stays lit, from 1 to 5 seconds. Start slow. If the player often presses just after the choice has gone, make it slower. If they are waiting around and choosing correctly, try a little faster.',
  'Input filter ignores extra presses that come very soon after a real one, from 50 to 300 milliseconds. A millisecond is a thousandth of a second. Raise it if a tremor or a bouncing switch makes one press count twice. Find it in Test and calibrate switches.',
  'Wait for speech holds the highlight until the choice has been read out. Keep it on for anyone who relies on listening. With it off, the highlight moves on at its set speed even if the voice has not finished.',
  'Scan parking stops the highlight so that the player can rest or look at the screen. Off never stops. Chosen stops after each choice. Auto stops after one, two or three full rounds, set by Loops before parking. Any switch press starts it again, without choosing anything.'
 ]},
 {id:'switches',title:'Switches and practice',description:'Choose keys, test presses and learn to scan',pages:[
  'Choose switch keys matches the hub to the player’s switches. Most switches act like a key or a mouse click. Press each switch when asked and the hub remembers it. The same switches then work in every game.',
  'Test and calibrate switches counts each press and shows any that were filtered out. Use it when you set up a new switch or move one to a new position. A practice target lets the player try choosing with nothing at stake.',
  'Getting started is a short lesson with one or two switches. It never changes saved settings. If a player tries a mode that needs a switch they do not have, the old mode comes back by itself.'
 ]},
 {id:'seeing',title:'Seeing the screen',description:'Contrast, text size, motion and highlight colour',pages:[
  'High contrast makes text and edges stand out more strongly. Larger text makes words bigger and shows fewer choices on each page. Both can help someone with low vision, or someone who sits well back from the screen.',
  'Reduced motion cuts down movement and animation. Try it for anyone who feels sick, distracted or overwhelmed by moving pictures. Some games also have their own setting for shaking, flashing or effects.',
  'Highlight colour changes the box around the current choice to yellow, cyan, white or pink. Ask the player which is easiest to follow. The current choice is also named at the bottom of the screen and can be read aloud.'
 ]},
 {id:'hearing',title:'Hearing the choices',description:'Speech, voices, speed, volume and pitch',pages:[
  'Speech reads each choice aloud as it lights up. It helps people who cannot read yet, who have low vision or who find reading tiring. Some players find it distracting and prefer it off.',
  'Speech speed, volume and pitch change how the voice sounds. A slower voice can be easier to follow. A lower or higher pitch can be easier to hear. Press Test speech to listen before you decide.',
  'Voice picks from the voices on your device. Enhanced voices are optional, sound more natural and need a download of up to 17 megabytes. If one is not available, the device voice is used instead.'
 ]},
 {id:'keyboard',title:'Keyboard, touch and mouse',description:'Playing without switches, or with a helper',pages:[
  'Touch and mouse always work in the hub, so a helper can point at a choice without changing the player’s settings. If you make left click a switch, hold Shift for an ordinary click.',
  'For a keyboard or screen reader, open Accessibility settings and turn on Keyboard navigation. Tab moves, Shift + Tab goes back and Enter chooses. In games with a highlight, use Space to move it and Enter to choose. Shift + Escape returns to the Hub. Reload to restore switch scanning.'
 ]},
 {id:'players',title:'Players and games',description:'Where settings are saved and what games use',pages:[
  'Settings are saved for each player on this browser. There are four player slots, so people who share a device can each keep their own speed, voice and switches. Pick the right player before you change anything.',
  'Games receive the player’s scanning, speech and display settings when they open. Each game uses the ones it supports, and many add their own, such as difficulty or sound effects. Look for Settings or Options in the game’s menu.'
 ]}
];

/**
 * Published research. The findings were checked against each paper's abstract or the
 * report's own page in December 2026. Say who took part, and keep what the study found
 * apart from what the hub does.
 */
export const researchGuides=[
 {id:'play',title:'Play for its own sake',description:'A review of technology and play, 2024',
  source:'Dabiri Golchin, Ripat and Verdonck (2024). Disability and Rehabilitation: Assistive Technology.',url:'https://doi.org/10.1080/17483107.2023.2298825',pages:[
  'Children with physical disabilities get fewer chances to play. This review looked for studies of technology that helps them play just for fun, including switch-adapted games. It found 31 papers and said the evidence is still limited. The authors call for more play that is valued for itself, not only as therapy.',
  'In the hub: games are here to be enjoyed. Achievements are optional and are never scores of ability. You do not need a learning goal to choose a game.'
 ]},
 {id:'enabled',title:'Playing the same games',description:'A survey of disabled and other players, 2019',
  source:'Cairns, Power, Barlet, Haynes, Kaufman and Beeston (2019). Games and Culture.',url:'https://doi.org/10.1177/1555412019893877',pages:[
  'Researchers asked 123 disabled players and 71 other players why games matter to them. Both groups talked about friends and escape. Disabled players also spoke of feeling enabled, and of being on a level footing with everyone else.',
  'In the hub: these are full games with stories, strategy and hard choices, made to work with a switch. A game is worth trying because it interests the player, not because it looks simple.'
 ]},
 {id:'choice',title:'Choice builds motivation',description:'Results from 41 studies, 2008',
  source:'Patall, Cooper and Robinson (2008). Psychological Bulletin.',url:'https://doi.org/10.1037/0033-2909.134.2.270',pages:[
  'This paper combined 41 studies of children and adults. Being given a choice raised people’s motivation, effort and sense of being able to do the task. The effect on motivation was stronger for children than for adults. The studies were about choice in general, not switch use.',
  'In the hub: players choose the game, the difficulty and every move. Let them pick, even when you would pick differently. A choice that goes wrong is still theirs.'
 ]},
 {id:'control',title:'Why games feel good',description:'Four studies of game players, 2006',
  source:'Ryan, Rigby and Przybylski (2006). Motivation and Emotion.',url:'https://doi.org/10.1007/s11031-006-9051-8',pages:[
  'Across four studies, people enjoyed games more when they felt free to act and felt capable. Controls that were easy to understand were linked to both feelings. Three studies were run in a laboratory and the fourth surveyed members of an online community.',
  'In the hub: match the challenge to the player. Start at a level where they can succeed, then offer something harder. Getting the switch settings right comes first, because controls that feel wrong spoil a good game.'
 ]},
 {id:'one-switch',title:'One switch can be fun',description:'Games tested with eight children, 2017',
  source:'Aced López, Corno and De Russis (2017). ACM Transactions on Accessible Computing.',url:'https://doi.org/10.1145/3085957',pages:[
  'Fast games usually shut out children who use one switch. This team designed one-switch action games and tried them with eight children who have severe motor disabilities. The children had fun playing them.',
  'In the hub: one switch is enough for every game. Most games here take a different route from that study. They wait for the player, so that speed is not what decides who wins.'
 ]},
 {id:'options',title:'Options let people play',description:'A survey of 230 disabled players, 2018',
  source:'Beeston, Power, Cairns and Barlet (2018). Free to read on arXiv.',url:'https://arxiv.org/abs/1805.11352',pages:[
  'This survey of 230 disabled players found that they used many kinds of assistive technology to play mainstream games. They also relied on options in the games, such as changing the keys and turning on subtitles. Many called gaming their main hobby.',
  'In the hub: switch keys, scanning, speech, text size and contrast can all be changed, and each player’s choices are saved. Changing an option is a normal part of playing, not a sign of failing.'
 ]},
 {id:'barriers',title:'Barriers to gaming',description:'A UK survey by the charity Scope, 2020',
  source:'Scope, Accessibility in gaming report. Survey carried out in December 2020. Free to read.',url:'https://www.scope.org.uk/campaigns/research-policy/accessibility-in-gaming/',pages:[
  'Scope surveyed 812 disabled gamers in the UK. Two in three said they face barriers to gaming. The cost of suitable equipment was the most common one. Four in ten had bought a game that they then could not play.',
  'In the hub: every game is free, runs in a browser and can be tried before you spend anything on equipment. If a game does not suit the player, leave it and try another.'
 ]},
 {id:'timing',title:'Settings make a difference',description:'Scanning set-up with switch users, 2017',
  source:'Koester and Simpson (2017). Disability and Rehabilitation: Assistive Technology. Free to read.',url:'https://pmc.ncbi.nlm.nih.gov/articles/PMC5967995/',pages:[
  'Ten people who use switch scanning tried software that suggests better scanning settings. Five of them went on to use the new settings for several weeks. Their typing became 71 per cent faster on average. It was a small study, and it measured typing, not games.',
  'In the hub: spend a few minutes in Test and calibrate switches. Change one setting at a time, and come back to it. The best speed can change with tiredness, position or a new switch.'
 ]},
 {id:'learning',title:'Learning to scan',description:'Clearer scanning with two-year-olds, 2006',
  source:'McCarthy, Light, Drager and colleagues (2006). Augmentative and Alternative Communication.',url:'https://doi.org/10.1080/00498250600718621',pages:[
  'Scanning is hard to learn. In this study, 20 two-year-olds without disabilities tried ordinary scanning or a version that used movement and speech to show what was on offer and what had been chosen. After three sessions the clearer version gave 48 per cent correct. Ordinary scanning stayed at 20 per cent.',
  'In the hub: each choice lights up and can be spoken as it is offered. If scanning is new, use Getting started for a few short sessions. Early mistakes are part of learning and do not show what someone can understand.'
 ]},
 {id:'effort',title:'Scanning takes effort',description:'Memory and scanning in 120 children, 2006',
  source:'Wagner and Jackson (2006). Journal of Speech, Language, and Hearing Research.',url:'https://doi.org/10.1044/1092-4388(2006/009)',pages:[
  'This study asked 120 children without disabilities to remember pictures and then find them again. They remembered more when they could point straight to a picture than when they had to scan for it. Scanning itself uses up some attention and memory.',
  'In the hub: a switch user is doing two jobs at once, playing and scanning. Expect them to need longer, and offer breaks. Choices are kept in short pages and can be repeated aloud. If a player can touch the screen comfortably, that works too.'
 ]},
 {id:'waiting',title:'Give time to answer',description:'Pauses with eight young people, 2011',
  source:'Mathis, Sutherland and McAuliffe (2011). International Journal of Speech-Language Pathology.',url:'https://doi.org/10.3109/17549507.2011.524709',pages:[
  'Eight young people who use communication aids shared a story with a partner who paused for 2, 10 or 45 seconds. With longer pauses they were more likely to respond, and they said more. It was a small study about talking, not games.',
  'In the hub: when a player has not pressed yet, wait before you help. They may be thinking, or letting the highlight come round again. Ask “Would you like help?” before you point or press.'
 ]}
];

/** What Read guidance says for one page. */
export function guideSpeech(guide,page){
 const name=guide.pageNames?.[page],last=page+1===guide.pages.length;
 return (name?guide.title+'. '+name+'. ':'')+guide.pages[page]+(guide.source&&last?' Source: '+guide.source:'');
}
/** Every phrase this area can say, for the check that the enhanced voice knows the words. */
export const carersUtterances=()=>[...practicalGuides,...Object.values(gameGuides).map(g=>({...g,title:'Game guide'})),...optionGuides,...researchGuides]
 .flatMap(guide=>[guide.title,guide.description,...guide.pages.flatMap((_,page)=>narrationChunks(guideSpeech(guide,page)))]);
