"use strict";
const $ = (selector, root = document) => root.querySelector(selector);
const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const num = (value, digits = 2) => new Intl.NumberFormat("de-DE", {maximumFractionDigits:digits}).format(value);
const iso = date => new Intl.DateTimeFormat("sv-SE", {year:"numeric",month:"2-digit",day:"2-digit",timeZone:"Europe/Berlin"}).format(date);
const fromISO = value => new Date(value + "T12:00:00Z");
const shift = (value, days) => { const date = fromISO(value); date.setUTCDate(date.getUTCDate() + days); return iso(date); };
const today = () => iso(new Date());
const monday = value => shift(value, -((fromISO(value).getUTCDay() + 6) % 7));
const dateText = (value, year = true) => value ? new Intl.DateTimeFormat("de-DE", {day:"2-digit",month:"2-digit",...(year ? {year:"numeric"} : {}),timeZone:"UTC"}).format(fromISO(value)) : "—";
const initial = () => ({version:1, profile:{name:"", birthday:"", goals:""}, results:[], sessions:[], targets:{}});
const LEGACY_KEY = "bella-athletik-u10-v1";
const KEY = "athletikdna-profiles-v2";
const views = {start:"Übersicht",tests:"Testprotokoll",training:"Wochenplan",vergleich:"Soll / Ist",referenzen:"Teststandards",profil:"Profil & Datensicherung"};
const filters = {test:"",goal:"",from:"",to:"",series:""};
let weekStart = monday(today());
let route = "start";
let toastTimer;
let loadIssue = "";
let state = initial();
let profiles = [{id:"original", data:state}];
let activeProfileId = "original";
let savedCollection;
try {
  savedCollection = localStorage.getItem(KEY);
  if (savedCollection !== null) {
    const saved = JSON.parse(savedCollection);
    if (saved?.version !== 2 || !Array.isArray(saved.profiles) || !saved.profiles.length ||
        saved.profiles.some(p => typeof p?.id !== "string" || !p.id) ||
        new Set(saved.profiles.map(p => p.id)).size !== saved.profiles.length ||
        !saved.profiles.some(p => p.id === saved.activeProfileId)) {
      throw Error("Die Profilliste ist ungültig.");
    }
    profiles = saved.profiles.map(p => ({id:p.id,data:validate(p.data)}));
    activeProfileId = saved.activeProfileId;
    state = profiles.find(p => p.id === activeProfileId).data;
  } else {
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy !== null) {
      state = validate(JSON.parse(legacy));
      profiles = [{id:activeProfileId,data:state}];
    }
  }
} catch {
  loadIssue = "Die lokalen Profile konnten nicht geladen werden. Importiere bei Bedarf eine gültige Sicherung.";
}
function validate(data) {
  const string = value => typeof value === "string";
  const validDate = value => string(value) && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(+fromISO(value)) && iso(fromISO(value)) === value;
  const valueOK = (id, value) => Number.isFinite(value) && value >= (tests[id].max ? 0 : .01) && (!tests[id].max || (Number.isInteger(value) && value <= tests[id].max));
  const unique = entries => new Set(entries.map(entry => entry.id)).size === entries.length;
  const profile = data?.profile;
  if (data?.version !== 1 || !profile || !string(profile.name) || (profile.birthday !== "" && !validDate(profile.birthday)) || !string(profile.goals)) throw Error("Das Spielerprofil oder die Dateiversion ist ungültig.");
  if (!Array.isArray(data.results) || !data.results.every(r => r && Object.hasOwn(tests,r.test) && string(r.id) && validDate(r.date) && string(r.setup) && r.setup.trim() && string(r.conditions) && string(r.notes) && Array.isArray(r.attempts) && r.attempts.length && r.attempts.length <= 20 && r.attempts.some(a => a !== null) && r.attempts.every(a => a === null || valueOK(r.test,a))) || !unique(data.results)) throw Error("Die Datei enthält ungültige Testergebnisse.");
  if (!Array.isArray(data.sessions) || !data.sessions.every(s => s && string(s.id) && string(s.title) && Object.hasOwn(goals,s.goal) && validDate(s.date) && Number.isInteger(s.minutes) && s.minutes >= 1 && s.minutes <= 240 && string(s.focus) && string(s.notes) && ["planned","done","skipped"].includes(s.status) && (s.status === "done" ? validDate(s.actualDate) && Number.isInteger(s.actualMinutes) && s.actualMinutes >= 1 && s.actualMinutes <= 240 : s.actualDate === "" && s.actualMinutes === null) && Array.isArray(s.exercises) && s.exercises.length >= 1 && s.exercises.length <= 4 && s.exercises.every(e => e && ["name","dose","progression","success","stop"].every(k => string(e[k]) && e[k].trim()))) || !unique(data.sessions)) throw Error("Die Datei enthält ungültige Trainingseinheiten.");
  if (!data.targets || Array.isArray(data.targets) || typeof data.targets !== "object" || !Object.entries(data.targets).every(([id,t]) => Object.hasOwn(tests,id) && t && valueOK(id,t.value) && (t.date === "" || validDate(t.date)) && string(t.setup) && t.setup.trim())) throw Error("Die Datei enthält ungültige Zielwerte.");
  return {version:1,profile,results:data.results,sessions:data.sessions,targets:data.targets};
}
function saveProfiles(nextProfiles, nextId, message, overwrite = false) {
  try {
    if (loadIssue && !overwrite) throw Error("Bitte zuerst ein gültiges Backup importieren.");
    if (localStorage.getItem(KEY) !== savedCollection) throw Error("Der Datenstand wurde in einem anderen Fenster geändert. Lade die Seite neu.");
    const saved = JSON.stringify({version:2,activeProfileId:nextId,profiles:nextProfiles});
    localStorage.setItem(KEY, saved);
    savedCollection = saved;
    loadIssue = "";
    profiles = nextProfiles;
    activeProfileId = nextId;
    state = profiles.find(p => p.id === nextId).data;
    if (message) toast(message);
    return true;
  } catch (error) {
    showError(error.name === "QuotaExceededError" ? "Der lokale Browserspeicher ist voll oder gesperrt." : error.message);
    return false;
  }
}
function persist(next, message, overwrite = false) {
  const validated = validate(next);
  const updated = profiles.map(p => p.id === activeProfileId ? {...p,data:validated} : p);
  return saveProfiles(updated,activeProfileId,message,overwrite);
}
function activateProfile(nextProfiles, nextId, message) {
  if (!saveProfiles(nextProfiles,nextId,message)) return false;
  for (const key of Object.keys(filters)) filters[key] = "";
  weekStart = monday(today());
  return true;
}
function toast(message) {
  $("#toast").textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $("#toast").textContent = ""; }, 3600);
}
function showError(message) {
  const error = $(".form-error", $("#dialog"));
  if ($("#dialog").open && error) error.textContent = message;
  else toast(message);
}
const id = () => crypto.randomUUID();
const chip = (label, style = "") => `<span class="chip ${style}">${esc(label)}</span>`;
const btn = (label, action, style = "", value = "") => `<button type="button" class="${style}" data-action="${action}" data-value="${esc(value)}">${esc(label)}</button>`;
const field = (label, name, value = "", opts = {}) => `<label class="field ${opts.full ? "full" : ""}">${esc(label)}<input name="${name}" type="${opts.type || "text"}" value="${esc(value)}" ${opts.attrs || ""}></label>`;
const area = (label,name,value = "", attrs = "") => `<label class="field full">${esc(label)}<textarea name="${name}" ${attrs}>${esc(value)}</textarea></label>`;
const options = (entries, current) => entries.map(([key,label]) => `<option value="${esc(key)}" ${key === current ? "selected" : ""}>${esc(label)}</option>`).join("");
const goalOptions = Object.entries(goals).map(([key,g]) => [key,g.name]);
const testOptions = Object.entries(tests).map(([key,t]) => [key,t.name]);
const goalName = key => goals[key].name;
const metric = (label,value,detail) => `<div class="metric"><span>${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(detail)}</small></div>`;
const pageHead = (title,subtitle,action = "") => `<div class="heading"><div><h1>${esc(title)}</h1><p class="sub">${esc(subtitle)}</p></div><div class="actions">${action}</div></div>`;
const fmt = (value,test) => {
  const unit = tests[test].unit;
  const formatted = unit === "/ 10" ? num(value) : new Intl.NumberFormat("de-DE",{minimumFractionDigits:2,maximumFractionDigits:2}).format(value);
  return formatted + " " + unit;
};
const bestAttempt = row => {
  const valid = row.attempts.filter(a => a !== null);
  return tests[row.test].lower ? Math.min(...valid) : Math.max(...valid);
};
const dateMatches = value => (!filters.from || value >= filters.from) && (!filters.to || value <= filters.to);
const goalMatches = goal => !filters.goal || goal === filters.goal;
const rows = (source = state.results) => source.filter(r => (!filters.test || r.test === filters.test) && goalMatches(tests[r.test].goal) && dateMatches(r.date)).sort((a,b) => b.date.localeCompare(a.date));
const age = () => {
  if (!state.profile.birthday) return null;
  const [y,m,d] = today().split("-").map(Number);
  const [by,bm,bd] = state.profile.birthday.split("-").map(Number);
  return y - by - Number(m < bm || (m === bm && d < bd));
};
function filterBar({test = true, dates = true, series = false} = {}) {
  const list = testOptions.filter(([key]) => goalMatches(tests[key].goal));
  const seriesList = [...new Set(rows().map(r => r.setup))].sort();
  return `<div class="filters">
    ${test ? `<label>Test<select data-filter="test">${options([["","Alle Tests"],...list],filters.test)}</select></label>` : ""}
    <label>Trainingsziel<select data-filter="goal">${options([["","Alle Ziele"],...goalOptions],filters.goal)}</select></label>
    ${dates ? `<label>Von<input type="date" data-filter="from" value="${esc(filters.from)}"></label><label>Bis<input type="date" data-filter="to" value="${esc(filters.to)}"></label>` : ""}
    ${series && seriesList.length ? `<label>Messreihe<select data-filter="series">${options([["","Alle Messreihen"],...seriesList.map(s => [s,s])],filters.series)}</select></label>` : ""}
  </div>`;
}
function chart(data, test, setup, emptyButton = false) {
  if (!data.length) return `<div class="chart-empty"><div class="empty-icon">⌁</div><h3>Für diese Messreihe liegen keine Werte vor</h3><p>Der Bestwert erscheint nach dem ersten Test.</p>${emptyButton ? btn("Ersten Test erfassen","result","small-btn",test) : ""}</div>`;
  const ordered = [...data].reverse().sort((a,b) => a.date.localeCompare(b.date));
  const values = ordered.map(r => ({best:bestAttempt(r),date:r.date}));
  const target = state.targets[test]?.setup === setup ? state.targets[test].value : null;
  const numbers = values.map(v => v.best).concat(target === null ? [] : [target]);
  const min = Math.min(...numbers), max = Math.max(...numbers);
  const pad = Math.max((max - min)*.12, .02);
  const lo = Math.max(0,min - pad), hi = max + pad;
  const timestamps = values.map(v => +fromISO(v.date));
  const firstTime = timestamps[0];
  const elapsed = timestamps[timestamps.length - 1] - firstTime;
  const x = i => elapsed ? 53 + (timestamps[i] - firstTime) * 410 / elapsed : 258;
  const y = v => 150 - ((v - lo) / (hi - lo)) * 128;
  const lines = [0,.25,.5,.75,1].map(frac => {const v = lo+(hi-lo)*frac;return `<line x1="50" x2="467" y1="${y(v)}" y2="${y(v)}" stroke="#dce3da"/><text x="43" y="${y(v)+3}" text-anchor="end">${num(v)}</text>`;}).join("");
  const plot = () => `<polyline points="${values.map((v,i) => `${x(i)},${y(v.best)}`).join(" ")}" fill="none" stroke="#23683e" stroke-width="2.5"/>` + values.map((v,i) => `<circle cx="${x(i)}" cy="${y(v.best)}" r="4" fill="#23683e"><title>${dateText(v.date)} · ${fmt(v.best,test)}</title></circle>`).join("");
  let lastLabel = -Infinity;
  const labels = values.map((v,i) => {
    const position = x(i);
    const final = i === values.length - 1;
    if (!final && (position - lastLabel < 46 || x(values.length - 1) - position < 46)) return "";
    lastLabel = position;
    return `<text x="${position}" y="170" text-anchor="middle">${dateText(v.date,false)}</text>`;
  }).join("");
  return `<div class="legend"><span><b style="background:#23683e"></b>Bestwert</span>${target === null ? "" : '<span><b style="background:#ab7624"></b>Persönliches Ziel</span>'}</div><div class="chart-scroll"><svg class="chart" viewBox="0 0 490 179" role="img" aria-label="Verlauf ${esc(tests[test].name)} in ${esc(tests[test].unit)}" font-size="10" fill="#4f6353"><text x="11" y="12">${esc(tests[test].unit)}</text>${lines}${target === null ? "" : `<line x1="50" x2="467" y1="${y(target)}" y2="${y(target)}" stroke="#ab7624" stroke-dasharray="5 4"/>`}${plot()}${labels}</svg></div>`;
}
function table(data, limit = Infinity) {
  if (!data.length) return '<p>Keine Testeinträge für diese Auswahl.</p>';
  return `<div class="table-wrap"><table><thead><tr><th>Datum</th><th>Test / Messreihe</th><th>Versuche</th><th>Bestwert</th><th>Bedingungen / Notizen</th><th></th></tr></thead><tbody>${data.slice(0,limit).map(r => `<tr><td class="nowrap">${dateText(r.date)}</td><td><strong>${esc(tests[r.test].name)}</strong><br>${esc(r.setup)}</td><td>${r.attempts.map(a => a === null ? "ungültig" : num(a)).join(" · ")} ${esc(tests[r.test].unit)}</td><td class="nowrap"><strong>${fmt(bestAttempt(r),r.test)}</strong></td><td><p>${esc(r.conditions || "—")}</p><p>${esc(r.notes)}</p></td><td>${btn("Bearbeiten","edit-result","small-btn",r.id)}</td></tr>`).join("")}</tbody></table></div>`;
}
function startView() {
  const all = [...state.results].sort((a,b) => b.date.localeCompare(a.date));
  const target = state.targets.long;
  const setup = target?.setup || all.find(r => r.test === "long")?.setup || "Training";
  const jumps = all.filter(r => r.test === "long" && r.setup === setup);
  const top = jumps.length ? fmt(Math.max(...jumps.map(bestAttempt)),"long") : "—";
  const now = monday(today()), end = shift(now,6);
  const done = state.sessions.filter(s => s.status === "done" && s.actualDate >= now && s.actualDate <= end).length;
  const planned = state.sessions.filter(s => s.date >= now && s.date <= end).length;
  return `<section class="hero"><div class="hero-content"><div class="tagline">${esc(["Tennis", state.profile.name, age() === null ? "" : `${age()} Jahre`].filter(Boolean).join(" · "))}</div><h1>AthletikDNA</h1><p>Tests erfassen, Trainingsblöcke planen und den Fortschritt auf dem Platz verfolgen.</p><div class="actions">${btn("+ Test erfassen","result","primary")}<a class="btn ghost" href="#training">Wochenplan →</a></div></div><div class="hero-score"><strong>${target ? fmt(target.value,"long") : "—"}</strong><span>Persönliches Ziel · Standweitsprung</span></div></section>
  <div class="metrics">${metric("Bester Standweitsprung",top,setup)}${metric("Testeinträge",all.length,all[0] ? "Letzter Test " + dateText(all[0].date) : "Erste Messung offen")}${metric("Einheiten diese Woche",done + " / " + planned,"absolviert / geplant")}</div>
  <div class="grid"><section class="card"><div class="section-head"><div><h2>Standweitsprung</h2><p class="small">${esc(setup)}</p></div><a class="btn small-btn" href="#tests">Alle Tests →</a></div>${chart(jumps,"long",setup,true)}</section>
  <section class="card"><div class="section-head"><h2>Trainingsziele</h2></div>${Object.entries(goals).map(([key,g]) => `<div class="focus-row"><div class="focus-name"><span class="focus-icon">${g.icon}</span><strong>${g.name}</strong></div>${btn("Ansehen","focus","small-btn",key)}</div>`).join("")}</section></div>
  <section class="card" style="margin-top:14px"><div class="section-head"><h2>Letzte Testeinträge</h2></div>${table(all,4)}</section>`;
}
function testView() {
  const data = rows().filter(r => !filters.series || r.setup === filters.series);
  const groups = new Map();
  for (const row of data) {
    const key = JSON.stringify([row.test,row.setup]);
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(row);
  }
  return `${pageHead("Testprotokoll","Messungen mit Versuchen, Bedingungen und Notizen dokumentieren.",btn("+ Test erfassen","result","primary",filters.test))}
  <div class="stack"><section class="card">${filterBar({series:true})}<p class="note">Gib vergleichbaren Tests denselben Messreihen-Namen. Verwende für anderes Ballgewicht, andere Sprungfolge oder einen neuen Slalomaufbau eine eigene Messreihe.</p></section>
  <section class="card"><div class="section-head"><h2>Ergebnistabelle</h2><span class="small">${data.length} Einträge</span></div>${table(data)}</section>
  <section class="card"><div class="section-head"><h2>Entwicklung</h2></div>${groups.size ? `<div class="grid">${[...groups.values()].map(group => `<div><h3>${esc(tests[group[0].test].name)}</h3><p class="small">${esc(group[0].setup)}</p>${chart(group,group[0].test,group[0].setup)}</div>`).join("")}</div>` : chart([],filters.test || "long","")}</section></div>`;
}
const statusText = {planned:"Geplant",done:"Absolviert",skipped:"Ausgefallen"};
const inWeek = value => value >= weekStart && value <= shift(weekStart,6);
function sessionCard(s) {
  return `<article class="card block"><div class="heading" style="margin:0"><div><div class="actions">${chip(goalName(s.goal))}${chip(statusText[s.status],s.status === "done" ? "done" : "")}</div><h2 style="margin-top:6px">${esc(s.title)}</h2><p class="small">Plan ${dateText(s.date)} · ${s.minutes} Min.${s.actualDate ? " · Ist " + dateText(s.actualDate) + " · " + s.actualMinutes + " Min." : ""}</p></div>${btn("Bearbeiten","edit-session","small-btn",s.id)}</div><p class="sub">${esc(s.focus)}</p>${s.notes ? `<p class="note sub">${esc(s.notes)}</p>` : ""}<details><summary>${s.exercises.length} Übungen und Kriterien</summary><div class="exercises">${s.exercises.map(e => `<div class="exercise"><h3>${esc(e.name)}</h3><p>${esc(e.dose)}</p><p><strong>Steigerung</strong> · ${esc(e.progression)}</p><p><strong>Erfolg</strong> · ${esc(e.success)}</p><p><strong>Stopp</strong> · ${esc(e.stop)}</p></div>`).join("")}</div></details></article>`;
}
function trainingView() {
  const relevant = state.sessions.filter(s => goalMatches(s.goal) && (inWeek(s.date) || inWeek(s.actualDate))).sort((a,b) => a.date.localeCompare(b.date));
  return `${pageHead("Wochenplan","Trainingsblöcke planen und absolvierte Einheiten mit Datum und Dauer festhalten.",btn("+ Einheit planen","session","primary",weekStart <= today() && inWeek(today()) ? today() : weekStart))}
  <div class="stack"><section class="card"><div class="section-head"><h2>${dateText(weekStart,false)} – ${dateText(shift(weekStart,6))}</h2><div class="actions">${btn("← Woche","week","small-btn","-7")}${btn("Heute","week","small-btn","0")}${btn("Woche →","week","small-btn","7")}</div></div>
  ${filterBar({test:false,dates:false})}
  <div class="week">${Array.from({length:7},(_,i) => {
    const day = shift(weekStart,i);
    const items = relevant.filter(s => s.date === day || s.actualDate === day);
    return `<div class="day ${day === today() ? "today" : ""}"><strong>${["Mo","Di","Mi","Do","Fr","Sa","So"][i]} ${dateText(day,false)}</strong>${items.map(s => btn((s.actualDate === day ? "✓ " : s.status === "skipped" ? "× " : "Plan · ") + s.title,"edit-session","",s.id)).join("")}${btn("+ Planen","session","add-day",day)}</div>`;
  }).join("")}</div></section>
  ${relevant.length ? relevant.map(sessionCard).join("") : '<section class="card"><p>Für diese Woche und Zielauswahl sind keine Trainingsblöcke eingetragen.</p></section>'}
  <section class="card"><div class="section-head"><h2>Trainingsvorlagen</h2><span class="small">Je 10 Minuten nach dem Aufwärmen</span></div><p class="sub">Diese Zusatzblöcke lassen sich neben dem TNB-Training einplanen. Dauer, Übungen und Kriterien sind bearbeitbar.</p>${templates.map(t => `<div class="item-row"><div><strong>${t.title}</strong><p class="small">${t.focus}</p></div>${btn("Übernehmen","template","small-btn",t.id)}</div>`).join("")}</section></div>`;
}
function compareView() {
  const testsToCompare = Object.entries(tests).filter(([key,t]) => (!filters.test || filters.test === key) && goalMatches(t.goal));
  const currentRows = rows();
  let weekFrom = filters.from || (filters.to ? monday(filters.to) : monday(today()));
  let weekTo = filters.to || shift(weekFrom,6);
  const within = value => value && value >= weekFrom && value <= weekTo;
  const planned = state.sessions.filter(s => within(s.date) && goalMatches(s.goal));
  const done = state.sessions.filter(s => within(s.actualDate) && goalMatches(s.goal));
  const plannedMinutes = planned.reduce((total,s) => total + s.minutes,0);
  const actualMinutes = done.reduce((total,s) => total + s.actualMinutes,0);
  return `${pageHead("Soll / Ist","Persönliche Testziele und geplante Trainingszeit mit den erfassten Ergebnissen abgleichen.")}
  <div class="stack"><section class="card">${filterBar()}<p class="note">Für Testziele zählt der beste gültige Wert im gewählten Zeitraum und in derselben Messreihe. Trainingsdaten beziehen sich ohne Datumsfilter auf die aktuelle Woche.</p></section>
  <section class="card"><div class="section-head"><h2>Trainingsumfang</h2><span class="small">${dateText(weekFrom)} – ${dateText(weekTo)}</span></div><div class="compare"><div><strong>Einheiten</strong></div><div><span>Geplant</span><strong>${planned.length}</strong></div><div><span>Absolviert</span><strong>${done.length}</strong></div></div><div class="compare"><div><strong>Minuten</strong></div><div><span>Geplant</span><strong>${plannedMinutes}</strong></div><div><span>Absolviert</span><strong>${actualMinutes}</strong></div></div></section>
  <section class="card"><div class="section-head"><h2>Persönliche Testziele</h2></div>
  ${testsToCompare.map(([key,t]) => {
    const target = state.targets[key];
    const results = currentRows.filter(r => r.test === key && (!target || r.setup === target.setup));
    const comparable = target || new Set(results.map(r => r.setup)).size <= 1;
    const best = results.length && comparable ? (t.lower ? Math.min : Math.max)(...results.map(bestAttempt)) : null;
    const diff = target && best !== null ? (t.lower ? best - target.value : target.value - best) : null;
    return `<div class="compare"><div><strong>${esc(t.name)}</strong><span>${esc(target?.setup || results[0]?.setup && comparable && results[0].setup || "—")}</span>${btn(target ? "Ziel bearbeiten" : "Ziel setzen","target","small-btn",key)}</div><div><span>Soll</span><strong>${target ? fmt(target.value,key) : "Offen"}</strong>${target?.date ? `<span>Bis ${dateText(target.date)}</span>` : ""}</div><div><span>Ist · Bestwert</span><strong>${best === null ? (comparable ? "Offen" : "Mehrere Messreihen") : fmt(best,key)}</strong>${diff === null ? "" : `<span>${diff <= 0.000001 ? "Zielwert erreicht" : fmt(diff,key) + " bis zum Ziel"}</span>`}</div></div>`;
  }).join("")}</section></div>`;
}
function refsView() {
  const cards = Object.entries(tests).filter(([key,t]) => (!filters.test || filters.test === key) && goalMatches(t.goal));
  return `${pageHead("Teststandards","Offizielle Turnierregeln, allgemeine Referenzen und eigene Trainingsmessungen.")}
  <div class="stack sources"><section class="card">${filterBar({dates:false})}<p class="note">Die TNB-Beschreibung dokumentiert Teamwettbewerbe des Mehrkampfs 2025. Welches Format für einen Jahrgang am nächsten Testtermin gilt, bleibt offen. Individuelle TNB-Grenzwerte sind nicht belegt.</p></section>
  <section class="card"><h2>Allgemeine Vergleichswerte</h2><p>Motorischer Test NRW · Standweitsprung · Mädchen · höchste Leistungsklasse (Prozentrang 81–100)</p><div class="table-wrap sub"><table><thead><tr><th>Alter</th><th>Untergrenze laut NRW-Tabelle</th></tr></thead><tbody><tr><td>8 Jahre</td><td>über 137 cm</td></tr><tr><td>9 Jahre</td><td>über 146 cm</td></tr><tr><td>10 Jahre</td><td>über 154 cm</td></tr></tbody></table></div><p>Für einen Vergleich gelten das NRW-Protokoll und das Alter am Testtag. Die Tabelle gibt die Untergrenze der höchsten Leistungsklasse an. Die Top-2-%-Schwelle und der individuelle Rang im TNB bleiben offen. Vergleichswerte für die übrigen Tests bleiben offen.</p><p><a href="${nrwLink}" target="_blank" rel="noopener">Testanleitung NRW, Tabellen 9–11 ↗</a></p></section>
  <section class="card"><h2>Offizielle TNB-Beschreibungen und eigene Protokolle</h2><p><a href="${tnbLink}" target="_blank" rel="noopener">TNB-Jüngstenmeisterschaften · Mehrkampfübungen 2025 ↗</a></p></section>
  ${cards.map(([key,t]) => {
    const reference = sources[key];
    return `<section class="card"><div class="section-head"><h2>${esc(t.name)}</h2>${chip(reference?.official ? "TNB 2025 · dokumentiert" : "TNB-Anforderung offen",reference?.official ? "official" : "open")}</div>${reference?.official ? `<p>${esc(reference.official)} · S. ${reference.page}</p>` : ""}${reference?.practice ? `<p class="note"><strong>Eigenes Trainingsprotokoll</strong> · ${esc(reference.practice)}</p>` : ""}</section>`;
  }).join("")}</div>`;
}
function profileView() {
  const edit = btn(state.profile.name ? "Profil bearbeiten" : "Profil benennen","profile","quiet");
  const add = btn("+ Profil anlegen","new-profile","primary");
  return `${pageHead("Spielerprofile","Trainingsziele, Testhistorie und Datensicherung.",edit + add)}
  <div class="stack"><div class="grid"><section class="card"><h2>${esc(state.profile.name || "Profil anlegen")}</h2>${state.profile.birthday ? `<p class="sub">${age()} Jahre · Geboren am ${dateText(state.profile.birthday)}</p>` : ""}<h3 class="sub">Trainingsziele</h3><p class="sub">${esc(state.profile.goals)}</p></section>
  <section class="card"><h2>Datensicherung</h2><p class="sub">Daten werden im Browser dieses Geräts gespeichert. Die JSON-Sicherung gilt für das ausgewählte Profil.</p><div class="actions sub">${btn("JSON exportieren","export","quiet")}${btn("JSON importieren","import","quiet")}</div>${loadIssue ? `<p class="note sub">${esc(loadIssue)}</p>` : ""}</section></div>
  <section class="card"><div class="section-head"><h2>Testhistorie</h2><a class="btn small-btn" href="#tests">Testprotokoll →</a></div>${table([...state.results].sort((a,b) => b.date.localeCompare(a.date)))}</section></div>`;
}
const dialog = $("#dialog");
const view = $("#view");
function redraw() {
  const screen = {start:startView,tests:testView,training:trainingView,vergleich:compareView,referenzen:refsView,profil:profileView};
  $("#context").textContent = views[route];
  const picker = $("#active-profile");
  picker.innerHTML = options(profiles.map((p,i) => [p.id,p.data.profile.name || "Unbenanntes Profil " + (i + 1)]),activeProfileId);
  $("#manage-profiles").textContent = state.profile.name ? "Profile verwalten" : "Profil einrichten";
  document.querySelectorAll("[data-nav]").forEach(a => {
    if (a.dataset.nav === route) a.setAttribute("aria-current","page");
    else a.removeAttribute("aria-current");
  });
  view.innerHTML = screen[route]();
}
function navigate() {
  const hash = location.hash.slice(1);
  route = Object.hasOwn(views,hash) ? hash : "start";
  redraw();
  window.scrollTo(0,0);
}
function openForm(title,body,save,remove) {
  if (dialog.open) dialog.close();
  dialog.innerHTML = `<form><div class="section-head"><h2 id="dialog-title">${esc(title)}</h2>${btn("Schließen","close","small-btn")}</div>${body}<p class="form-error" role="alert"></p><div class="actions form-foot">${remove ? btn("Löschen","delete","danger") : ""}${btn("Abbrechen","close")}<button class="primary" type="submit">Speichern</button></div></form>`;
  const form = $("form",dialog);
  form.addEventListener("submit", e => {
    e.preventDefault();
    $(".form-error",dialog).textContent = "";
    try {
      if (save(new FormData(form))) { dialog.close(); redraw(); }
    } catch (error) { showError(error.message); }
  });
  if (remove) $('[data-action="delete"]',form).addEventListener("click", () => {
    if (confirm("Diesen Eintrag löschen?") && remove()) { dialog.close(); redraw(); }
  });
  dialog.showModal();
  return form;
}
function updateEntry(list,entry) {
  return list.some(row => row.id === entry.id) ? list.map(row => row.id === entry.id ? entry : row) : [...list,entry];
}
function testInputAttrs(test) {
  return tests[test].max ? 'min="0" max="10" step="1"' : 'min="0.01" step="0.01"';
}
function resultEditor(testId, existing) {
  const r = existing || {id:id(),test:testId || "long",date:today(),setup:"Training",conditions:"",notes:"",attempts:[undefined,undefined,undefined]};
  const form = openForm(existing ? "Testergebnis bearbeiten" : "Testergebnis erfassen",`<div class="form-grid">
    <label class="field full test-choice">Übung auswählen<select name="test">${options(testOptions,r.test)}</select></label>
    ${field("Datum","date",r.date,{type:"date",attrs:"required"})}
    ${field("Messreihe","setup",r.setup,{full:true,attrs:'required maxlength="90" list="setup-list"'})}<datalist id="setup-list"></datalist>
    ${area("Bedingungen","conditions",r.conditions,'maxlength="500" placeholder="Untergrund, Aufwärmen, Ballgewicht oder Slalomaufbau"')}
    <p class="note full" id="protocol"></p>
    <div class="full"><h3>Versuche <span id="attempt-unit"></span></h3><p class="small">Es zählt der beste gültige Versuch. Bei Zeitmessungen zählt die schnellste Zeit. Fehlversuche kannst du als ungültig markieren.</p><div id="attempts" class="sub"></div>${btn("+ Versuch","add-attempt","small-btn")}<p id="live-stat" class="small sub" aria-live="polite"></p></div>
    ${area("Notizen","notes",r.notes,'maxlength="2000"')}
  </div>`, data => {
    const test = data.get("test");
    const attempts = [...$("#attempts").children].flatMap(item => {
      const input = $('input[type="number"]',item);
      return $('input[type="checkbox"]',item).checked ? [null] : input.value === "" ? [] : [input.valueAsNumber];
    });
    if (!attempts.some(a => a !== null)) throw Error("Trage mindestens einen gültigen Versuch ein.");
    const entry = {...r,test,date:data.get("date"),setup:data.get("setup").trim(),conditions:data.get("conditions").trim(),notes:data.get("notes").trim(),attempts};
    return persist({...state,results:updateEntry(state.results,entry)},"Testergebnis gespeichert.");
  },existing && (() => persist({...state,results:state.results.filter(row => row.id !== r.id)},"Testergebnis gelöscht.")));
  const holder = $("#attempts");
  const select = $('[name="test"]',form);
  function live() {
    const attempts = [...holder.children].flatMap(item => {
      const input = $('input[type="number"]',item);
      return input.disabled || input.value === "" || !input.validity.valid ? [] : [input.valueAsNumber];
    });
    const best = attempts.length ? bestAttempt({test:select.value,attempts}) : null;
    $("#live-stat").textContent = best === null ? "Der Bestwert wird automatisch berechnet." : "Bestwert " + fmt(best,select.value);
  }
  function numberLabels() {
    [...holder.children].forEach((row,index) => { $("input[type=number]",row).setAttribute("aria-label","Versuch " + (index + 1)); });
  }
  function add(value) {
    if (holder.children.length >= 20) {showError("Maximal 20 Versuche pro Testeintrag.");return;}
    const row = document.createElement("div");
    row.className = "attempt-row";
    row.innerHTML = `<input type="number" ${testInputAttrs(select.value)} value="${esc(value)}" placeholder="Messwert" ${value === null ? "disabled" : ""}><label class="check"><input type="checkbox" ${value === null ? "checked" : ""}>Ungültig</label><button type="button" class="small-btn" aria-label="Versuch entfernen">×</button>`;
    holder.append(row);
    numberLabels();
    $("input[type=checkbox]",row).addEventListener("change", e => { $("input[type=number]",row).disabled = e.target.checked; live(); });
    $("button",row).addEventListener("click", () => { row.remove(); numberLabels(); live(); });
  }
  function setupInfo() {
    const t = tests[select.value];
    $("#attempt-unit").textContent = "(" + t.unit + ")";
    $("#protocol").textContent = sources[select.value]?.practice || "Halte das Messprotokoll in den Bedingungen fest.";
    $("#setup-list").innerHTML = options([...new Set(state.results.filter(row => row.test === select.value).map(row => row.setup))].map(s => [s,s]));
    [...holder.querySelectorAll('input[type="number"]')].forEach(input => {
      input.min = t.max ? 0 : .01;
      input.step = t.max ? 1 : .01;
      if (t.max) input.max = t.max;
      else input.removeAttribute("max");
    });
    live();
  }
  r.attempts.forEach(add);
  setupInfo();
  select.addEventListener("change",setupInfo);
  holder.addEventListener("input",live);
  $('[data-action="add-attempt"]',form).addEventListener("click",() => { add(undefined); holder.lastElementChild?.querySelector("input")?.focus(); });
}
function sessionEditor(date,existing,template) {
  const s = existing || {id:id(),title:template?.title || "",goal:template?.goal || filters.goal || "jump",date:date || today(),minutes:template?.minutes || 10,focus:template?.focus || "",status:"planned",actualDate:"",actualMinutes:null,notes:"",exercises:template?.exercises || [{}]};
  const form = openForm(existing ? "Trainingseinheit bearbeiten" : "Trainingseinheit planen",`<div class="form-grid">
    ${field("Name des Blocks","title",s.title,{full:true,attrs:'required maxlength="100"'})}
    <label class="field">Trainingsziel<select name="goal">${options(goalOptions,s.goal)}</select></label>
    <label class="field">Status<select name="status">${options(Object.entries(statusText),s.status)}</select></label>
    ${field("Geplant am","date",s.date,{type:"date",attrs:"required"})}
    ${field("Geplante Minuten","minutes",s.minutes,{type:"number",attrs:'required min="1" max="240"'})}
    ${field("Absolviert am","actualDate",s.actualDate,{type:"date"})}
    ${field("Absolvierte Minuten","actualMinutes",s.actualMinutes,{type:"number",attrs:'min="1" max="240"'})}
    ${area("Ziel des Blocks","focus",s.focus,'required maxlength="600"')}
    <div class="full"><div class="section-head"><h3>Übungen <span id="exercise-count"></span></h3>${btn("+ Übung","add-exercise","small-btn")}</div><div id="exercise-list"></div></div>
    ${area("Notizen zur Durchführung","notes",s.notes,'maxlength="2000"')}
  </div>`, data => {
    const status = data.get("status");
    const exercises = [...$("#exercise-list").children].map(e => Object.fromEntries([...e.querySelectorAll("input,textarea")].map(input => [input.name,input.value.trim()])));
    if (!exercises.length) throw Error("Der Block braucht mindestens eine Übung.");
    const entry = {...s,title:data.get("title").trim(),goal:data.get("goal"),status,date:data.get("date"),minutes:Number(data.get("minutes")),actualDate:status === "done" ? data.get("actualDate") : "",actualMinutes:status === "done" ? Number(data.get("actualMinutes")) : null,focus:data.get("focus").trim(),notes:data.get("notes").trim(),exercises};
    if (!entry.title || !entry.focus) throw Error("Gib einen Namen und ein Ziel für den Block ein.");
    return persist({...state,sessions:updateEntry(state.sessions,entry)},"Trainingseinheit gespeichert.");
  },existing && (() => persist({...state,sessions:state.sessions.filter(row => row.id !== s.id)},"Trainingseinheit gelöscht.")));
  const holder = $("#exercise-list");
  const addBtn = $('[data-action="add-exercise"]',form);
  function labels() {
    [...holder.children].forEach((row,index) => { $("legend",row).textContent = "Übung " + (index + 1); });
    $("#exercise-count").textContent = "(" + holder.children.length + " / 4)";
    addBtn.disabled = holder.children.length >= 4;
  }
  function add(e) {
    if (holder.children.length >= 4) return;
    const row = document.createElement("fieldset");
    row.className = "editor-ex";
    row.innerHTML = `<legend></legend><div class="form-grid">${field("Name","name",e.name,{attrs:'required maxlength="100"'})}${field("Umfang","dose",e.dose,{attrs:'required maxlength="140"'})}${area("Steigerung","progression",e.progression,'required maxlength="500"')}${area("Erfolgskriterium","success",e.success,'required maxlength="500"')}${area("Stoppkriterium","stop",e.stop,'required maxlength="500"')}</div><div class="actions sub">${btn("Übung entfernen","remove-exercise","small-btn danger")}</div>`;
    holder.append(row);
    labels();
    $("button",row).addEventListener("click",() => {row.remove();labels();});
  }
  function actualInputs() {
    const isDone = $('[name="status"]',form).value === "done";
    const dateInput = $('[name="actualDate"]',form);
    const minutesInput = $('[name="actualMinutes"]',form);
    for (const input of [dateInput,minutesInput]) {
      input.parentElement.hidden = !isDone;
      input.disabled = !isDone;
      input.required = isDone;
    }
    if (isDone && !dateInput.value) dateInput.value = today();
    if (isDone && !minutesInput.value) minutesInput.value = $('[name="minutes"]',form).value;
  }
  s.exercises.forEach(add);
  actualInputs();
  addBtn.addEventListener("click",() => {add({});holder.lastElementChild?.querySelector("input")?.focus();});
  $('[name="status"]',form).addEventListener("change",actualInputs);
}
function targetEditor(key) {
  const t = state.targets[key];
  const list = [...new Set(state.results.filter(r => r.test === key).map(r => r.setup))];
  openForm("Ziel · " + tests[key].name,`<div class="form-grid">
    ${field("Zielwert (" + tests[key].unit + ")","value",t?.value,{type:"number",attrs:"required " + testInputAttrs(key)})}
    ${field("Zieldatum (optional)","date",t?.date,{type:"date"})}
    ${field("Messreihe","setup",t?.setup || list[0] || "Training",{full:true,attrs:'required maxlength="90" list="target-series"'})}
    <datalist id="target-series">${options(list.map(s => [s,s]))}</datalist>
    <p class="note full">Der Vergleich verwendet Einzelresultate aus dieser Messreihe.</p>
  </div>`, data => persist({...state,targets:{...state.targets,[key]:{value:Number(data.get("value")),date:data.get("date"),setup:data.get("setup").trim()}}},"Ziel gespeichert."),
  t && (() => {
    const targets = {...state.targets};
    delete targets[key];
    return persist({...state,targets},"Ziel gelöscht.");
  }));
}
function profileEditor(create = false) {
  const base = create ? initial() : state;
  const p = base.profile;
  openForm(create ? "Spielerprofil anlegen" : "Spielerprofil bearbeiten",`<div class="form-grid">${field("Vorname","name",p.name,{attrs:'required maxlength="50"'})}${field("Geburtsdatum","birthday",p.birthday,{type:"date",attrs:'max="' + today() + '"'})}${area("Trainingsziele","goals",p.goals,'maxlength="1000"')}</div>`,data => {
    const name = data.get("name").trim();
    if (!name) throw Error("Gib einen Vornamen ein.");
    const next = {...base,profile:{name,birthday:data.get("birthday"),goals:data.get("goals").trim()}};
    if (!create) return persist(next,"Profil gespeichert.");
    if (profiles.length === 1 && !state.profile.name && !state.profile.birthday && !state.profile.goals &&
        !state.results.length && !state.sessions.length && !Object.keys(state.targets).length) {
      return persist(next,"Profil angelegt.");
    }
    const newId = id();
    return activateProfile([...profiles,{id:newId,data:validate(next)}],newId,"Profil angelegt.");
  });
}
$("#active-profile").addEventListener("change", e => {
  const nextId = e.target.value;
  if (!profiles.some(p => p.id === nextId) || !activateProfile(profiles,nextId)) {
    e.target.value = activeProfileId;
    return;
  }
  redraw();
});
function download() {
  if (loadIssue) {toast("Der gespeicherte Datenstand konnte nicht geladen werden.");return;}
  const blob = new Blob([JSON.stringify(state,null,2)],{type:"application/json"});
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  const label = state.profile.name.replace(/[^\p{L}\p{N}-]+/gu,"-");
  link.download = ["athletikdna",label,today()].filter(Boolean).join("-") + ".json";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url),1000);
  toast("JSON-Sicherung erstellt.");
}
$("#import").addEventListener("change", async e => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  const targetId = activeProfileId;
  try {
    if (file.size > 5 * 1024 * 1024) throw Error("Die Sicherungsdatei darf höchstens 5 MB groß sein.");
    let parsed;
    try {parsed = JSON.parse(await file.text());} catch {throw Error("Die Datei enthält kein gültiges JSON.");}
    const incoming = validate(parsed);
    if (targetId !== activeProfileId) throw Error("Wähle die Sicherung für das aktive Profil erneut aus.");
    openForm("Sicherung importieren",`<p>${esc(incoming.profile.name)} · ${incoming.results.length} Testeinträge · ${incoming.sessions.length} Trainingseinheiten</p><p class="note sub">Beim Speichern ersetzt die Datei die Daten des aktiven Profils „${esc(state.profile.name || "Unbenannt")}“.</p>`,() => persist(incoming,"Sicherung importiert.",true));
  } catch (error) {showError(error.message);}
});
document.addEventListener("click", e => {
  const button = e.target.closest("button[data-action]");
  if (!button) return;
  const {action,value} = button.dataset;
  const actions = {
    close:() => dialog.close(),
    result:() => resultEditor(value),
    "edit-result":() => resultEditor("",state.results.find(r => r.id === value)),
    session:() => sessionEditor(value),
    "edit-session":() => sessionEditor("",state.sessions.find(s => s.id === value)),
    template:() => sessionEditor(inWeek(today()) ? today() : weekStart,undefined,templates.find(t => t.id === value)),
    week:() => { weekStart = value === "0" ? monday(today()) : shift(weekStart,Number(value)); redraw(); },
    target:() => targetEditor(value),
    profile:() => profileEditor(),
    "new-profile":() => profileEditor(true),
    focus:() => {filters.goal = value;filters.test = "";filters.series = "";location.hash = "vergleich";},
    export:download,
    import:() => $("#import").click()
  };
  if (Object.hasOwn(actions,action)) actions[action]();
});
view.addEventListener("change", e => {
  const {filter} = e.target.dataset;
  if (!Object.hasOwn(filters,filter)) return;
  filters[filter] = e.target.value;
  if (filter === "goal" && filters.test && !goalMatches(tests[filters.test].goal)) filters.test = "";
  if (filter !== "series" && !rows().some(r => r.setup === filters.series)) filters.series = "";
  if (filters.from && filters.to && filters.from > filters.to) {
    if (filter === "from") filters.to = filters.from;
    else filters.from = filters.to;
  }
  redraw();
  view.querySelector('[data-filter="' + filter + '"]')?.focus({preventScroll:true});
});
window.addEventListener("hashchange",navigate);
navigate();
