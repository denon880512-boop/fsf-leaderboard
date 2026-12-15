const $=id=>document.getElementById(id),uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')
const [host,key]=location.hash.slice(1).split('/'),phone=!!(host&&key),storageKey=location.pathname+'FSF1'
let state=phone?null:JSON.parse(localStorage.getItem(storageKey))||{players:[],mode:'k',v:0},peer,secret=uid(),link,clients=new Set(),editing='',pending=false,pg=0,timer,hide,ready=false
const pad=n=>String(n).padStart(2,'0'),time=x=>x.t==null?'--:--':pad(Math.floor(x.t/60))+':'+pad(x.t%60)
function cmp(a,b){return (state.mode==='p'&&b.p-a.p)||b.k-a.k||(a.t??9999)-(b.t??9999)||b.p-a.p}
function ranked(){let r=0;return [...state.players].sort(cmp).map((x,i,a)=>({...x,r:i&&!cmp(a[i-1],x)?r:r=i+1}))}
function pages(){return Math.max(1,Math.ceil((state.players.length-1)/7))}
function draw(old=[]){
 let a=ranked(),top=a[0],win=top&&(top.id!==old[0]?.id||old[1]?.r===1)&&old.length&&top.r!==a[1]?.r
 let visible=[top,...a.slice(1+7*pg,8+7*pg)],box=$('rows')
 spotlight(top,a[1]?.r===1);box.replaceChildren()
 for(let i=0;i<8;i++){
 let x=visible[i],el=document.createElement('div')
 el.className='line row '+(!x?'ghost':x.r===1?'first':'')
 el.style.top=i*12.5+'%'
 let data=x?[pad(x.r),x.n,x.k,time(x),x.p]:[pad(i?i+1+7*pg:1),i===0?'等待首位玩家':'—','—','—','—']
 data.forEach((v,j)=>{let cell=document.createElement(['b','span','strong','span','span'][j]);cell.textContent=v;el.append(cell)})
 box.append(el)
 if(x&&old.length){
 let prev=old.findIndex(y=>y.id===x.id)
 if(prev<0||prev>7)prev=8
 if(prev!==i)el.animate([{transform:'translateY('+((prev-i)*108)+'%)',opacity:.25},{transform:'none',opacity:1}],{duration:win&&!i?950:640,easing:'cubic-bezier(.2,.8,.2,1)'})
 if(win&&!i){el.style.zIndex=3;el.classList.add('flash')}
 }
 }
 $('total').textContent='PLAYERS / '+pad(a.length)
 $('mode').textContent=(state.mode==='p'?'积分优先':'击杀优先')+(a[1]?.r===1?' · 并列第一':'')
 $('page').textContent=pad(pg+1)+' / '+pad(pages())
 if(win){$('banner').textContent='新榜首　//　'+top.n;$('banner').hidden=false;clearTimeout(hide);hide=setTimeout(()=>$('banner').hidden=true,2200)}
}
function render(old=[]){banner.hidden=true;
 if(!phone){pg=0;draw(old);clearInterval(timer);timer=setInterval(()=>{if(pages()>1){pg=(pg+1)%pages();draw()}},8500)}
 $('sort').value=state.mode;$('list').replaceChildren()
 for(let x of ranked()){
 let b=document.createElement('button');b.textContent='#'+x.r+'　'+x.n+'　'+x.k+' 杀 · '+time(x)+' · '+x.p+' 分'
 b.onclick=()=>{$('pair').open=true;editing=x.id;$('nick').value=x.n;$('kills').value=x.k;$('points').value=x.p;$('mins').value=x.t==null?'':Math.floor(x.t/60);$('secs').value=x.t==null?'':x.t%60;$('save').textContent='更新成绩';$('del').hidden=false;$('msg').textContent='';$('nick').focus();window.scrollTo(0,0)}
 $('list').append(b)
 }
}
function clearInput(){editing='';$('form').reset();$('del').hidden=true;$('save').textContent='添加成绩'}
function lock(){for(let id of ['sort','save','reset','del','download'])$(id).disabled=pending||!state||(phone&&!ready)}
const local=location.protocol==='file:', mobile=innerWidth<700||/Android|iPhone|iPad/i.test(navigator.userAgent)
const room=uid().slice(0,10)
let pin=uid().slice(0,10),watchdog
function indicate(){
 $('signal').textContent=clients.size?'● 手机已连接':local?'本地大屏':'手机未连接'
 $('signal').style.fontSize='min(1.8vh,2.5vw)'
}
$('go').onclick=()=>{
 let s=$('code').value.replace(/[-\s]/g,'').toLowerCase()
 if(!/^[0-9a-f]{20}$/.test(s))return $('hint').textContent='请输入完整的 20 位配对码'
 location.hash='fsf-'+s.slice(0,10)+'/'+s.slice(10)
 location.reload()
}
function reply(err){clearTimeout(watchdog);pending=false;lock();$('msg').textContent=err||(phone?'电脑已确认 · 第 '+state.v+' 次更新':'仅保存到本机榜单 · 未向其他电脑发送');if(!err)clearInput()}
function apply(m,c){
 let error='',old=ranked(),s=structuredClone(state),x=m.x
 if(m.v!==s.v)error='榜单有变动，请核对后重试'
 else if(m.op==='mode'&&['p','k'].includes(x))s.mode=x
 else if(m.op==='reset')s.players=[]
 else if(m.op==='del')s.players=s.players.filter(y=>y.id!==x)
 else if(m.op==='save'&&x&&typeof x.n==='string'&&x.n.trim()&&x.n.length<=20&&[x.k,x.p,x.t??0].every(n=>Number.isInteger(n)&&n>=0)&&x.k<=40&&x.p<=999999&&x.t<=5999){
 let i=s.players.findIndex(y=>y.id===x.id)
 if(s.players.some(y=>y.id!==x.id&&y.n.toLowerCase()===x.n.toLowerCase()))error='名称已存在，请点击列表中的玩家修改'
 else if(x.id&&i<0)error='玩家已删除，请清空输入后重新添加'
 else if(i<0)s.players.push({...x,id:uid()})
 else s.players[i]=x
 }else error='请检查姓名和分数'
 if(!error){s.v++;try{localStorage.setItem(storageKey,JSON.stringify(s))}catch{error='本地保存失败，请检查浏览器存储'}}
 if(!error){state=s;render(old);for(let d of clients)if(d!==c&&d.open)d.send({state})}
 if(c)c.send({state,ack:true,error});else reply(error)
}
function submit(op,x){
 if(pending||!state)return
 let m={op,x,v:state.v}
 if(!phone)return apply(m)
 if(!ready||!link?.open)return $('msg').textContent='连接中，请稍后重试'
 pending=true;lock();$('msg').textContent='同步中…';link.send(m)
 let l=link;clearTimeout(watchdog);watchdog=setTimeout(()=>{if(pending&&l===link)drop()},8000)
}
$('form').onsubmit=e=>{e.preventDefault();let val=id=>$(id).value
 if(!val('kills')&&!val('points'))return $('msg').textContent='请输入击杀或积分'
 submit('save',{id:editing,n:val('nick').trim(),k:+val('kills'),p:+(val('points')||val('kills')),t:val('mins')||val('secs')?+val('mins')*60+Number(val('secs')):null})}
$('cancel').onclick=()=>{clearInput();$('msg').textContent=''}
$('sort').onchange=e=>submit('mode',e.target.value)
$('del').onclick=()=>confirm('删除该成绩？')&&submit('del',editing)
$('reset').onclick=()=>prompt('输入“清空”删除全部成绩，建议先导出')==='清空'&&submit('reset')
$('download').onclick=()=>{let a=document.createElement('a');a.download='FSF-'+Date.now()+'.csv';a.href=URL.createObjectURL(new Blob(['\ufeff排名,玩家,击杀,用时,积分\r\n'+ranked().map(x=>[x.r,'"'+x.n.replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"',x.k,time(x),x.p].join(',')).join('\r\n')],{type:'text/csv'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
function panel(on){$('panel').hidden=!on;$('board').hidden=on;$('pair').open=on&&!phone&&!clients.size;$('banner').hidden=true}
let taps=0,last=0
$('logo').onclick=()=>{if(Date.now()-last>1600)taps=0;last=Date.now();if(++taps===15){taps=0;panel(true);if(!peer)start()}}
$('back').onclick=()=>panel(false)
const statusText=t=>$('status').textContent=t
let base=local?'':location.href.split('#')[0]
$('urlbox').hidden=!local
$('make').onclick=()=>{
 try{
 let u=new URL($('published').value.trim())
 if(u.protocol!=='https:'||u.hostname==='github.com'||u.username||u.password)throw Error()
 u.hash='';base=u.href;$('urlerror').textContent='';qr()
 }catch{$('urlerror').textContent='请填写以 https:// 开头的已发布网页地址，不能使用 GitHub 仓库地址。'}
}
function qr(){
 $('pin').textContent=(room+pin).toUpperCase().match(/.{5}/g).join('-');if(!base)return;let q=qrcode(0,'M');q.addData(base+'#fsf-'+room+'/'+secret);q.make();$('qr').innerHTML=q.createImgTag(5)
}
$('revoke').onclick=()=>{secret=uid();pin=uid().slice(0,10);for(let c of clients)c.close();clients.clear();indicate();qr();statusText('已更换配对码')}
function drop(){let c=link;link=null;ready=false;if(pending)reply('未收到确认，请重连后核对榜单');lock();c?.close();statusText('尚未连上大屏 · 正在重试。电脑刷新后请重新扫码，连接超时可尝试换用热点。')}
function connect(){
 if(!peer?.open||link)return
 let c=link=peer.connect(host,{reliable:true,metadata:{key}})
 c.on('data',m=>{if(c!==link)return;ready=true;state=m.state;render();statusText('● 大屏已连接');if(m.ack)reply(m.error);lock()})
 for(let ev of ['error','close'])c.on(ev,()=>{if(c===link)drop()})
 setTimeout(()=>{if(c===link&&!ready)drop()},10000)
}
function start(){
 if(!phone)qr();if(typeof Peer==='undefined')return statusText('配对组件未加载，请检查 peer.js')
 statusText(phone?'正在连接大屏…':'仅操作本机 · 正在获取配对码…');peer=phone?new Peer():new Peer('fsf-'+room)
 peer.on('open',()=>{if(phone)connect();else{statusText(clients.size?'● 手机已连接':'等待手机连接 · 扫码或输入配对码');qr()}})
 peer.on('connection',c=>{
 if(phone||![secret,pin].includes(c.metadata?.key)){c.on('open',()=>c.close());return}
 c.on('open',()=>{if(![secret,pin].includes(c.metadata.key))return c.close();clients.add(c);indicate();c.send({state});statusText('● 手机已连接')})
 c.on('data',m=>{if(clients.has(c))apply(m,c)})
 c.on('close',()=>{clients.delete(c);indicate();if(!clients.size)statusText('等待手机连接')})
 })
 peer.on('error',()=>{if(!ready)statusText(phone?'配对失败，请检查网络或重新扫描电脑上的二维码':'仅操作本机 · 配对服务不可用，请检查网络')})
 setInterval(()=>{if(peer.disconnected&&!peer.destroyed)peer.reconnect();if(phone)connect()},3500)
}
$('join').hidden=phone||local
indicate()
if(!phone&&mobile&&!local){
 $('controls').hidden=true
 $('pair').open=false
 let b=document.createElement('button')
 b.textContent='仅管理本机榜单（不发送到电脑）'
 b.onclick=()=>{$('controls').hidden=false;$('pair').hidden=false;b.hidden=true}
 $('join').append(b)
}
if(phone){panel(true);$('back').hidden=$('pair').hidden=true;lock();start()}else render()

function spotlight(top,tie){
 const art=[['f703c46f',148,55,-1,3],['3e952df5',150,53,1,-6],['4345f5f9',139,50,1,6],['24f3e67e',138,69,1,-4],['53528b07',140,48,1,-9],['7dcf17e6',145,60,-1,5]]
 const [id,h,l,d,y]=art[Math.max(0,state.players.findIndex(p=>p.id===top?.id))%art.length]
 const img=$('agent')
 img.src=id+'.png'
 img.style.cssText='height:'+h+'%;left:'+l+'%;top:'+y+'%;transform:translateX(-50%) scaleX('+d+')'
 $('label').textContent=top?(tie?'并列榜首':'当前榜首')+'   /   TOP 01':'无畏契约   /   DEATHMATCH'
 $('leader').textContent=top?top.n:'虚位以待'
 $('leader').style.fontSize=top?.n.length>10?'2.45vw':''
 $('stats').textContent=top?top.k+' 击杀　 /　 '+time(top)+'　 /　 '+top.p+' 分':'FSF 瞬界 × 蘑菇电竞'
}


