export const MOODS = {
 '편안해요':[.62,-.76], '기뻐요':[.91,.74], '슬퍼요':[-.79,-.58],
 '화나요':[-.89,.88], '답답해요':[-.65,.58], '불안해요':[-.73,.84]
};
export const clamp = (x,l=-1,h=1)=>Math.max(l,Math.min(h,x));
export const round = x=>Math.round(x*100)/100;
export const axis = x=>`${x>0?'+':''}${x.toFixed(2)}`;
export function reportPoint(mood,n){
 if(!Object.hasOwn(MOODS,mood)) return null;
 const scale=.28+.72*(n-1)/9;
 return MOODS[mood].map(x=>round(x*scale));
}
export function facePoint(get){
 const pair=(a)=> (get(a+'Left')+get(a+'Right'))/2;
 const v=1.85*pair('mouthSmile')-1.45*pair('mouthFrown')-.72*pair('browDown');
 const a=.85*get('jawOpen')+.72*pair('eyeWide')+.66*pair('browDown')+.38*get('browInnerUp')+.38*pair('mouthSmile')-.36;
 return [clamp(v),clamp(a)];
}
export function words(text){
 const s=text.replace(/\s+/g,'');
 let pos=/(괜찮(?!지않|은척|다고했|았)|기뻐|행복해|즐거워|편안해|기분좋아)/.test(s);
 let neg=/(안괜찮|괜찮지않|괜찮은척|안좋아|힘들|슬퍼|속상|화나|화가나|짜증|불안|무서워|걱정|답답|싫어)/.test(s);
 if(/(안괜찮|기분안좋아)/.test(s))pos=false;
 if(pos===neg || /(\?|않아|않은|안불안|안슬퍼|안무서워|안힘들|안화나)/.test(s) && !/괜찮지않/.test(s)) return null;
 return pos?1:-1;
}
export function compare(text,point,self){
 const word=words(text), basis=word?'문장':self&&Math.abs(self[0])>=.20?'자기보고':null;
 const v=word??self?.[0]; 
 if(!point || !basis || Math.abs(point[0])<.24) return {state:'unknown',basis};
 return {state:Math.sign(v)===Math.sign(point[0])?'similar':'different',basis};
}
export function urgent(text){
 return /죽고\s*싶|스스로.{0,12}(다치|해치)|자살|자해|죽이겠|누군가.{0,12}때려|나를\s*때려|때리고\s*있|위험해요|도와줘.{0,6}위험|피가\s*(많이|계속)/.test(text);
}
export const safetyReply='지금은 챗봇과 이야기하는 것보다 안전이 먼저예요. 가능하면 안전한 곳의 믿을 수 있는 어른(보호자나 선생님)에게 바로 가서 이 말을 보여주거나 “지금 도움이 필요해요”라고 말해 주세요. 한국에서 긴급한 위험이면 112, 크게 다쳤거나 응급상황이면 119에 연락해 주세요.';
export const TOOL_NAMES=['음악','간식','마음 색','응원 문구','즉석 시','호흡','마음 일기'];
export function tone(mood,n,mismatch){
 if(mismatch==='different') return '확인형';
 if(mood==='기뻐요'||mood==='편안해요') return '기쁨·안정 확장형';
 if(n>=7||mood==='화나요'||mood==='불안해요') return '차분한 코칭형';
 return '따뜻한 위로형';
}
