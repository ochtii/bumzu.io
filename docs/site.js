"use strict";
const $ = selector => document.querySelector(selector);
const viewer = $("#viewer"), video = $("video"), picture = $("#viewer img");
for (const link of document.querySelectorAll(".shot,#watch")) {
  link.addEventListener("click", event => {
    if (!viewer.showModal || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const movie = link.id === "watch" || link.dataset.media === "video";
    video.hidden = !movie;
    picture.hidden = movie;
    if (!movie) {
      picture.src = link.href;
      picture.alt = link.querySelector("img").alt;
    }
    viewer.showModal();
    if (movie) video.play().catch(() => {});
  });
}
$(".close").onclick = () => viewer.close();
viewer.addEventListener("click", e => { if (e.target === viewer) viewer.close(); });
viewer.onclose = () => {
  video.pause();
  video.currentTime = 0;
  picture.removeAttribute("src");
};
const colors = ["#caed2e","#ff91b5","#55e4ff","#ffb238","#cb95ff","#5af2ad","#ff8872","#fff2d6"];
const tabs = [...document.querySelectorAll(".tabs button")];
const number = new Intl.NumberFormat("de-DE");
let selected = 0, boards = null, stream = null, retry = null, stale = false;
function show() {
  $("#mode").textContent = selected ? "Gewertetes Solo · " + tabs[selected].textContent + " · Bestwert pro Profil" : "Multiplayer · Bestes Leben pro Profil";
  tabs.forEach((tab,i) => tab.setAttribute("aria-pressed", String(selected === i)));
  const body = $("#results"), status = $("#message");
  const rows = boards?.[selected] ?? [];
  body.replaceChildren();
  status.hidden = rows.length > 0;
  status.textContent = boards ? "Noch keine Einträge in dieser Rangliste." : stale ? "Ranglisten gerade nicht erreichbar." : "Ranglisten werden geladen …";
  rows.slice(0,10).forEach(([name,score,date,color],i) => {
    const row = body.insertRow();
    row.insertCell().textContent = i + 1;
    const player = row.insertCell();
    player.style.color = colors[color] || colors[7];
    player.textContent = name;
    row.insertCell().textContent = date.split("-").reverse().join(".");
    row.insertCell().textContent = number.format(score);
  });
}
tabs.forEach((tab,i) => { tab.onclick = () => { selected = i; show(); }; });
function update() {
  if (stream || document.hidden) return;
  clearTimeout(retry);
  const refresh = $("#refresh");
  refresh.disabled = true;
  let ws, done = false;
  const timer = setTimeout(() => finish(null), 6500);
  function finish(data) {
    if (done) return;
    done = true;
    clearTimeout(timer);
    ws?.close();
    stream = null;
    const count = data?.online;
    const valid = Number.isSafeInteger(count) && count >= 0;
    $("#status").classList.toggle("ready",valid);
    $("#online").textContent = valid ? count + " online" : "Live-Daten fehlen";
    stale = !data;
    if (data) boards = data.boards;
    $("#updated").textContent = data ? "Stand " + new Date().toLocaleTimeString("de-AT") : boards ? "Letzter Abruf fehlgeschlagen" : "Verbindung fehlgeschlagen";
    show();
    setTimeout(() => { refresh.disabled = false; },1500);
    if (!document.hidden) retry = setTimeout(update, data ? 15000 : 30000);
  }
  try {
    stream = ws = new WebSocket("wss://2.29.211.230/live");
    ws.onopen = () => ws.send('["boards",0]');
    ws.onclose = ws.onerror = () => finish(null);
    ws.onmessage = event => {
      try {
        const data = JSON.parse(event.data);
        if (!Array.isArray(data.boards) || data.boards.length !== 4 ||
            !data.boards.every(board => Array.isArray(board) && board.length <= 10 &&
              board.every(row => Array.isArray(row) && typeof row[0] === "string" &&
                Number.isSafeInteger(row[1]) && row[1] >= 0 && typeof row[2] === "string"))) {
          finish(null);
          return;
        }
        finish(data);
      } catch { finish(null); }
    };
  } catch { finish(null); }
}
document.onvisibilitychange = () => { if (document.hidden) clearTimeout(retry); else update(); };
window.addEventListener("pagehide", () => { clearTimeout(retry); stream?.close(); });
window.addEventListener("pageshow", e => { if (e.persisted) update(); });
$("#refresh").onclick = update;
update();
