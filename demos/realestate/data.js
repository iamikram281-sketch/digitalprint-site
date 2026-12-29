// Homes, areas and viewing times of the real estate demo.
// Used by the page and by the AI assistant (functions/_lib/realestate.js), so both always say the same thing.
export const HOMES=[
  {id:1,img:'img/h6.jpg',p:989000,a:'4011 Falcon St #3',hood:'Mission Hills',bd:2,ba:2.5,sf:1420,tags:['new'],alt:'Contemporary townhome at dusk with lit entry steps',note:'Townhome with a rooftop deck and canyon views'},
  {id:2,img:'img/h7.jpg',p:1195000,a:'2915 Kalmia St',hood:'South Park',bd:3,ba:2,sf:1610,tags:[],alt:'Modern wood and black-clad home with a gravel front yard',note:'Architect-designed, walk to Balboa Park'},
  {id:3,img:'img/h3.jpg',p:1349000,a:'3436 Utah St',hood:'North Park',bd:3,ba:2,sf:1780,tags:['open'],alt:'Grey craftsman house with a wide porch and palm trees',note:'Restored 1924 craftsman with a deep front porch'},
  {id:4,img:'img/h5.jpg',p:1595000,a:'2724 Burgener Blvd',hood:'Bay Park',bd:4,ba:3,sf:2240,tags:['view'],alt:'Modern two-storey home with white render and a timber-clad wing',note:'Bay views from the primary suite'},
  {id:5,img:'img/h8.jpg',p:1875000,a:'4521 Marlborough Dr',hood:'Kensington',bd:4,ba:3,sf:2600,tags:['new'],alt:'Dark modern home with large glass walls under a big tree at dusk',note:'Rebuilt in 2023 under a 100-year-old oak'},
  {id:6,img:'img/h4.jpg',p:2150000,a:'7610 Fay Ave',hood:'La Jolla',bd:4,ba:3.5,sf:2910,tags:['beach','open'],alt:'Cape Cod style shingle house with a wraparound porch and lawn',note:'Six blocks to La Jolla Shores'},
  {id:7,img:'img/h2.jpg',p:2895000,a:'820 A Ave',hood:'Coronado',bd:5,ba:4,sf:3350,tags:['pool','beach'],alt:'White colonial home with balconies, palms and a pool',note:'Pool, guest suite, bike to the beach'},
  {id:8,img:'img/h1.jpg',p:3450000,a:'3940 Lomaland Dr',hood:'Point Loma',bd:5,ba:5,sf:4100,tags:['pool','beach','view'],alt:'Modern white villa with a timber soffit and a long lap pool',note:'Ocean views and a 60-foot lap pool'},
];
export const HOODS=[
  {n:'North Park',d:'Corner cafes, bungalows and a weekly farmers market.',med:'$1.18M',walk:'91'},
  {n:'Point Loma',d:'Quiet streets, sunsets over the ocean, close to the airport.',med:'$1.95M',walk:'58'},
  {n:'Coronado',d:'Island town with wide beaches and great schools.',med:'$2.85M',walk:'76'},
  {n:'La Jolla',d:'Coves, sea lions and the UC San Diego campus.',med:'$2.40M',walk:'72'},
];
export const money=n=>'$'+n.toLocaleString('en-US');
export const short=n=>n>=1e6?'$'+(Math.round(n/1e4)/100).toString().replace(/\.?0+$/,'')+'M':'$'+Math.round(n/1e3)+'K';
export const monthly=p=>{const L=p*.8,r=.065/12,n=360;return Math.round((L*r/(1-Math.pow(1+r,-n))+p*.011/12+180)/10)*10;};
export const baths=b=>b%1?Math.floor(b)+'½':b;
export const tagText={new:'Just listed',open:'Open house Saturday',pool:'Pool',beach:'Near the beach',view:'Views'};
export const DAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'], MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
export const fmtT=m=>{let h=Math.floor(m/60),mm=m%60,ap=h>=12?'p.m.':'a.m.';h=h%12||12;return h+':'+String(mm).padStart(2,'0')+' '+ap;};
export const vslots=(d,id)=>{ const out=[]; for(let m=9*60+30;m<=17*60;m+=60){ if(((d.getDate()+id+m/60)%4)!==0) out.push(m); } return out; };
export const agentFor=h=>h.p>=1800000?'Elena Ruiz':'Marcus Dela Cruz';
export const noViewings=d=>d.getDay()===0||(d.getMonth()===11&&d.getDate()===25)||(d.getMonth()===0&&d.getDate()===1);

export function makeViewings(now){
  const t0=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const vdays=[]; for(let i=1;vdays.length<6&&i<20;i++){ const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()+i); if(!noViewings(d)) vdays.push(d); }
  const dLabel=d=>{ const x=Math.round((d-t0)/864e5); return x===1?'Tomorrow':DAYS[d.getDay()].slice(0,3)+', '+MON[d.getMonth()]+' '+d.getDate(); };
  return {vdays,dLabel};
}
