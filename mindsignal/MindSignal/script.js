import {reportPoint, facePoint, axis, round, compare, words, urgent, safetyReply, TOOL_NAMES, tone} from './model.js';

const $=x=>document.getElementById(x);
let mood='',stars=0,stream=null,tracker=null,raf=0,chart=null,mode='off',generation=0;
let frameTime=0,lastVideo=-1,prev={},smooth=null,observedAt=0,lastFace='',shapeN=0,lastDraw=0;
let entries=[],beforeRow=null,afterRow=null,conversation=[],busy=false,api=false,selectedTool=null;
const earned=new Set();
let consentVersion=0;
const shapeKeys=(`_neutral browDownLeft browDownRight browInnerUp browOuterUpLeft browOuterUpRight cheekPuff cheekSquintLeft cheekSquintRight eyeBlinkLeft eyeBlinkRight eyeLookDownLeft eyeLookDownRight eyeLookInLeft eyeLookInRight eyeLookOutLeft eyeLookOutRight eyeLookUpLeft eyeLookUpRight eyeSquintLeft eyeSquintRight eyeWideLeft eyeWideRight jawForward jawLeft jawOpen jawRight mouthClose mouthDimpleLeft mouthDimpleRight mouthFrownLeft mouthFrownRight mouthFunnel mouthLeft mouthLowerDownLeft mouthLowerDownRight mouthPressLeft mouthPressRight mouthPucker mouthRight mouthRollLower mouthRollUpper mouthShrugLower mouthShrugUpper mouthSmileLeft mouthSmileRight mouthStretchLeft mouthStretchRight mouthUpperUpLeft mouthUpperUpRight noseSneerLeft noseSneerRight`).split(' ');
const major=[['눈썹 내림',['browDownLeft','browDownRight']],['입 벌림',['jawOpen']],['입꼬리 올림',['mouthSmileLeft','mouthSmileRight']],['입꼬리 내림',['mouthFrownLeft','mouthFrownRight']],['눈 크게 뜸',['eyeWideLeft','eyeWideRight']],['눈 깜박임',['eyeBlinkLeft','eyeBlinkRight']]];
const plans={
low:[['🌬️ 풍선 호흡','풍선이 커졌다 작아진다고 상상하며 천천히 숨 쉬어요.'],['🎨 마음 색칠하기','지금 마음을 색깔로 표현해 봐요.'],['💬 마음 말하기','“나는 지금 ___한 기분이야”라고 말해봐요.']],
mid:[['🫧 잠깐 멈춤','발바닥이 바닥에 닿는 느낌을 알아차려요.'],['🌿 조용한 곳 찾기','선생님과 함께 조용한 곳에서 쉬어요.'],['🙋 도움 요청','“도와주세요” 또는 “잠깐 쉬고 싶어요”라고 말해봐요.']],
high:[['🧑‍🏫 어른에게 알리기','혼자 해결하지 않아도 돼요. 가까운 어른에게 알려요.'],['🔈 자극 줄이기','성인과 함께 안전하고 조용한 곳으로 이동해요.'],['🫶 안전한 거리','물건을 내려놓고 다른 사람과 안전한 거리를 유지해요.']]
};
const moodExtras={
'화나요':['🧱 안전한 거리 두기','물건을 내려놓고 사람들과 잠시 거리를 둔 뒤 어른에게 알려요.'],
'슬퍼요':['💌 마음 전하기','믿을 수 있는 사람에게 속상한 마음을 말하거나 그림으로 보여줘요.'],
'불안해요':['🖐️ 주변 살펴보기','눈에 보이는 것 5가지를 천천히 찾아보며 지금 있는 장소를 확인해요.'],
'답답해요':['🚶 몸 움직이기','어른과 함께 안전한 공간에서 천천히 걷거나 몸을 가볍게 움직여요.'],
'기뻐요':['🌟 기쁨 나누기','기쁜 이유를 말하거나 함께 나누고 싶은 사람에게 알려줘요.'],
'편안해요':['🌱 마음 알아차리기','편안한 지금의 몸 느낌과 마음을 잠깐 살펴봐요.']
};

const positive=['기뻐요','편안해요'];
const level=()=>+$('level').value;
const self=()=>reportPoint(mood,level());
const faceNow=()=>smooth && performance.now()-observedAt<1100?smooth:null;
function setDot(id,point){
 const el=$(id); el.setAttribute('visibility',point?'visible':'hidden');
 if(point){el.setAttribute('cx',220+point[0]*175);el.setAttribute('cy',114-point[1]*90);}
}
function updateMap(){
 const a=self(),b=faceNow();
 setDot('reportDot',a);setDot('faceDot',b);
 $('va').textContent=a?`● 자기보고  V ${axis(a[0])} / A ${axis(a[1])}`:'● 자기보고: 선택 전';
 $('faceVa').textContent=b?`● ${mode==='demo'?'가상 참고':'얼굴 참고'}  V ${axis(b[0])} / A ${axis(b[1])}`:'● 얼굴 참고: 없음';
 const line=$('mapGap');line.setAttribute('visibility',a&&b?'visible':'hidden');
 if(a&&b) for(const [i,v] of [[1,a],[2,b]]){line.setAttribute('x'+i,220+v[0]*175);line.setAttribute('y'+i,114-v[1]*90);}
}
function reward(key,txt){
 if(earned.has(key))return false;
 earned.add(key);stars++;$('stars').textContent=stars;
 $('bar').value=stars%3||3;
 $('next').textContent=stars%3?`다음 새싹까지 ${3-stars%3}개`:'새싹이 자랐어요! 🌿';
 $('praise').textContent=txt;
 return true;
}
function done(key){if(reward(key,'✨ 나에게 맞는 방법을 시도했어요!')&&!renderLog('활동 시도',true))$('record').textContent='감정도 고르면 다음 활동을 기록할 수 있어요.';}
function cardActivity(a){
 const card=document.createElement('div');card.className='activity';
 const name=document.createElement('b');name.textContent=a[0];
 const desc=document.createElement('p');desc.textContent=a[1];
 const btn=document.createElement('button');btn.textContent='해봤어요! ⭐';btn.disabled=earned.has('activity:'+a[0]);
 btn.onclick=()=>{done('activity:'+a[0]);btn.disabled=true};
 card.append(name,desc,btn);return card;
}
function update(){
 const n=level(),s=n<=3?'low':n<=6?'mid':'high',up=positive.includes(mood);
 $('levelText').textContent=n+' / 10';
 $('stage').textContent=s==='low'?'1단계 · 작게 느껴져요':s==='mid'?'2단계 · 또렷하게 느껴져요':'3단계 · 아주 크게 느껴져요';
 $('stageDesc').textContent=!mood?'마음을 먼저 골라봐요.':up?'좋은 느낌은 크게 느껴져도 괜찮아요. 나누거나 기억해 봐요.':s==='high'?'혼자 견디지 않아도 돼요. 믿을 수 있는 어른을 찾아봐요.':s==='mid'?'잠깐 멈추고 몸과 마음을 돌볼 방법을 찾아봐요.':'마음을 알아차리고 해보고 싶은 방법을 골라봐요.';
 let list=[];
 if(mood){
  if(up) list=[moodExtras[mood],n>=7?['💛 함께 나누기','이 기분을 믿을 수 있는 사람에게 말하고, 신나는 에너지를 안전하게 표현해요.']:n>=4?['📝 마음 한 줄','무엇이 이 느낌을 도왔는지 한 줄이나 그림으로 남겨요.']:['👀 몸 살펴보기','몸 어디에서 이 느낌이 느껴지는지 살펴봐요.']];
  else if(s==='high') list=[plans.high[0],moodExtras[mood],mood==='화나요'?plans.high[2]:plans.high[1]];
  else list=[moodExtras[mood],...plans[s].slice(0,2)];
 }
 $('activities').replaceChildren(...list.map(cardActivity));
 if(!mood)$('activities').textContent='먼저 지금 마음을 선택해 주세요.';
 updateMap();
}
document.querySelectorAll('.emotion').forEach(e=>e.onclick=()=>{
 document.querySelectorAll('.emotion').forEach(x=>{x.classList.toggle('active',x===e);x.setAttribute('aria-pressed',String(x===e));});
 const changed=mood!==e.dataset.m;mood=e.dataset.m;
 reward('expression','내 마음에 이름을 붙였어요!');update();if(changed)renderLog('마음 선택');
});
$('level').oninput=update;
$('level').onchange=()=>renderLog('강도 조절',true);
$('help').onclick=()=>{
 $('helpMsg').textContent='가까운 어른에게 직접 “지금 도움이 필요해요”라고 말하거나 이 화면을 보여줘요. 자동 알림은 보내지 않아요.';
 reward('help','도움을 부탁하는 것도 용기 있는 선택이에요!');
};

const clock=ts=>new Date(ts).toLocaleTimeString('ko-KR',{hour12:false});
const marks=new Set(['활동 전','활동 후']);
function setupChart(){
 if(!window.Chart) {$('chart').hidden=true;$('chartFallback').hidden=false;return;}
 $('chart').hidden=false;$('chartFallback').hidden=true;
 chart=new window.Chart($('chart'),{type:'line',data:{labels:[],datasets:[
  {label:'Valence · 긍정/부정',data:[],borderColor:'#117453',backgroundColor:'#117453',tension:.2,borderWidth:2},
  {label:'Arousal · 각성/이완',data:[],borderColor:'#714bc0',backgroundColor:'#714bc0',borderDash:[5,4],tension:.2,borderWidth:2}
 ]},options:{animation:false,responsive:true,maintainAspectRatio:false,
  scales:{y:{min:-1,max:1,ticks:{stepSize:.5}},x:{type:'linear',title:{display:true,text:'기록 시각'},ticks:{maxTicksLimit:6,maxRotation:0,callback(ts){return clock(ts);}}}},
  interaction:{intersect:false,mode:'index'},plugins:{tooltip:{callbacks:{title(items){const e=entries[items[0].dataIndex];return e?`${e.time} · ${e.label} · ${e.mood} ${e.n}/10`:''}}}}
 }});
}
function svgEl(tag,attrs,text){
 const x=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [k,v] of Object.entries(attrs))x.setAttribute(k,v);
 if(text!==undefined)x.textContent=text;return x;
}
function fallback(){
 const svg=svgEl('svg',{viewBox:'0 0 600 230',role:'img','aria-label':'자기보고 V와 A 추이 (내장 그래프)'});
 const first=entries[0]?.ts??0,last=entries.at(-1)?.ts??first;
 const x=i=>57+(entries[i].ts-first)*515/Math.max(1,last-first),y=v=>117-v*78;
 for(const g of [-1,-.5,0,.5,1]){
  svg.append(svgEl('line',{x1:55,x2:573,y1:y(g),y2:y(g),stroke:'#dbe4ed'}),svgEl('text',{x:13,y:y(g)+4,fill:'#485c70','font-size':12},g));
 }
 for(const [j,c] of ['#117453','#714bc0'].entries()){
  svg.append(svgEl('text',{x:56+j*215,y:18,fill:c,'font-size':13},j?'Arousal · 각성/이완':'Valence · 긍정/부정'));
  svg.append(svgEl('polyline',{points:entries.map((r,i)=>`${x(i)},${y(r.va[j])}`).join(' '),fill:'none',stroke:c,'stroke-width':2,'stroke-dasharray':j?'5 4':'none'}));
  entries.forEach((r,i)=>{
   const dot=svgEl('circle',{cx:x(i),cy:y(r.va[j]),r:marks.has(r.label)?5:entries.length>45?2:3,fill:c});
   dot.append(svgEl('title',{},`${r.time} · ${r.label} · ${r.mood} ${r.n}/10`));svg.append(dot);
  });
 }
 if(entries.length){
  svg.append(svgEl('text',{x:56,y:219,fill:'#485c70','font-size':12},entries[0].time));
  if(entries.length>1)svg.append(svgEl('text',{x:573,y:219,fill:'#485c70','font-size':12,'text-anchor':'end'},entries.at(-1).time));
 }else svg.append(svgEl('text',{x:310,y:100,'text-anchor':'middle',fill:'#485c70','font-size':14},'아직 기록이 없어요.'));
 $('chartFallback').replaceChildren(svg);
}
function refreshChart(){
 if(chart){
  chart.data.datasets.forEach((s,j)=>{
   s.data=entries.map(e=>({x:e.ts,y:e.va[j]}));
   s.pointRadius=entries.map(e=>marks.has(e.label)?6:entries.length>50?2:4);
   s.pointStyle=entries.map(e=>e.label==='활동 전'?'rectRot':e.label==='활동 후'?'rect':'circle');
  });
  chart.options.scales.x.min=entries.length?entries[0].ts-(entries.length===1?1000:200):undefined;
  chart.options.scales.x.max=entries.length?entries.at(-1).ts+(entries.length===1?1000:200):undefined;
  chart.update();
 }else fallback();
 const items=entries.slice().reverse().map(e=>{const li=document.createElement('li');li.textContent=`${e.time} · ${e.label} · ${e.mood} ${e.n}/10 · V ${axis(e.va[0])} / A ${axis(e.va[1])}`;return li});
 $('history').replaceChildren(...items);
}
function renderLog(label,quiet=false){
 const va=self();
 if(!va){if(!quiet)$('record').textContent='먼저 마음을 선택해 주세요.';return null;}
 const ts=Math.max(Date.now(),(entries.at(-1)?.ts??0)+1);
 const row={label,n:level(),mood,va,ts,time:clock(ts)};
 entries.push(row);if(entries.length>240)entries.shift();
 $('record').textContent=`${label} · ${mood} ${row.n}/10 · 세션 기록 ${entries.length}개 (최대 240개)`;
 refreshChart();return row;
}
$('before').onclick=()=>{const r=renderLog('활동 전');if(r){beforeRow=r;afterRow=null;$('change').textContent='활동을 해본 뒤 지금 마음을 다시 골라 기록해 봐요.'}};
$('after').onclick=()=>{
 if(!beforeRow){$('record').textContent='먼저 활동 전 기록을 눌러 주세요.';return;}
 afterRow=renderLog('활동 후');
 if(afterRow)$('change').textContent=`활동 전 ${beforeRow.n} → 후 ${afterRow.n}/10 · ΔV ${axis(round(afterRow.va[0]-beforeRow.va[0]))} · ΔA ${axis(round(afterRow.va[1]-beforeRow.va[1]))}. 달라지지 않아도 괜찮아요.`;
};
$('clear').onclick=()=>{
 entries=[];beforeRow=null;afterRow=null;$('change').textContent='';$('record').textContent='기록을 지웠어요. 별과 대화는 남아 있어요.';refreshChart();
};

const v=$('video'), mesh=$('mesh'), ctx=mesh.getContext('2d');
const version='0.10.14', base=`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${version}`;
const modelUrl='https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const majorNodes=major.map(([name])=>{
 const box=document.createElement('div');box.className='metric';
 const tag=document.createElement('span'),num=document.createElement('strong'),delta=document.createElement('small');
 tag.textContent=name;box.append(tag,num,delta);$('major').append(box);return [num,delta];
});
let shapesNodes=new Map();
function setStatus(status){
 if(status!==lastFace){$('face').textContent=status;lastFace=status;}
}
function setShapeRows(keys){
 if(keys.length===shapesNodes.size && keys.every(k=>shapesNodes.has(k)))return;
 shapesNodes=new Map();
 const rows=keys.map(k=>{const el=document.createElement('div');el.className='shape';const name=document.createElement('span'),value=document.createElement('span');name.textContent=k;el.append(name,value);shapesNodes.set(k,value);return el});
 $('shapes').replaceChildren(...rows);
}
function metrics(c,status){
 const get=k=>c?.[k]??0;
 major.forEach(([,keys],i)=>{
  const [num,delta]=majorNodes[i],mean=values=>keys.reduce((a,k)=>a+(values[k]??0),0)/keys.length;
  num.textContent=c?mean(c).toFixed(2):'—';
  delta.textContent=c&&shapeN?'Δ '+axis(round(mean(c)-mean(prev))):'Δ —';
 });
 const keys=Object.keys(c??{}).sort();setShapeRows(keys);
 keys.forEach(k=>shapesNodes.get(k).textContent=`${get(k).toFixed(2)}${shapeN?' · '+axis(round(get(k)-(prev[k]??0))):''}`);
 $('shapeCount').textContent=c?`${keys.length}종${mode==='demo'?' · 가상':''}`:'—';
 if(c){
  prev=c;shapeN=keys.length;
  if(shapeN && keys.includes('mouthSmileLeft')){
   const point=facePoint(get);smooth=smooth?point.map((x,i)=>smooth[i]*.70+x*.30):point;observedAt=performance.now();
  }
 }else{prev={};shapeN=0;smooth=null;observedAt=0;}
 setStatus(status);updateMap();
}
function drawMesh(points,groups){
 const a=mesh.width,b=mesh.height;ctx.clearRect(0,0,a,b);if(!points?.length)return;
 ctx.lineWidth=Math.max(1,a/700);
 for(const [segments,color] of groups){
  ctx.beginPath();ctx.strokeStyle=color;
  for(const {start,end} of segments){
   const p=points[start],q=points[end];if(!p||!q)continue;
   ctx.moveTo(p.x*a,p.y*b);ctx.lineTo(q.x*a,q.y*b);
  }
  ctx.stroke();
 }
 ctx.fillStyle='#6ff8e1';ctx.beginPath();
 const radius=Math.max(1.25,a/550);
 for(const p of points){ctx.moveTo(p.x*a+radius,p.y*b);ctx.arc(p.x*a,p.y*b,radius,0,Math.PI*2);}
 ctx.fill();
}
function overlayGroups(mp,points){
 const F=mp.FaceLandmarker;
 const nose=[ [168,6,197,195,5,4,1,2],[1,98,97,2,326,327,1] ].flatMap(line=>line.slice(1).map((end,i)=>({start:line[i],end})));
 const groups=[[F.FACE_LANDMARKS_TESSELATION,'#75fae333']];
 for(const key of ['FACE_OVAL','LEFT_EYE','RIGHT_EYE','LEFT_EYEBROW','RIGHT_EYEBROW','LIPS','LEFT_IRIS','RIGHT_IRIS']){
  groups.push([F['FACE_LANDMARKS_'+key],key==='LIPS'?'#f9b5ef':'#7dfce3']);
 }
 groups.push([nose,'#ffe19a']);return groups.filter(([a])=>a?.length);
}
function dispose(){
 generation++;cancelAnimationFrame(raf);raf=0;
 if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}
 if(tracker){try{tracker.close();}catch{}tracker=null;}
 v.srcObject=null;v.hidden=true;
 mode='off';$('visionMode').textContent='카메라 꺼짐';
 $('start').disabled=false;$('demo').disabled=false;$('stop').disabled=true;
 $('demoControls').hidden=true;$('camMsg').hidden=false;$('camMsg').textContent='카메라를 켜거나 가상 시연을 선택해요.';
 ctx.clearRect(0,0,mesh.width,mesh.height);
 metrics(null,'분석 꺼짐 · 카메라 없이도 사용할 수 있어요.');
 frameTime=0;lastVideo=-1;lastDraw=0;
}
async function start(){
 dispose();
 const token=generation;
 mode='loading';$('visionMode').textContent='카메라 준비 중';
 $('start').disabled=true;$('stop').disabled=false;
 $('camMsg').textContent='카메라 권한과 분석 모델을 준비하고 있어요…';
 setStatus('모델을 처음 불러올 때는 인터넷이 필요해요.');
 try{
  if(!navigator.mediaDevices?.getUserMedia) throw Error('카메라는 HTTPS 또는 localhost에서 사용할 수 있어요.');
  const s=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480},facingMode:'user'},audio:false});
  if(token!==generation){s.getTracks().forEach(t=>t.stop());return;}
  stream=s;v.srcObject=s;v.hidden=false;await v.play();if(token!==generation)return;
  const mp=await import(`${base}/+esm`);if(token!==generation)return;
  const fs=await mp.FilesetResolver.forVisionTasks(`${base}/wasm`);if(token!==generation)return;
  const m=await mp.FaceLandmarker.createFromOptions(fs,{baseOptions:{modelAssetPath:modelUrl,delegate:'CPU'},runningMode:'VIDEO',numFaces:1,outputFaceBlendshapes:true});
  if(token!==generation){m.close();return;}
  tracker=m;mode='camera';$('visionMode').textContent='실시간 카메라';$('camMsg').hidden=true;
  s.getVideoTracks().forEach(t=>t.addEventListener('ended',()=>{if(token===generation){dispose();setStatus('카메라 연결이 끝났어요. 다시 켤 수 있어요.');}}));
  const loop=t=>{
   if(token!==generation)return;
   try{
    if(v.readyState>=2 && v.currentTime!==lastVideo && t-lastDraw>=55){
     const r=tracker.detectForVideo(v,t);
     lastVideo=v.currentTime;lastDraw=t;
     if(mesh.width!==v.videoWidth||mesh.height!==v.videoHeight){mesh.width=v.videoWidth;mesh.height=v.videoHeight;}
     const pts=r.faceLandmarks?.[0];
     drawMesh(pts,pts?overlayGroups(mp,pts):[]);
     const cs=r.faceBlendshapes?.[0]?.categories;
     if(!pts) { if(frameTime || !lastFace.startsWith('얼굴을 찾는 중'))metrics(null,'얼굴을 찾는 중 · 정면을 보고 조명을 확인해 봐요.');frameTime=0; }
     else if(!frameTime||t-frameTime>=135){
      frameTime=t;metrics(cs?.length?Object.fromEntries(cs.map(x=>[x.categoryName,x.score])):null,
       `실시간 · 랜드마크 ${pts.length}점 · Blendshapes ${cs?.length??0}종`);
     }
    }
    if(smooth&&!faceNow())metrics(null,'최근 얼굴 데이터가 없어요. 카메라 화면을 확인해 주세요.');
    raf=requestAnimationFrame(loop);
   }catch{dispose();setStatus('분석이 중단됐어요. 카메라를 다시 켜거나 가상 시연을 사용해 보세요.');}
  };
  raf=requestAnimationFrame(loop);
 }catch(e){
  if(token!==generation)return;
  dispose();
  const msg=e.name==='NotAllowedError'?'카메라 권한을 허용하거나 가상 시연을 선택해 주세요.':e.name==='NotFoundError'?'카메라를 찾지 못했어요. 가상 시연을 사용할 수 있어요.':!navigator.mediaDevices?.getUserMedia?'카메라는 HTTPS 또는 localhost에서 사용할 수 있어요.':'카메라 또는 분석 모델을 불러오지 못했어요. 인터넷·카메라 상태를 확인해 주세요.';
  $('camMsg').textContent=msg;setStatus(msg);
 }
}
function demoFrame(t){
 const a=(Math.sin(t/550)+1)/2;
 const preset=$('preset').value;
 const s=Object.fromEntries(shapeKeys.map(k=>[k,0]));
 s._neutral=.22; s.eyeBlinkLeft=s.eyeBlinkRight=Math.pow(Math.max(0,Math.cos(t/370)),24)*.55;
 if(preset==='tense'){s.browDownLeft=s.browDownRight=.52+a*.20;s.mouthFrownLeft=s.mouthFrownRight=.32+a*.18;s.browInnerUp=.26;s.jawOpen=.09;}
 if(preset==='smile'){s.mouthSmileLeft=s.mouthSmileRight=.44+a*.22;s.jawOpen=.12+a*.1;}
 if(preset==='open'){s.jawOpen=.52+a*.24;s.eyeWideLeft=s.eyeWideRight=.53+a*.22;s.browInnerUp=.34;}
 const pts=[],groups=[];
 const ring=(cx,cy,rx,ry,n,color,bend=0,angle=0)=>{
  const start=pts.length;
  for(let k=0;k<n;k++){const h=k/n*Math.PI*2;pts.push({x:cx+rx*Math.cos(h),y:cy+ry*Math.sin(h)+bend*Math.cos(h)**2+angle*Math.cos(h)})}
  groups.push([Array.from({length:n},(_,i)=>({start:start+i,end:start+(i+1)%n})),color]);
 };
 ring(.5,.5,.235,.38,52,'#72f2cb');ring(.5,.5,.17,.28,43,'#72f2cb42');
 ring(.40,.44,.061,.03*(1-s.eyeBlinkLeft)+.009,22,'#9cfbe8');ring(.60,.44,.061,.03*(1-s.eyeBlinkLeft)+.009,22,'#9cfbe8');
 ring(.40,.44,.015,.021,10,'#bce4ff');ring(.60,.44,.015,.021,10,'#bce4ff');
 ring(.40,.365,.068,.013,17,'#d6fdf1',s.browDownLeft*.033,s.browDownLeft*.04);
 ring(.60,.365,.068,.013,17,'#d6fdf1',s.browDownLeft*.033,-s.browDownLeft*.04);
 ring(.50,.57,.047,.041,16,'#ffe19a');
 ring(.50,.68,.09,.017+s.jawOpen*.073,30,'#ffbafa',(s.mouthFrownLeft-s.mouthSmileLeft)*.076);
 drawMesh(pts,groups);
 if(t-frameTime>=120){frameTime=t;metrics(s,'가상 시연 · 도식 메시와 가상 52종 계수 · 카메라 사용 안 함');}
}
function demo(){
 dispose();mode='demo';$('visionMode').textContent='가상 시연';$('demo').disabled=true;$('stop').disabled=false;
 $('camMsg').hidden=true;$('demoControls').hidden=false;mesh.width=640;mesh.height=480;
 demoFrame(performance.now()+121);
 const token=generation,loop=t=>{if(token!==generation)return;demoFrame(t);raf=requestAnimationFrame(loop);};
 raf=requestAnimationFrame(loop);
}
$('preset').onchange=()=>{smooth=null;frameTime=0;demoFrame(performance.now()+121)};
$('start').onclick=start;$('stop').onclick=dispose;$('demo').onclick=demo;
window.addEventListener('pagehide',dispose);

const toolText={
 '음악':()=>positive.includes(mood)?'편한 볼륨으로 좋아하는 음악 한 곡을 골라봐요. 한 소절을 흥얼거려도 좋아요.':'편한 볼륨으로 가사가 없고 박자가 느린 곡을 골라요. 소리가 불편하면 음악을 끄고 쉬어요.',
 '간식':()=> '출출하다면 물이나 평소에 먹어도 괜찮은 간식을 어른과 상의해 골라요. 알레르기와 집·교실 규칙을 먼저 확인해요.',
 '마음 색':()=> mood==='화나요'?'🍃 초록빛. 이 색이 네 마음과 다르다면 원하는 색을 직접 골라도 좋아요.':'🎨 연보라빛. 지금 마음을 색으로 그린다면 다른 색도 모두 좋아요.',
 '응원 문구':()=> '“어떤 마음이 와도 괜찮아. 나는 나에게 맞는 방법을 하나씩 찾아볼 수 있어.”',
 '즉석 시':()=> `마음에 작은 창문 하나\n${mood?mood.replace('요','')+' 하는 마음도':'오늘 온 마음도'} 잠깐 앉아\n천천히 내 말을 들어요.`,
 '호흡':()=> '발을 편하게 내려놔요. 숨을 참지 말고 편하게 들이쉬고 천천히 내쉬어요. 세 번쯤 해보고 어지러우면 멈춰요.',
 '마음 일기':()=> `오늘 내 마음: ${mood?`${mood} (${level()}/10)`:'아직 이름을 찾는 중'}.\n내가 해볼 방법: ______.\n필요하면 도움을 부탁할 사람: ______.`
};
function syncTool(){[$('toolAI')].forEach(b=>{b.hidden=!(selectedTool && api && $('consent').checked);b.disabled=busy;});}
for(const tool of TOOL_NAMES){
 const b=document.createElement('button');b.type='button';b.className='plain';b.textContent=tool;
 b.onclick=()=>{selectedTool=tool;$('toolResult').hidden=false;$('toolResult').textContent=toolText[tool]();syncTool();renderLog('도구 보기: '+tool,true)};
 $('toolButtons').append(b);
}
function addBubble(text,label,mine=false){
 const el=document.createElement('p');el.className=mine?'bubble mine':'bubble';
 const tag=document.createElement('small');tag.textContent=label;
 el.append(tag,document.createTextNode(text));$('messages').append(el);
 while($('messages').childElementCount>81) $('messages').firstElementChild.remove();
 $('messages').scrollTop=$('messages').scrollHeight;
}
function showCompare(result,origin){
 const different=result.state==='different',similar=result.state==='similar';
 $('compareTitle').textContent=different?'방향 차이 참고':similar?'방향이 비슷해 보여요':'지금은 비교하기 어려워요';
 const lead=origin==='demo'?'가상 시연 · ':'';
 $('compareText').textContent=lead+(different?
  `${result.basis}과 움직임의 방향이 달라 보일 수 있어요. 거짓말이나 숨긴 감정이라는 뜻이 아니에요.`:
  similar?`${result.basis}과 움직임의 방향이 비슷하지만, 마음을 판단하는 결과는 아니에요.`:
   '뚜렷한 얼굴 참고 신호 또는 비교할 방향이 부족해요. 네가 알려주는 마음이 더 중요해요.');
 $('compareTitle').parentElement.dataset.kind=result.state;
}
function packet(result,point){
 const va=self();
 return {
  currentEmotion:mood||null,intensity:mood?level():null,valence:va?.[0]??null,arousal:va?.[1]??null,
  faceHint:point?{valence:Math.round(point[0]*4)/4,arousal:Math.round(point[1]*4)/4}:null,
  alignment:result.state,comparisonBasis:result.basis,
  isIncongruent:result.state==='unknown'?null:result.state==='different',
  activityChange:beforeRow&&afterRow?{before:beforeRow.n,after:afterRow.n,dV:round(afterRow.va[0]-beforeRow.va[0]),dA:round(afterRow.va[1]-beforeRow.va[1])}:null,
  persona:tone(mood,level(),result.state)
 };
}
function localReply(text,r){
 if(urgent(text))return safetyReply;
 if(r.state==='different')return words(text)===1?
  '괜찮다고 말해줬구나. 혹시 마음속에 다른 느낌도 조금 남아 있을까? 말하고 싶을 때만 이야기해도 괜찮아.':
  '마음을 이야기해 줘서 고마워. 여러 느낌이 함께 있을 수도 있어. 지금 제일 크게 느껴지는 건 뭐야?';
 if(mood&&!positive.includes(mood)&&level()>=7)return '마음이 크게 느껴질 땐 혼자 해결하지 않아도 돼. 가까운 어른에게 “잠깐 같이 있어 주세요”라고 부탁해 볼까?';
 if(mood==='기뻐요')return '기쁜 일이 있었구나! 그 순간 어떤 점이 제일 좋았어? 소중한 부분을 그림이나 한 줄로 남겨볼까?';
 if(mood==='편안해요')return '편안한 마음을 알아차렸구나. 지금 몸 어디에서 편안함이 느껴져? 기억하고 싶은 걸 한 줄 적어볼까?';
 if(mood==='불안해요'||mood==='화나요')return '그 마음을 말해 줘서 고마워. 잠깐 멈추고 발이 바닥에 닿는 느낌을 살펴볼까? 같이 있어 줬으면 하는 어른이 있니?';
 return '이야기해 줘서 고마워. 지금 그 마음에 어떤 이름을 붙이고 싶어? 말 대신 색이나 그림으로 표현해도 좋아.';
}
function setBusy(b){busy=b;$('send').disabled=b;syncTool();}
async function ask(text,tool=null){
 if(busy)return;
 const point=faceNow(),source=mode;
 const r=compare(text,point,self());
 const sendCloud=api&&$('consent').checked&&!urgent(text);
 const consentAtSend=consentVersion;
 const cloudPoint=source==='camera'&&$('faceConsent').checked?point:null;
 const cloudResult=compare(text,cloudPoint,self());
 const payload=packet(sendCloud?cloudResult:r,sendCloud?cloudPoint:point);
 const localText=tool?toolText[tool]():localReply(text,r);
 if(!tool){
  addBubble(text,'나',true);showCompare(r,source);
  renderLog('마음 대화',true);
 }
 $('context').textContent=JSON.stringify({사용:sendCloud?'Gemini 요청':source==='demo'?'기기 내 (가상 신호 포함)':'기기 내',...payload,...(tool?{활동도구:tool}:{})},null,2);
 if(!sendCloud){
  if(tool){$('toolResult').textContent=localText;return;}
  $('chatStatus').textContent=urgent(text)?'안전 안내 · 외부 전송 없음':'기기 내 안내 · 외부 전송 없음';
  addBubble(localText,urgent(text)?'안전 안내':'마음신호 · 기기 내 안내');return;
 }
 setBusy(true);
 $('chatStatus').textContent='Gemini 답변을 기다리는 중…';
 try{
  const res=await fetch('./api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text,context:payload,tool,history:conversation.slice(-4)}),signal:AbortSignal.timeout(35000)});
  const j=await res.json();
  if(!res.ok||!j.reply)throw Error(j.error||'Gemini 응답 오류');
  if(tool){
   if(selectedTool===tool)$('toolResult').textContent=j.reply;
   renderLog('AI 도구: '+tool,true);
  }else{
   addBubble(j.reply,j.provider==='gemini'?'Gemini':'안전 안내');
   if(j.provider==='gemini'&&$('consent').checked&&consentVersion===consentAtSend)conversation=[...conversation,{role:'user',text},{role:'model',text:j.reply}].slice(-4);
  }
  $('chatStatus').textContent=j.provider==='gemini'?'Gemini 응답 완료 · 동의한 범위의 정보가 전송됐어요.':'서버 안전 안내';
 }catch(e){
  if(tool){if(selectedTool===tool)$('toolResult').textContent=localText;}
  else addBubble(localText,'마음신호 · 기기 내 안내');
  $('chatStatus').textContent=`Gemini 응답을 받지 못했어요. 기기 내 안내로 대신했어요. ${e.name==='TimeoutError'?'응답 시간 초과':e.message}`;
 }finally{setBusy(false);}
}
$('chatForm').onsubmit=e=>{
 e.preventDefault();const s=$('message').value.trim();if(!s||busy)return;$('message').value='';void ask(s);
};
$('toolAI').onclick=()=>{if(selectedTool)void ask('',selectedTool)};
document.querySelectorAll('.sample').forEach(e=>e.onclick=()=>{$('message').value=e.dataset.text;$('message').focus()});
$('consent').onchange=()=>{
 consentVersion++;
 const on=$('consent').checked;
 if(!on){conversation=[];$('faceConsent').checked=false;}
 $('faceConsent').disabled=!on;syncTool();
};
$('faceConsent').onchange=()=>{consentVersion++;conversation=[];};
async function status(){
 try{
  const r=await fetch('./api/status',{cache:'no-store',signal:AbortSignal.timeout(3000)});if(!r.ok)return;
  api=(await r.json()).configured===true;
  $('apiState').textContent=api?'Gemini 설정됨 · 전송 선택':'기기 내 안내 · 키 미설정';
  $('consent').disabled=!api;
 }catch{/* Live Server keeps local experience */}
}
metrics(null,'아직 얼굴 움직임을 분석하지 않았어요.');update();setupChart();refreshChart();
$('chartLibrary')?.addEventListener('load',()=>{if(!chart&&window.Chart){setupChart();refreshChart();}});
void status();
