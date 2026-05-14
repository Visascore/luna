const storageKey = "lunaease-state-v1";
const apiBase = window.location.protocol === "file:" ? "http://localhost:3000" : "";

const defaultState = {
  profileName: "Paula",
  selectedMood: "steady",
  activities: [],
  checkins: {},
  settings: {
    lastStart: "",
    cycleLength: 28,
    periodLength: 5,
  },
};

const state = loadState();
const todayKey = formatDateKey(new Date());
let breathRunning = false;
let breathModeIndex = 0;
let breathStart = 0;
let timerSeconds = 20 * 60;
let timerRunning = false;
let timerId = null;
let stretchIndex = 0;
let promptIndex = 0;
let gameLetters = [];
let gameWord = "";
let gameCategory = "";
let gameStep = 0;
let gameRound = 0;
let currentGameMode = "wishlist";
let glowTargets = [];
let glowFound = 0;
let calmTargets = [];
let calmFound = 0;
let score = 0;
let backendOnline = false;
let stateSaveTimer = null;

const breathModes = [
  { name: "calm", phases: [["Inhale", 4], ["Hold", 2], ["Exhale", 6]] },
  { name: "box", phases: [["Inhale", 4], ["Hold", 4], ["Exhale", 4], ["Hold", 4]] },
  { name: "soft", phases: [["Inhale", 3], ["Exhale", 5]] },
];

const stretches = [
  {
    name: "Knees-to-chest hold",
    duration: "60 sec",
    copy: "Lie down and pull both knees toward your chest. Keep your jaw and shoulders soft.",
  },
  {
    name: "Child pose",
    duration: "90 sec",
    copy: "Fold forward with knees wide and breathe into your lower back.",
  },
  {
    name: "Seated forward fold",
    duration: "60 sec",
    copy: "Reach toward your feet without forcing the stretch. Let your belly relax.",
  },
  {
    name: "Slow hip circles",
    duration: "45 sec",
    copy: "Stand or sit and move your hips in small circles, then switch direction.",
  },
];

const prompts = [
  "Name five soft textures you can see or imagine.",
  "Find three things in the room with curved edges.",
  "Build a tiny story using the words moon, cup, and window.",
  "Count backward from 80 by threes.",
  "Pick a color and spot seven examples of it.",
  "Describe your ideal cozy drink in exact detail.",
  "List four songs that match a quiet evening.",
  "Make a mental map of the nearest route to fresh air.",
];

const comfortPlans = [
  {
    max: 3,
    heading: "Keep it light and steady",
    copy: "Try a short breathing round, drink water, and keep tracking so patterns become clearer.",
    icon: "◐",
  },
  {
    max: 6,
    heading: "Ease tension first",
    copy: "Use slow breathing with a heat timer, then switch to a prompt or tapping game.",
    icon: "◎",
  },
  {
    max: 10,
    heading: "Prioritize full comfort",
    copy: "Set up heat, reduce demands, use guided breathing, and consider contacting a clinician if pain feels unusual.",
    icon: "◉",
  },
];

const wishlistWords = [
  { word: "WIG", category: "beauty" },
  { word: "BAG", category: "style" },
  { word: "SHOES", category: "style" },
  { word: "DRESS", category: "fashion" },
  { word: "RINGS", category: "jewelry" },
  { word: "PERFUME", category: "beauty" },
  { word: "MAKEUP", category: "beauty" },
  { word: "LOTION", category: "self care" },
  { word: "PHONE", category: "tech" },
  { word: "WATCH", category: "accessory" },
  { word: "NAILS", category: "beauty" },
  { word: "JEANS", category: "fashion" },
  { word: "HEELS", category: "style" },
  { word: "SCARF", category: "fashion" },
  { word: "PURSE", category: "style" },
  { word: "SUNGLASSES", category: "accessory" },
];

const extraCharacters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789".split("");

const glowItems = [
  { label: "wig", type: "beauty" },
  { label: "lashes", type: "beauty" },
  { label: "lip gloss", type: "beauty" },
  { label: "nails", type: "beauty" },
  { label: "bag", type: "style" },
  { label: "heels", type: "style" },
  { label: "shoes", type: "style" },
  { label: "dress", type: "style" },
  { label: "tea", type: "comfort" },
  { label: "heat pad", type: "comfort" },
  { label: "soft robe", type: "comfort" },
  { label: "journal", type: "comfort" },
];

const glowTypes = {
  beauty: "beauty picks",
  style: "style picks",
  comfort: "comfort picks",
};

const calmWords = ["breathe", "soft", "safe", "ease", "warm", "release", "steady", "rest"];
const stressWords = ["rush", "worry", "tense", "panic", "ache", "noise", "pressure", "tight"];

function loadState() {
  try {
    return mergeState(JSON.parse(localStorage.getItem(storageKey)));
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState() {
  localStorage.setItem(storageKey, JSON.stringify(state));
  scheduleBackendSave();
  const saveStatus = document.getElementById("saveStatus");
  if (saveStatus) {
    saveStatus.textContent = backendOnline ? "Saved to backend" : "Saved on this device";
  }
  renderBackendStatus();
}

function mergeState(nextState) {
  const source = nextState || {};
  return {
    ...structuredClone(defaultState),
    ...source,
    settings: {
      ...defaultState.settings,
      ...(source.settings || {}),
    },
    checkins: source.checkins || {},
    activities: source.activities || [],
  };
}

async function syncFromBackend() {
  try {
    const response = await fetch(`${apiBase}/api/state`);
    if (!response.ok) throw new Error("Backend unavailable");
    const data = await response.json();
    Object.assign(state, mergeState({ ...(data.state || {}), activities: data.activities || [] }));
    backendOnline = true;
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    backendOnline = false;
  }
  renderBackendStatus();
}

function scheduleBackendSave() {
  if (!backendOnline) return;
  window.clearTimeout(stateSaveTimer);
  stateSaveTimer = window.setTimeout(saveStateToBackend, 350);
}

async function saveStateToBackend() {
  try {
    const response = await fetch(`${apiBase}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state }),
    });
    backendOnline = response.ok;
  } catch {
    backendOnline = false;
  }
  renderBackendStatus();
}

function renderBackendStatus() {
  const status = document.getElementById("backendStatus");
  if (status) status.textContent = backendOnline ? "Backend saving" : "Local mode";
}

function formatDateKey(date) {
  return date.toISOString().slice(0, 10);
}

function prettyDate(date) {
  return new Intl.DateTimeFormat("en", {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(date);
}

function getName() {
  return state.profileName?.trim() || "Paula";
}

function updatePersonalization() {
  const name = getName();
  document.getElementById("today-title").textContent = `Welcome back, ${name}.`;
  document.getElementById("personalNote").textContent = `How are you doing today, ${name}?`;
  document.getElementById("checkin-title").textContent = `${name}'s quick check-in`;
}

async function init() {
  document.getElementById("todayDate").textContent = prettyDate(new Date());
  await syncFromBackend();
  bindNavigation();
  bindCheckin();
  bindSettings();
  bindReliefTools();
  bindGame();
  bindSharing();
  restoreForm();
  updatePersonalization();
  updateCycleSnapshot();
  updateComfort();
  renderLogs();
  renderActivityHistory();
  renderProgressSummary();
  drawBreathCanvas(0.35);
  renderStretch();
  renderPrompt();
  startNewGame();
}

function bindNavigation() {
  document.querySelectorAll("[data-view], [data-view-link]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.view || button.dataset.viewLink;
      document.querySelectorAll(".view").forEach((view) => view.classList.remove("active"));
      document.querySelectorAll(".nav-tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.view === id));
      document.getElementById(id).classList.add("active");
      trackActivity("Opened a section", "navigation", { section: id });
    });
  });
}

function bindCheckin() {
  const cramp = document.getElementById("crampLevel");
  document.getElementById("profileName").addEventListener("input", () => {
    state.profileName = document.getElementById("profileName").value.trim() || "Paula";
    saveState();
    updatePersonalization();
    updateComfort();
    renderPrompt();
    renderProgressSummary();
    trackActivity("Updated profile name", "profile");
  });

  cramp.addEventListener("input", () => {
    document.getElementById("crampValue").textContent = cramp.value;
    updateComfort();
    persistToday();
  });

  ["flowLevel", "notes"].forEach((id) => {
    document.getElementById(id).addEventListener("input", persistToday);
  });

  document.querySelectorAll("#moodGrid button").forEach((button) => {
    button.addEventListener("click", () => {
      state.selectedMood = button.dataset.mood;
      document.querySelectorAll("#moodGrid button").forEach((item) => item.classList.toggle("active", item === button));
      persistToday();
    });
  });
}

function bindSettings() {
  ["lastStart", "cycleLength", "periodLength"].forEach((id) => {
    document.getElementById(id).addEventListener("input", () => {
      const value = document.getElementById(id).value;
      state.settings[id] = id === "lastStart" ? value : Number(value);
      saveState();
      updateCycleSnapshot();
      trackActivity("Updated cycle settings", "settings", { field: id });
    });
  });

  document.getElementById("clearLogs").addEventListener("click", () => {
    state.checkins = {};
    saveState();
    restoreForm();
    renderLogs();
    renderProgressSummary();
    trackActivity("Cleared check-in history", "checkin");
  });
}

function bindReliefTools() {
  document.getElementById("toggleBreathing").addEventListener("click", () => {
    breathRunning = !breathRunning;
    document.getElementById("toggleBreathing").textContent = breathRunning ? "Pause" : "Start";
    if (breathRunning) {
      breathStart = performance.now();
      requestAnimationFrame(updateBreathing);
      trackActivity("Started breathing session", "relief", { mode: breathModes[breathModeIndex].name });
    }
  });

  document.getElementById("nextBreathMode").addEventListener("click", () => {
    breathModeIndex = (breathModeIndex + 1) % breathModes.length;
    document.getElementById("nextBreathMode").textContent = `Mode: ${breathModes[breathModeIndex].name}`;
    breathStart = performance.now();
  });

  document.querySelectorAll("[data-minutes]").forEach((button) => {
    button.addEventListener("click", () => {
      timerSeconds = Number(button.dataset.minutes) * 60;
      timerRunning = false;
      window.clearInterval(timerId);
      document.getElementById("toggleTimer").textContent = "Start timer";
      renderTimer();
    });
  });

  document.getElementById("toggleTimer").addEventListener("click", () => {
    timerRunning = !timerRunning;
    document.getElementById("toggleTimer").textContent = timerRunning ? "Pause timer" : "Start timer";
    window.clearInterval(timerId);
    if (timerRunning) {
      timerId = window.setInterval(tickTimer, 1000);
      trackActivity("Started heat pad timer", "relief", { seconds: timerSeconds });
    }
  });

  document.getElementById("resetSession").addEventListener("click", () => {
    breathRunning = false;
    timerRunning = false;
    timerSeconds = 20 * 60;
    stretchIndex = 0;
    window.clearInterval(timerId);
    document.getElementById("toggleBreathing").textContent = "Start";
    document.getElementById("toggleTimer").textContent = "Start timer";
    renderTimer();
    renderStretch();
    drawBreathCanvas(0.35);
  });

  document.getElementById("nextStretch").addEventListener("click", () => {
    stretchIndex = (stretchIndex + 1) % stretches.length;
    renderStretch();
    trackActivity("Viewed a gentle movement", "relief", { movement: stretches[stretchIndex].name });
  });
}

function bindGame() {
  document.getElementById("newGame").addEventListener("click", startNewGame);
  document.querySelectorAll("[data-game-mode]").forEach((button) => {
    button.addEventListener("click", () => {
      currentGameMode = button.dataset.gameMode;
      document.querySelectorAll("[data-game-mode]").forEach((item) => item.classList.toggle("active", item === button));
      startNewGame();
      trackActivity("Changed game mode", "game", { mode: currentGameMode });
    });
  });
  document.getElementById("nextPrompt").addEventListener("click", () => {
    promptIndex = (promptIndex + 1) % prompts.length;
    renderPrompt();
    trackActivity("Opened attention prompt", "play", { prompt: promptIndex + 1 });
  });
}

function bindSharing() {
  document.getElementById("shareProgress").addEventListener("click", shareProgress);
  document.getElementById("copyProgress").addEventListener("click", copyProgress);
}

function restoreForm() {
  const today = state.checkins[todayKey] || {};
  document.getElementById("profileName").value = getName();
  document.getElementById("flowLevel").value = today.flow || "none";
  document.getElementById("crampLevel").value = today.cramps ?? 4;
  document.getElementById("crampValue").textContent = today.cramps ?? 4;
  document.getElementById("notes").value = today.notes || "";
  document.getElementById("lastStart").value = state.settings.lastStart || "";
  document.getElementById("cycleLength").value = state.settings.cycleLength;
  document.getElementById("periodLength").value = state.settings.periodLength;
  state.selectedMood = today.mood || state.selectedMood || "steady";
  document.querySelectorAll("#moodGrid button").forEach((button) => {
    button.classList.toggle("active", button.dataset.mood === state.selectedMood);
  });
}

function persistToday() {
  state.checkins[todayKey] = {
    date: todayKey,
    flow: document.getElementById("flowLevel").value,
    cramps: Number(document.getElementById("crampLevel").value),
    mood: state.selectedMood,
    notes: document.getElementById("notes").value.trim(),
  };
  saveState();
  renderLogs();
  renderProgressSummary();
  trackActivity("Saved daily check-in", "checkin", state.checkins[todayKey]);
}

function updateComfort() {
  const level = Number(document.getElementById("crampLevel").value);
  const plan = comfortPlans.find((item) => level <= item.max) || comfortPlans.at(-1);
  document.getElementById("comfortHeading").textContent = plan.heading;
  document.getElementById("comfortCopy").textContent = `${getName()}, ${plan.copy.charAt(0).toLowerCase()}${plan.copy.slice(1)}`;
  document.querySelector(".comfort-icon").textContent = plan.icon;
}

function updateCycleSnapshot() {
  const { lastStart, cycleLength, periodLength } = state.settings;
  const dayEl = document.getElementById("cycleDay");
  const hintEl = document.getElementById("cycleHint");
  const progressEl = document.getElementById("cycleProgress");

  if (!lastStart) {
    dayEl.textContent = "--";
    hintEl.textContent = "Add dates to personalize";
    progressEl.style.strokeDashoffset = 465;
    return;
  }

  const start = new Date(`${lastStart}T00:00:00`);
  const now = new Date(`${todayKey}T00:00:00`);
  const elapsed = Math.max(0, Math.floor((now - start) / 86400000));
  const cycleDay = (elapsed % cycleLength) + 1;
  const periodWindow = cycleDay <= periodLength ? "Likely period days" : "Tracking current cycle";
  const offset = 465 - (465 * cycleDay) / cycleLength;

  dayEl.textContent = cycleDay;
  hintEl.textContent = periodWindow;
  progressEl.style.strokeDashoffset = Math.max(0, offset);
}

function renderLogs() {
  const logList = document.getElementById("logList");
  const logs = Object.values(state.checkins).sort((a, b) => b.date.localeCompare(a.date));
  if (!logs.length) {
    logList.innerHTML = `<div class="log-item"><strong>No entries yet</strong><span class="log-meta">Your check-ins will appear here.</span></div>`;
    return;
  }

  logList.innerHTML = logs
    .map((log) => {
      const note = log.notes ? `<p>${escapeHtml(log.notes)}</p>` : "";
      return `
        <article class="log-item">
          <strong>${prettyDate(new Date(`${log.date}T00:00:00`))}</strong>
          <span class="log-meta">${log.flow} flow · cramps ${log.cramps}/10 · ${log.mood}</span>
          ${note}
        </article>
      `;
    })
    .join("");
}

function trackActivity(message, type = "activity", meta = {}) {
  const entry = {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    type,
    message,
    meta,
    createdAt: new Date().toISOString(),
  };
  state.activities = [entry, ...(state.activities || [])].slice(0, 100);
  localStorage.setItem(storageKey, JSON.stringify(state));
  renderActivityHistory();
  postActivity(entry);
}

async function postActivity(entry) {
  if (!backendOnline) return;

  try {
    const response = await fetch(`${apiBase}/api/activities`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(entry),
    });
    backendOnline = response.ok;
  } catch {
    backendOnline = false;
  }
  renderBackendStatus();
}

function renderActivityHistory() {
  const list = document.getElementById("activityList");
  if (!list) return;

  const activities = state.activities || [];
  if (!activities.length) {
    list.innerHTML = `<div class="activity-item"><strong>No activity yet</strong><span class="log-meta">Saved actions will appear here.</span></div>`;
    return;
  }

  list.innerHTML = activities
    .slice(0, 20)
    .map((activity) => {
      const date = new Date(activity.createdAt);
      const when = Number.isNaN(date.getTime()) ? "Just now" : `${prettyDate(date)} ${date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
      return `
        <article class="activity-item">
          <strong>${escapeHtml(activity.message)}</strong>
          <span class="log-meta">${escapeHtml(activity.type)} · ${escapeHtml(when)}</span>
        </article>
      `;
    })
    .join("");
}

function getProgressStats() {
  const logs = Object.values(state.checkins).sort((a, b) => b.date.localeCompare(a.date));
  const recent = logs.slice(0, 7);
  const crampValues = recent.map((log) => Number(log.cramps)).filter(Number.isFinite);
  const avgCramps = crampValues.length ? Math.round((crampValues.reduce((sum, value) => sum + value, 0) / crampValues.length) * 10) / 10 : "--";
  const highCrampDays = crampValues.filter((value) => value >= 7).length;
  const flowDays = recent.filter((log) => log.flow && log.flow !== "none").length;
  const moods = recent.reduce((counts, log) => {
    if (log.mood) counts[log.mood] = (counts[log.mood] || 0) + 1;
    return counts;
  }, {});
  const commonMood = Object.entries(moods).sort((a, b) => b[1] - a[1])[0]?.[0] || "--";

  return {
    totalEntries: logs.length,
    recentCount: recent.length,
    avgCramps,
    highCrampDays,
    flowDays,
    commonMood,
    latest: logs[0],
  };
}

function renderProgressSummary() {
  const summary = document.getElementById("progressSummary");
  if (!summary) return;

  const stats = getProgressStats();
  summary.innerHTML = `
    <div class="summary-stat">
      <strong>${stats.totalEntries}</strong>
      <span>total check-ins</span>
    </div>
    <div class="summary-stat">
      <strong>${stats.avgCramps}</strong>
      <span>avg cramps, recent</span>
    </div>
    <div class="summary-stat">
      <strong>${stats.highCrampDays}</strong>
      <span>high-cramp days</span>
    </div>
    <div class="summary-stat">
      <strong>${stats.commonMood}</strong>
      <span>common mood</span>
    </div>
  `;
}

function buildProgressText() {
  const stats = getProgressStats();
  const latest = stats.latest
    ? `${prettyDate(new Date(`${stats.latest.date}T00:00:00`))}: ${stats.latest.flow} flow, cramps ${stats.latest.cramps}/10, mood ${stats.latest.mood}.`
    : "No check-ins yet.";

  return [
    `${getName()}'s LunaEase progress update`,
    `Total check-ins: ${stats.totalEntries}`,
    `Recent average cramps: ${stats.avgCramps}/10`,
    `High-cramp days recently: ${stats.highCrampDays}`,
    `Flow days recently: ${stats.flowDays}`,
    `Common mood recently: ${stats.commonMood}`,
    `Latest: ${latest}`,
    "Thanks for checking in on me.",
  ].join("\n");
}

async function shareProgress() {
  const text = buildProgressText();
  const shareStatus = document.getElementById("shareStatus");

  if (navigator.share) {
    try {
      await navigator.share({ title: "LunaEase progress", text });
      shareStatus.textContent = "Progress shared.";
      return;
    } catch (error) {
      if (error.name === "AbortError") {
        shareStatus.textContent = "Share canceled.";
        return;
      }
    }
  }

  await copyText(text);
  shareStatus.textContent = "Share sheet is unavailable here, so the summary was copied.";
}

async function copyProgress() {
  await copyText(buildProgressText());
  document.getElementById("shareStatus").textContent = "Progress summary copied.";
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  textarea.remove();
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
  });
}

function updateBreathing(now) {
  if (!breathRunning) return;
  const mode = breathModes[breathModeIndex];
  const total = mode.phases.reduce((sum, phase) => sum + phase[1], 0);
  const elapsed = ((now - breathStart) / 1000) % total;
  let cursor = 0;
  let active = mode.phases[0];

  for (const phase of mode.phases) {
    if (elapsed >= cursor && elapsed < cursor + phase[1]) {
      active = phase;
      break;
    }
    cursor += phase[1];
  }

  const phaseProgress = (elapsed - cursor) / active[1];
  const size = active[0] === "Exhale" ? 0.35 + (1 - phaseProgress) * 0.4 : 0.35 + phaseProgress * 0.4;
  document.getElementById("breathPhase").textContent = active[0];
  document.getElementById("breathCount").textContent = Math.max(1, Math.ceil(active[1] - (elapsed - cursor)));
  drawBreathCanvas(size);
  requestAnimationFrame(updateBreathing);
}

function drawBreathCanvas(scale) {
  const canvas = document.getElementById("breathCanvas");
  const ctx = canvas.getContext("2d");
  const width = canvas.width;
  const center = width / 2;
  ctx.clearRect(0, 0, width, width);
  ctx.lineWidth = 3;

  for (let i = 0; i < 18; i += 1) {
    const angle = (Math.PI * 2 * i) / 18;
    const radius = 62 + scale * 108;
    const x = center + Math.cos(angle) * radius;
    const y = center + Math.sin(angle) * radius;
    ctx.beginPath();
    ctx.arc(x, y, 28 + scale * 22, 0, Math.PI * 2);
    ctx.strokeStyle = i % 2 === 0 ? "rgba(186, 74, 101, 0.34)" : "rgba(39, 122, 117, 0.3)";
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(center, center, 68 + scale * 60, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255, 255, 255, 0.54)";
  ctx.fill();
}

function tickTimer() {
  timerSeconds = Math.max(0, timerSeconds - 1);
  renderTimer();
  if (timerSeconds === 0) {
    timerRunning = false;
    window.clearInterval(timerId);
    document.getElementById("toggleTimer").textContent = "Restart timer";
  }
}

function renderTimer() {
  const minutes = Math.floor(timerSeconds / 60).toString().padStart(2, "0");
  const seconds = (timerSeconds % 60).toString().padStart(2, "0");
  document.getElementById("timerDisplay").textContent = `${minutes}:${seconds}`;
}

function renderStretch() {
  const stretch = stretches[stretchIndex];
  document.getElementById("stretchCounter").textContent = `${stretchIndex + 1} of ${stretches.length}`;
  document.getElementById("stretchDuration").textContent = stretch.duration;
  document.getElementById("stretchName").textContent = stretch.name;
  document.getElementById("stretchCopy").textContent = stretch.copy;
}

function renderPrompt() {
  document.querySelector("#promptCard span").textContent = String(promptIndex + 1).padStart(2, "0");
  document.querySelector("#promptCard p").textContent = `${getName()}, ${prompts[promptIndex].charAt(0).toLowerCase()}${prompts[promptIndex].slice(1)}`;
}

function startNewGame() {
  if (currentGameMode === "glow") {
    startGlowGame();
    return;
  }

  if (currentGameMode === "calm") {
    startCalmGame();
    return;
  }

  startWishlistGame();
}

function startWishlistGame() {
  const board = document.getElementById("gameBoard");
  const round = (gameRound += 1);
  const item = wishlistWords[Math.floor(Math.random() * wishlistWords.length)];
  document.getElementById("game-title").textContent = "Wishlist words";
  board.setAttribute("aria-label", "Wishlist word game");
  gameWord = item.word;
  gameCategory = item.category;
  gameStep = 0;
  gameLetters = buildLetterTiles(gameWord);
  document.getElementById("gameStatus").textContent = `${getName()}, watch the boxes. They will hide, then build ${gameWord}.`;
  renderRecallTarget();
  board.innerHTML = gameLetters
    .map((letter, index) => {
      return `<button class="game-tile" data-index="${index}" type="button" aria-label="Preview ${letter}" disabled>${letter}</button>`;
    })
    .join("");

  board.querySelectorAll(".game-tile").forEach((tile) => {
    tile.addEventListener("click", () => handleTileTap(tile));
  });

  window.setTimeout(() => hideGameTiles(round), 2600);
}

function startGlowGame() {
  const board = document.getElementById("gameBoard");
  const type = Object.keys(glowTypes)[Math.floor(Math.random() * Object.keys(glowTypes).length)];
  const items = shuffle([...glowItems]);
  glowTargets = items.filter((item) => item.type === type).map((item) => item.label);
  glowFound = 0;
  gameRound += 1;
  document.getElementById("game-title").textContent = "Glow picks";
  board.setAttribute("aria-label", "Glow picks game");
  document.getElementById("recallTarget").innerHTML = `<span class="word-clue">${getName()}, tap every ${glowTypes[type]} item.</span>`;
  document.getElementById("gameStatus").textContent = `${getName()}, find ${glowTargets.length} ${glowTypes[type]} without tapping the others.`;
  board.innerHTML = items
    .map((item, index) => {
      return `<button class="game-tile wordy" data-index="${index}" data-label="${item.label}" data-correct="${item.type === type}" type="button">${item.label}</button>`;
    })
    .join("");

  board.querySelectorAll(".game-tile").forEach((tile) => {
    tile.addEventListener("click", () => handleGlowTap(tile));
  });
}

function startCalmGame() {
  const board = document.getElementById("gameBoard");
  const words = shuffle([...calmWords.slice(0, 6), ...stressWords.slice(0, 6)]);
  calmTargets = words.filter((word) => calmWords.includes(word));
  calmFound = 0;
  gameRound += 1;
  document.getElementById("game-title").textContent = "Calm taps";
  board.setAttribute("aria-label", "Calm taps game");
  document.getElementById("recallTarget").innerHTML = `<span class="word-clue">${getName()}, tap calming words and leave stressful words alone.</span>`;
  document.getElementById("gameStatus").textContent = `Breathe slowly, ${getName}. Find ${calmTargets.length} calming words.`;
  board.innerHTML = words
    .map((word, index) => {
      return `<button class="game-tile wordy" data-index="${index}" data-label="${word}" data-correct="${calmWords.includes(word)}" type="button">${word}</button>`;
    })
    .join("");

  board.querySelectorAll(".game-tile").forEach((tile) => {
    tile.addEventListener("click", () => handleCalmTap(tile));
  });
}

function hideGameTiles(round) {
  if (round !== gameRound) return;

  document.querySelectorAll(".game-tile").forEach((tile) => {
    tile.classList.add("hidden-symbol");
    tile.disabled = false;
    tile.setAttribute("aria-label", `Hidden box ${Number(tile.dataset.index) + 1}`);
  });
  document.getElementById("gameStatus").textContent = `Now build ${gameWord}, ${getName()}. Choose the hidden letters in order.`;
}

function handleTileTap(tile) {
  const index = Number(tile.dataset.index);
  const picked = gameLetters[index];
  const expected = gameWord[gameStep];
  tile.classList.remove("hit", "miss");

  if (!expected || tile.disabled) return;

  if (picked === expected) {
    tile.classList.remove("hidden-symbol");
    tile.classList.add("hit");
    tile.classList.add("used");
    tile.disabled = true;
    gameStep += 1;
    score += 10;
    document.getElementById("score").textContent = score;
    document.getElementById("gameStatus").textContent = gameStep === gameWord.length ? `Great job, ${getName()}. You spelled ${gameWord}.` : `Good, ${getName()}. Next letter: ${gameWord[gameStep]}.`;
    renderRecallTarget();
    if (gameStep === gameWord.length) {
      document.querySelectorAll(".game-tile").forEach((button) => {
        button.disabled = true;
      });
      trackActivity("Completed wishlist word game", "game", { word: gameWord, score });
    }
  } else {
    tile.classList.remove("hidden-symbol");
    tile.classList.add("miss");
    score = Math.max(0, score - 5);
    document.getElementById("score").textContent = score;
    document.getElementById("gameStatus").textContent = `Try ${expected} first, ${getName()}. ${picked} may be useful later.`;
    window.setTimeout(() => tile.classList.add("hidden-symbol"), 520);
  }

  window.setTimeout(() => tile.classList.remove("hit", "miss"), 360);
}

function renderRecallTarget() {
  const target = document.getElementById("recallTarget");
  const slots = gameWord
    .split("")
    .map((letter, index) => {
      const visible = index < gameStep ? letter : "";
      const emptyClass = visible ? "" : " empty";
      return `<span class="word-slot${emptyClass}">${visible || "_"}</span>`;
    })
    .join("");
  target.innerHTML = `<span class="word-clue">${gameCategory} item: ${gameWord}</span>${slots}`;
}

function handleGlowTap(tile) {
  if (tile.disabled) return;

  const label = tile.dataset.label;
  const correct = tile.dataset.correct === "true";
  tile.classList.remove("hit", "miss");

  if (correct) {
    tile.classList.add("hit", "used");
    tile.disabled = true;
    glowFound += 1;
    score += 8;
    document.getElementById("score").textContent = score;
    document.getElementById("gameStatus").textContent =
      glowFound === glowTargets.length ? `Great job, ${getName()}. You found every glow pick.` : `Nice, ${getName()}. ${glowTargets.length - glowFound} left.`;
    if (glowFound === glowTargets.length) {
      trackActivity("Completed glow picks game", "game", { targets: glowTargets, score });
    }
  } else {
    tile.classList.add("miss");
    score = Math.max(0, score - 4);
    document.getElementById("score").textContent = score;
    document.getElementById("gameStatus").textContent = `${label} is not in this set, ${getName()}. Keep scanning.`;
  }

  window.setTimeout(() => tile.classList.remove("hit", "miss"), 420);
}

function handleCalmTap(tile) {
  if (tile.disabled) return;

  const label = tile.dataset.label;
  const correct = tile.dataset.correct === "true";
  tile.classList.remove("hit", "miss");

  if (correct) {
    tile.classList.add("hit", "used");
    tile.disabled = true;
    calmFound += 1;
    score += 8;
    document.getElementById("score").textContent = score;
    document.getElementById("gameStatus").textContent =
      calmFound === calmTargets.length ? `Great job, ${getName()}. Take one slow breath.` : `Good, ${getName()}. Let ${label} settle in.`;
    if (calmFound === calmTargets.length) {
      trackActivity("Completed calm taps game", "game", { targets: calmTargets, score });
    }
  } else {
    tile.classList.add("miss");
    score = Math.max(0, score - 4);
    document.getElementById("score").textContent = score;
    document.getElementById("gameStatus").textContent = `${getName()}, skip stress words and choose calm ones.`;
  }

  window.setTimeout(() => tile.classList.remove("hit", "miss"), 420);
}

function buildLetterTiles(word) {
  const letters = word.split("");
  const tileCount = Math.max(12, Math.min(16, letters.length + 7));
  const fillers = [];

  while (letters.length + fillers.length < tileCount) {
    const letter = extraCharacters[Math.floor(Math.random() * extraCharacters.length)];
    fillers.push(letter);
  }

  return shuffle([...letters, ...fillers]);
}

function shuffle(items) {
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [items[index], items[swapIndex]] = [items[swapIndex], items[index]];
  }
  return items;
}

init();

if ("serviceWorker" in navigator && window.location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {
      // The app still works online if service worker registration is unavailable.
    });
  });
}
