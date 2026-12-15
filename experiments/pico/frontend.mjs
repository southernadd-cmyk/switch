// Experimental bounded text frontend. Unknown words are explicitly rejected.
export function tokenize(text,lex,vocab){
 const normalized=String(text).toLowerCase().trim().replace(/\b\d\b/g,n=>['zero','one','two','three','four','five','six','seven','eight','nine'][Number(n)]);
 if(!normalized||!/^[a-z ,.!?]+$/.test(normalized))throw Error('Unsupported text; use device speech');
 const parts=normalized.match(/[a-z]+|[,.!?]| +/g)||[];
 const phonemes=parts.map(p=>{
  if(/^[a-z]+$/.test(p)){if(!Object.hasOwn(lex,p))throw Error('Unknown word: '+p);return lex[p]}
  return p;
 }).join('');
 const ids=[0];
 for(const c of phonemes){if(!Object.hasOwn(vocab,c))throw Error('Unknown phoneme: '+c);ids.push(vocab[c]);}
 ids.push(10,0);
 if(ids.length>352)throw Error('Text too long; use device speech');
 return ids;
}
export function styleFor(pack,ids){
 const offset=(ids.length-1)*256;
 if(offset<0||offset+256>pack.length)throw Error('Invalid style length');
 return pack.slice(offset,offset+256);
}
