// chat.js — Admin ↔ Technician direct chat (dual-room listener + safe room creation)

import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-auth.js";
import {
  getFirestore, collection, doc, setDoc, getDoc, getDocs,
  query, where, orderBy, onSnapshot, addDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.3.0/firebase-firestore.js";

// DO NOT import SweetAlert2 here. We load it in chat.html as a non-module script.

const firebaseConfig = {
  apiKey: "AIzaSyAQnERziOOCtj8oHcVJzRXMsh5-ttA5nBc",
  authDomain: "aura-support-ticket-system.firebaseapp.com",
  projectId: "aura-support-ticket-system",
  storageBucket: "aura-support-ticket-system.firebasestorage.app",
  messagingSenderId: "363377520981",
  appId: "1:363377520981:web:2a691829a15977e5cb3fdc",
  measurementId: "G-ZZ0F1EYLHW",
};

const app  = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db   = getFirestore(app);

// DOM
const userList   = document.getElementById("user-list");
const chatMeta   = document.getElementById("chat-meta");
const messagesEl = document.getElementById("messages");
const sendBtn    = document.getElementById("sendBtn");
const inputEl    = document.getElementById("messageInput");

// session
let currentTech           = null;      // { uid, name, email }
let canonicalRoomId       = null;      // primaryAdminUid_techUid
let fallbackRoomId        = null;      // currentAdminUid_techUid
let unsubA = null, unsubB = null;      // two listeners
let primaryAdminUid = null;

// helpers
function toast(title, text, icon="error"){
  if (window.Swal) Swal.fire(title, text, icon);
  else alert(`${title}: ${text}`);
}
function clearMessagesUI() {
  messagesEl.innerHTML = `<p class="muted" style="text-align:center; margin-top:20px">— Select a user to start chat —</p>`;
}
function roomId(adminUid, techUid){ return `${adminUid}_${techUid}`; }
function unsubscribeAll(){ if (unsubA) unsubA(); if (unsubB) unsubB(); unsubA = unsubB = null; }
function renderList(msgs, myUid){
  messagesEl.innerHTML = "";
  msgs.forEach(m=>{
    const div = document.createElement("div");
    div.className = m.senderId === myUid ? "msg admin" : "msg user";
    div.textContent = m.text || "";
    messagesEl.appendChild(div);
  });
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

// SMART: only set participants if creating new doc; never mutate participants on update
async function ensureRoomSmart(roomId, adminUid, techUid){
  const ref = doc(db, "directChats", roomId);
  const s = await getDoc(ref);
  if (!s.exists()) {
    await setDoc(ref, { participants: [adminUid, techUid], updatedAt: serverTimestamp() });
  } else {
    await setDoc(ref, { updatedAt: serverTimestamp() }, { merge: true });
  }
}

async function loadPrimaryAdminUid(){
  try {
    const s = await getDoc(doc(db, "meta", "app"));
    primaryAdminUid = s.exists() ? s.get("primarySuperAdminUid") || null : null;
  } catch(e){
    console.warn("meta/app read failed.", e);
    primaryAdminUid = null;
  }
}

// load tech list
async function loadTechnicians(){
  try{
    const qTechs = query(collection(db, "users"), where("role", "in", ["technician","Technician"]));
    const snap = await getDocs(qTechs);

    userList.innerHTML = "";
    if (snap.empty){ userList.innerHTML = `<p class="placeholder">No technicians found.</p>`; clearMessagesUI(); return; }

    snap.forEach(d=>{
      const u = d.data() || {};
      const item = document.createElement("div");
      item.className = "user-item";
      item.dataset.uid   = d.id;
      item.dataset.name  = u.name || u.displayName || "Technician";
      item.dataset.email = u.email || "";

      const photo = u.photoURL || u.photoUrl || "";
      if (photo){
        const img = document.createElement("img");
        img.className = "avatar-img"; img.src = photo; img.alt = "avatar";
        item.appendChild(img);
      }else{
        const wrap = document.createElement("div");
        wrap.className = "user-avatar";
        wrap.setAttribute("aria-hidden","true");
        wrap.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#cbd5e1" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"></circle><path d="M4 20c0-4 4-6 8-6s8 2 8 6"></path></svg>`;
        item.appendChild(wrap);
      }

      const info = document.createElement("div");
      info.style.flex = "1";
      info.innerHTML = `<div style="font-weight:600">${item.dataset.name}</div><div class="muted" style="font-size:12px">${item.dataset.email}</div>`;
      item.appendChild(info);

      userList.appendChild(item);
    });
  }catch(err){
    console.error(err);
    toast("Error", err.message || String(err));
  }
}

// click handling
userList.addEventListener("click", e=>{
  const el = e.target.closest(".user-item");
  if (!el) return;
  const tech = { uid: el.dataset.uid, name: el.dataset.name, email: el.dataset.email };
  selectTechnician(tech).catch(err=>{
    console.error("Select tech failed:", err);
    toast("Chat error", err.message || String(err));
  });
});

async function selectTechnician(tech){
  const admin = auth.currentUser;
  if (!admin){ window.location.replace("login.html"); return; }

  document.querySelectorAll(".user-item").forEach(x=>x.classList.remove("active"));
  const selected = document.querySelector(`.user-item[data-uid="${tech.uid}"]`);
  if (selected) selected.classList.add("active");

  chatMeta.textContent = `Chat — ${tech.name || "Technician"}`;
  inputEl.disabled = false; sendBtn.disabled = false;

  // compute both ids
  const canonicalAdmin = primaryAdminUid || admin.uid;
  canonicalRoomId = roomId(canonicalAdmin, tech.uid);
  fallbackRoomId  = roomId(admin.uid,      tech.uid);
  currentTech     = tech;

  // make sure canonical exists without mutating participants if it already exists
  try { await ensureRoomSmart(canonicalRoomId, canonicalAdmin, tech.uid); }
  catch(err){
    console.error("ensureRoom failed:", err);
    // still attach listeners even if creation failed (room could exist already)
  }

  attachDualListeners(canonicalRoomId, fallbackRoomId, admin.uid);
}

function attachDualListeners(roomA, roomB, myUid){
  unsubscribeAll();

  let map = new Map();

  const apply = ()=>{
    const arr = Array.from(map.values());
    arr.sort((a,b)=>{
      const ta = a.createdAt?.seconds || 0, tb = b.createdAt?.seconds || 0;
      const na = a.createdAt?.nanoseconds || 0, nb = b.createdAt?.nanoseconds || 0;
      return ta - tb || na - nb;
    });
    renderList(arr, myUid);
  };

  const listenRoom = (roomId, prefix)=>{
    return onSnapshot(
      query(collection(db, "directChats", roomId, "messages"), orderBy("createdAt","asc")),
      snap=>{
        for (const k of Array.from(map.keys())) if (k.startsWith(prefix)) map.delete(k);
        snap.forEach(d=> map.set(`${prefix}${d.id}`, d.data() || {}));
        apply();
      },
      err=> console.warn("Listen error on", roomId, err.message || err)
    );
  };

  unsubA = listenRoom(roomA, "A:");
  if (roomB && roomB !== roomA) unsubB = listenRoom(roomB, "B:");
}

async function sendMessage(){
  const admin = auth.currentUser;
  if (!admin || !currentTech) return;

  const text = inputEl.value.trim();
  if (!text) return;

  const targetRoom = canonicalRoomId || fallbackRoomId;
  try{
    await addDoc(collection(db, "directChats", targetRoom, "messages"), {
      senderId: admin.uid,
      text,
      createdAt: serverTimestamp(),
    });
    inputEl.value = "";
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }catch(err){
    console.error("Send failed:", err);
    toast("Send failed", err.message || String(err));
  }
}

// nav
document.getElementById("menu-dashboard")?.addEventListener("click", ()=>window.location.href="main.html");
document.getElementById("menu-techs")?.addEventListener("click", ()=>window.location.href="technicians.html");
document.getElementById("menu-tickets")?.addEventListener("click", ()=>window.location.href="history.html");
document.getElementById("menu-logout")?.addEventListener("click", async ()=>{
  const r = await (window.Swal
    ? Swal.fire({ title:"Logout?", text:"Are you sure you want to logout?", icon:"question", showCancelButton:true, confirmButtonText:"Yes, logout", confirmButtonColor:"#dc2626" })
    : Promise.resolve({ isConfirmed: confirm("Logout?") }));
  if (r.isConfirmed){ await signOut(auth); sessionStorage.clear(); localStorage.clear(); window.location.replace("login.html"); }
});

// init
onAuthStateChanged(auth, async user=>{
  if (!user){ window.location.href = "login.html"; return; }
  inputEl.disabled = true; sendBtn.disabled = true;
  await loadPrimaryAdminUid();
  await loadTechnicians();
  clearMessagesUI();
});

// send
sendBtn?.addEventListener("click", sendMessage);
inputEl?.addEventListener("keydown", e=>{
  if (e.key === "Enter" && !e.shiftKey){ e.preventDefault(); sendMessage(); }
});
