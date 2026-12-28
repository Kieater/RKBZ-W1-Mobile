(() => {
  const $ = (id) => document.getElementById(id);
  const STORE = "rkbz-w1-v3";
  const state = { logs: [], history: [], notifications: false, lastOnline: navigator.onLine };
  const time = () => new Date().toLocaleTimeString("ru-RU", {hour:"2-digit", minute:"2-digit", second:"2-digit"});
  const safeLoad = () => { try { const data = JSON.parse(localStorage.getItem(STORE) || "{}"); state.logs = Array.isArray(data.logs) ? data.logs.slice(0,100) : []; state.history = Array.isArray(data.history) ? data.history.slice(-60) : []; state.notifications = !!data.notifications; } catch (_) {} };
  const persist = () => { try { localStorage.setItem(STORE, JSON.stringify({logs:state.logs.slice(0,100),history:state.history.slice(-60),notifications:state.notifications})); } catch (_) { /* Private browsing or storage limits: continue without persistence. */ } };
  function log(message) { state.logs.unshift({time:time(), message}); state.logs = state.logs.slice(0,100); renderLogs(); persist(); }
  function renderLogs() {
    const target = $("logList"); target.innerHTML = "";
    $("logCount").textContent = state.logs.length + " событий";
    if (!state.logs.length) { const empty = document.createElement("div"); empty.className = "empty"; empty.textContent = "События появятся после диагностики."; target.appendChild(empty); return; }
    state.logs.forEach(item => { const row = document.createElement("div"); row.className = "log-entry"; const t = document.createElement("time"); t.textContent = item.time; const msg = document.createElement("span"); msg.textContent = item.message; row.append(t,msg); target.appendChild(row); });
  }
  function updateConnection() {
    const online = navigator.onLine;
    $("statusPill").classList.toggle("online",online); $("statusPill").classList.toggle("offline",!online);
    $("statusText").textContent = online ? "ONLINE" : "OFFLINE";
    $("connectionValue").textContent = online ? "ONLINE" : "OFFLINE";
    $("connectionValue").style.color = online ? "var(--green)" : "#ff8585";
    $("connectionFoot").textContent = online ? "Браузер сообщает о сети" : "Нет сетевого подключения";
    $("onlineState").textContent = online ? "Подключён" : "Нет подключения";
    $("onlineState").style.color = online ? "var(--green)" : "#ff8585"; $("lastCheck").textContent = time();
  }
  function renderHistory() {
    const canvas = $("latencyChart"); const ctx = canvas.getContext("2d"); const width = canvas.clientWidth || 300; const height = canvas.clientHeight || 170; const dpr = Math.min(window.devicePixelRatio || 1,2);
    canvas.width = Math.round(width*dpr); canvas.height = Math.round(height*dpr); ctx.scale(dpr,dpr); ctx.clearRect(0,0,width,height);
    const values = state.history.filter(x => x.ok && Number.isFinite(x.ms)).map(x => x.ms);
    ctx.strokeStyle = "#1d344c"; ctx.lineWidth = 1;
    for(let i=1;i<=3;i++){const y=12+(height-24)*i/4;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(width,y);ctx.stroke();}
    if(values.length < 1){ctx.fillStyle="#8296ab";ctx.font="12px sans-serif";ctx.textAlign="center";ctx.fillText("Данные появятся после проверки",width/2,height/2);["avgLatency","minLatency","maxLatency"].forEach(id=>$(id).textContent="—");return;}
    const max = Math.max(100,...values)*1.15; const min = 0; const plotH=height-28; const plotW=width-12; const points=state.history.map((item,i)=>({x:6+(state.history.length===1?plotW/2:i/(state.history.length-1)*plotW),y:item.ok?height-14-(item.ms/max)*plotH:null}));
    ctx.strokeStyle="#53d8ed";ctx.lineWidth=2;ctx.beginPath();let started=false;points.forEach(p=>{if(p.y===null){started=false;return;}if(!started){ctx.moveTo(p.x,p.y);started=true;}else ctx.lineTo(p.x,p.y);});ctx.stroke();
    const last=values[values.length-1];ctx.fillStyle="#53d8ed";ctx.beginPath();ctx.arc(points[points.length-1].x,points[points.length-1].y||height-14,3,0,Math.PI*2);ctx.fill();
    const avg=Math.round(values.reduce((a,b)=>a+b,0)/values.length);$("avgLatency").textContent=avg+" мс";$("minLatency").textContent=Math.min(...values)+" мс";$("maxLatency").textContent=Math.max(...values)+" мс";
  }
  function addHistory(ms,ok){state.history.push({at:Date.now(),ms:ok?ms:null,ok});state.history=state.history.slice(-60);renderHistory();persist();}
  function notifyConnection(online){
    const banner=$("alertBanner");banner.className="alert-banner "+(online?"":"offline");
    banner.textContent=online?"Соединение восстановлено.":"Потеряно соединение по данным браузера.";
    if(state.notifications && "Notification" in window && Notification.permission==="granted" && navigator.serviceWorker){navigator.serviceWorker.ready.then(reg=>reg.showNotification(online?"РКБЗ-W1: связь восстановлена":"РКБЗ-W1: нет соединения",{body:online?"Браузер снова сообщает о наличии сети.":"Браузер сообщает об отсутствии сети.",tag:"rkbz-connection"})).catch(()=>{});}
  }
  async function trace(){
    $("traceValue").textContent="Проверка…";const start=performance.now();
    try{const response=await fetch("./?probe="+Date.now(),{cache:"no-store"});if(!response.ok)throw new Error("HTTP "+response.status);const ms=Math.round(performance.now()-start);$("latencyValue").textContent=ms;$("latencyFoot").textContent="Отклик текущего сайта";$("traceValue").textContent=ms+" мс";addHistory(ms,true);log("TRACE: ответ сайта получен за "+ms+" мс");}
    catch(error){$("latencyValue").textContent="—";$("latencyFoot").textContent="Проверка не удалась";$("traceValue").textContent="Недоступен";addHistory(null,false);log("TRACE: ошибка проверки — "+(error.message||"нет ответа"));}
  }
  async function diagnose(){updateConnection();log(navigator.onLine?"PULSE: браузер сообщает о наличии сети":"PULSE: браузер сообщает об отсутствии сети");await trace();}
  function exportLog(){
    const rows=[["Время","Событие"],...state.logs.map(x=>[x.time,x.message])];
    const csv="\uFEFF"+rows.map(row=>row.map(value=>'"'+String(value).replace(/"/g,'""')+'"').join(";")).join("\r\n");
    const blob=new Blob([csv],{type:"text/csv;charset=utf-8"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="rkbz-w1-log.csv";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);log("LOGGER: экспорт журнала подготовлен");
  }
  $("checkBtn").addEventListener("click",diagnose);$("traceBtn").addEventListener("click",trace);
  $("clearLog").addEventListener("click",()=>{state.logs=[];renderLogs();log("LOGGER: журнал очищен");});
  $("clearHistory").addEventListener("click",()=>{state.history=[];renderHistory();persist();log("HISTORY: история измерений очищена");});
  $("exportLog").addEventListener("click",exportLog);
  $("alertToggle").addEventListener("click",async()=>{
    if(!("Notification" in window)){ $("alertBanner").textContent="Системные уведомления недоступны в этом режиме. Внутренние оповещения продолжают работать.";return;}
    if(Notification.permission==="granted"){state.notifications=true;$("alertState").textContent="ENABLED";$("alertToggle").textContent="Системные уведомления включены";persist();log("ALERTS: системные уведомления разрешены");return;}
    const permission=await Notification.requestPermission();state.notifications=permission==="granted";$("alertState").textContent=state.notifications?"ENABLED":"IN-APP";$("alertToggle").textContent=state.notifications?"Системные уведомления включены":"Повторить запрос разрешения";persist();log("ALERTS: разрешение "+permission);
  });
  window.addEventListener("online",()=>{updateConnection();if(!state.lastOnline)notifyConnection(true);state.lastOnline=true;log("Событие: соединение восстановлено");});
  window.addEventListener("offline",()=>{updateConnection();if(state.lastOnline)notifyConnection(false);state.lastOnline=false;log("Событие: соединение потеряно");});
  window.addEventListener("resize",renderHistory);
  safeLoad();renderLogs();renderHistory();updateConnection();
  $("alertState").textContent=state.notifications?"ENABLED":"IN-APP";$("alertToggle").textContent=state.notifications?"Системные уведомления включены":"Включить системные уведомления";
  log("Система запущена. Режим PWA / ограниченный доступ iOS.");diagnose();
  if("serviceWorker" in navigator && location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./service-worker.js",{updateViaCache:"none"}).then(reg=>{reg.update().catch(()=>{});log("OFFLINE: сервисный worker зарегистрирован");}).catch(()=>log("OFFLINE: регистрация worker не удалась")) );
})();