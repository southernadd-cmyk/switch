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
 for(const text of ["can't","'well'","1/2","-1","1.5","10%","well--known"])assert.throws(()=>tokenize(text,lex,vocab));
});
