(() => {
  const $ = (id) => document.getElementById(id);
  const state = { logs: [] };
  const time = () => new Date().toLocaleTimeString("ru-RU", {hour:"2-digit", minute:"2-digit", second:"2-digit"});
  function log(message) {
    state.logs.unshift({time:time(), message});
    state.logs = state.logs.slice(0, 30);
    renderLogs();
  }
  function renderLogs() {
    const target = $("logList");
    target.innerHTML = "";
    if (!state.logs.length) {
      const empty = document.createElement("div"); empty.className = "empty";
      empty.textContent = "События появятся после диагностики."; target.appendChild(empty); return;
    }
    state.logs.forEach(item => {
      const row = document.createElement("div"); row.className = "log-entry";
      const t = document.createElement("time"); t.textContent = item.time;
      const msg = document.createElement("span"); msg.textContent = item.message;
      row.append(t, msg); target.appendChild(row);
    });
  }
  function updateConnection() {
    const online = navigator.onLine;
    $("statusPill")?.classList.toggle("online", online);
    $("statusPill")?.classList.toggle("offline", !online);
    $("statusText").textContent = online ? "ONLINE" : "OFFLINE";
    $("connectionValue").textContent = online ? "ONLINE" : "OFFLINE";
    $("connectionValue").style.color = online ? "var(--green)" : "#ff8585";
    $("connectionFoot").textContent = online ? "Браузер сообщает о сети" : "Нет сетевого подключения";
    $("onlineState").textContent = online ? "Подключён" : "Нет подключения";
    $("onlineState").style.color = online ? "var(--green)" : "#ff8585";
    $("lastCheck").textContent = time();
  }
  async function trace() {
    $("traceValue").textContent = "Проверка…";
    const start = performance.now();
    try {
      const response = await fetch("./?probe=" + Date.now(), {cache:"no-store"});
      if (!response.ok) throw new Error("HTTP " + response.status);
      const ms = Math.round(performance.now() - start);
      $("latencyValue").textContent = ms;
      $("latencyFoot").textContent = "Отклик текущего сайта";
      $("traceValue").textContent = ms + " мс";
      log("TRACE: ответ сайта получен за " + ms + " мс");
    } catch (error) {
      $("latencyValue").textContent = "—";
      $("latencyFoot").textContent = "Проверка не удалась";
      $("traceValue").textContent = "Недоступен";
      log("TRACE: ошибка проверки — " + (error.message || "нет ответа"));
    }
  }
  async function diagnose() {
    updateConnection();
    log(navigator.onLine ? "PULSE: браузер сообщает о наличии сети" : "PULSE: браузер сообщает об отсутствии сети");
    await trace();
  }
  $("checkBtn").addEventListener("click", diagnose);
  $("traceBtn").addEventListener("click", trace);
  $("clearLog").addEventListener("click", () => { state.logs = []; renderLogs(); log("LOGGER: журнал очищен"); });
  window.addEventListener("online", () => { updateConnection(); log("Событие: соединение восстановлено"); });
  window.addEventListener("offline", () => { updateConnection(); log("Событие: соединение потеряно"); });
  updateConnection();
  log("Система запущена. Режим PWA / ограниченный доступ iOS.");
  diagnose();
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => navigator.serviceWorker.register("./service-worker.js").then(() => log("OFFLINE: сервисный worker зарегистрирован")).catch(() => log("OFFLINE: регистрация worker не удалась")));
  }
})();