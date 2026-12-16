import test from 'node:test';
import assert from 'node:assert/strict';
import {tokenize} from '../experiments/pico/frontend.mjs';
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
 for(const text of ["can't","'well'","1/2","1.2.3","12:30","well--known"])assert.throws(()=>tokenize(text,lex,vocab));
});

test('bounded numeric formats retain meaningful spoken values',()=>{
 const words=['minus','plus','one','point','five','zero','ten','percent','thousand','two','hundred','and','three','four','thirty'];
 const dictionary=Object.fromEntries(words.map(w=>[w,'a']));
 for(const [input,expected] of [['-1','minus one'],['+1','plus one'],['1.50','one point five zero'],['10%','ten percent'],['1,234','one thousand two hundred and thirty four']])){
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
