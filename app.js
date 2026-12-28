(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const STORE = "rkbz-w1-v4";
  const state = { logs: [], history: [], notifications: false, ssid: "", lastOnline: navigator.onLine, checking: false };
  const time = () => new Date().toLocaleTimeString("ru-RU", { hour:"2-digit", minute:"2-digit", second:"2-digit" });
  const persist = () => {
    try { localStorage.setItem(STORE, JSON.stringify({ logs:state.logs.slice(0,100), history:state.history.slice(-60), notifications:state.notifications, ssid:state.ssid })); }
    catch (_) { /* Storage may be unavailable in private mode. */ }
  };
  function safeLoad() {
    try {
      const data = JSON.parse(localStorage.getItem(STORE) || "{}");
      state.logs = Array.isArray(data.logs) ? data.logs.slice(0,100) : [];
      state.history = Array.isArray(data.history) ? data.history.slice(-60) : [];
      state.notifications = !!data.notifications;\n      state.ssid = typeof data.ssid === "string" ? data.ssid.slice(0,64) : "";
    } catch (_) {}
  }
  function log(message) {
    state.logs.unshift({ time:time(), message });
    state.logs = state.logs.slice(0,100);
    renderLogs();
    persist();
  }
  function renderLogs() {
    const target = $("logList");
    target.replaceChildren();
    if (!state.logs.length) {
      const empty = document.createElement("div");
      empty.className = "empty";
      empty.textContent = "События появятся после диагностики.";
      target.appendChild(empty);
    } else {
      state.logs.forEach(item => {
        const row = document.createElement("div");
        row.className = "log-entry";
        const stamp = document.createElement("time");
        stamp.textContent = item.time || "—";
        const message = document.createElement("span");
        message.textContent = item.message || "";
        row.append(stamp, message);
        target.appendChild(row);
      });
    }
    $("logCount").textContent = state.logs.length + " событий";
  }
  function updateConnection() {
    const online = navigator.onLine;
    $("statusPill").classList.toggle("online", online);
    $("statusPill").classList.toggle("offline", !online);
    $("statusText").textContent = online ? "ONLINE" : "OFFLINE";
    $("connectionValue").textContent = online ? "ONLINE" : "OFFLINE";
    $("connectionValue").style.color = online ? "var(--green)" : "#ff8585";
    $("connectionFoot").textContent = online ? "Браузер сообщает о сети" : "Нет сетевого подключения";
    $("onlineState").textContent = online ? "Подключён" : "Нет подключения";
    $("onlineState").style.color = online ? "var(--green)" : "#ff8585";
    $("lastCheck").textContent = time();
  }
  function renderHistory() {
    const values = state.history.filter(item => item.ok && Number.isFinite(item.ms)).map(item => item.ms);
    const avg = $("avgLatency"), min = $("minLatency"), max = $("maxLatency");
    if (!values.length) {
      avg.textContent = min.textContent = max.textContent = "—";
    } else {
      avg.textContent = Math.round(values.reduce((sum,n) => sum+n,0)/values.length) + " мс";
      min.textContent = Math.min(...values) + " мс";
      max.textContent = Math.max(...values) + " мс";
    }
    const canvas = $("latencyChart");
    const ctx = canvas && canvas.getContext ? canvas.getContext("2d") : null;
    if (!ctx) return;
    const width = Math.max(1, canvas.clientWidth || 300);
    const height = Math.max(1, canvas.clientHeight || 170);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width*dpr);
    canvas.height = Math.round(height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,width,height);
    ctx.strokeStyle = "#1d344c";
    ctx.lineWidth = 1;
    for (let i=1;i<=3;i++) {
      const y = 12 + (height-24)*i/4;
      ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(width,y); ctx.stroke();
    }
    if (!state.history.length) {
      ctx.fillStyle = "#8296ab"; ctx.font = "12px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("Данные появятся после проверки",width/2,height/2);
      return;
    }
    const maxValue = Math.max(100, ...values)*1.15;
    const plotW = Math.max(1,width-12), plotH = height-28;
    const points = state.history.map((item,index) => ({
      x: 6 + (state.history.length===1 ? plotW/2 : index/(state.history.length-1)*plotW),
      y: item.ok && Number.isFinite(item.ms) ? height-14-(item.ms/maxValue)*plotH : null
    }));
    ctx.strokeStyle = "#53d8ed"; ctx.lineWidth = 2; ctx.beginPath();
    let started = false;
    points.forEach(point => {
      if (point.y === null) { started=false; return; }
      if (!started) { ctx.moveTo(point.x,point.y); started=true; }
      else ctx.lineTo(point.x,point.y);
    });
    ctx.stroke();
    const last = [...points].reverse().find(point => point.y !== null);
    if (last) {
      ctx.fillStyle = "#53d8ed"; ctx.beginPath(); ctx.arc(last.x,last.y,3,0,Math.PI*2); ctx.fill();
    }
  }
  function addHistory(ms, ok) {
    state.history.push({ at:Date.now(), ms:ok ? ms : null, ok });
    state.history = state.history.slice(-60);
    renderHistory();
    persist();
  }
  function updateAlertUI() {
    const supported = "Notification" in window;
    const granted = supported && Notification.permission === "granted";
    state.notifications = !!granted;
    $("alertState").textContent = granted ? "ENABLED" : "IN-APP";
    $("alertToggle").textContent = granted ? "Системные уведомления включены" : supported ? "Включить системные уведомления" : "Системные уведомления недоступны";
    $("alertToggle").disabled = !supported || granted;
    $("alertBanner").textContent = "Внутренние оповещения активны, пока приложение открыто.";
  }
  function notifyConnection(online) {
    const banner = $("alertBanner");
    banner.className = "alert-banner " + (online ? "" : "offline");
    banner.textContent = online ? "Соединение восстановлено." : "Потеряно соединение по данным браузера.";
    if (state.notifications && "Notification" in window && Notification.permission === "granted" && navigator.serviceWorker) {
      navigator.serviceWorker.ready.then(reg => reg.showNotification(online ? "РКБЗ-W1: связь восстановлена" : "РКБЗ-W1: нет соединения", {
        body: online ? "Браузер снова сообщает о наличии сети." : "Браузер сообщает об отсутствии сети.",
        tag:"rkbz-connection"
      })).catch(() => {});
    }
  }
  async function trace(quiet=false) {
    if (state.checking) return;
    state.checking = true;
    $("traceValue").textContent = "Проверка…";
    const start = performance.now();
    try {
      const response = await fetch("./?probe="+Date.now(), { cache:"no-store" });
      if (!response.ok) throw new Error("HTTP "+response.status);
      const ms = Math.round(performance.now()-start);
      $("latencyValue").textContent = ms;
      $("latencyFoot").textContent = "Отклик текущего сайта";
      $("traceValue").textContent = ms+" мс";
      addHistory(ms,true);
      if (!quiet) log("TRACE: ответ сайта получен за "+ms+" мс");
    } catch (error) {
      $("latencyValue").textContent = "—";
      $("latencyFoot").textContent = "Проверка не удалась";
      $("traceValue").textContent = "Недоступен";
      addHistory(null,false);
      if (!quiet) log("TRACE: ошибка проверки — "+(error.message || "нет ответа"));
    } finally { state.checking = false; }
  }
  async function diagnose() {
    updateConnection();
    log(navigator.onLine ? "PULSE: браузер сообщает о наличии сети" : "PULSE: браузер сообщает об отсутствии сети");
    await trace();
  }
  function exportLog() {
    const rows = [["Время","Событие"], ...state.logs.map(item => [item.time,item.message])];
    const csv = "\uFEFF"+rows.map(row => row.map(value => '"'+String(value).replace(/"/g,'""')+'"').join(";")).join("\r\n");
    const blob = new Blob([csv],{type:"text/csv;charset=utf-8"});
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href=url; link.download="rkbz-w1-log.csv"; document.body.appendChild(link); link.click(); link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1500);
    log("LOGGER: экспорт журнала подготовлен");
  }
  $("ssidInput").value = state.ssid;
  $("ssidValue").textContent = state.ssid || "Не указана";
  $("saveSsid").addEventListener("click",()=>{
    state.ssid = $("ssidInput").value.trim().slice(0,64);
    $("ssidInput").value = state.ssid;
    $("ssidValue").textContent = state.ssid || "Не указана";
    persist();
    log(state.ssid ? "WIFI: название сети сохранено вручную" : "WIFI: название сети очищено");
  });
  $("clearSsid").addEventListener("click",()=>{
    state.ssid = "";
    $("ssidInput").value = "";
    $("ssidValue").textContent = "Не указана";
    persist();
    log("WIFI: название сети удалено");
  });
  $("checkBtn").addEventListener("click",diagnose);
  $("traceBtn").addEventListener("click",()=>trace());
  $("clearLog").addEventListener("click",()=>{ state.logs=[]; renderLogs(); persist(); });
  $("clearHistory").addEventListener("click",()=>{ state.history=[]; renderHistory(); persist(); log("HISTORY: история измерений очищена"); });
  $("exportLog").addEventListener("click",exportLog);
  $("alertToggle").addEventListener("click",async()=>{
    if (!("Notification" in window)) { updateAlertUI(); return; }
    if (Notification.permission === "granted") { updateAlertUI(); return; }
    const permission = await Notification.requestPermission();
    updateAlertUI();
    log("ALERTS: разрешение "+permission);
  });
  window.addEventListener("online",()=>{
    updateConnection();
    if (!state.lastOnline) notifyConnection(true);
    state.lastOnline=true;
    log("Событие: соединение восстановлено");
  });
  window.addEventListener("offline",()=>{
    updateConnection();
    if (state.lastOnline) notifyConnection(false);
    state.lastOnline=false;
    log("Событие: соединение потеряно");
  });
  window.addEventListener("resize",renderHistory);
  document.addEventListener("visibilitychange",()=>{
    if (document.visibilityState==="visible") { updateConnection(); renderHistory(); }
  });
  safeLoad();
  renderLogs();
  renderHistory();
  updateConnection();
  updateAlertUI();
  log("Система запущена. Режим PWA / ограниченный доступ iOS.");
  diagnose();
  window.setInterval(()=>{
    if (document.visibilityState==="visible") {
      updateConnection();
      trace(true);
    }
  },60000);
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load",()=>{
      navigator.serviceWorker.register("./service-worker.js",{updateViaCache:"none"})
        .then(reg=>{ reg.update().catch(()=>{}); log("OFFLINE: сервисный worker зарегистрирован"); })
        .catch(()=>log("OFFLINE: регистрация worker не удалась"));
    });
  }
})();