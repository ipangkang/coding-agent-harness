'use strict';(()=>{

const ranks='23456789TJQKA', suits='cdhs', hands=['High card','One pair','Two pair','Three of a kind','Straight','Flush','Full house','Four of a kind','Straight flush'];
function rand(n){let x;do{x=crypto.getRandomValues(new Uint32Array(1))[0]}while(x>=2**32-2**32%n);return x%n}
function shuffle(){let a=[...ranks].flatMap(r=>[...suits].map(s=>r+s));for(let i=51;i;i--){let j=rand(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
function best(cards){
 if(cards.length>5)return Math.max(...cards.map((_,i)=>best(cards.filter((_,j)=>i!==j))));
 let v=cards.map(c=>ranks.indexOf(c[0])+2).sort((a,b)=>b-a), count=x=>v.filter(y=>x===y).length;
 let u=[...new Set(v)], f=cards.every(c=>c[1]===cards[0][1]), s=u.length===5&&(v[0]-v[4]===4?v[0]:v.join()==='14,5,4,3,2'?5:0);
 u.sort((a,b)=>count(b)-count(a)||b-a);let a=count(u[0]),b=count(u[1]);
 let k=f&&s?8:a===4?7:a===3&&b===2?6:f?5:s?4:a===3?3:b===2?2:a===2?1:0;
 return (s?[s]:u).reduce((n,x,i)=>n+x*15**(4-i),k*15**5)
}
const kind=cards=>hands[Math.floor(best(cards)/15**5)];
function line(board,c,p){let r=board.findLastIndex(row=>row[c]===null);if(r<0)return [];
 for(let [x,y] of [[1,0],[0,1],[1,1],[1,-1]]){let cells=[r*7+c];for(let d of [-1,1])for(let i=d;board[r+i*y]?.[c+i*x]===p;i+=d)cells.push((r+i*y)*7+c+i*x);if(cells.length>=4)return cells}return []}
// STRATEGIES: trusted, reviewed functions only. No access to the match closure.
function sample(level){return v=>{
 if(v.game==='tank')return pilot(v,level);let {legal:l,me}=v;
 if(v.game==='dice')return v.pending+v.scores[me]>=30||v.pending>=[8,14,20][level]?'bank':'roll';
 if(v.game==='four'){
  let win=p=>l.find(c=>line(v.board,c,p).length);
  return win(me)??(level!==2?win(1-me):undefined)??(level===1?[3,2,4,1,5,0,6].find(c=>l.includes(c)):l[Math.floor(Math.random()*l.length)])
 }
 let [x,y]=v.hole.map(c=>ranks.indexOf(c[0])+2), strength=v.board.length?Math.floor(best(v.hole.concat(v.board))/15**5):x===y?2:Math.max(x,y)>=12||v.hole[0][1]===v.hole[1][1]?1:0;
 if(l.includes('raise')&&(strength>=2||Math.random()<[0,.12,.52][level]))return 'raise';
 if(!v.toCall)return 'check';
 return !strength&&v.toCall>=v.unit&&Math.random()<[.8,.35,.05][level]?'fold':'call'
}}

const bots={'Sample A':sample(0),'Sample B':sample(1),'Sample C':sample(2)};
function match(game,ids,first,finish){
 const n=ids.length,next=i=>(i+1)%n, poker=game==='poker',four=game==='four';
 const deck=poker?shuffle():[],holes=ids.map(()=>deck.splice(0,2)), players=ids.map(()=>({stack:100,bet:0,folded:false,action:''}));
 let turn=first, stage=0, increases=0, target=0, todo=new Set(), pot=0, pending=0, die=0, scores=ids.map(()=>0),board=four?Array.from({length:6},()=>Array(7).fill(null)):[],result=null,log=[],marked=[],shown=false;
 const street=()=>['Pre-flop','Flop','Turn','River'][stage],unit=()=>stage<2?2:4,alive=()=>ids.map((_,i)=>i).filter(i=>!players[i].folded);
 function pay(i,c){let p=players[i];p.stack-=c;p.bet+=c;pot+=c}
 if(poker){let sb=n===2?first:next(first),bb=next(sb);pay(sb,1);pay(bb,2);players[sb].action='SB';players[bb].action='BB';target=2;turn=next(bb);todo=new Set(alive());log.push(`${ids[sb]} posts 1 · ${ids[bb]} posts 2`)}
 function end(winners,why){if(result)return;
  if(poker){let order=winners.slice().sort((a,b)=>(a-first+n-1)%n-(b-first+n-1)%n);order.forEach((i,j)=>players[i].stack+=Math.floor(pot/order.length)+(j<pot%order.length?1:0))}
  result={winners,why};finish(winners.map(i=>ids[i]))
 }
 function view(){let v={game,me:turn,seats:n,first};
  if(four)return {...v,board:board.map(r=>r.slice()),legal:board[0].flatMap((x,i)=>x===null?[i]:[])};
  if(!poker)return {...v,scores:scores.slice(),pending,die,legal:pending?['roll','bank']:['roll']};
  let toCall=target-players[turn].bet;
  return {...v,hole:holes[turn].slice(),board:board.slice(),street:street(),players:players.map(p=>({...p})),pot,toCall,unit:unit(),increases,legal:[...(toCall?['call','fold']:['check']),...(increases<2?['raise']:[])]}
 }
 function move(a){if(result)return;let v=view(),i=turn,name=ids[i];if(!v.legal.includes(a))return;
  if(four){marked=line(board,a,i);board[board.findLastIndex(row=>row[a]===null)][a]=i;log.push(`${name} drops in column ${a+1}`);if(marked.length)return end([i],'Four in a row');if(!board[0].includes(null))return end([],'Board full');turn=next(i);return}
  if(!poker){if(a==='roll'){die=rand(6)+1;log.push(`${name} rolls ${die}`+(die===1?` · loses ${pending}`:''));if(die!==1){pending+=die;return}}
   else{scores[i]+=pending;log.push(`${name} banks ${pending}`);pending=0;if(scores[i]>=30)return end([i],'Reached 30 points')}
   pending=0;turn=next(i);return}
  let p=players[i];todo.delete(i);p.action=a==='raise'?`${target?'Raise':'Bet'} to ${target+unit()}`:a==='call'?`Call ${v.toCall}`:a==='fold'?'Fold':'Check';log.push(`${street()} · ${name}: ${p.action}`);
  if(a==='fold')p.folded=true;else{if(a==='raise'){target+=unit();increases++;todo=new Set(alive().filter(j=>j!==i))}pay(i,target-p.bet)}
  if(alive().length===1)return end(alive(),'Everyone else folded');
  if(!todo.size){if(stage===3){shown=true;let values=alive().map(j=>best([...holes[j],...board])),top=Math.max(...values);return end(alive().filter((j,k)=>values[k]===top),hands[Math.floor(top/15**5)])}
   board.push(...deck.splice(0,stage?1:3));stage++;target=increases=0;players.forEach(p=>{p.bet=0;if(!p.folded)p.action=''});todo=new Set(alive());turn=first}
  do{turn=next(turn)}while(!todo.has(turn))
 }
 function auto(){if(result||ids[turn]==='You')return;let v=view(),fallback=v.legal[0],a;try{a=bots[ids[turn]](v)}catch{}if(!view().legal.includes(a)){log.push('Invalid move · using default');a=fallback}move(a)}
 function display(){let v=view();delete v.hole;return {...v,ids:ids.slice(),result,log:log.slice(),marked,shown,cards:holes.map((h,i)=>ids[i]==='You'||shown&&!players[i].folded?h.slice():[])}}
 return {display,auto,play:a=>{if(ids[turn]==='You')move(a)}}
}

const maps={Delta:['...............','...##..~..##...','.......~.......','..~..#...#..~..','..~....#....~..','..~..#...#..~..','.......~.......','...##..~..##...','...............'],Quarry:['.....#...#.....','.##....~....##.','....#..~..#....','....#.....#....','...~~~...~~~...','....#.....#....','....#..~..#....','.##....~....##.','.....#...#.....']};
const dx=[0,1,0,-1],dy=[-1,0,1,0],same=(a,b)=>a.x===b.x&&a.y===b.y,step=(a,d)=>({x:a.x+dx[d],y:a.y+dy[d]});
function pilot({map,tanks,me},level){let a=tanks[me],b=tanks[1-me];
 let q=[a],seen=new Set();for(let z of q){let key=z.y*15+z.x;if(seen.has(key))continue;seen.add(key);
 for(let d of [1,3,0,2]){let p=step(z,d);if(map[p.y]?.[p.x]==='.')q.push({...p,via:z.via??d});
 while('.~'.includes(map[p.y]?.[p.x]||'!')){if(same(p,b)){
 if(z===a){if(!a.cool||Math.random()>[.2,.5,.1][level])return {dir:d,fire:true};let side=(d+(Math.random()<.5?1:3))%4;return {dir:side,move:true}}
 return {dir:z.via,move:true,fire:level===2}}
 p=step(p,d)}}}return {}}
// Direction, trigger and movement are sampled together once per tick.
function tankInput(keys){
 const dir=keys.filter(k=>k<4).at(-1),fire=keys.includes(4)||keys.includes(5);
 const stationary=keys.includes(4)||keys.includes(6);
 return {dir,move:dir!==undefined&&!stationary,fire};
}
function battle(ids,terrain,finish){let map=maps[terrain],tick=0,result=null,shots=[],log=[],tanks=[1,13].map((x,i)=>({x,y:4,dir:i?3:1,hp:3,cool:0}));
 const view=me=>({game:'tank',me,seats:2,tick,map:map.slice(),tanks:tanks.map(a=>({...a})),shots:shots.map(a=>({...a}))});
 function advance(input){if(result)return;
 let moves=ids.map((id,i)=>{try{let a=id==='You'?input:bots[id](view(i));return {dir:[0,1,2,3].includes(a.dir)?a.dir:tanks[i].dir,move:a.move===true,fire:a.fire===true}}catch{return {dir:tanks[i].dir}}});
 let dest=tanks.map((a,i)=>{let m=moves[i],p=step(a,m.dir);return m.move&&map[p.y]?.[p.x]==='.'&&!same(p,tanks[1-i])?p:a});
 tanks.forEach((a,i)=>{if(!same(...dest))Object.assign(a,dest[i]);a.dir=moves[i].dir;if(moves[i].fire&&!a.cool){shots.push({x:a.x,y:a.y,dir:a.dir,owner:i});a.cool=2}if(a.cool)a.cool--});
 for(let j=0;j<3;j++)shots=shots.filter(s=>{if(j)Object.assign(s,step(s,s.dir));if(!'.~'.includes(map[s.y]?.[s.x]||'!'))return false;let a=tanks[1-s.owner];if(!same(a,s))return true;a.hp=Math.max(0,a.hp-1);log.push(`${ids[s.owner]} hits · ${a.hp} HP left`);return false});
 tick++;if(tick>=120||tanks.some(a=>!a.hp)){let [a,b]=tanks.map(t=>t.hp),winners=a===b?[]:[a>b?0:1];result={winners,why:!a||!b?a===b?'Double knockout':'Knockout':a===b?'Equal health':'More health at time'};finish(winners.map(i=>ids[i]))}}
 return {advance,display:()=>({...view(0),ids:ids.slice(),result,log:log.slice()})}}


const $=id=>document.getElementById(id), colors=['#cbfa78','#ff946e','#a3c5ff'], style=i=>`style="--color:${colors[i]}"`, keys=Object.keys(bots), stats={},rules={poker:'100 virtual chips each hand. Blinds 1/2. Check, call, fold or raise. Up to two increases per street: 2 pre-flop and flop, 4 on turn and river. Best five of seven wins. Ties split the pot, not a win.',four:'Choose a column to drop a disc. Connect four horizontally, vertically or diagonally. A full board without a line is a draw.',dice:'Bank 30 points to win. Roll 2–6 to build your turn total. A 1 loses unbanked points and passes play. Bank to keep points and end your turn.',tank:'Move up to 4 tiles/s and fire up to 2 shells/s per tank. Water blocks tanks only. Stone blocks both. Three hits to knock out; higher HP wins after 30 seconds. Arrows or WASD drive. Hold Space (Fire) and choose a direction to turn and shoot in place. Hold Shift (Aim) to turn without firing, or F (Drive + fire) to shoot while moving. On touch, hold the action button first, then press a direction.'};
const SLUG={poker:'texas-holdem',four:'connect-four',dice:'dice-race',tank:'tank-duel'};
const ENGINE={ 'texas-holdem':'poker','connect-four':'four','dice-race':'dice','tank-duel':'tank' };
const ROOT=(document.body.dataset.arenaRoot||'.').replace(/\/$/,'');
const PAGE=document.body.dataset.arenaPage||'hub';
const LOCKED=ENGINE[document.body.dataset.arenaGame]||'';
let game=LOCKED||'poker',seats=['Sample B','Sample C','Sample A'],human=false,terrain='Delta',current,timer,paused=false,first=0,held=new Map(),tap=[];
const ids=()=>seats.filter(Boolean),tank=()=>game==='tank',score=()=>stats[game]??={draws:0};
function finish(names){if(!ids().every(id=>id==='You'||keys.includes(id)))return;let s=score();if(names.length===1)s[names[0]]=(s[names[0]]||0)+1;else s.draws++}
const cards=a=>`<div class="cards">${a.map(c=>!c?'<span class="card slot"></span>':c==='?'?'<span class="card back"></span>':`<span class="card ${'dh'.includes(c[1])?'red':''}">${c[0]==='T'?'10':c[0]}<b>${'♣♦♥♠'[suits.indexOf(c[1])]}</b></span>`).join('')}</div>`;
function field(v){return `<div class="field">${v.map.map((r,y)=>[...r].map((c,x)=>{let i=v.tanks.findIndex(t=>same(t,{x,y})),t=v.tanks[i];return `<div class="${c==='#'?'rock':c==='~'?'water':''}">${t?.hp?`<i class="vehicle" style="--color:${colors[i]};transform:rotate(${t.dir*90}deg)"></i>`:v.shots.some(s=>same(s,{x,y}))?'<i class="bullet"></i>':''}</div>`}).join('')).join('')}</div>`}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function gameHref(slug){return PAGE==='hub'?`${slug}/`:`../${slug}/`}
function markNav(){document.querySelectorAll('nav.games a').forEach(a=>{const on=PAGE!=='hub'&&a.dataset.game===SLUG[game];a.classList.toggle('on',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')})}
function setup(){clearTimeout(timer);current=null;paused=false;held.clear();tap=[];$('panel').className='';$('heading').textContent='Match setup';$('pace').hidden=tank();$('rules').textContent=rules[game];
 markNav();
 $('settings').innerHTML=`<div class="setup"><button data-mode="watch" class="${human?'':'chosen'}">Watch</button><button data-mode="play" class="${human?'chosen':''}">Take a seat</button></div><div id="picks">${seats.map((id,i)=>`<div class="row pick"><span class="icon" ${style(i)}>${['◆','▲','●'][i]}</span><select aria-label="Seat ${i+1}" data-seat="${i}" ${human&&!i?'disabled':''}>${(human&&!i?['You']:[...keys,...(i===2?['']:[])]).map(k=>`<option value="${k}" ${id===k?'selected':''}>${k||'Empty'}</option>`).join('')}</select></div>`).join('')}</div>${tank()?`<label class="row">Map<select id="terrain">${Object.keys(maps).map(m=>`<option ${terrain===m?'selected':''}>${m}</option>`).join('')}</select></label>`:''}<p>Optional practice · local sample strategies, not named models</p>`;render()}
function render(){document.body.classList.toggle('running',!!current);let names=ids(),v=current?.display()||(tank()?battle(names,terrain,finish).display():{}),end=v.result,live=current&&!end,my=live&&names[v.me]==='You',poker=game==='poker';
 $('ties').textContent=score().draws;$('wins').innerHTML=names.map((id,i)=>`<span><i ${style(i)}></i>${id}<b>${score()[id]||0}</b></span>`).join('');
 let seat=(id,i)=>{let p=v.players?.[i],sub=poker?`${p?.stack??100} chips${p?.action?' · '+p.action:''}`:tank()?`${v.tanks[i].hp} HP`:game==='dice'?`${v.scores?.[i]||0} pts`:'';
 return `<div class="seat ${p?.folded?'dim':''} ${(end?end.winners.includes(i):live&&!tank()&&v.me===i)?'active':''}">${poker?cards(v.cards?.[i]?.length?v.cards[i]:['?','?']):''}<div><i ${style(i)}></i>${id}${poker&&current&&i===v.first?' Ⓓ':''}<em>${sub}</em>${poker&&v.shown&&!p.folded?`<em>${kind([...v.cards[i],...v.board])}</em>`:''}</div></div>`};
 let top=`<div class="names">${names.map(seat).slice(poker?1:0).join('')}</div>`,content='';
 if(poker)content=`<div class="center"><div class="tag"><span class="chip"></span>${current?`${end?'Final pot':'Pot'} · ${v.pot}`:'Texas Hold’em'}</div>${cards(current?[...v.board,...Array(5-v.board.length).fill(null)]:['As','Th','7c',null,null])}<small>${!current?'Sample flop · Blinds 1/2':v.street+(human&&v.board.length&&!v.players[0].folded?' · '+kind([...v.cards[0],...v.board]):'')}</small></div><div class="names">${seat(names[0],0)}</div>`;
 if(game==='four')content=`<div class="grid">${Array.from({length:7},(_,c)=>`<button aria-label="Column ${c+1}" data-col="${c}" ${my&&v.legal.includes(c)?'':'disabled'}>${c+1}${Array.from({length:6},(_,r)=>`<span class="${v.marked?.includes(r*7+c)?'win':''}" style="--color:${colors[v.board?.[r][c]]||'#205448'}"></span>`).join('')}</button>`).join('')}</div>`;
 if(game==='dice')content=`<div class="center"><small>${v.die?'Last roll':'First to 30'}</small><div class="die">${'⚀⚁⚂⚃⚄⚅'[(v.die||5)-1]}</div><div class="huge">+${v.pending||0}</div><small>Unbanked</small></div>`;
 if(tank())content=field(v)+`<small>${terrain} · ${Math.ceil(30-v.tick/4)}s · 4 tiles/s · 2 shots/s</small>`;
 $('surface').className=poker?'felt':'';$('surface').innerHTML=top+content;
 let title=!current?(human?'Ready to play':'Ready to watch'):end?(end.winners.length===1?names[end.winners[0]]+(names[end.winners[0]]==='You'?' win!':' wins!'):end.winners.length?'Split pot · Draw':'Draw'):paused?'Paused':tank()?human?'Drive & fire':'In battle':my?'Your turn':names[v.me]+' to move';
 let note=!current?(poker?'Fresh deal · 100 chips each':tank()?'Shells cross water':'Practice match'):end?end.why:game==='four'&&my?'Pick a column':v.log.at(-1)||'Match started';
 let buttons=!live?`<button id="start" class="primary">${current?'Play again':poker?'Deal cards':'Start match'} →</button>`:my&&!tank()?game==='four'?'':v.legal.map(a=>`<button data-action="${a}" class="${['call','check','roll'].includes(a)?'primary':''}">${({call:`Call ${v.toCall}`,raise:`${v.players?.[v.me].bet+v.toCall?'Raise':'Bet'} +${v.unit}`,fold:'Fold',check:'Check',roll:'Roll',bank:'Bank '+v.pending})[a]}</button>`).join(''):`<button id="pause">${paused?'Resume':'Pause'}</button>`;
 $('actions').innerHTML=`<div>${title}<em>${note}</em></div>${end?'<button id="change">Setup</button>':''}${buttons}`;$('pad').hidden=!(tank()&&my&&!paused);
 if(current){$('heading').textContent=end?'Result':'Match log';$('settings').innerHTML=`<button id="cancel">${end?'Change seats or game':'Leave without scoring'}</button><div class="log">${[...v.log].reverse().map(x=>`<div>${esc(x)}</div>`).join('')}</div>`}
 document.documentElement.dataset.game=JSON.stringify({game,live:!!live,me:v.me,result:end,legal:v.legal,board:v.board,tanks:v.tanks,shots:v.shots,tick:v.tick,scores:v.scores,wins:score()});
 clearTimeout(timer);if(live&&!paused&&(tank()||!my))timer=setTimeout(()=>{if(tank()){let command=tankInput([...held.values(),...tap]);tap=[];current.advance(command)}else current.auto();render()},tank()?250:+$('pace').value)
}

function resetSeats(){seats=[human?'You':'Sample B','Sample C'];if(!tank()&&game!=='four')seats.push('Sample A');first=0;setup()}
document.addEventListener('change',e=>{let b=e.target,i=Number(b.dataset.seat);if(b.id==='terrain'){terrain=b.value;setup()}else if(b.id==='replay-match'){showMatch(+b.value)}else if(Number.isInteger(i)){
 let j=seats.indexOf(b.value);if(j>=0&&j!==i)seats[j]=seats[i]||keys.find(k=>!seats.includes(k));seats[i]=b.value;setup()}});
document.addEventListener('click',e=>{let b=e.target.closest('button');if(!b||b.disabled)return;let d=b.dataset;
 if(d.mode){human=d.mode==='play';resetSeats()}
 else if(['cancel','change'].includes(b.id))setup();
 else if(b.id==='start'){held.clear();tap=[];paused=false;current=tank()?battle(ids(),terrain,finish):match(game,ids(),first%ids().length,finish);first++;$('panel').className='live';render()}
 else if(b.id==='pause'){paused=!paused;held.clear();tap=[];render()}
 else if(d.action||d.col!==undefined){current.play(d.action||Number(d.col));render()}
 else if(b.id==='replay-prev-match'){showMatch((replayState.index-1+replayState.matches.length)%replayState.matches.length)}
 else if(b.id==='replay-next-match'){showMatch((replayState.index+1)%replayState.matches.length)}
});
const drive=(id,n)=>{if(!held.has(id)){held.set(id,n);tap.push(n)}};
$('pad').onpointerdown=e=>{let b=e.target;if(b.dataset.dir!==undefined){e.preventDefault();b.setPointerCapture(e.pointerId);drive(e.pointerId,+b.dataset.dir)}};
window.onpointerup=window.onpointercancel=e=>held.delete(e.pointerId);
window.onkeydown=e=>{if($('pad').hidden)return;let d={KeyW:0,KeyD:1,KeyS:2,KeyA:3,ArrowUp:0,ArrowRight:1,ArrowDown:2,ArrowLeft:3,Space:4,KeyF:5,ShiftLeft:6,ShiftRight:6}[e.code];if(d!==undefined){e.preventDefault();drive(e.code,d)}};
window.onkeyup=e=>held.delete(e.code);window.onblur=()=>{held.clear();tap=[]};

let replayState={matches:[],index:0,turn:0};
let replayTimer=null;
function fmtRate(m){if(!m||!m.matches)return '—';const r=typeof m.winRate==='number'?m.winRate:(m.wins||0)/m.matches;return (r*100).toFixed(1)+'%'}
function winnerLabel(match){
 if(match.winner==null||match.winner==='')return 'draw';
 const players=match.players||[];
 const bySeat=players.find(p=>String(p.seat)===String(match.winner));
 if(bySeat)return bySeat.modelName||bySeat.modelId||('seat '+match.winner);
 const byId=players.find(p=>p.modelId===match.winner);
 if(byId)return byId.modelName||byId.modelId;
 return String(match.winner)
}
function renderLeaderboard(data){
 const box=$('leaderboard'); if(!box)return;
 const models=Array.isArray(data?.models)?data.models:[];
 if(!models.length){box.innerHTML=`<h2>Published model results</h2><div class="empty-state">No published model results are available yet. No leaderboard numbers are shown until a match file includes recorded results.</div>`;return}
 const gameSlug=LOCKED?document.body.dataset.arenaGame:'';
 const rows=models.map(m=>{
  const g=gameSlug?(m.byGame&&m.byGame[gameSlug]?m.byGame[gameSlug]:{wins:0,losses:0,draws:0,matches:0}):null;
  const src=g||m.overall||{};
  return `<tr><td>${esc(m.name||m.id)}</td><td>${esc(m.provider||'')}</td><td>${src.wins??'—'}</td><td>${src.losses??'—'}</td><td>${src.draws??'—'}</td><td>${src.matches??'—'}</td><td>${g?fmtRate({...g,winRate:g.matches?(g.wins||0)/g.matches:undefined}):fmtRate(m.overall)}</td></tr>`
 }).join('');
 const scope=gameSlug?'this game’s published matches':'23 completed matches across 4 games';
 box.innerHTML=`<h2>Published model results</h2><p class="note">Updated ${esc(data.updatedAt||'unknown')}. Figures come only from <code>arena/data/leaderboard.json</code>.</p><p class="note">This leaderboard covers ${scope} via OpenRouter. All five models ran at reasoning effort max.</p><div style="overflow:auto"><table class="lb"><thead><tr><th>Model</th><th>Provider</th><th>Wins</th><th>Losses</th><th>Draws</th><th>Matches</th><th>Win rate</th></tr></thead><tbody>${rows}</tbody></table></div>`
}
function modelName(match,seat){
 const p=(match.players||[]).find(x=>String(x.seat)===String(seat));
 return p?.modelName||p?.modelId||('Seat '+seat)
}
function actionLabel(game,turn){
 const raw=typeof turn.action==='string'?turn.action:JSON.stringify(turn.action??'');
 if(game==='texas-holdem'){
  const recorded=turn.stateSnapshot?.players?.[turn.seat]?.action;
  if(recorded)return recorded;
  return raw?raw[0].toUpperCase()+raw.slice(1):'No action recorded'
 }
 if(game==='connect-four'){
  const m=String(raw).match(/(\d+)/);
  return m?`Dropped a disc in column ${Number(m[1])+1}`:raw||'No action recorded'
 }
 if(game==='dice-race'){
  if(raw==='roll')return 'Rolled the die';
  if(raw==='bank')return 'Banked the turn total';
  return raw||'No action recorded'
 }
 if(game==='tank-duel'){
  const bits=String(raw).split(/\s+/).filter(Boolean);
  const dir=bits.find(x=>['up','right','down','left'].includes(x));
  const parts=[];
  if(dir)parts.push(`faced ${dir}`);
  if(bits.includes('move'))parts.push('moved');
  if(bits.includes('fire'))parts.push('fired');
  return parts.length?parts.join(', ').replace(/^./,c=>c.toUpperCase()):(raw||'No action recorded')
 }
 return raw||'No action recorded'
}
function resultLabel(game,match,turn){
 const snap=turn.stateSnapshot||{};
 const result=snap.result;
 if(result){
  const winners=result.winners||[];
  if(!winners.length)return `Draw: ${result.why||'no winner'}`;
  return `${winners.map(i=>modelName(match,i)).join(' and ')} won: ${result.why||'match over'}`
 }
 if(game==='texas-holdem'){
  const next=snap.nextToAct;
  const nextText=next==null?'No seat left to act':`${modelName(match,next)} is next to act`;
  return `${snap.street||'Hand in progress'}. Pot is ${snap.pot??'—'} chips. ${nextText}.`
 }
 if(game==='connect-four'){
  const next=snap.nextToAct;
  return next==null?'The board is waiting for the next recorded turn.':`${modelName(match,next)} is next to act.`
 }
 if(game==='dice-race'){
  const scores=snap.scores||[];
  const die=snap.die?` Die shows ${snap.die}.`:'';
  return `Scores ${scores[0]??'—'}–${scores[1]??'—'}. Unbanked total ${snap.pending??0}.${die}`
 }
 if(game==='tank-duel'){
  const tanks=snap.tanks||[];
  const hp=tanks.map((t,i)=>`${modelName(match,i)} has ${t.hp} HP`).join('. ');
  return `Tick ${snap.tick??'—'}. ${hp}.`
 }
 return 'The published snapshot has no result text.'
}
function renderPublishedBoard(match,turn){
 const game=match.game||document.body.dataset.arenaGame||'';
 const snap=turn?.stateSnapshot||{};
 if(game==='texas-holdem'){
  const holes=snap.holes||[];
  const seats=(match.players||[]).map((p,i)=>`<div class="seat ${snap.nextToAct===p.seat?'active':''}"><div><i style="--color:${colors[i]}"></i>${esc(p.modelName||p.modelId)}<em>${esc(snap.players?.[i]?.stack??'—')} chips${snap.players?.[i]?.action?' · '+esc(snap.players[i].action):''}</em></div>${cards(holes[i]||['?','?'])}</div>`).join('');
  return `<div class="board-play felt-plain"><div class="names">${seats}</div><div class="center"><div class="tag">Pot · ${esc(snap.pot??'—')}</div>${cards([...(snap.board||[]),...Array(Math.max(0,5-(snap.board||[]).length)).fill(null)])}<small>${esc(snap.street||'Published hand')}</small></div></div>`
 }
 if(game==='connect-four'){
  const board=snap.board||Array.from({length:6},()=>Array(7).fill(null));
  const marked=snap.marked||[];
  return `<div class="board-play"><div class="grid replay-grid">${Array.from({length:7},(_,c)=>`<div class="col">${c+1}${Array.from({length:6},(_,r)=>`<span class="${marked.includes(r*7+c)?'win':''}" style="--color:${board[r]?.[c]==null?'#2a4158':colors[board[r][c]]}"></span>`).join('')}</div>`).join('')}</div></div>`
 }
 if(game==='dice-race'){
  const scores=snap.scores||[0,0];
  return `<div class="board-play center"><div class="names">${(match.players||[]).map((p,i)=>`<div class="seat ${snap.nextToAct===p.seat?'active':''}"><i style="--color:${colors[i]}"></i>${esc(p.modelName||p.modelId)}<em>${esc(scores[i]??0)} pts</em></div>`).join('')}</div><small>${snap.die?'Last roll':'First to 30'}</small><div class="die">${'⚀⚁⚂⚃⚄⚅'[(snap.die||1)-1]}</div><div class="huge">+${esc(snap.pending??0)}</div><small>Unbanked</small></div>`
 }
 if(game==='tank-duel'){
  const terrain=snap.terrain||'Delta';
  const view={map:maps[terrain]||maps.Delta,tanks:snap.tanks||[],shots:snap.shots||[]};
  return `<div class="board-play">${field(view)}<small>${esc(terrain)} · tick ${esc(snap.tick??'—')}</small></div>`
 }
 return `<div class="board-play"><p>No board renderer for this game.</p></div>`
}
function renderReplays(payloads){
 stopReplayPlayback();
 const box=$('replays');
 const matches=payloads.flatMap(p=>(p.matches||[]).map(m=>({...m,game:p.game||m.game})));
 replayState={matches,index:0,turn:0};
 if(!matches.length){
  if($('match-board'))$('match-board').innerHTML='<div class="empty-state">No published model replays are available yet.</div>';
  if(box)box.innerHTML=`<h2>Match list</h2><div class="empty-state">No published model replays are available yet.</div>`;
  return
 }
 const opts=matches.map((m,i)=>`<option value="${i}">${esc((m.players||[]).map(p=>p.modelName||p.modelId).join(' vs '))} · ${esc(m.game||'')}</option>`).join('');
 if(box)box.innerHTML=`<h2>Choose a published match</h2><p class="note">${matches.length} recorded match${matches.length===1?'':'es'} from static JSON. The selected replay plays itself. Switch matches to watch another recorded game. The board above shows the model, the action, and the result.</p><div class="replay-toolbar"><label>Match <select id="replay-match">${opts}</select></label></div>`;
 showMatch(0)
}
function keepScroll(fn){const y=window.scrollY;fn();window.scrollTo(0,y)}
function stopReplayPlayback(){clearTimeout(replayTimer);replayTimer=null}
function replayDelay(match,atEnd){
 if(atEnd)return 2400;
 const n=(match.turns||[]).length;
 if(match.game==='tank-duel'||n>40)return 320;
 if(n>20)return 700;
 if(match.game==='texas-holdem')return 1400;
 return 1100
}
function startReplayPlayback(){
 stopReplayPlayback();
 const m=replayState.matches[replayState.index];
 if(!m)return;
 const n=(m.turns||[]).length;
 if(!n)return;
 const atEnd=replayState.turn>=n-1;
 replayTimer=setTimeout(()=>{
  if(atEnd){
   const next=replayState.matches.length? (replayState.index+1)%replayState.matches.length : 0;
   showMatch(next);
   return
  }
  keepScroll(()=>{replayState.turn+=1;paintReplay()});
  startReplayPlayback()
 },replayDelay(m,atEnd))
}
function showMatch(i){stopReplayPlayback();keepScroll(()=>{replayState.index=i;replayState.turn=0;paintReplay()});startReplayPlayback()}
function paintReplay(){
 const m=replayState.matches[replayState.index]; if(!m)return;
 const turns=m.turns||[]; const t=turns[replayState.turn];
 const board=$('match-board');
 if(board){
  if(!t){board.innerHTML='<div class="empty-state">This match has no published turns.</div>';return}
  const model=modelName(m,t.seat);
  const playing=replayState.turn<turns.length-1?'Playing':'Match complete';
  board.innerHTML=`<div class="match-layout">${renderPublishedBoard(m,t)}<aside class="board-facts"><p class="fact-kicker">Published turn ${esc(replayState.turn+1)} of ${esc(turns.length)} · ${esc(playing)}</p><p><span>Model</span><strong>${esc(model)}</strong></p><p><span>Action</span><strong>${esc(actionLabel(m.game,t))}</strong></p><p><span>Result</span><strong>${esc(resultLabel(m.game,m,t))}</strong></p><p class="replay-status">This published replay plays automatically. Switch matches to watch another recorded game.</p><div class="replay-toolbar"><button type="button" id="replay-prev-match">Previous match</button><button type="button" id="replay-next-match">Next match</button></div></aside></div>`
 }
 const view=$('replay-view');
 if(view){
  const players=(m.players||[]).map(p=>`Seat ${esc(p.seat)}: ${esc(p.modelName||p.modelId)}`).join(' · ');
  view.innerHTML=`<div class="turn-card"><strong>${esc(m.summary||m.id||'Published match')}</strong><div>${players}</div><div>Winner: ${esc(winnerLabel(m))}</div></div>`
 }
 const sel=$('replay-match'); if(sel)sel.value=String(replayState.index)
}
const DATA_VERSION='20261224-max23';
async function loadJson(path){try{const r=await fetch(`${path}?v=${DATA_VERSION}`,{cache:'no-store'});if(!r.ok)return null;return await r.json()}catch{return null}}
async function loadPublished(){
 if($('leaderboard'))$('leaderboard').innerHTML='<h2>Published model results</h2><div class="empty-state">Loading published results…</div>';
 if($('replays'))$('replays').innerHTML='<h2>Match replays</h2><div class="empty-state">Loading published replays…</div>';
 const lb=await loadJson(`${ROOT}/data/leaderboard.json`);
 renderLeaderboard(lb||{models:[]});
 const slugs=LOCKED?[document.body.dataset.arenaGame]:['texas-holdem','connect-four','dice-race','tank-duel'];
 const payloads=(await Promise.all(slugs.map(slug=>loadJson(`${ROOT}/data/replays/${slug}.json`)))).filter(Boolean);
 renderReplays(payloads)
}

if($('surface'))resetSeats();
loadPublished();
})();
