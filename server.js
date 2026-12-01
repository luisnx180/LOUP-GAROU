const express=require("express"),http=require("http"),crypto=require("crypto");
const {Server}=require("socket.io");
const app=express(),server=http.createServer(app),io=new Server(server);
const PORT=process.env.PORT||3000;
const CREATE_CODE=process.env.ROOM_CREATION_CODE||"Lmexici180";
app.use(express.static("public"));
app.get("/health",(_,res)=>res.json({ok:true}));

const ROLES=[
["villageois","SV","القروي","village"],["voyante","Voyante","العرافة","village"],
["sorciere","Sorcière","الساحرة","village"],["chasseur","Chasseur","الصياد","village"],
["cupidon","Cupidon","كيوبيد","village"],["petiteFille","Petite Fille","الطفلة الصغيرة","village"],
["ancien","Ancien","العجوز","village"],["salvateur","Salvateur","الحامي","village"],
["idiotVillage","Idiot du Village","أحمق القرية","village"],["corbeau","Corbeau","الغراب","village"],
["renard","Renard","الثعلب","village"],["boucEmissaire","Bouc Émissaire","كبش الفداء","village"],
["servanteDevouee","Servante Dévouée","الخادمة الوفية","village"],["comedien","Comédien","الممثل","village"],
["chevalierRouille","Chevalier à l’Épée Rouillée","الفارس ذو السيف الصدئ","village"],
["montreurOurs","Montreur d’Ours","مروض الدببة","village"],["jugeBegue","Juge Bègue","القاضي المتلعثم","village"],
["villageoisVillageois","Villageois-Villageois","القروي الحقيقي","village"],
["gardeChampetre","Garde Champêtre","حارس القرية","village"],["deuxSoeurs","Deux Sœurs","الأختان","village"],
["troisFreres","Trois Frères","الإخوة الثلاثة","village"],["chienLoup","Chien-Loup","الكلب الذئب","village"],
["loupGarou","Loup","المستذئب","wolves",true],
["grandMechantLoup","Grand Méchant Loup","الذئب الشرير الكبير","wolves",true],
["infectPereLoups","Infect Père des Loups","أبو الذئاب المعدي","wolves",true],
["loupBlanc","Loup Blanc","الذئب الأبيض","wolves",true],
["loupGarouNoir","Loup Noir","الذئب الأسود","wolves",true],
["joueurFlute","Joueur de Flûte","عازف الناي","independent"],
["ange","Ange","الملاك","independent"],["enfantSauvage","Enfant Sauvage","الطفل المتوحش","independent"],
["pyromane","Pyromane","مشعل الحرائق","independent"],
["abominableSectaire","Abominable Sectaire","الطائفي البغيض","independent"],
["voleur","Voleur","السارق","special"]
].map(([key,fr,ar,group,wolf=false])=>({key,fr,ar,group,wolf}));
const ROLE_MAP=Object.fromEntries(ROLES.map(r=>[r.key,r]));
const WOLVES=new Set(ROLES.filter(r=>r.wolf).map(r=>r.key));
const rooms=new Map();
const cleanName=v=>String(v||"").trim().replace(/\s+/g," ").slice(0,22);
const cleanToken=v=>String(v||"").slice(0,100);
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=crypto.randomInt(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;};
function code(){let c;do{c=crypto.randomBytes(3).toString("hex").toUpperCase();}while(rooms.has(c));return c;}
function pub(r){return {code:r.code,targetPlayers:r.targetPlayers,started:r.started,players:[...r.players.values()].map(p=>({id:p.token,name:p.name,connected:!!p.socketId})),roleCounts:r.roleCounts};}
function update(r){io.to(r.code).emit("room:update",pub(r));}
function sendRoleReady(r,p){if(!p.socketId)return;io.to(p.socketId).emit("game:role-ready",{narratorName:r.hostName});}
function rolePayload(r,p){
 const a=r.assignments?.[p.token];if(!a)return null;
 const friends=WOLVES.has(a.role)?[...r.players.values()].filter(q=>q.token!==p.token&&r.assignments?.[q.token]&&WOLVES.has(r.assignments[q.token].role)).map(q=>q.name):[];
 return {roleName:ROLE_MAP[a.role].fr,roleArabic:ROLE_MAP[a.role].ar,wolfTeammates:friends,narratorName:r.hostName};
}
function sendRole(r,p){const data=rolePayload(r,p);if(data&&p.socketId)io.to(p.socketId).emit("game:private-role",data);}
function hostResults(r){return [...r.players.values()].map(p=>({name:p.name,roleName:ROLE_MAP[r.assignments[p.token].role].fr,roleArabic:ROLE_MAP[r.assignments[p.token].role].ar}));}
function deal(r){
 const players=shuffle([...r.players.values()]);
 const deck=[];for(const [k,n] of Object.entries(r.roleCounts))for(let i=0;i<n;i++)deck.push(k);
 if(players.length!==r.targetPlayers) return {ok:false,error:"عدد اللاعبين لا يطابق إعدادات الغرفة."};
 if(deck.length!==r.targetPlayers)return {ok:false,error:"مجموع الأدوار لازم يساوي عدد اللاعبين بالضبط."};
 if(!deck.some(k=>WOLVES.has(k)))return {ok:false,error:"لازم تضيف ذئب واحد على الأقل."};
 const roles=shuffle(deck),assign={};players.forEach((p,i)=>assign[p.token]={role:roles[i]});
 r.assignments=assign;r.started=true;r.revealed=new Set();
 players.forEach(p=>sendRoleReady(r,p));
 io.to(r.code).emit("game:started");
 if(r.hostSocketId)io.to(r.hostSocketId).emit("game:host-assignments",{assignments:hostResults(r)});
 update(r);return {ok:true};
}
io.on("connection",s=>{
 s.on("room:create",({hostName,targetPlayers,accessCode,hostToken},cb=()=>{})=>{
  if(String(accessCode||"")!==CREATE_CODE)return cb({ok:false,error:"كود إنشاء الغرف غير صحيح."});
  const n=Number(targetPlayers),name=cleanName(hostName),token=cleanToken(hostToken);
  if(!name)return cb({ok:false,error:"اكتب اسم الراوي."});
  if(!token)return cb({ok:false,error:"تعذر إنشاء جلسة آمنة، حدّث الصفحة."});
  if(!Number.isInteger(n)||n<3||n>30)return cb({ok:false,error:"عدد اللاعبين لازم يكون بين 3 و30."});
  const c=code(),r={code:c,hostName:name,hostToken:token,hostSocketId:s.id,targetPlayers:n,players:new Map(),roleCounts:{},started:false,assignments:null,revealed:new Set()};
  rooms.set(c,r);s.join(c);s.data.roomCode=c;s.data.isHost=true;s.data.hostToken=token;
  cb({ok:true,code:c,room:pub(r)});update(r);
 });
 s.on("room:resume",({code:c,token},cb=()=>{})=>{
  c=String(c||"").trim().toUpperCase();token=cleanToken(token);
  const r=rooms.get(c);if(!r||!token)return cb({ok:false,error:"الجلسة غير موجودة حالياً."});
  s.join(c);s.data.roomCode=c;
  if(r.hostToken===token){
   r.hostSocketId=s.id;s.data.isHost=true;s.data.hostToken=token;
   cb({ok:true,isHost:true,room:pub(r),assignments:r.started?hostResults(r):null});
   if(r.started)s.emit("game:host-assignments",{assignments:hostResults(r)});
   update(r);return;
  }
  const p=r.players.get(token);if(!p)return cb({ok:false,error:"بيانات الدخول لا تطابق هذه الغرفة."});
  p.socketId=s.id;s.data.playerToken=token;s.data.isHost=false;
  const revealed=!!r.revealed?.has(p.token);
  cb({ok:true,isHost:false,room:pub(r),roleRevealed:revealed,roleData:revealed?rolePayload(r,p):null,narratorName:r.hostName});
  update(r);
 });
 s.on("room:join",({code:c,playerName,playerToken},cb=()=>{})=>{
  c=String(c||"").trim().toUpperCase();const r=rooms.get(c),name=cleanName(playerName),token=cleanToken(playerToken);
  if(!r)return cb({ok:false,error:"كود الغرفة غير صحيح."});
  if(!name)return cb({ok:false,error:"اكتب اسمك أولاً."});
  if(!token)return cb({ok:false,error:"تعذر إنشاء جلسة آمنة، حدّث الصفحة."});
  const existing=r.players.get(token);
  if(existing){
   existing.socketId=s.id;s.join(c);s.data.roomCode=c;s.data.playerToken=token;s.data.isHost=false;
   const revealed=!!r.revealed?.has(existing.token);
   cb({ok:true,room:pub(r),roleRevealed:revealed,roleData:revealed?rolePayload(r,existing):null,narratorName:r.hostName});update(r);return;
  }
  if(r.started)return cb({ok:false,error:"اللعبة بدأت بالفعل. استعمل نفس الجهاز الذي دخلت منه أول مرة."});
  if(r.players.size>=r.targetPlayers)return cb({ok:false,error:"الغرفة مكتملة."});
  if([...r.players.values()].some(p=>p.name.toLowerCase()===name.toLowerCase()))return cb({ok:false,error:"هذا الاسم مستعمل."});
  const p={token,name,socketId:s.id};r.players.set(token,p);s.join(c);s.data.roomCode=c;s.data.playerToken=token;s.data.isHost=false;
  cb({ok:true,room:pub(r)});update(r);
 });
 s.on("room:set-config",({targetPlayers,roleCounts},cb=()=>{})=>{
  const r=rooms.get(s.data.roomCode);if(!r||!s.data.isHost||r.started)return cb({ok:false,error:"غير مسموح."});
  const n=Number(targetPlayers);if(!Number.isInteger(n)||n<3||n>30)return cb({ok:false,error:"عدد اللاعبين لازم يكون بين 3 و30."});
  const clean={};for(const [k,v] of Object.entries(roleCounts||{})){const x=Number(v);if(ROLE_MAP[k]&&Number.isInteger(x)&&x>0&&x<=30)clean[k]=x;}
  r.targetPlayers=n;r.roleCounts=clean;cb({ok:true});update(r);
 });
 s.on("room:kick",({playerId},cb=()=>{})=>{
  const r=rooms.get(s.data.roomCode);if(!r||!s.data.isHost||r.started)return cb({ok:false,error:"لا يمكن إخراج اللاعب الآن."});
  const p=r.players.get(playerId);if(!p)return cb({ok:false,error:"اللاعب غير موجود في قائمة الانتظار."});
  r.players.delete(playerId);if(p.socketId){const target=io.sockets.sockets.get(p.socketId);if(target){target.emit("room:kicked",{message:"أخرجك الراوي من الغرفة قبل بداية اللعبة."});target.leave(r.code);target.data.roomCode=null;}}
  cb({ok:true});update(r);
 });
 s.on("game:start",(_,cb=()=>{})=>{
  const r=rooms.get(s.data.roomCode);if(!r||!s.data.isHost||r.started)return cb({ok:false,error:"لا يمكن بدء اللعبة."});
  if(r.players.size!==r.targetPlayers)return cb({ok:false,error:"لازم يكتمل عدد اللاعبين."});
  const result=deal(r);cb(result);
 });
 s.on("game:reveal-role",(_,cb=()=>{})=>{
  const r=rooms.get(s.data.roomCode),token=s.data.playerToken,p=token&&r?.players.get(token);
  if(!r||!r.started||!p||p.socketId!==s.id)return cb({ok:false,error:"لا يمكن كشف البطاقة الآن."});
  if(!r.revealed)r.revealed=new Set();r.revealed.add(token);sendRole(r,p);cb({ok:true});
 });
 s.on("game:restart",(_,cb=()=>{})=>{
  const r=rooms.get(s.data.roomCode);if(!r||!s.data.isHost||!r.started)return cb({ok:false,error:"لا توجد لعبة لإعادتها."});
  cb(deal(r));
 });
 s.on("game:end",(_,cb=()=>{})=>{
  const r=rooms.get(s.data.roomCode);if(!r||!s.data.isHost||!r.started)return cb({ok:false,error:"لا توجد لعبة نشطة."});
  r.started=false;r.assignments=null;r.revealed=new Set();io.to(r.code).emit("game:ended");update(r);cb({ok:true});
 });
 s.on("disconnect",()=>{
  const c=s.data.roomCode,r=rooms.get(c);if(!r)return;
  if(s.data.isHost&&r.hostSocketId===s.id)r.hostSocketId=null;
  if(s.data.playerToken){const p=r.players.get(s.data.playerToken);if(p&&p.socketId===s.id)p.socketId=null;}
  // Keep room and player records so refreshes and temporary disconnects never reset the game.
  update(r);
 });
});
server.listen(PORT,()=>console.log("Loup Garou listening on "+PORT));
