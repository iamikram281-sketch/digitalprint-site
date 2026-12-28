// Prices, team, hours and diary of the salon demo.
// Used by the page and by the AI assistant (functions/_lib/salon.js), so both always say the same thing.
export const SERVICES = [
  {g:'cut',id:'cut',n:'Restyle cut and blow-dry',d:'A new shape, with a consultation and finish.',p:68,min:60},
  {g:'cut',id:'trim',n:'Cut and finish',d:'Keeping your shape fresh. Every 6 to 10 weeks.',p:58,min:45},
  {g:'cut',id:'curly',n:'Curly cut and define',d:'Dry cut curl by curl, then wash, products and diffuse.',p:78,min:90},
  {g:'cut',id:'blow',n:'Wash and blow-dry',d:'Smooth, bouncy or waves. Long hair add £8.',p:36,min:45},
  {g:'cut',id:'mens',n:'Short cut',d:'Clipper or scissor cut for short hair, with a wash.',p:34,min:30},
  {g:'colour',id:'consult',n:'Colour consultation',d:'Free. We agree the shade and give you a firm price.',p:0,min:30},
  {g:'colour',id:'balayage',n:'Balayage',d:'Hand-painted, soft root, includes toner and Olaplex.',p:165,min:180,colour:1},
  {g:'colour',id:'highlights',n:'Half head highlights',d:'Foils through the top and sides, with toner.',p:110,min:120,colour:1},
  {g:'colour',id:'roots',n:'Root colour',d:'Covers greys or regrowth up to 3 cm.',p:62,min:75,colour:1},
  {g:'colour',id:'gloss',n:'Gloss and tone',d:'Refreshes faded colour and adds shine.',p:45,min:45,colour:1},
  {g:'colour',id:'correct',n:'Colour correction',d:'Priced at your free consultation.',p:null,min:240,colour:1},
  {g:'care',id:'olaplex',n:'Olaplex bond treatment',d:'Rebuilds broken bonds after bleaching.',p:35,min:30},
  {g:'care',id:'scalp',n:'Scalp ritual and massage',d:'Exfoliating scrub, mask and 15-minute massage.',p:42,min:45},
  {g:'care',id:'keratin',n:'Smoothing keratin',d:'Frizz-free for up to 4 months.',p:190,min:150},
  {g:'nails',id:'gel',n:'Gel manicure',d:'Shape, cuticle care and a gloss that lasts 2 to 3 weeks.',p:38,min:45},
  {g:'nails',id:'pedi',n:'Gel pedicure',d:'Soak, file, scrub and gel colour.',p:48,min:60},
  {g:'nails',id:'brows',n:'Brow lamination and tint',d:'Fuller, brushed-up brows for 6 weeks.',p:52,min:45},
];
export const GROUPS = {cut:['g-cut','Cut & finish','Every cut includes a wash, a head massage and a finish.'],colour:['g-colour','Colour','A patch test is needed 48 hours before any colour if you are new to us.'],care:['g-care','Treatments','Add any treatment to a cut or colour.'],nails:['g-nails','Nails & brows','In our quiet room at the back of the salon.']};
export const STYLISTS = [
  {id:'maya',n:'Maya Brooks',lvl:'Senior',spec:'Balayage and blonding',bio:'Nine years in colour, trained at the Wella Studio. Known for colour that grows out without a hard line.',up:10,off:[3],img:'img/maya.jpg'},
  {id:'hannah',n:'Hannah Price',lvl:'Creative Director',spec:'Precision cuts and bobs',bio:'Founded Velvet & Co. in 2017 after ten years in Mayfair. Hannah will tell you honestly what suits you.',up:20,off:[2],img:'img/hannah.jpg'},
  {id:'sophie',n:'Sophie Lane',lvl:'Stylist',spec:'Curly and textured hair',bio:'Certified in dry cutting for curls and coils. Leaves you with a routine you can do at home.',up:0,off:[4],img:'img/sophie.jpg'},
];
export const DAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
export const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
export const HOURS={0:[660,1020],1:null,2:[600,1140],3:[600,1140],4:[600,1200],5:[600,1200],6:[540,1080]};
export const CLOSED=['12-25','12-26','01-01'];
export const NAILTECH={id:'nails',n:'Amara (nail tech)',off:[3],up:0,spec:'Nails and brows'};
export const fmtT=m=>{let h=Math.floor(m/60),mm=m%60,ap=h>=12?'pm':'am';h=h%12||12;return h+(mm?':'+String(mm).padStart(2,'0'):'')+' '+ap;};
export const fmtDur=m=>{const h=Math.floor(m/60),r=m%60;return (h?h+(h>1?' hrs':' hr'):'')+(h&&r?' ':'')+(r?r+' min':'');};
export const cap1=s=>s.charAt(0).toUpperCase()+s.slice(1);
export const key=d=>String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
export const isOpen=d=>HOURS[d.getDay()]&&!CLOSED.includes(key(d));
export const svcById=id=>SERVICES.find(s=>s.id===id), stById=id=>STYLISTS.find(s=>s.id===id);
export const priceFor=(svc,st)=>svc.p==null?null:Math.round(svc.p*(1+(st?st.up:0)/100));

// The diary as seen at one moment. Deterministic, so the demo feels lived in.
export function makeDiary(now){
  const today0=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const diffD=d=>Math.round((d-today0)/864e5);
  const dayLabel=d=>{const x=diffD(d);if(x===0)return'today';if(x===1)return'tomorrow';return DAYS[d.getDay()].slice(0,3)+' '+d.getDate()+' '+MON[d.getMonth()];};
  const longDay=d=>DAYS[d.getDay()]+' '+d.getDate()+' '+MON[d.getMonth()];
  const days=[];for(let i=0;days.length<14&&i<30;i++){const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()+i);if(isOpen(d))days.push(d);}
  // deterministic diary so the demo feels lived in
  function slots(d,st,svc){
    if(!isOpen(d)||st.off.includes(d.getDay())) return [];
    const [o,c]=HOURS[d.getDay()], len=svc?svc.min:60, earliest=diffD(d)===0?now.getHours()*60+now.getMinutes()+60:0;
    const out=[];const seed=d.getDate()*13+st.id.length*7;
    for(let m=o;m+len<=c;m+=30){ if(m<earliest) continue; if(((m/30)+seed)%4===0||((m/30)*3+seed)%7===0) continue; out.push(m); }
    return out;
  }
  function nextFree(st){ for(const d of days){ const s=slots(d,st); if(s.length) return {d,m:s[0]}; } return null; }
  return {days,diffD,dayLabel,longDay,slots,nextFree};
}
