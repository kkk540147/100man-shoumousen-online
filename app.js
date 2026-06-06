const INITIAL_MONEY = 100;
const TARGET_WINS = 3;
const MIN_BID = 1;

let app = null;
let db = null;
let roomRef = null;
let roomId = "";
let role = "";
let localBid = 1;
let currentRoom = null;
let unsubscribe = null;
let localTest = false;

const el = {};
[
  "screenTitle","screenGame","screenResult","ruleButton","ruleDialog","closeRuleButton",
  "createRoomButton","joinRoomId","joinRoomButton","localTestButton","roomIdView","copyRoomButton",
  "cardA","cardB","moneyA","moneyB","winsA","winsB","roundNumber","messageCard","turnLabel",
  "bidDisplay","bidRange","submitBidButton","clearBidButton","historyList","leaveRoomButton",
  "resetOnlineButton","resultTitleButton","resultTitle","resultText","resultPrize"
].forEach(id => el[id] = document.getElementById(id));

function yen(v){ return `${Number(v || 0)}万円`; }
function randomRoomId(){ return Math.random().toString(36).slice(2,8).toUpperCase(); }
function showScreen(id){
  [el.screenTitle, el.screenGame, el.screenResult].forEach(s => s.classList.remove("active"));
  el[id].classList.add("active");
  window.scrollTo({top:0, behavior:"instant"});
}
function clamp(v,min,max){ return Math.max(min, Math.min(max, v)); }

function initFirebase(){
  if (localTest) return false;
  if (
    typeof firebaseConfig === "undefined" ||
    !firebaseConfig ||
    !firebaseConfig.apiKey ||
    firebaseConfig.apiKey.includes("PASTE_")
  ) {
    alert("firebase-config.js にFirebase設定値を貼り付けてください。");
    return false;
  }
  if (!app) {
    app = firebase.initializeApp(firebaseConfig);
    db = firebase.database();
  }
  return true;
}

function emptyRoom(){
  return {
    status: "waiting",
    round: 1,
    moneyA: INITIAL_MONEY,
    moneyB: INITIAL_MONEY,
    winsA: 0,
    winsB: 0,
    bidA: null,
    bidB: null,
    joinedA: true,
    joinedB: false,
    history: [],
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
}

async function createRoom(){
  if (!initFirebase()) return;
  roomId = randomRoomId();
  role = "A";
  roomRef = db.ref(`rooms/${roomId}`);
  await roomRef.set(emptyRoom());
  startListening();
}

async function joinRoom(){
  if (!initFirebase()) return;
  const id = el.joinRoomId.value.trim().toUpperCase();
  if (!id) {
    alert("部屋IDを入力してください。");
    return;
  }
  roomId = id;
  role = "B";
  roomRef = db.ref(`rooms/${roomId}`);
  const snap = await roomRef.get();
  if (!snap.exists()) {
    alert("部屋が見つかりません。");
    return;
  }
  await roomRef.update({ joinedB: true, status: "playing", updatedAt: Date.now() });
  startListening();
}

function startLocalTest(){
  localTest = true;
  roomId = "LOCAL";
  role = "A";
  currentRoom = {...emptyRoom(), joinedB:true, status:"playing"};
  showScreen("screenGame");
  renderRoom();
}

function startListening(){
  localTest = false;
  showScreen("screenGame");
  if (unsubscribe) roomRef.off("value", unsubscribe);
  unsubscribe = roomRef.on("value", snap => {
    currentRoom = snap.val();
    if (!currentRoom) {
      alert("部屋が削除されました。");
      leaveRoom();
      return;
    }
    renderRoom();
    maybeResolveRound();
  });
}

function activeMoney(){
  if (!currentRoom) return INITIAL_MONEY;
  return role === "A" ? currentRoom.moneyA : currentRoom.moneyB;
}

function hasSubmitted(){
  if (!currentRoom) return false;
  return role === "A" ? currentRoom.bidA !== null : currentRoom.bidB !== null;
}

function updateBidLimits(){
  const max = Math.max(MIN_BID, activeMoney());
  el.bidRange.min = MIN_BID;
  el.bidRange.max = max;
  localBid = clamp(localBid, MIN_BID, max);
  el.bidRange.value = localBid;
  el.bidDisplay.textContent = yen(localBid);
}

function renderRoom(){
  if (!currentRoom) return;

  el.roomIdView.textContent = roomId;
  el.cardA.classList.toggle("mine", role === "A");
  el.cardB.classList.toggle("mine", role === "B");
  el.moneyA.textContent = yen(currentRoom.moneyA);
  el.moneyB.textContent = yen(currentRoom.moneyB);
  el.winsA.textContent = `${currentRoom.winsA || 0}勝`;
  el.winsB.textContent = `${currentRoom.winsB || 0}勝`;
  el.roundNumber.textContent = currentRoom.round || 1;

  updateBidLimits();

  const otherJoined = role === "A" ? currentRoom.joinedB : currentRoom.joinedA;
  const ownSubmitted = hasSubmitted();
  const otherSubmitted = role === "A" ? currentRoom.bidB !== null : currentRoom.bidA !== null;

  el.turnLabel.textContent = `あなたはプレイヤー${role}`;
  el.submitBidButton.disabled = ownSubmitted || currentRoom.status === "finished";
  el.clearBidButton.disabled = !ownSubmitted || currentRoom.status === "finished";

  if (currentRoom.status === "waiting") {
    el.messageCard.textContent = "相手の参加待ちです。部屋IDを相手に伝えてください。";
  } else if (currentRoom.status === "finished") {
    showResult();
    return;
  } else if (ownSubmitted && otherSubmitted) {
    el.messageCard.textContent = "両者の提示が揃いました。判定中です。";
  } else if (ownSubmitted) {
    el.messageCard.textContent = "提示済みです。相手の提示を待っています。";
  } else if (!otherJoined) {
    el.messageCard.textContent = "相手の参加待ちです。";
  } else {
    el.messageCard.textContent = "提示額を決めてください。相手には公開されません。";
  }

  const history = currentRoom.history || [];
  el.historyList.innerHTML = history.length
    ? history.slice().reverse().map(x => `<div class="history-item">${x}</div>`).join("")
    : `<div class="history-item">まだ履歴はありません。</div>`;
}

async function submitBid(){
  if (!currentRoom || currentRoom.status === "finished") return;
  const bid = clamp(Number(el.bidRange.value), MIN_BID, activeMoney());
  if (localTest) {
    if (role === "A") {
      currentRoom.bidA = bid;
      role = "B";
      localBid = MIN_BID;
      renderRoom();
    } else {
      currentRoom.bidB = bid;
      role = "A";
      resolveRoundLocal();
    }
    return;
  }
  const key = role === "A" ? "bidA" : "bidB";
  await roomRef.update({ [key]: bid, updatedAt: Date.now() });
}

async function clearBid(){
  if (!currentRoom || currentRoom.status === "finished") return;
  if (localTest) {
    if (role === "A") currentRoom.bidA = null;
    else currentRoom.bidB = null;
    renderRoom();
    return;
  }
  const key = role === "A" ? "bidA" : "bidB";
  await roomRef.update({ [key]: null, updatedAt: Date.now() });
}

async function maybeResolveRound(){
  if (!currentRoom || currentRoom.status !== "playing") return;
  if (role !== "A") return;
  if (currentRoom.bidA === null || currentRoom.bidB === null) return;

  const bidA = Number(currentRoom.bidA);
  const bidB = Number(currentRoom.bidB);
  const next = resolveData(currentRoom, bidA, bidB);
  await roomRef.set(next);
}

function resolveRoundLocal(){
  const bidA = Number(currentRoom.bidA);
  const bidB = Number(currentRoom.bidB);
  currentRoom = resolveData(currentRoom, bidA, bidB);
  renderRoom();
}

function resolveData(room, bidA, bidB){
  let winsA = Number(room.winsA || 0);
  let winsB = Number(room.winsB || 0);
  let result = "引き分け";

  if (bidA > bidB) {
    winsA += 1;
    result = "Aの勝利";
  } else if (bidA < bidB) {
    winsB += 1;
    result = "Bの勝利";
  }

  const moneyA = Math.max(0, Number(room.moneyA || 0) - bidA);
  const moneyB = Math.max(0, Number(room.moneyB || 0) - bidB);
  const round = Number(room.round || 1);
  const history = room.history || [];
  history.push(`R${round}：A ${yen(bidA)} / B ${yen(bidB)} → ${result}`);

  const finished = winsA >= TARGET_WINS || winsB >= TARGET_WINS || (moneyA < MIN_BID && moneyB < MIN_BID);

  return {
    ...room,
    round: round + 1,
    moneyA,
    moneyB,
    winsA,
    winsB,
    bidA: null,
    bidB: null,
    history,
    status: finished ? "finished" : "playing",
    winner: finished ? (winsA > winsB ? "A" : winsB > winsA ? "B" : "DRAW") : null,
    updatedAt: Date.now()
  };
}

function showResult(){
  const winner = currentRoom.winner;
  const prize = winner === "A" ? currentRoom.moneyA : winner === "B" ? currentRoom.moneyB : 0;
  el.resultTitle.textContent = winner === "DRAW" ? "引き分け" : `プレイヤー${winner}の勝利`;
  el.resultText.textContent = `最終勝数 A ${currentRoom.winsA || 0}勝 / B ${currentRoom.winsB || 0}勝`;
  el.resultPrize.textContent = yen(prize);
  showScreen("screenResult");
}

async function resetSameRoom(){
  if (localTest) {
    currentRoom = {...emptyRoom(), joinedB:true, status:"playing"};
    showScreen("screenGame");
    renderRoom();
    return;
  }
  if (!roomRef || role !== "A") {
    alert("同じ部屋のリセットはA側の端末で実行してください。");
    return;
  }
  await roomRef.set({...emptyRoom(), joinedB:true, status:"playing"});
  showScreen("screenGame");
}

function leaveRoom(){
  if (roomRef && unsubscribe) roomRef.off("value", unsubscribe);
  unsubscribe = null;
  roomRef = null;
  currentRoom = null;
  roomId = "";
  role = "";
  localTest = false;
  showScreen("screenTitle");
}

function setBid(value){
  localBid = clamp(Number(value), MIN_BID, activeMoney());
  el.bidRange.value = localBid;
  el.bidDisplay.textContent = yen(localBid);
}

function registerEvents(){
  el.createRoomButton.addEventListener("click", createRoom);
  el.joinRoomButton.addEventListener("click", joinRoom);
  el.localTestButton.addEventListener("click", startLocalTest);
  el.copyRoomButton.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(roomId);
      el.messageCard.textContent = "部屋IDをコピーしました。";
    } catch {
      el.messageCard.textContent = `部屋ID：${roomId}`;
    }
  });
  el.bidRange.addEventListener("input", e => setBid(e.target.value));
  document.querySelectorAll(".quick").forEach(btn => {
    btn.addEventListener("click", () => {
      const raw = Number(btn.dataset.bid);
      setBid(raw === 100 ? activeMoney() : raw);
    });
  });
  el.submitBidButton.addEventListener("click", submitBid);
  el.clearBidButton.addEventListener("click", clearBid);
  el.leaveRoomButton.addEventListener("click", leaveRoom);
  el.resetOnlineButton.addEventListener("click", resetSameRoom);
  el.resultTitleButton.addEventListener("click", leaveRoom);
  el.ruleButton.addEventListener("click", () => el.ruleDialog.showModal());
  el.closeRuleButton.addEventListener("click", () => el.ruleDialog.close());
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}

registerEvents();
