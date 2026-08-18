// script.js — Emojiyle Şarkıyı Bil
// Hakan Aytaş CodeBug yapımıdır.

import { db } from "./firebase-config.js";
import { SONGS } from "./songs.js";
import {
  doc, getDoc, setDoc, updateDoc, onSnapshot, runTransaction, serverTimestamp,
  collection, getDocs, deleteDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

/* ----------------------------- Sabitler ----------------------------- */
const ROUND_SECONDS = 20;
const MAX_PASSES = 3;
const ROUND_END_DELAY_MS = 3000;
const HEARTBEAT_MS = 8000;
const STALE_MS = 15000;
const LS_KEY = "emojisarki_session";

/* ------------------------------ DOM refs ------------------------------ */
const screens = {
  home: document.getElementById("screen-home"),
  waiting: document.getElementById("screen-waiting"),
  game: document.getElementById("screen-game"),
  roundend: document.getElementById("screen-roundend"),
  result: document.getElementById("screen-result"),
  addsong: document.getElementById("screen-addsong"),
};

const el = {
  inputName: document.getElementById("input-name"),
  btnShowCreate: document.getElementById("btn-show-create"),
  btnShowJoin: document.getElementById("btn-show-join"),
  createPanel: document.getElementById("create-panel"),
  joinPanel: document.getElementById("join-panel"),
  homeMainButtons: document.getElementById("home-main-buttons"),
  roundChips: document.querySelectorAll(".round-chip"),
  btnCreateConfirm: document.getElementById("btn-create-confirm"),
  inputCode: document.getElementById("input-code"),
  btnJoinConfirm: document.getElementById("btn-join-confirm"),
  backButtons: document.querySelectorAll(".btn-back"),
  homeError: document.getElementById("home-error"),

  roomCodeDisplay: document.getElementById("room-code-display"),
  btnCopyCode: document.getElementById("btn-copy-code"),
  waitingHostDot: document.getElementById("waiting-host-dot"),
  waitingHostName: document.getElementById("waiting-host-name"),
  waitingHostReady: document.getElementById("waiting-host-ready"),
  waitingGuestDot: document.getElementById("waiting-guest-dot"),
  waitingGuestName: document.getElementById("waiting-guest-name"),
  waitingGuestReady: document.getElementById("waiting-guest-ready"),
  waitingStatusText: document.getElementById("waiting-status-text"),
  btnReady: document.getElementById("btn-ready"),

  scoreHost: document.getElementById("score-host"),
  scoreGuest: document.getElementById("score-guest"),
  roundIndicator: document.getElementById("round-indicator"),
  timerBar: document.getElementById("timer-bar"),
  timerNumber: document.getElementById("timer-number"),
  emoji1: document.getElementById("emoji-1"),
  emoji2: document.getElementById("emoji-2"),
  emoji3: document.getElementById("emoji-3"),
  difficultyBadge: document.getElementById("difficulty-badge"),
  opponentBanner: document.getElementById("opponent-banner"),
  guessForm: document.getElementById("guess-form"),
  inputGuess: document.getElementById("input-guess"),
  btnGuess: document.getElementById("btn-guess"),
  btnPass: document.getElementById("btn-pass"),
  passCount: document.getElementById("pass-count"),
  guessFeedback: document.getElementById("guess-feedback"),

  roundendOutcome: document.getElementById("roundend-outcome"),
  roundendTitle: document.getElementById("roundend-song-title"),
  roundendArtist: document.getElementById("roundend-song-artist"),
  roundendHostScore: document.getElementById("roundend-host-score"),
  roundendGuestScore: document.getElementById("roundend-guest-score"),

  resultWinner: document.getElementById("result-winner"),
  resultHostName: document.getElementById("result-host-name"),
  resultHostScore: document.getElementById("result-host-score"),
  resultGuestName: document.getElementById("result-guest-name"),
  resultGuestScore: document.getElementById("result-guest-score"),
  btnPlayAgain: document.getElementById("btn-play-again"),
  btnHome: document.getElementById("btn-home"),

  btnShowAddSong: document.getElementById("btn-show-addsong"),
  btnAddSongBack: document.getElementById("btn-addsong-back"),
  asTitle: document.getElementById("as-title"),
  asArtist: document.getElementById("as-artist"),
  asEmoji1: document.getElementById("as-emoji-1"),
  asEmoji2: document.getElementById("as-emoji-2"),
  asEmoji3: document.getElementById("as-emoji-3"),
  asAnswers: document.getElementById("as-answers"),
  diffChips: document.querySelectorAll(".diff-chip"),
  btnAddSongSubmit: document.getElementById("btn-addsong-submit"),
  addSongError: document.getElementById("addsong-error"),
  addSongSuccess: document.getElementById("addsong-success"),
  addSongSnippetWrap: document.getElementById("addsong-snippet-wrap"),
  addSongSnippet: document.getElementById("addsong-snippet"),
  btnCopySnippet: document.getElementById("btn-copy-snippet"),
  addSongList: document.getElementById("addsong-list"),
};

/* ------------------------------ Yardımcılar ------------------------------ */
function normalizeTr(str) {
  return String(str || "")
    .replace(/İ/g, "i")
    .replace(/I/g, "ı")
    .toLowerCase()
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

function pickRandomSong(usedIds) {
  let pool = ALL_SONGS.filter((s) => !usedIds.includes(s.id));
  if (pool.length === 0) pool = ALL_SONGS; // güvenlik ağı
  return pool[Math.floor(Math.random() * pool.length)].id;
}

function generateCustomId() {
  return "u_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function buildSongSnippet(song) {
  const emojisStr = song.emojis.map((e) => `"${e}"`).join(", ");
  const answersStr = song.answers.map((a) => `"${a.replace(/"/g, '\\"')}"`).join(", ");
  return `{ id: "${song.id}", title: "${song.title.replace(/"/g, '\\"')}", artist: "${song.artist.replace(/"/g, '\\"')}", emojis: [${emojisStr}], answers: [${answersStr}], difficulty: "${song.difficulty}" },`;
}

function showScreen(name) {
  Object.values(screens).forEach((s) => s.classList.remove("active"));
  screens[name].classList.add("active");
}

function saveSession(roomId, role, sessionId, name) {
  localStorage.setItem(LS_KEY, JSON.stringify({ roomId, role, sessionId, name }));
}
function getSavedSession() {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || "null");
  } catch {
    return null;
  }
}
function clearSession() {
  localStorage.removeItem(LS_KEY);
}

function difficultyLabel(d) {
  if (d === "easy") return "Kolay";
  if (d === "hard") return "Zor";
  return "Orta";
}

/* ------------------------------ Durum ------------------------------ */
let myRole = null; // 'host' | 'guest'
let mySessionId = null;
let myName = null;
let currentRoomId = null;
let unsubscribe = null;
let heartbeatTimer = null;
let staleCheckTimer = null;

let lastKnownStatus = null;
let lastKnownRound = null;
let roundLocalStart = null;
let timeoutTriggeredForRound = null;
let roundEndAdvanceTriggeredForRound = null;
let countdownRaf = null;
let selectedRounds = 10;
let selectedDifficulty = "medium";

/* ------------------------------ Ortak şarkı kütüphanesi ------------------------------ */
// Sabit 50 şarkı + Firestore'daki "customSongs" koleksiyonundan gelen manuel eklenen şarkılar birleşir.
// Böylece bir cihazda eklenen şarkı, yeni kurulan tüm odalarda (her iki oyuncuda da) çıkabilir.
let ALL_SONGS = [...SONGS];
let ALL_SONGS_BY_ID = Object.fromEntries(ALL_SONGS.map((s) => [s.id, s]));

async function loadCustomSongs() {
  try {
    const snap = await getDocs(collection(db, "customSongs"));
    const custom = [];
    snap.forEach((d) => custom.push({ id: d.id, ...d.data() }));
    custom.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    ALL_SONGS = [...SONGS, ...custom];
    ALL_SONGS_BY_ID = Object.fromEntries(ALL_SONGS.map((s) => [s.id, s]));
    return custom;
  } catch (e) {
    console.error(e);
    return [];
  }
}

function renderAddSongList(customSongs) {
  el.addSongList.innerHTML = "";
  if (!customSongs.length) {
    el.addSongList.innerHTML = `<p class="hint-text">Henüz manuel eklenen şarkı yok.</p>`;
    return;
  }
  customSongs.forEach((song) => {
    const row = document.createElement("div");
    row.className = "addsong-item";
    row.innerHTML = `
      <span class="addsong-item-emojis">${song.emojis.join(" ")}</span>
      <span class="addsong-item-text">${song.title} — ${song.artist}</span>
      <button type="button" class="addsong-delete" data-id="${song.id}" aria-label="Sil">🗑️</button>
    `;
    el.addSongList.appendChild(row);
  });
  el.addSongList.querySelectorAll(".addsong-delete").forEach((btn) => {
    btn.addEventListener("click", async () => {
      btn.disabled = true;
      try {
        await deleteDoc(doc(db, "customSongs", btn.dataset.id));
        const fresh = await loadCustomSongs();
        renderAddSongList(fresh);
      } catch (e) {
        console.error(e);
        btn.disabled = false;
      }
    });
  });
}

/* ------------------------------ Ana ekran etkileşimleri ------------------------------ */
el.roundChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    el.roundChips.forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    selectedRounds = parseInt(chip.dataset.rounds, 10);
  });
});

el.btnShowCreate.addEventListener("click", () => {
  hideError();
  el.homeMainButtons.classList.add("hidden");
  el.createPanel.classList.remove("hidden");
});
el.btnShowJoin.addEventListener("click", () => {
  hideError();
  el.homeMainButtons.classList.add("hidden");
  el.joinPanel.classList.remove("hidden");
});
el.backButtons.forEach((btn) =>
  btn.addEventListener("click", () => {
    hideError();
    el.createPanel.classList.add("hidden");
    el.joinPanel.classList.add("hidden");
    el.homeMainButtons.classList.remove("hidden");
  })
);

function hideError() {
  el.homeError.classList.add("hidden");
  el.homeError.textContent = "";
}
function showError(msg) {
  el.homeError.textContent = msg;
  el.homeError.classList.remove("hidden");
}

el.btnCreateConfirm.addEventListener("click", async () => {
  const name = el.inputName.value.trim();
  if (!name) return showError("Lütfen adınızı girin.");
  el.btnCreateConfirm.disabled = true;
  try {
    const code = await createRoom(name, selectedRounds);
    myRole = "host";
    myName = name;
    currentRoomId = code;
    enterRoom(code);
  } catch (e) {
    console.error(e);
    showError("Oda oluşturulamadı. Lütfen tekrar deneyin.");
  } finally {
    el.btnCreateConfirm.disabled = false;
  }
});

el.btnJoinConfirm.addEventListener("click", async () => {
  const name = el.inputName.value.trim();
  const code = el.inputCode.value.trim().toUpperCase();
  if (!name) return showError("Lütfen adınızı girin.");
  if (code.length !== 6) return showError("Oda kodu 6 karakter olmalı.");
  el.btnJoinConfirm.disabled = true;
  try {
    await joinRoom(code, name);
    myRole = "guest";
    myName = name;
    currentRoomId = code;
    enterRoom(code);
  } catch (e) {
    if (e.message === "NOT_FOUND") showError("Oda bulunamadı.");
    else if (e.message === "FULL") showError("Bu oda dolu.");
    else showError("Katılırken bir hata oluştu.");
  } finally {
    el.btnJoinConfirm.disabled = false;
  }
});

el.btnCopyCode.addEventListener("click", () => {
  if (!currentRoomId) return;
  navigator.clipboard?.writeText(currentRoomId).catch(() => {});
  el.btnCopyCode.textContent = "Kopyalandı ✓";
  setTimeout(() => (el.btnCopyCode.textContent = "Kodu Kopyala"), 1500);
});

el.btnReady.addEventListener("click", async () => {
  el.btnReady.disabled = true;
  el.btnReady.textContent = "Bekleniyor...";
  await setReady(currentRoomId, myRole);
});

el.guessForm.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const text = el.inputGuess.value.trim();
  if (!text) return;
  el.btnGuess.disabled = true;
  const result = await submitGuess(currentRoomId, myRole, text);
  el.btnGuess.disabled = false;
  if (result === "wrong") {
    flashFeedback("Yanlış cevap, tekrar dene!", false);
    el.inputGuess.value = "";
    el.inputGuess.focus();
  } else if (result === "correct") {
    el.inputGuess.value = "";
  }
});

el.btnPass.addEventListener("click", async () => {
  el.btnPass.disabled = true;
  await submitPass(currentRoomId, myRole);
});

el.btnPlayAgain.addEventListener("click", async () => {
  await playAgain(currentRoomId);
});

el.btnHome.addEventListener("click", () => {
  leaveRoomCleanup();
  clearSession();
  showScreen("home");
});

/* ------------------------------ Şarkı Ekle ekranı ------------------------------ */
el.diffChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    el.diffChips.forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    selectedDifficulty = chip.dataset.diff;
  });
});

el.btnShowAddSong.addEventListener("click", async () => {
  showScreen("addsong");
  el.addSongList.innerHTML = `<p class="hint-text">Yükleniyor...</p>`;
  const custom = await loadCustomSongs();
  renderAddSongList(custom);
});

el.btnAddSongBack.addEventListener("click", () => {
  showScreen("home");
});

function hideAddSongMessages() {
  el.addSongError.classList.add("hidden");
  el.addSongSuccess.classList.add("hidden");
}

el.btnAddSongSubmit.addEventListener("click", async () => {
  hideAddSongMessages();
  const title = el.asTitle.value.trim();
  const artist = el.asArtist.value.trim();
  const e1 = el.asEmoji1.value.trim();
  const e2 = el.asEmoji2.value.trim();
  const e3 = el.asEmoji3.value.trim();
  const extraAnswersRaw = el.asAnswers.value.trim();

  if (!title || !artist) {
    el.addSongError.textContent = "Şarkı adı ve sanatçı zorunlu.";
    el.addSongError.classList.remove("hidden");
    return;
  }
  if (!e1 || !e2 || !e3) {
    el.addSongError.textContent = "Lütfen 3 emoji girin.";
    el.addSongError.classList.remove("hidden");
    return;
  }

  const extraAnswers = extraAnswersRaw
    ? extraAnswersRaw.split(",").map((a) => a.trim()).filter(Boolean)
    : [];
  const answers = [title, ...extraAnswers].filter(
    (a, idx, arr) => arr.findIndex((x) => normalizeTr(x) === normalizeTr(a)) === idx
  );

  const song = {
    id: generateCustomId(),
    title,
    artist,
    emojis: [e1, e2, e3],
    answers,
    difficulty: selectedDifficulty,
    createdAt: Date.now(),
  };

  el.btnAddSongSubmit.disabled = true;
  try {
    await setDoc(doc(db, "customSongs", song.id), song);

    // Anında ortak kütüphaneye ekle (bu cihazda hemen kullanılabilir)
    ALL_SONGS = [...ALL_SONGS, song];
    ALL_SONGS_BY_ID = Object.fromEntries(ALL_SONGS.map((s) => [s.id, s]));

    el.addSongSuccess.classList.remove("hidden");
    el.addSongSnippet.value = buildSongSnippet(song);
    el.addSongSnippetWrap.classList.remove("hidden");

    el.asTitle.value = "";
    el.asArtist.value = "";
    el.asEmoji1.value = "";
    el.asEmoji2.value = "";
    el.asEmoji3.value = "";
    el.asAnswers.value = "";

    const custom = await loadCustomSongs();
    renderAddSongList(custom);
  } catch (e) {
    console.error(e);
    el.addSongError.textContent = "Eklenirken bir hata oluştu. Firestore kurallarını kontrol et.";
    el.addSongError.classList.remove("hidden");
  } finally {
    el.btnAddSongSubmit.disabled = false;
  }
});

el.btnCopySnippet.addEventListener("click", () => {
  el.addSongSnippet.select();
  navigator.clipboard?.writeText(el.addSongSnippet.value).catch(() => {});
  el.btnCopySnippet.textContent = "Kopyalandı ✓";
  setTimeout(() => (el.btnCopySnippet.textContent = "Kodu Kopyala"), 1500);
});

function flashFeedback(msg, ok) {
  el.guessFeedback.textContent = msg;
  el.guessFeedback.classList.remove("feedback-ok", "feedback-bad");
  el.guessFeedback.classList.add(ok ? "feedback-ok" : "feedback-bad");
  el.guessFeedback.classList.add("show");
  setTimeout(() => el.guessFeedback.classList.remove("show"), 1200);
}

/* ------------------------------ Firestore işlemleri ------------------------------ */
async function createRoom(hostName, totalRounds) {
  await loadCustomSongs();
  let code, ref, snap;
  do {
    code = generateRoomCode();
    ref = doc(db, "rooms", code);
    snap = await getDoc(ref);
  } while (snap.exists());

  const sessionId = crypto.randomUUID();
  await setDoc(ref, {
    host: { name: hostName, sessionId, ready: false, connected: true, lastSeen: Date.now() },
    guest: null,
    status: "waiting",
    totalRounds,
    round: 0,
    currentSongId: null,
    usedSongIds: [],
    scores: { host: 0, guest: 0 },
    passesUsed: { host: 0, guest: 0 },
    roundPasses: { host: false, guest: false },
    roundWinner: null,
    roundStartedAt: null,
    createdAt: serverTimestamp(),
  });

  mySessionId = sessionId;
  saveSession(code, "host", sessionId, hostName);
  return code;
}

async function joinRoom(codeRaw, guestName) {
  const code = codeRaw.toUpperCase().trim();
  const ref = doc(db, "rooms", code);
  const sessionId = crypto.randomUUID();

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error("NOT_FOUND");
    const data = snap.data();
    if (data.guest && data.guest.sessionId) throw new Error("FULL");
    tx.update(ref, {
      guest: { name: guestName, sessionId, ready: false, connected: true, lastSeen: Date.now() },
    });
  });

  mySessionId = sessionId;
  saveSession(code, "guest", sessionId, guestName);
}

async function setReady(code, role) {
  const ref = doc(db, "rooms", code);
  await updateDoc(ref, { [`${role}.ready`]: true, [`${role}.connected`]: true });
}

async function tryStartGame(code) {
  const ref = doc(db, "rooms", code);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const data = snap.data();
      if (!data || data.status !== "waiting") return;
      if (!data.host?.ready || !data.guest?.ready) return;
      const songId = pickRandomSong([]);
      tx.update(ref, {
        status: "playing",
        round: 1,
        currentSongId: songId,
        usedSongIds: [songId],
        roundStartedAt: serverTimestamp(),
        roundPasses: { host: false, guest: false },
        roundWinner: null,
      });
    });
  } catch (e) {
    console.error(e);
  }
}

async function submitGuess(code, role, guessText) {
  const ref = doc(db, "rooms", code);
  let result = "wrong";
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const data = snap.data();
      if (!data || data.status !== "playing") {
        result = "late";
        return;
      }
      const song = ALL_SONGS_BY_ID[data.currentSongId];
      const norm = normalizeTr(guessText);
      const correct = song && song.answers.some((a) => normalizeTr(a) === norm);
      if (!correct) {
        result = "wrong";
        return;
      }
      const newScores = { ...data.scores, [role]: (data.scores[role] || 0) + 1 };
      tx.update(ref, { status: "roundEnd", roundWinner: role, scores: newScores });
      result = "correct";
    });
  } catch (e) {
    console.error(e);
  }
  return result;
}

async function submitPass(code, role) {
  const ref = doc(db, "rooms", code);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const data = snap.data();
      if (!data || data.status !== "playing") return;
      if (data.roundPasses[role]) return;
      if ((data.passesUsed[role] || 0) >= MAX_PASSES) return;

      const newRoundPasses = { ...data.roundPasses, [role]: true };
      const newPassesUsed = { ...data.passesUsed, [role]: (data.passesUsed[role] || 0) + 1 };
      const update = { roundPasses: newRoundPasses, passesUsed: newPassesUsed };

      const otherRole = role === "host" ? "guest" : "host";
      if (newRoundPasses[otherRole]) {
        update.status = "roundEnd";
        update.roundWinner = "none";
      }
      tx.update(ref, update);
    });
  } catch (e) {
    console.error(e);
  }
}

async function endRoundByTimeout(code, expectedRound) {
  const ref = doc(db, "rooms", code);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const data = snap.data();
      if (!data || data.status !== "playing" || data.round !== expectedRound) return;
      tx.update(ref, { status: "roundEnd", roundWinner: "none" });
    });
  } catch (e) {
    console.error(e);
  }
}

async function advanceRound(code, expectedRound, totalRounds) {
  const ref = doc(db, "rooms", code);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const data = snap.data();
      if (!data || data.status !== "roundEnd" || data.round !== expectedRound) return;
      const nextRound = data.round + 1;
      if (nextRound > totalRounds) {
        tx.update(ref, { status: "finished" });
        return;
      }
      const songId = pickRandomSong(data.usedSongIds);
      tx.update(ref, {
        status: "playing",
        round: nextRound,
        currentSongId: songId,
        usedSongIds: [...data.usedSongIds, songId],
        roundStartedAt: serverTimestamp(),
        roundPasses: { host: false, guest: false },
        roundWinner: null,
      });
    });
  } catch (e) {
    console.error(e);
  }
}

async function playAgain(code) {
  const ref = doc(db, "rooms", code);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const data = snap.data();
      if (!data || data.status !== "finished") return;
      tx.update(ref, {
        status: "waiting",
        round: 0,
        currentSongId: null,
        usedSongIds: [],
        scores: { host: 0, guest: 0 },
        passesUsed: { host: 0, guest: 0 },
        roundPasses: { host: false, guest: false },
        roundWinner: null,
        roundStartedAt: null,
        "host.ready": false,
        "guest.ready": false,
      });
    });
  } catch (e) {
    console.error(e);
  }
}

/* ------------------------------ Odaya giriş / dinleme ------------------------------ */
function enterRoom(code) {
  showScreen("waiting");
  subscribeRoom(code);
  startHeartbeat();
  startStaleCheck();
}

function subscribeRoom(code) {
  if (unsubscribe) unsubscribe();
  const ref = doc(db, "rooms", code);
  unsubscribe = onSnapshot(ref, (snap) => {
    if (!snap.exists()) {
      // Oda silinmiş / bulunamıyor
      leaveRoomCleanup();
      clearSession();
      showScreen("home");
      showError("Oda artık mevcut değil.");
      return;
    }
    handleRoomUpdate(snap.data());
  });
}

function leaveRoomCleanup() {
  if (unsubscribe) {
    unsubscribe();
    unsubscribe = null;
  }
  if (heartbeatTimer) clearInterval(heartbeatTimer);
  if (staleCheckTimer) clearInterval(staleCheckTimer);
  if (countdownRaf) cancelAnimationFrame(countdownRaf);
  currentRoomId = null;
  myRole = null;
  lastKnownStatus = null;
  lastKnownRound = null;
}

function startHeartbeat() {
  if (heartbeatTimer) clearInterval(heartbeatTimer);
  heartbeatTimer = setInterval(async () => {
    if (!currentRoomId || !myRole) return;
    try {
      const ref = doc(db, "rooms", currentRoomId);
      await updateDoc(ref, { [`${myRole}.lastSeen`]: Date.now(), [`${myRole}.connected`]: true });
    } catch (e) {
      /* sessiz geç */
    }
  }, HEARTBEAT_MS);
}

let lastRoomData = null;
function startStaleCheck() {
  if (staleCheckTimer) clearInterval(staleCheckTimer);
  staleCheckTimer = setInterval(() => {
    if (!lastRoomData || !myRole) return;
    const opponentRole = myRole === "host" ? "guest" : "host";
    const opp = lastRoomData[opponentRole];
    if (!opp) {
      el.opponentBanner.classList.add("hidden");
      return;
    }
    const stale = Date.now() - (opp.lastSeen || 0) > STALE_MS;
    el.opponentBanner.classList.toggle("hidden", !stale);
  }, 4000);
}

window.addEventListener("beforeunload", () => {
  if (currentRoomId && myRole) {
    try {
      const ref = doc(db, "rooms", currentRoomId);
      updateDoc(ref, { [`${myRole}.connected`]: false });
    } catch (e) {}
  }
});

/* ------------------------------ Ekran güncellemeleri ------------------------------ */
function handleRoomUpdate(data) {
  lastRoomData = data;

  if (data.status === "waiting") {
    renderWaitingScreen(data);
    showScreen("waiting");
    tryStartGame(currentRoomId);
  } else if (data.status === "playing") {
    renderGameScreen(data);
    showScreen("game");
  } else if (data.status === "roundEnd") {
    renderRoundEndScreen(data);
    showScreen("roundend");
    maybeAdvance(data);
  } else if (data.status === "finished") {
    renderResultScreen(data);
    showScreen("result");
  }

  lastKnownStatus = data.status;
  lastKnownRound = data.round;
}

function renderWaitingScreen(data) {
  el.roomCodeDisplay.textContent = currentRoomId;

  el.waitingHostName.textContent = data.host?.name || "-";
  el.waitingHostDot.textContent = data.host?.connected ? "🟢" : "⚪";
  el.waitingHostReady.textContent = data.host?.ready ? "Hazır ✓" : "";

  if (data.guest) {
    el.waitingGuestName.textContent = data.guest.name;
    el.waitingGuestDot.textContent = data.guest.connected ? "🟢" : "⚪";
    el.waitingGuestReady.textContent = data.guest.ready ? "Hazır ✓" : "";
    el.waitingStatusText.textContent = "İki oyuncu da hazır olduğunda oyun başlar.";
    el.btnReady.classList.remove("hidden");
  } else {
    el.waitingGuestName.textContent = "Bekleniyor...";
    el.waitingGuestDot.textContent = "⚪";
    el.waitingGuestReady.textContent = "";
    el.waitingStatusText.textContent = "Rakip bekleniyor... Oda kodunu paylaş.";
    el.btnReady.classList.add("hidden");
  }

  const me = data[myRole];
  if (me?.ready) {
    el.btnReady.disabled = true;
    el.btnReady.textContent = "Hazırsın, bekleniyor...";
  } else {
    el.btnReady.disabled = false;
    el.btnReady.textContent = "HAZIRIM";
  }
}

function renderGameScreen(data) {
  const hostName = data.host?.name || "Oyuncu 1";
  const guestName = data.guest?.name || "Oyuncu 2";

  el.scoreHost.querySelector(".score-name").textContent = hostName;
  el.scoreHost.querySelector(".score-value").textContent = data.scores?.host ?? 0;
  el.scoreGuest.querySelector(".score-name").textContent = guestName;
  el.scoreGuest.querySelector(".score-value").textContent = data.scores?.guest ?? 0;

  el.roundIndicator.textContent = `Tur ${data.round}/${data.totalRounds}`;

  const song = ALL_SONGS_BY_ID[data.currentSongId];
  if (song) {
    el.emoji1.textContent = song.emojis[0] || "";
    el.emoji2.textContent = song.emojis[1] || "";
    el.emoji3.textContent = song.emojis[2] || "";
    el.difficultyBadge.textContent = difficultyLabel(song.difficulty);
  }

  const myPassesUsed = data.passesUsed?.[myRole] || 0;
  const remaining = MAX_PASSES - myPassesUsed;
  el.passCount.textContent = `(${remaining})`;
  el.btnPass.disabled = remaining <= 0 || !!data.roundPasses?.[myRole];

  const iPassedThisRound = !!data.roundPasses?.[myRole];
  el.guessForm.classList.toggle("disabled-form", iPassedThisRound);
  el.inputGuess.disabled = iPassedThisRound;
  el.btnGuess.disabled = iPassedThisRound;

  if (iPassedThisRound) {
    el.guessFeedback.classList.remove("feedback-ok", "feedback-bad");
    el.guessFeedback.textContent = "Bu turu pasladın, rakibin devam ediyor...";
    el.guessFeedback.classList.add("show");
  } else if (!el.guessFeedback.classList.contains("show")) {
    el.guessFeedback.textContent = "";
  }

  // Tur değiştiyse zamanlayıcıyı sıfırla
  if (lastKnownRound !== data.round || lastKnownStatus !== "playing") {
    roundLocalStart = Date.now();
    timeoutTriggeredForRound = null;
    el.inputGuess.value = "";
    if (!iPassedThisRound) {
      setTimeout(() => el.inputGuess.focus(), 50);
    }
    startCountdown(data);
  }
}

function startCountdown(data) {
  if (countdownRaf) cancelAnimationFrame(countdownRaf);

  function tick() {
    const room = lastRoomData;
    if (!room || room.status !== "playing") return;

    const startMillis =
      room.roundStartedAt && typeof room.roundStartedAt.toMillis === "function"
        ? room.roundStartedAt.toMillis()
        : roundLocalStart || Date.now();

    const elapsed = Date.now() - startMillis;
    const remainingMs = Math.max(0, ROUND_SECONDS * 1000 - elapsed);
    const remainingSec = Math.ceil(remainingMs / 1000);
    const pct = Math.max(0, Math.min(100, (remainingMs / (ROUND_SECONDS * 1000)) * 100));

    el.timerNumber.textContent = remainingSec;
    el.timerBar.style.width = pct + "%";
    el.timerBar.classList.toggle("timer-warning", remainingSec <= 5);

    if (remainingMs <= 0) {
      if (timeoutTriggeredForRound !== room.round) {
        timeoutTriggeredForRound = room.round;
        endRoundByTimeout(currentRoomId, room.round);
      }
      return;
    }
    countdownRaf = requestAnimationFrame(tick);
  }
  countdownRaf = requestAnimationFrame(tick);
}

function renderRoundEndScreen(data) {
  const song = ALL_SONGS_BY_ID[data.currentSongId];
  const hostName = data.host?.name || "Oyuncu 1";
  const guestName = data.guest?.name || "Oyuncu 2";

  if (data.roundWinner === "host") {
    el.roundendOutcome.textContent = `✅ ${hostName} bildi!`;
  } else if (data.roundWinner === "guest") {
    el.roundendOutcome.textContent = `✅ ${guestName} bildi!`;
  } else {
    el.roundendOutcome.textContent = "⏱️ Kimse bilemedi!";
  }

  el.roundendTitle.textContent = song ? song.title : "-";
  el.roundendArtist.textContent = song ? song.artist : "";
  el.roundendHostScore.textContent = `${hostName}: ${data.scores?.host ?? 0}`;
  el.roundendGuestScore.textContent = `${guestName}: ${data.scores?.guest ?? 0}`;

  if (countdownRaf) cancelAnimationFrame(countdownRaf);
}

function maybeAdvance(data) {
  if (roundEndAdvanceTriggeredForRound === data.round) return;
  roundEndAdvanceTriggeredForRound = data.round;
  setTimeout(() => {
    advanceRound(currentRoomId, data.round, data.totalRounds);
  }, ROUND_END_DELAY_MS);
}

function renderResultScreen(data) {
  const hostName = data.host?.name || "Oyuncu 1";
  const guestName = data.guest?.name || "Oyuncu 2";
  const hostScore = data.scores?.host ?? 0;
  const guestScore = data.scores?.guest ?? 0;

  el.resultHostName.textContent = hostName;
  el.resultHostScore.textContent = hostScore;
  el.resultGuestName.textContent = guestName;
  el.resultGuestScore.textContent = guestScore;

  el.scoreHost?.classList.remove("winner-glow");
  if (hostScore > guestScore) {
    el.resultWinner.textContent = `🏆 ${hostName} kazandı!`;
  } else if (guestScore > hostScore) {
    el.resultWinner.textContent = `🏆 ${guestName} kazandı!`;
  } else {
    el.resultWinner.textContent = "🤝 Berabere!";
  }

  roundEndAdvanceTriggeredForRound = null;
}

/* ------------------------------ Başlangıç / yeniden bağlanma ------------------------------ */
(async function init() {
  await loadCustomSongs();

  const saved = getSavedSession();
  if (saved && saved.roomId && saved.role && saved.sessionId) {
    getDoc(doc(db, "rooms", saved.roomId))
      .then((snap) => {
        if (!snap.exists()) {
          clearSession();
          return;
        }
        const data = snap.data();
        const player = data[saved.role];
        if (!player || player.sessionId !== saved.sessionId) {
          clearSession();
          return;
        }
        myRole = saved.role;
        mySessionId = saved.sessionId;
        myName = saved.name;
        currentRoomId = saved.roomId;
        el.inputName.value = saved.name;
        enterRoom(saved.roomId);
      })
      .catch(() => clearSession());
  }
})();
