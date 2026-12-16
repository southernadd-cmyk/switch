// Parse game source as data, never execute it. Inventory speech calls, authored
// string candidates and unresolved expressions separately; candidates are not
// proof of reachability or of a complete speech call graph.
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const input=JSON.parse(readFileSync(0,'utf8'));
const entries=[];
const add=(kind,node,text,extra={})=>entries.push({kind,line:source.getLineAndCharacterOfPosition(node.getStart(source)).line+1,text,...extra});
const source=ts.createSourceFile(input.path,input.text,ts.ScriptTarget.Latest,true,input.path.endsWith('.tsx')?ts.ScriptKind.TSX:input.path.endsWith('.jsx')?ts.ScriptKind.JSX:undefined);
const speechName=/^(?:speak(?:Text|Label|Line|Status|Help)?|say(?:Text|Label|Line)?|narrat(?:e|ion)|announce(?:Text|Status)?|hubSpeak|hubHelp|readAloud|queueSpeech|ttsSpeak|speechSynthesis\.speak)$/i;
const candidate=s=>typeof s==='string'&&/[a-z]/i.test(s)&&s.trim().length>0;
function expression(n){
 if(ts.isStringLiteralLike(n))return {kind:'static-call',text:n.text};
 if(ts.isTemplateExpression(n))return {kind:'template-call',text:n.getText(source),parts:[n.head.text,...n.templateSpans.map(s=>s.literal.text)],expressions:n.templateSpans.map(s=>s.expression.getText(source))};
 return {kind:'unresolved-call',text:n.getText(source)};
}
function visit(n){
 if(ts.isCallExpression(n)||ts.isNewExpression(n)){
  const callee=n.expression.getText(source),name=callee.split('.').at(-1);
  if(speechName.test(name)||speechName.test(callee)||name==='SpeechSynthesisUtterance'){
   const arg=n.arguments?.[0];
   if(arg){const {kind,text,...rest}=expression(arg);add(kind,n,text,{callee,...rest})}
   else add('unresolved-call',n,'',{callee});
  }
 }
 if(ts.isStringLiteralLike(n)&&candidate(n.text))add('authored-candidate',n,n.text);
 if(ts.isTemplateExpression(n))add('template-candidate',n,n.getText(source),{parts:[n.head.text,...n.templateSpans.map(s=>s.literal.text)],expressions:n.templateSpans.map(s=>s.expression.getText(source))});
 ts.forEachChild(n,visit);
}
visit(source);
process.stdout.write(JSON.stringify({entries,parseErrors:source.parseDiagnostics.map(d=>({start:d.start,message:ts.flattenDiagnosticMessageText(d.messageText,' ')}))}));
