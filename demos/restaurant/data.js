// Opening hours and table diary of the restaurant demo.
// Used by the page and by the AI assistant (functions/_lib/restaurant.js), so both always say the same thing.
export const DAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
export const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
// first and last seating, in minutes; last seating = closing minus 1 hour
export const HOURS = {0:[11*60,20*60],1:null,2:[690,21*60],3:[690,21*60],4:[690,21*60],5:[690,22*60],6:[690,22*60]};
export const CLOSED = ['12-25','01-01'];
export const fmtT = m => { let h = Math.floor(m/60), mm = m%60, ap = h>=12?'p.m.':'a.m.'; h = h%12||12; return h + ':' + String(mm).padStart(2,'0') + ' ' + ap; };
export const isOpen = d => !!HOURS[d.getDay()] && !CLOSED.includes(String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'));
// deterministic "fully booked" slots so the demo looks real
export const taken = (d,m,p) => ((d.getDate()*7 + m/30 + p*3) % 5) === 0;

// The calendar as seen at one moment.
export function makeCalendar(now){
  const today = new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const isToday = d => d.toDateString()===now.toDateString();
  const earliest = d => isToday(d) ? now.getHours()*60 + now.getMinutes() + 45 : 0;
  function dayList(n=14){
    const out=[]; for(let i=0;i<n;i++){ const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()+i); if(isOpen(d)) out.push(d); } return out;
  }
  function dayLabel(d){
    const diff = Math.round((d - today)/864e5);
    if(diff===0) return 'tonight'; if(diff===1) return 'tomorrow';
    if(diff<7) return 'this ' + DAYS[d.getDay()];
    return DAYS[d.getDay()].slice(0,3) + ', ' + MONTHS[d.getMonth()] + ' ' + d.getDate();
  }
  const longDay = d => DAYS[d.getDay()] + ', ' + MONTHS[d.getMonth()] + ' ' + d.getDate();
  // evening times, as shown in the booking sentence on the page
  function slotsFor(d){
    const h = HOURS[d.getDay()]; if(!h) return [];
    const out=[]; for(let m=Math.max(h[0],17*60-30);m<=h[1];m+=30){ if(m>=earliest(d)) out.push(m); }
    if(!out.length && !isToday(d)) for(let m=h[0];m<=h[1];m+=30) out.push(m);
    return out;
  }
  // every free time of the day, lunch included
  function freeTimes(d,party){
    if(!isOpen(d)) return [];
    const [first,last] = HOURS[d.getDay()], out=[];
    for(let m=first;m<=last;m+=30) if(m>=earliest(d)&&!taken(d,m,party)) out.push(m);
    return out;
  }
  return {dayList,dayLabel,longDay,slotsFor,freeTimes};
}
