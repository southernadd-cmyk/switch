import test from 'node:test';
import assert from 'node:assert/strict';
import {tokenize,styleFor,numberWords} from './frontend.mjs';
const lex={select:'ab',profile:'b',one:'a'},vocab={a:1,b:2,' ':3,'.':4};
test('compose known words and punctuation',()=>assert.deepEqual(tokenize('Select profile.',lex,vocab),[0,1,2,3,2,4,10,0]));
test('expand single digit',()=>assert.deepEqual(tokenize('1',lex,vocab),[0,1,10,0]));
test('reject unknown text',()=>{for(const s of ['Unknown','12','hello!',''])assert.throws(()=>tokenize(s,lex,vocab));});
test('style uses token count minus one',()=>{const p=new Float32Array(1024);p[512]=.5;assert.equal(styleFor(p,[0,10,0])[0],.5)});

test('British English number expansion',()=>{assert.equal(numberWords(25),'twenty five');assert.equal(numberWords(105),'one hundred and five');assert.equal(numberWords(1002),'one thousand and two');assert.throws(()=>numberWords(1000000000));});
test('known labels use contextual tokens',()=>assert.deepEqual(tokenize('Select profile.',lex,vocab,{'select profile.':[0,9,10,0]}),[0,9,10,0]));
test('ambiguous numeric formats reject',()=>{for(const s of ['1.5','-1','1/2','10%'])assert.throws(()=>tokenize(s,lex,vocab));});
