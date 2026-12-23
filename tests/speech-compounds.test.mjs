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
 assert.throws(()=>tokenize('10000',dictionary,vocab));
});

test('balanced dialogue and prose delimiters preserve words and pauses',()=>{
 const dict={well:'w',known:'k',a:'a'};
 const v={...vocab,',':7,'.':8};
 assert.deepEqual(tokenize('“well known”',dict,v),tokenize('well known',dict,v));
 assert.deepEqual(tokenize('well; known',dict,v),tokenize('well, known',dict,v));
 assert.deepEqual(tokenize('well (known)',dict,v),tokenize('well, known,',dict,v));
 for(const s of ['“well','well (known','well) known','12:30','1–2','1/2'])assert.throws(()=>tokenize(s,dict,v));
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
