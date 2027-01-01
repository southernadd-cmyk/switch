// Static analysis only. No source code is executed.
import ts from 'typescript';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parse} from 'parse5';
// Dawn Chorus originally kept its release in index.html. The loading
// improvement in 97c89bd8398b2a00d8191ec26944d85530ee64a6 moved that same
// script to engine.js, byte-for-byte through this reviewed vendor prefix.
// It bundles meshoptimizer 1.3.0 and Three.js (including GLTFLoader), then
// starts the authored game at the next statement, partway through a line.
// A vendor rebuild is audited in full until its new boundary is reviewed.
const DAWN_VENDOR=Object.freeze({
 boundary:677462, // TypeScript uses UTF-16 source offsets.
 marker:'var Vt=s=>document.querySelector(s),',
 digest:'cadaf4c2d5145b6869690c3245f29265fc85cacea25454255e7437d0001c93d0'
});
function bundledVendorEnd(input,text,review){
 if(input.game!=='clockwork-nightingale-playtest'||!['index.html','engine.js'].includes(input.path))return 0;
 const {boundary,marker,digest}=review;
 if(!text.startsWith(marker,boundary))return 0;
 return createHash('sha256').update(text.slice(0,boundary),'utf8').digest('hex')===digest?boundary:0;
}
export function inventory(input,review=DAWN_VENDOR){
 const entries=[],parseErrors=[];
 const speechName=/^(?:speak(?:Text|Label|Line|Status|Help)?|say(?:Text|Label|Line)?|narrat(?:e|ion)|announce(?:Text|Status)?|hubSpeak|hubHelp|readAloud|queueSpeech|ttsSpeak|speechSynthesis\.speak)$/i;
 const candidate=s=>typeof s==='string'&&/[a-z]/i.test(s)&&s.trim().length>0;
 function script(text,path,offset=0,vendorEnd=0){
  const source=ts.createSourceFile(path,text,ts.ScriptTarget.Latest,true,path.endsWith('.tsx')?ts.ScriptKind.TSX:path.endsWith('.jsx')?ts.ScriptKind.JSX:undefined);
  const add=(kind,node,text,extra={})=>entries.push({kind,line:offset+source.getLineAndCharacterOfPosition(node.getStart(source)).line+1,text,...extra});
  // Use the TypeScript binder to distinguish shadowed lexical bindings.
  const options={allowJs:true,noLib:true,noResolve:true,target:ts.ScriptTarget.Latest};
  const host=ts.createCompilerHost(options);
  host.getSourceFile=n=>n===path?source:undefined;
  host.fileExists=n=>n===path;host.readFile=n=>n===path?text:undefined;
  const checker=ts.createProgram([path],options,host).getTypeChecker();
  function resolve(n,seen=new Set(),depth=0){
   if(depth>12||seen.has(n))return null;
   const next=new Set(seen).add(n), recur=x=>resolve(x,next,depth+1);
   if(ts.isStringLiteralLike(n)||ts.isNumericLiteral(n))return [n.text];
   if(ts.isParenthesizedExpression(n))return recur(n.expression);
   if(ts.isIdentifier(n)){
    const d=checker.getSymbolAtLocation(n)?.valueDeclaration;
    if(d&&ts.isVariableDeclaration(d)&&d.initializer&&ts.isVariableDeclarationList(d.parent)&&(d.parent.flags&ts.NodeFlags.Const))return recur(d.initializer);
   }
   if(ts.isConditionalExpression(n)){
    const a=recur(n.whenTrue),b=recur(n.whenFalse);
    if(a&&b&&a.length+b.length<=32)return [...new Set([...a,...b])];
   }
   if(ts.isBinaryExpression(n)&&n.operatorToken.kind===ts.SyntaxKind.PlusToken){
    const a=recur(n.left),b=recur(n.right);
    // Only join known string operands; numeric addition is not concatenation.
    if(a&&b&&a.length*b.length<=32&&(ts.isStringLiteralLike(n.left)||ts.isStringLiteralLike(n.right)))return a.flatMap(x=>b.map(y=>x+y));
   }
   if(ts.isTemplateExpression(n)){
    let values=[n.head.text];
    for(const span of n.templateSpans){const choices=recur(span.expression);if(!choices||values.length*choices.length>32)return null;values=values.flatMap(v=>choices.map(c=>v+c+span.literal.text))}
    return values;
   }
   return null;
  }
  // Recover literal-anchored concatenations without guessing runtime values.
  // A plus expression without a proven string anchor may be arithmetic.
  function pattern(n){
   if(ts.isParenthesizedExpression(n))return pattern(n.expression);
   if(ts.isStringLiteralLike(n))return {parts:[n.text],expressions:[],anchor:true};
   if(ts.isTemplateExpression(n))return {parts:[n.head.text,...n.templateSpans.map(s=>s.literal.text)],expressions:n.templateSpans.map(s=>s.expression.getText(source)),anchor:true};
   if(ts.isBinaryExpression(n)&&n.operatorToken.kind===ts.SyntaxKind.PlusToken){
    const a=pattern(n.left),b=pattern(n.right);
    if(a.anchor||b.anchor)return {parts:[...a.parts.slice(0,-1),a.parts.at(-1)+b.parts[0],...b.parts.slice(1)],expressions:[...a.expressions,...b.expressions],anchor:true};
   }
   return {parts:['',''],expressions:[n.getText(source)],anchor:false};
  }
  // Inventory authored pools with their declaration/property names, rather
  // than treating arbitrary code strings as verified dialogue.
  function pool(n,key,depth=0){
   if(depth>8)return;
   if(ts.isArrayLiteralExpression(n)){
    const values=n.elements.flatMap(e=>ts.isStringLiteralLike(e)?[e.text]:[]);
    if(values.length)add('value-pool',n,key,{values:[...new Set(values)]});
    for(const e of n.elements)if(ts.isObjectLiteralExpression(e)||ts.isArrayLiteralExpression(e))pool(e,key,depth+1);
   }else if(ts.isObjectLiteralExpression(n)){
    for(const p of n.properties)if(ts.isPropertyAssignment(p)){
     const field=p.name.getText(source).replace(/^['"]|['"]$/g,'');
     if(ts.isStringLiteralLike(p.initializer))add('data-field',p,p.initializer.text,{field,key});
     else pool(p.initializer,key+'.'+field,depth+1);
    }
   }
  }
  function visit(n){
   // Skip complete vendor nodes, not the enclosing IIFE which also holds
   // the game. Keep the original source and binder so locations stay exact.
   if(vendorEnd&&n.end<=vendorEnd)return;
   if(ts.isVariableDeclaration(n)&&n.initializer&&ts.isIdentifier(n.name))pool(n.initializer,n.name.text);
   if(ts.isCallExpression(n)||ts.isNewExpression(n)){
    const callee=n.expression.getText(source),name=callee.split('.').at(-1);
    if(speechName.test(name)||speechName.test(callee)||name==='SpeechSynthesisUtterance'){
     const arg=n.arguments?.[0];
     if(arg){
      if(ts.isStringLiteralLike(arg))add('static-call',n,arg.text,{callee});
      else {
       const values=resolve(arg);
       if(values)for(const value of values)add('resolved-call',n,value,{callee,expression:arg.getText(source)});
       else if(ts.isTemplateExpression(arg))add('template-call',n,arg.getText(source),{callee,parts:[arg.head.text,...arg.templateSpans.map(s=>s.literal.text)],expressions:arg.templateSpans.map(s=>s.expression.getText(source))});
       else {
        const p=pattern(arg);
        if(p.anchor&&p.expressions.length)add('template-call',n,arg.getText(source),{callee,parts:p.parts,expressions:p.expressions});
        else add('unresolved-call',n,arg.getText(source),{callee});
       }
      }
     }else add('unresolved-call',n,'',{callee});
    }
   }
   if(ts.isStringLiteralLike(n)&&candidate(n.text))add('authored-candidate',n,n.text);
   if(ts.isTemplateExpression(n))add('template-candidate',n,n.getText(source),{parts:[n.head.text,...n.templateSpans.map(s=>s.literal.text)],expressions:n.templateSpans.map(s=>s.expression.getText(source))});
   ts.forEachChild(n,visit);
  }
  visit(source);
  parseErrors.push(...source.parseDiagnostics.map(d=>({line:offset+source.getLineAndCharacterOfPosition(d.start??0).line+1,message:ts.flattenDiagnosticMessageText(d.messageText,' ')})));
 }
 if(input.path.endsWith('.html')){
  const doc=parse(input.text,{sourceCodeLocationInfo:true});
  function walk(n){
   const line=n.sourceCodeLocation?.startLine??1;
   if(n.tagName==='script'){
    const type=n.attrs?.find(a=>a.name==='type')?.value??'';
    const text=n.childNodes?.map(c=>c.value??'').join('')??'';
    if(!n.attrs?.some(a=>a.name==='src')&&(!type||/^(module|text\/javascript|application\/javascript)$/.test(type)))script(text,input.path+'.js',(n.childNodes?.[0]?.sourceCodeLocation?.startLine??line)-1,bundledVendorEnd(input,text,review));
    else if(text.trim())entries.push({kind:'unprocessed-content',line,text:type});
    return;
   }
   if(['style','noscript'].includes(n.tagName))return;
   if(n.nodeName==='#text'&&candidate(n.value))entries.push({kind:'authored-candidate',line,text:n.value.trim()});
   for(const a of n.attrs??[])if(['aria-label','title','alt','data-speech','data-status'].includes(a.name)&&candidate(a.value))entries.push({kind:a.name==='data-speech'?'markup-speech':'authored-candidate',line,text:a.value});
   for(const c of n.childNodes??[])walk(c);
  }
  walk(doc);
 }else script(input.text,input.path,0,bundledVendorEnd(input,input.text,review));
 return {entries,parseErrors};
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href){
 const input=JSON.parse(readFileSync(0,'utf8'));
 process.stdout.write(JSON.stringify(inventory(input)));
}
