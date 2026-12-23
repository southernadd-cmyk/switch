// Experimental bounded text frontend. Unknown words are explicitly rejected.
const small=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
const tens=['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
// "Vey's" from "Vey", by the English rule: an extra syllable after a hissing sound, s after an
// unvoiced one, z otherwise. Any name the voice knows can then own things, without a second entry.
function possessive(word,lex){
 const owner=word.endsWith("'s")?word.slice(0,-2):'';
 if(!owner||!Object.hasOwn(lex,owner))return null;
 const last=lex[owner].replace(/[ˈˌː]+$/,'').at(-1);
 return lex[owner]+(/[szʃʒʧʤ]/.test(last)?'ᵻz':/[ptkfθ]/.test(last)?'s':'z');
}
export function numberWords(n){
 if(!Number.isInteger(n)||n<0||n>9999)throw Error('Unsupported number; use device speech');
 if(n<20)return small[n];
 if(n<100)return tens[Math.floor(n/10)]+(n%10?' '+small[n%10]:'');
 if(n<1000)return small[Math.floor(n/100)]+' hundred'+(n%100?' and '+numberWords(n%100):'');
 return small[Math.floor(n/1000)]+' thousand'+(n%1000?(n%1000<100?' and ':' ')+numberWords(n%1000):'');
}
const pair=n=>n===0?'hundred':n<10?'oh '+small[n]:numberWords(n);
const yearWords=y=>y>=2000&&y<2010?numberWords(y):numberWords(Math.floor(y/100))+' '+pair(y%100);
// The games write amounts of a thousand or more with a comma or beside one of these words.
const amountBefore=/(?:^|[^a-z])(?:have|has|had|scores?|scored|total|costs?|cash|money|gold|balance|rating|worth|pays?|paid|earn(?:s|ed)?|gain(?:s|ed)?|lose|lost|need(?:s|ed)?|treasury|population|attendance|crowd|strength|health|only|another|extra|row|column|number)(?: (?:is|was|of|now))?:?\s+$/i;
const amountAfter=/^\s+(?:points?|gold|coins?|credits?|pounds|metres?|meters?|miles?|people|citizens|troops|soldiers|men|fans|tickets?|turns?|seconds?|minutes?|hours?|days?|years?|health|damage|food|shields?|trade|science|salvage|fuel|strong|more|left|of|out)\b/i;
/** "October 1952" as nineteen fifty two, "the 1970s", "1800 BC" and the 1990–91 season. */
function sayYears(text){
 // Eras are said as letters. "ay" is the letter's name; "a" alone is the word.
 return text.replace(/(\d )(BC|AD)\b/g,(_,year,era)=>year+(era==='BC'?'B C':'ay D')).replace(/\b(1[1-9]|20)(\d)0s\b/g,(_,century,decade)=>{
  const c=Number(century),d=Number(decade);
  return d===0?(c===20?'two thousands':numberWords(c)+' hundreds'):numberWords(c)+' '+(d===1?'tens':tens[d].replace(/y$/,'ies'));
 }).replace(/\b\d{4}\b(?:–\d\d\b)?/g,(match,at,all)=>{
  const y=Number(match.slice(0,4)),before=all.slice(0,at),after=all.slice(at+match.length);
  // Part of a longer number, date, code or range: leave it to the checks below.
  if(/[\d.,#£$€+\/:–—-]$/.test(before)&&!/[^\d][.,:–—]$/.test(before)||/\d\s*[:/–—-]\s*$/.test(before)||/^(?:[%/-]|[.,:]\d|\s*[–—:]\s*\d)/.test(after))return match;
  if(match.length>4)return y>=1100&&y<2100&&Number(match.slice(5))===(y+1)%100?yearWords(y)+' '+((y+1)%100?pair((y+1)%100):yearWords(y+1)):match;
  const era=/^\s+(?:B C|ay D)\b/.test(after);
  if(y<(era?1010:1100)||y>2099||!era&&(amountBefore.test(before)||amountAfter.test(after)))return match;
  return yearWords(y);
 });
}
export function tokenize(text,lex,vocab,labels={}){
 const source=sayYears(String(text).normalize('NFC'))
 // A clock time after "at". Other times and number-letter mixes stay ambiguous.
 .replace(/\bat ([01]\d|2[0-3]):([0-5]\d)\b(?!:)/gi,(_,h,m)=>'at '+numberWords(Number(h))+' '+(m==='00'?'hundred hours':m[0]==='0'?'oh '+small[Number(m)]:numberWords(Number(m))))
 .replace(/\bmake the 22:14\b/gi,'make the twenty two fourteen').replace(/(Final rating:\s*)(★+[¼½¾]?|[¼½¾]|DUD)(?![★¼½¾])/gi,(_,label,symbols)=>{
  const fraction={'¼':.25,'½':.5,'¾':.75}[symbols.slice(-1)]||0;
  const value=(symbols.match(/★/g)||[]).length+fraction;
  return label+value+(value===1?' star':' stars')+' out of 5';
 });
 // Time, dates and numeric ranges must be checked before punctuation normalization.
 const ambiguous=/\d\s*[:/–—-]\s*\d|\d\.\d+\.\d/.test(source);
 // Explicit fictional designations only; avoid interpreting arbitrary IDs as quantities.
 const designated=source.replace(/\b(SCP|Kappa|Area)-(\d{1,4})\b/g,(_,name,digits)=> (name==='SCP'?'S C P':name)+' '+[...digits].map(d=>small[Number(d)]).join(' '));
 const raw=designated.toLowerCase().trim().replace(/\s+/g,' ').replace(/\s*[—–:·]\s*/g,', ').replace(/…/g,'.').replace(/\s+-\s+/g,', ').replace(/\s+[+&]\s+/g,' and ').replace(/\s+\/\s+/g,', ');
 const exact=String(text).toLowerCase().trim().replace(/\s+/g,' ');
 if(Object.hasOwn(labels,exact))return labels[exact].slice();
 if(Object.hasOwn(labels,raw))return labels[raw].slice();
 // Expand only unambiguous numeric formats, leaving fractions, dates and ranges
 // to device speech. Reject punctuation embedded in identifiers rather than
 // silently interpreting a version number or code as a quantity.

 if(ambiguous||/\d\s*[/:-]\s*\d|\d\.\d+\.\d|[a-z]\d|\d[a-z]/.test(raw))throw Error('Unsupported numeric format');
 // Ordinary prose punctuation: balanced double quotes mark speech, and
 // semicolons/parentheses create pauses. Do not erase unmatched delimiters.
 let prose=raw.replace(/[“”]/g,'"').replace(/[‘’]/g,"'");
 // Only paired single quotes at word boundaries; internal apostrophes stay intact.
 prose=prose.replace(/(^|[^a-z])'([a-z][a-z ]*)'(?=$|[^a-z])/g,'$1$2');
 // Regular plural possessives have the same pronunciation as the plural noun.
 prose=prose.replace(/\b([a-z]+s)'(?=$|[^a-z])/g,"$1");
 if((prose.match(/"/g)||[]).length%2)throw Error('Unsupported quotation; use device speech');
 prose=prose.replace(/"([^"]+)"/g,'$1');
 let depth=0;
 for(const ch of prose){if(ch==='(')depth++;else if(ch===')'&&--depth<0)throw Error('Unsupported text; use device speech');}
 if(depth)throw Error('Unsupported text; use device speech');
 prose=prose.replace(/[();]/g,', ').replace(/ +/g,' ').replace(/(?:,\s*){2,}/g,', ').replace(/\s+,/g,',').trim();
 const expanded=prose.replace(/(^|[ ,!?])([-+]?)(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?(%)?(?=$|[ ,.!?])/g,(match,prefix,sign,integer,decimal,percent)=>{
  if(integer.replace(/,/g,'').length>4||decimal?.length>4)throw Error('Unsupported numeric format');
  return prefix+(sign==='-'?'minus ':sign==='+'?'plus ':'')+numberWords(Number(integer.replace(/,/g,'')))+(decimal?' point '+[...decimal].map(d=>small[Number(d)]).join(' '):'')+(percent?' percent':'');
 });
 if(/\d[.,]\d|[-+]\d|\d[/:%-]/.test(expanded))throw Error('Unsupported numeric format');
 const normalized=expanded.normalize('NFC').replace(/[’‘]/g,"'").replace(/([a-z])-(?=[a-z])/g,(_,letter)=>letter+' ').replace(/\b\d+\b/g,n=>numberWords(Number(n))).replace(/ +/g,' ');
 if(/(^|[^a-z])'|'($|[^a-z])/.test(normalized))throw Error('Unsupported quotation; use device speech');
 if(!normalized||!/^[\p{Script=Latin}' ,.!?]+$/u.test(normalized))throw Error('Unsupported text; use device speech');
 const parts=normalized.match(/\p{Script=Latin}+(?:'\p{Script=Latin}+)*|[,.!?]| +/gu)||[];
 const phonemes=parts.map(p=>{
  if(/^\p{Script=Latin}/u.test(p)){const known=Object.hasOwn(lex,p)?lex[p]:possessive(p,lex);if(!known)throw Error('Unknown word: '+p);return known}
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

// Preflight every chunk before any audio is emitted. Prefer sentence boundaries,
// then whitespace near the midpoint; never silently discard an unsupported word.
export function narrationTokens(text,lex,vocab,labels={}){
 const encode=t=>tokenize(t,lex,vocab,labels);
 function split(t,depth=0){
  try{return [encode(t)]}catch(e){if(!e.message.startsWith('Text too long')||depth>=5)throw e}
  const boundaries=[...t.matchAll(/\s+/g)].map(m=>({at:m.index,end:m.index+m[0].length,sentence:/[.!?]["”)]?$/.test(t.slice(0,m.index))}));
  const middle=t.length/2;
  boundaries.sort((a,b)=>(Math.abs(a.at-middle)+(a.sentence?0:t.length/5))-(Math.abs(b.at-middle)+(b.sentence?0:t.length/5)));
  for(const b of boundaries.slice(0,16)){
   if(!b.at||b.end===t.length)continue;
   try{return [...split(t.slice(0,b.at),depth+1),...split(t.slice(b.end),depth+1)]}catch{}
  }
  throw Error('Text too long; use device speech');
 }
 const whole=String(text).trim();
 try{return [encode(whole)]}catch(e){if(!e.message.startsWith('Text too long'))throw e}
 // Balanced double quotes are silent, but a split inside a long quotation would leave each part unbalanced.
 const quotes=whole.match(/["“”]/g)||[];
 return split(quotes.length%2?whole:whole.replace(/["“”]/g,''));
}
