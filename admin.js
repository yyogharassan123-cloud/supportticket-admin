// admin.js
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-auth.js";
import {
    getFirestore, doc, getDoc, collection, query, orderBy, onSnapshot,
    updateDoc, addDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.3.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAQnERziOOCtj8oHcVJzRXMsh5-ttA5nBc",
  authDomain: "aura-support-ticket-system.firebaseapp.com",
  projectId: "aura-support-ticket-system",
  storageBucket: "aura-support-ticket-system.firebasestorage.app",
  messagingSenderId: "363377520981",
  appId: "1:363377520981:web:2a691829a15977e5cb3fdc",
  measurementId: "G-ZZ0F1EYLHW"
};

const app  = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db   = getFirestore(app);

const ticketsEl = document.getElementById('tickets');
const chatEl    = document.getElementById('chat');
const logoutBtn = document.getElementById('logoutBtn');

// Guard: must be signed in AND role = super_admin
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.href = "index.html";
    return;
  }

  try {
    const uref = doc(db, "users", user.uid);
    const snap = await getDoc(uref);
    const data = snap.exists() ? snap.data() : {};
    const role = (data.role || data.Role || "").toLowerCase();

    if (role !== "super_admin") {
      console.warn("Access denied: role =", role);
      await signOut(auth);
      window.location.href = "index.html";
      return;
    }

    // ✅ user is verified super_admin → stay on dashboard
    loadTickets();
  } catch (err) {
    console.error("Role check failed:", err);
    await signOut(auth);
    window.location.href = "index.html";
  }
});



// Load all tickets (realtime)
function loadTickets(){
  const q = query(collection(db, "tickets"), orderBy("createdAt","desc"));
  onSnapshot(q, (snap)=>{
    ticketsEl.innerHTML = "";
    snap.forEach(d=>{
      const t = d.data(); const id = d.id;

      // Render a simple card row (replace with your table if you already have one)
      const row = document.createElement('div');
      row.style.border="1px solid #eee";
      row.style.padding="8px";
      row.style.margin="8px 0";
      row.innerHTML = `
        <div><strong>${id}</strong> — [${t.status}] ${t.description || "-"}</div>
        <div style="font-size:13px;color:#666">User: ${t.userId || '-'} | Assigned: ${t.assignedTo || '-'}</div>
        <div style="margin-top:6px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <label>Assign UID:</label>
          <input id="tech-${id}" placeholder="technician uid" style="width:220px;"/>
          <button id="as-${id}">Assign</button>

          <label>Status:</label>
          <select id="st-${id}">
            ${["Pending","In Progress","Resolved","Warranty","Workshop"]
              .map(s=>`<option ${s===t.status?"selected":""}>${s}</option>`).join("")}
          </select>
          <button id="up-${id}">Update</button>

          <button id="chat-${id}">Open Chat</button>
        </div>
      `;
      ticketsEl.appendChild(row);

      document.getElementById(`as-${id}`).onclick = async ()=>{
        const techInput = document.getElementById(`tech-${id}`);
        const val = techInput ? techInput.value.trim() : null;
        await updateDoc(doc(db,"tickets",id), { assignedTo: val, updatedAt: serverTimestamp() });
      };

      document.getElementById(`up-${id}`).onclick = async ()=>{
        const stSel = document.getElementById(`st-${id}`);
        const s = stSel ? stSel.value : "Pending";
        await updateDoc(doc(db,"tickets",id), { status: s, updatedAt: serverTimestamp() });
      };

      document.getElementById(`chat-${id}`).onclick = ()=> openChat(id);
    });
  });
}

// Chat panel
function openChat(ticketId){
  chatEl.innerHTML = `
    <h3 style="margin:12px 0;">Chat — Ticket ${ticketId}</h3>
    <div id="msgs" style="height:220px;overflow:auto;border:1px solid #ddd;padding:8px;border-radius:6px;"></div>
    <div style="margin-top:8px;display:flex;gap:8px;">
      <input id="msg" placeholder="Type message…" style="flex:1"/>
      <button id="send">Send</button>
    </div>
  `;
  const msgsEl = document.getElementById('msgs');

  const q = query(collection(db,"tickets",ticketId,"messages"), orderBy("createdAt","asc"));
  onSnapshot(q, (snap)=>{
    msgsEl.innerHTML = "";
    snap.forEach((m)=>{
      const x = m.data();
      const p = document.createElement('div');
      p.textContent = `${x.senderId}: ${x.text}`;
      msgsEl.appendChild(p);
    });
    msgsEl.scrollTop = msgsEl.scrollHeight;
  });

  document.getElementById('send').onclick = async ()=>{
    const msgEl = document.getElementById('msg');
    const text = msgEl ? msgEl.value.trim() : "";
    if (!text) return;
    await addDoc(collection(db,"tickets",ticketId,"messages"), {
      senderId: auth.currentUser.uid,
      text,
      createdAt: serverTimestamp()
    });
    if (msgEl) msgEl.value = "";
  };
}


// Guard against returning from bfcache (Back-Forward Cache)
    window.addEventListener('pageshow', function (e) {
      if (e.persisted) {
        // If this page was restored from cache, force a reload so
        // a previously "logged-out" page doesn't show.
        window.location.reload();
      }
    });

    /*document.addEventListener("DOMContentLoaded", () => {
      document.getElementById("menu-dashboard").addEventListener("click", () => {
        window.location.href = "main.html";
      });
      document.getElementById("menu-chat").addEventListener("click", () => {
        window.location.href = "chat.html";
      });
      document.getElementById("menu-tickets").addEventListener("click", () => {
        window.location.href = "history.html";
      });

      // HARD LOGOUT: clear storage and replace current history entry
      document.getElementById("menu-logout").addEventListener("click", () => {
        if (confirm("Are you sure you want to logout?")) {
          try {
            // Clear any tokens/flags if used
            sessionStorage.clear();
            localStorage.removeItem('auraAuth'); // optional key
          } catch (e) {}

          // Replace current page with login so Back won't return here
          window.location.replace("login.html");
        }
      });
    });*/
