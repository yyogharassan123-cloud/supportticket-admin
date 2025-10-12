// history.js
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-app.js";
import {
  getFirestore, collection, query, orderBy, onSnapshot, getDocs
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

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const db = getFirestore(app);

let allItems = [];
let filtered = [];

const fmtDate = ms => {
  if (!ms) return "-";
  const d = ms.seconds ? new Date(ms.seconds * 1000) : new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
};
const escapeHtml = str => String(str ?? "")
  .replace(/[&<>"']/g, s => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));

function renderHistory(items) {
  const body = document.getElementById('historyBody');
  const empty = document.getElementById('emptyState');
  body.innerHTML = '';
  if (!items || items.length === 0) {
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';
  items.forEach(t => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${escapeHtml(t.id)}</td>
      <td>${escapeHtml(t.title || t.subject || '')}</td>
      <td>${escapeHtml(t.category || '')}</td>
      <td>${fmtDate(t.closedAt)}</td>
      <td>${escapeHtml(t.handledBy || '')}</td>
      <td><span class="pill">${escapeHtml(t.status || 'Closed')}</span></td>
    `;
    body.appendChild(tr);
  });
}

function applyFilters() {
  const q = document.getElementById('q').value.trim().toLowerCase();
  const cat = document.getElementById('category').value;
  const closedOnVal = document.getElementById('closedOn').value;

  filtered = allItems.filter(t => {
    if (q && !(`${t.id}`.toLowerCase().includes(q) || (t.title||'').toLowerCase().includes(q))) return false;
    if (cat && t.category !== cat) return false;

    if (closedOnVal) {
      if (!t.closedAt) return false;
      const d = t.closedAt.seconds ? new Date(t.closedAt.seconds * 1000) : new Date(t.closedAt);
      const ticketDate = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
      if (ticketDate !== closedOnVal) return false;
    }
    return true;
  });
  renderHistory(filtered);
}

function clearFilters() {
  document.getElementById('q').value = '';
  document.getElementById('category').value = '';
  document.getElementById('closedOn').value = '';
  renderHistory(allItems);
}

async function loadHistory() {
  const usersSnap = await getDocs(collection(db, "users"));
  const nameMap = {};
  usersSnap.forEach(u => {
    const d = u.data();
    nameMap[u.id] = d.name || d.fullName || u.id;
  });

  const qHist = query(collection(db, "ticketHistory"), orderBy("closedAt", "desc"));
  onSnapshot(qHist, (snap) => {
    const items = [];
    snap.forEach(doc => items.push({ id: doc.id, ...doc.data() }));
    allItems = items;
    renderHistory(allItems);
  });
}

// nav + listeners
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('menu-dashboard').addEventListener('click', () => window.location.href = "main.html");
  document.getElementById('menu-chat').addEventListener('click', () => window.location.href = "chat.html");
  document.getElementById('menu-history').addEventListener('click', () => window.location.href = "history.html");

  document.getElementById('apply').addEventListener('click', applyFilters);
  document.getElementById('clear').addEventListener('click', clearFilters);

  loadHistory();
});
