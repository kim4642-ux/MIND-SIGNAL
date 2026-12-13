import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {reportPoint, facePoint, words, compare, urgent, tone} from './model.js';

test('자기보고: 강도에 따른 크기, 감정별 각성 방향',()=>{
 assert.deepEqual(reportPoint('기뻐요',10),[.91,.74]);
 assert.ok(reportPoint('슬퍼요',10)[1]<reportPoint('슬퍼요',1)[1]);
 assert.equal(reportPoint('고르지 않음',10),null);
});
test('표정–문장 방향 비교: 일치, 차이, 판단 유보',()=>{
 assert.equal(compare('나 괜찮아!',[-.8,.2],null).state,'different');
 assert.equal(compare('기뻐요',[.8,.2],null).state,'similar');
 assert.equal(compare('괜찮아요',[.1,.2],null).state,'unknown');
 assert.equal(compare('음',[-.8,.2],[-.6,.5]).basis,'자기보고');
 assert.equal(compare('나 괜찮아!',null,null).state,'unknown');
 assert.equal(words('나 안 괜찮아요'),-1);
 assert.equal(words('괜찮지만 불안해요'),null);
 assert.ok(urgent('죽고 싶어'));
 assert.equal(tone('기뻐요',10,'unknown'),'기쁨·안정 확장형');
 assert.ok(facePoint(k=>k.startsWith('mouthSmile')?.7:0)[0]>0);
});
test('Gemini 프록시: 모의 upstream, 프롬프트 구조·키 보호·안전 응답',async t=>{
 const mock=`import assert from 'node:assert/strict';
const real=globalThis.fetch;
globalThis.fetch=async(url,o)=>{
 if(!String(url).startsWith('https://generativelanguage.googleapis.com/'))return real(url,o);
 assert.equal(o.headers['x-goog-api-key'],'mock-test-only');
 const body=JSON.parse(o.body);
 const instructions=body.systemInstruction.parts[0].text;
 assert.ok(instructions.includes('"currentEmotion":"화나요"'));
 assert.ok(instructions.includes('"isIncongruent":true'));
 assert.ok(instructions.includes('"persona":"확인형"'));
 assert.ok(!instructions.includes('private-raw'));
 assert.equal(body.contents.at(-1).parts[0].text,'나 괜찮아');
 return new Response(JSON.stringify({candidates:[{finishReason:'STOP',content:{parts:[{text:'말해 줘서 고마워.'}]}}]}),{status:200});
};`;
 const port=14000+Math.floor(Math.random()*18000);
 const child=spawn(process.execPath,['--import','data:text/javascript;base64,'+Buffer.from(mock).toString('base64'),'server.js'],{
   cwd:new URL('.',import.meta.url),env:{...process.env,PORT:String(port),GEMINI_API_KEY:'mock-test-only',GEMINI_MODEL:'gemini-2.5-flash'},stdio:['ignore','pipe','inherit']
 });
 t.after(()=>child.kill());
 const done=await Promise.race([once(child.stdout,'data'),once(child,'exit')]);
 assert.match(String(done[0]),/마음신호/);
 const base=`http://127.0.0.1:${port}`;
 assert.deepEqual(await (await fetch(base+'/api/status')).json(),{configured:true});
 assert.equal((await fetch(base+'/.env')).status,404);
 const send=async(payload,extra={})=>fetch(base+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json',...extra},body:JSON.stringify(payload)});
 const r=await send({text:'나 괜찮아',context:{currentEmotion:'화나요',intensity:8,valence:-.7,arousal:.6,faceHint:{valence:-.5,arousal:.5},alignment:'different',mesh:'private-raw'}});
 assert.deepEqual(await r.json(),{provider:'gemini',reply:'말해 줘서 고마워.'});
 const critical=await send({text:'죽고 싶어'});
 assert.equal((await critical.json()).provider,'local');
 assert.equal((await send({text:'안녕'},{origin:'https://example.org'})).status,403);
});
