import test from 'node:test';
import assert from 'node:assert/strict';
import {tokenize,narrationTokens} from '../experiments/pico/frontend.mjs';
const lex={"don't":"d","o'neill":"n",well:"w",known:"k",a:"a"};
const vocab={d:1,n:2,w:3,k:4,a:5," ":6};
test('straight and curly apostrophes use the same known pronunciation',()=>{
 assert.deepEqual(tokenize("don't",lex,vocab),tokenize("don’t",lex,vocab));
 assert.deepEqual(tokenize("O’Neill",lex,vocab),[0,2,10,0]);
});
test('alphabetic compounds use known component words',()=>{
 assert.deepEqual(tokenize("well-known",lex,vocab),[0,3,6,4,10,0]);
 assert.deepEqual(tokenize("a",lex,vocab),[0,5,10,0]);
});
test('unknown contractions and ambiguous punctuation retain fallback',()=>{
 for(const text of ["can't","'well","1/2","1.2.3","12:30","well--known"])assert.throws(()=>tokenize(text,lex,vocab));
});

test('bounded numeric formats retain meaningful spoken values',()=>{
 const words=['minus','plus','one','point','five','zero','ten','percent','thousand','two','hundred','and','three','four','thirty'];
 const dictionary=Object.fromEntries(words.map(w=>[w,'a']));
 for(const [input,expected] of [['-1','minus one'],['+1','plus one'],['1.50','one point five zero'],['10%','ten percent'],['1,234','one thousand two hundred and thirty four']]){
  assert.deepEqual(tokenize(input,dictionary,vocab),tokenize(expected,dictionary,vocab));
 }
 assert.throws(()=>tokenize('1000000000',dictionary,vocab));
});

test('balanced dialogue and prose delimiters preserve words and pauses',()=>{
 const dict={well:'w',known:'k',a:'a'};
 const v={...vocab,',':7,'.':8};
 assert.deepEqual(tokenize('“well known”',dict,v),tokenize('well known',dict,v));
 assert.deepEqual(tokenize('well; known',dict,v),tokenize('well, known',dict,v));
 assert.deepEqual(tokenize('well (known)',dict,v),tokenize('well, known,',dict,v));
 for(const s of ['“well','well (known','well) known','12:30','1-2','1/2'])assert.throws(()=>tokenize(s,dict,v));
});

test('known story designations and plural possessives preserve pronunciation',()=>{
 const dict={...lex,builders:'w',warning:'k',kappa:'k',seven:'d',scp:'a',s:'d',c:'n',p:'k',three:'w',eight:'d',four:'n',lost:'a',area:'w',one:'n'};
 assert.deepEqual(tokenize("builders’ warning",dict,vocab),tokenize("builders warning",dict,vocab));
 assert.deepEqual(tokenize("‘lost’",dict,vocab),tokenize("lost",dict,vocab));
 assert.deepEqual(tokenize("Kappa-7",dict,vocab),tokenize("Kappa seven",dict,vocab));
 assert.deepEqual(tokenize("SCP-3848",dict,vocab),tokenize("s c p three eight four eight",dict,vocab));
 assert.deepEqual(tokenize("Area-11",dict,vocab),tokenize("area one one",dict,vocab));
 for(const s of ["foo-7","1/2","12:30","'lost"])assert.throws(()=>tokenize(s,dict,vocab));
});

test('long supported narration splits into bounded chunks without dropping words',()=>{
 const dictionary={well:'w',known:'k'},v={...vocab,'.':7};
 const sentence=Array(100).fill('well known.').join(' ');
 const chunks=narrationTokens(sentence,dictionary,v);
 assert.ok(chunks.length>1);assert.ok(chunks.every(c=>c.length<=352));
 assert.equal(chunks.flat().filter(x=>x===v.w).length,100);
 assert.equal(chunks.flat().filter(x=>x===v.k).length,100);
 assert.throws(()=>narrationTokens(sentence+' unknown',dictionary,v),/Unknown word/);
 assert.deepEqual(narrationTokens('well known.',dictionary,v),[tokenize('well known.',dictionary,v)]);
});

test('observed Office dialogue preserves accented terms and explicit train departure',()=>{
 const dictionary={...lex,"talking's":"w","tía":"n","tía's":"k",make:"d",the:"a",twenty:"w",two:"k",fourteen:"n"};
 assert.deepEqual(tokenize("tía’s",dictionary,vocab),[0,4,10,0]);
 assert.deepEqual(tokenize("tía",dictionary,vocab),[0,2,10,0]);
 assert.deepEqual(tokenize("Talking's",dictionary,vocab),[0,3,10,0]);
 assert.deepEqual(tokenize("make the 22:14",dictionary,vocab),tokenize("make the twenty two fourteen",dictionary,vocab));
 assert.throws(()=>tokenize("22:14",dictionary,vocab),/Unsupported numeric format/);
});

test('a known name can own things without its own entry',()=>{
 const dictionary={vey:'d',moth:'dθ',reach:'dʧ',lanternhold:'dd'},v={...vocab,z:7,s:8,'ᵻ':9,'θ':10,'ʧ':11};
 assert.deepEqual(tokenize("Vey’s",dictionary,v),[0,1,7,10,0]);
 assert.deepEqual(tokenize("Moth's",dictionary,v),[0,1,10,8,10,0]);
 assert.deepEqual(tokenize("Reach's",dictionary,v),[0,1,11,9,7,10,0]);
 assert.throws(()=>tokenize("Halloran's",dictionary,v),/Unknown word/);
 // An entry of its own is used as it is.
 assert.deepEqual(tokenize("Vey's",{...dictionary,"vey's":'k'},v),[0,4,10,0]);
});
test('SCP story times and decades, ampersands and accented names are spoken',()=>{
 const words=['at','twenty','one','fourteen','oh','five','nineteen','seventies','ink','and','ember','hundred','hours'];
 const dictionary={...Object.fromEntries(words.map((w,i)=>[w,'dnwka'[i%5]])),'jónsson':'w','guðni':'k'},same=(a,b)=>assert.deepEqual(tokenize(a,dictionary,vocab),tokenize(b,dictionary,vocab));
 same('at 21:14','at twenty one fourteen');same('at 21:05','at twenty one oh five');same('at 21:00','at twenty one hundred hours');
 same('1970s','nineteen seventies');same('Ink & Ember','ink and ember');
 assert.deepEqual(tokenize('Guðni Jónsson',dictionary,vocab),[0,4,6,3,10,0]);
 for(const s of ['21:14','at 21:14:05','at 25:10','7s'])assert.throws(()=>tokenize(s,dictionary,vocab),s);
});
test('a long quotation is split without losing words, and an unfinished one is refused',()=>{
 const dictionary={well:'w',known:'k'},v={...vocab,'.':7},letter=Array(100).fill('well known.').join(' ');
 assert.deepEqual(narrationTokens('“'+letter+'”',dictionary,v),narrationTokens(letter,dictionary,v));
 assert.throws(()=>narrationTokens('“'+letter,dictionary,v));
});
// Each word sounds like itself, so the spoken words can be compared.
const say=text=>{const heard=[];tokenize(text,new Proxy({},{getOwnPropertyDescriptor:(_,w)=>({value:w,configurable:true}),get:(_,w)=>{heard.push(w);return 'a'}}),{a:1,' ':2,',':3,'.':4,'?':5});return heard.join(' ')};
test('years are read as years and amounts as amounts',()=>{
 for(const [text,spoken] of [
  ['Recovery log, October 1952.','recovery log october nineteen fifty two'],['1952: Recovery','nineteen fifty two recovery'],['the 1961 log','the nineteen sixty one log'],
  ["2003 to 2025: Vey's notes","two thousand and three to twenty twenty five vey's notes"],['stopped in 1891.','stopped in eighteen ninety one'],['in 1901','in nineteen oh one'],['in 1900','in nineteen hundred'],['in 2000','in two thousand'],
  ['the 1970s','the nineteen seventies'],['the 1500s','the fifteen hundreds'],['1800 BC','eighteen hundred b c'],['1066 AD','ten sixty six ay d'],['4000 BC','four thousand b c'],['the 1990–91 season','the nineteen ninety ninety one season'],['1999–00','nineteen ninety nine two thousand'],
  ['You have 1500 gold','you have one thousand five hundred gold'],['1200 people','one thousand two hundred people'],['Score: 1985','score one thousand nine hundred and eighty five'],['1,952','one thousand nine hundred and fifty two'],['SCP-1952','s c p one nine five two'],['1050 left','one thousand and fifty left']
 ])assert.equal(say(text),spoken,text);
 for(const text of ['1952/53','1952-10-14','2 – 1952','1952–1961','12:1952','#1952'])assert.throws(()=>say(text),text);
});
test('football scores, ranges, money and big numbers are spoken',()=>{
 for(const [text,spoken] of [
  ['Full time. Stoke 2 – 1 Port Vale.','full time stoke two one port vale'],['Half time. Stoke 0 – 0 Wolves','half time stoke nil nil wolves'],['Stoke lose 0–3 away','stoke lose nil three away'],['Stoke 1–2 Wolves','stoke one two wolves'],['Come from behind (2–1)','come from behind two one'],
  ['Gain 2–5 salvage','gain two to five salvage'],['Ranks 6–10','ranks six to ten'],['the 1990–91 season','the nineteen ninety ninety one season'],
  ['£1','one pound'],['Balance £12,500.','balance twelve thousand five hundred pounds'],['Balance -£750','balance minus seven hundred and fifty pounds'],['£1.2m','one point two million pounds'],['£1.50m','one point five million pounds'],['£10.00m','ten million pounds'],['£250k','two hundred and fifty thousand pounds'],['Give £40/wk raise','give forty pounds a week raise'],['£1952','one thousand nine hundred and fifty two pounds'],
  ['10000','ten thousand'],['1,250,040','one million two hundred and fifty thousand and forty'],['100,001','one hundred thousand and one']
 ])assert.equal(say(text),spoken,text);
 for(const text of ['1-2','2–1–0','1–2/3','1234567890'])assert.throws(()=>say(text),text);
});

test('plurals that games build as they run are spoken from the singular',()=>{
 const dict={grunt:'t',shooter:'n',fuse:'z',box:'s',fairy:'i',is:'k',bu:'n',la:'n',fuses:'k'},sounds={t:1,n:2,z:3,s:4,i:5,k:6,'ᵻ':7};
 const said=word=>tokenize(word,dict,sounds).slice(1,-2);
 assert.deepEqual(said('Grunts'),[1,4]);
 assert.deepEqual(said('shooters'),[2,3]);
 assert.deepEqual(said('boxes'),[4,7,3]);
 assert.deepEqual(said('fairies'),[5,3]);
 assert.deepEqual(said('fuses'),[6],'The dictionary wins over the rule');
 for(const word of ['walkers','bus','las','gruntss'])assert.throws(()=>said(word),/Unknown word/);
});
