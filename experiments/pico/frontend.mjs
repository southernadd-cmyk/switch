// Experimental bounded text frontend. Unknown words are explicitly rejected.
const small=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
const tens=['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
export function numberWords(n){
 if(!Number.isInteger(n)||n<0||n>9999)throw Error('Unsupported number; use device speech');
 if(n<20)return small[n];
 if(n<100)return tens[Math.floor(n/10)]+(n%10?' '+small[n%10]:'');
 if(n<1000)return small[Math.floor(n/100)]+' hundred'+(n%100?' and '+numberWords(n%100):'');
 return small[Math.floor(n/1000)]+' thousand'+(n%1000?(n%1000<100?' and ':' ')+numberWords(n%1000):'');
}
export function tokenize(text,lex,vocab,labels={}){
 const raw=String(text).toLowerCase().trim().replace(/\s+/g,' ').replace(/\s*[—–:·]\s*/g,', ').replace(/…/g,'.').replace(/\s+\+\s+/g,' and ').replace(/\s+\/\s+/g,', ');
 const exact=String(text).toLowerCase().trim().replace(/\s+/g,' ');
 if(Object.hasOwn(labels,exact))return labels[exact].slice();
 if(Object.hasOwn(labels,raw))return labels[raw].slice();
 // Preserve fallback for ambiguous numeric formats; support ordinary contractions and compounds.
 if(/[\d][.,][\d]|[-+][\d]|\d[/:%-]/.test(raw))throw Error('Unsupported numeric format');
 const normalized=raw.normalize('NFC').replace(/[’‘]/g,"'").replace(/([a-z])-(?=[a-z])/g,(_,letter)=>letter+' ').replace(/\b\d+\b/g,n=>numberWords(Number(n))).replace(/ +/g,' ');
 if(/(^|[^a-z])'|'($|[^a-z])/.test(normalized))throw Error('Unsupported quotation; use device speech');
 if(!normalized||!/^[a-z' ,.!?]+$/.test(normalized))throw Error('Unsupported text; use device speech');
 const parts=normalized.match(/[a-z]+(?:'[a-z]+)*|[,.!?]| +/g)||[];
 const phonemes=parts.map(p=>{
  if(/^[a-z]/.test(p)){if(!Object.hasOwn(lex,p))throw Error('Unknown word: '+p);return lex[p]}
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
