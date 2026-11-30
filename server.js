const express=require("express"), http=require("http"), crypto=require("crypto");
const {Server}=require("socket.io");
const app=express(), server=http.createServer(app), io=new Server(server);
const PORT=process.env.PORT||3000;
app.use(express.static("public"));
app.get("/health",(_,res)=>res.json({ok:true}));

// Unique roles only. Repeated roles from the supplied categories appear once.
const ROLES=[
["villageois","Villageois","القروي","village"],["voyante","Voyante","العرافة","village"],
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
["loupGarou","Loup-Garou","المستذئب","wolves",true],
["grandMechantLoup","Grand Méchant Loup","الذئب الشرير الكبير","wolves",true],
["infectPereLoups","Infect Père des Loups","أبو الذئاب المعدي","wolves",true],
["loupBlanc","Loup Blanc","الذئب الأبيض","wolves",true],
["loupGarouNoir","Loup-Garou Noir","الذئب الأسود","wolves",true],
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
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=crypto.randomInt(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;};
function code(){let c;do{c=crypto.randomBytes(3).toString("hex").toUpperCase();}while(rooms.has(c));return c;}
function pub(r){return {code:r.code,targetPlayers:r.targetPlayers,started:r.started,players:[...r.players.values()].map(p=>({id:p.id,name:p.name})),roleCounts:r.roleCounts};}
function update(r){io.to(r.code).emit("room:update",pub(r));}
io.on("connection",s=>{
 s.on("room:create",({hostName,targetPlayers},cb=()=>{})=>{
  const n=Number(targetPlayers);if(!Number.isInteger(n)||n<3||n>30)return cb({ok:false,error:"عدد اللاعبين لازم يكون بين 3 و30."});
  const c=code(),r={code:c,hostId:s.id,targetPlayers:n,players:new Map(),roleCounts:{},started:false};
  rooms.set(c,r);s.join(c);s.data.roomCode=c;s.data.isHost=true;cb({ok:true,code:c,room:pub(r)});update(r);
 });
 s.on("room:join",({code:c,playerName},cb=()=>{})=>{
  c=String(c||"").trim().toUpperCase();const r=rooms.get(c),name=cleanName(playerName);
  if(!r)return cb({ok:false,error:"كود الغرفة غير صحيح."});
  if(!name)return cb({ok:false,error:"اكتب اسمك أولاً."});
  if(r.started)return cb({ok:false,error:"اللعبة بدأت بالفعل."});
  if(r.players.size>=r.targetPlayers)return cb({ok:false,error:"الغرفة مكتملة."});
  if([...r.players.values()].some(p=>p.name.toLowerCase()===name.toLowerCase()))return cb({ok:false,error:"هذا الاسم مستعمل."});
  r.players.set(s.id,{id:s.id,name});s.join(c);s.data.roomCode=c;s.data.isHost=false;
  cb({ok:true,room:pub(r)});update(r);
 });
 s.on("room:set-config",({targetPlayers,roleCounts},cb=()=>{})=>{
  const r=rooms.get(s.data.roomCode);if(!r||!s.data.isHost||r.started)return cb({ok:false,error:"غير مسموح."});
  const n=Number(targetPlayers);if(!Number.isInteger(n)||n<3||n>30)return cb({ok:false,error:"عدد اللاعبين لازم يكون بين 3 و30."});
  const clean={};for(const [k,v] of Object.entries(roleCounts||{})){const x=Number(v);if(ROLE_MAP[k]&&Number.isInteger(x)&&x>0&&x<=30)clean[k]=x;}
  r.targetPlayers=n;r.roleCounts=clean;cb({ok:true});update(r);
 });
 s.on("room:kick",({playerId},cb=()=>{})=>{
  const r=rooms.get(s.data.roomCode);
  if(!r||!s.data.isHost||r.started)return cb({ok:false,error:"لا يمكن إخراج اللاعب الآن."});
  const player=r.players.get(playerId);
  if(!player)return cb({ok:false,error:"اللاعب غير موجود في قائمة الانتظار."});
  r.players.delete(playerId);
  const target=io.sockets.sockets.get(playerId);
  if(target){target.leave(r.code);target.emit("room:kicked",{message:"أخرجك الراوي من الغرفة قبل بداية اللعبة."});target.data.roomCode=null;}
  cb({ok:true});update(r);
 });
 s.on("game:start",(_,cb=()=>{})=>{
  const r=rooms.get(s.data.roomCode);if(!r||!s.data.isHost||r.started)return cb({ok:false,error:"لا يمكن بدء اللعبة."});
  const players=[...r.players.values()];if(players.length!==r.targetPlayers)return cb({ok:false,error:"لازم يكتمل عدد اللاعبين."});
  const deck=[];for(const [k,n] of Object.entries(r.roleCounts))for(let i=0;i<n;i++)deck.push(k);
  if(deck.length!==r.targetPlayers)return cb({ok:false,error:"مجموع الأدوار لازم يساوي عدد اللاعبين بالضبط."});
  if(!deck.some(k=>WOLVES.has(k)))return cb({ok:false,error:"لازم تضيف ذئب واحد على الأقل."});
  const ps=shuffle(players),rs=shuffle(deck),assign={};ps.forEach((p,i)=>assign[p.id]={role:rs[i],name:p.name});r.assignments=assign;r.started=true;
  ps.forEach(p=>{const role=assign[p.id].role;const friends=WOLVES.has(role)?ps.filter(q=>q.id!==p.id&&WOLVES.has(assign[q.id].role)).map(q=>q.name):[];
   io.to(p.id).emit("game:private-role",{roleName:ROLE_MAP[role].fr,roleArabic:ROLE_MAP[role].ar,wolfTeammates:friends});
  });
  io.to(r.hostId).emit("game:host-assignments",{assignments:ps.map(p=>({name:p.name,roleName:ROLE_MAP[assign[p.id].role].fr,roleArabic:ROLE_MAP[assign[p.id].role].ar}))});
  cb({ok:true});update(r);
 });
 s.on("disconnect",()=>{const c=s.data.roomCode,r=rooms.get(c);if(!r)return;if(s.data.isHost){io.to(c).emit("room:closed",{message:"الراوي غادر، تم إغلاق الغرفة."});rooms.delete(c);}else{r.players.delete(s.id);update(r);}});
});
server.listen(PORT,()=>console.log("Loup Garou listening on "+PORT));