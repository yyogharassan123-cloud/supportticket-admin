// users.js
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-app.js";
import { getFirestore, collection, getDocs } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-firestore.js";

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

const bodyEl = document.getElementById("userBody");
const emptyEl = document.getElementById("emptyState");
const qInp = document.getElementById("q");
const deptSel = document.getElementById("dept");
const applyBtn = document.getElementById("apply");
const clearBtn = document.getElementById("clear");

document.getElementById("menu-dashboard")?.addEventListener("click", () => location.href = "main.html");
document.getElementById("menu-techs")?.addEventListener("click", () => location.href = "technicians.html");
document.getElementById("menu-chat")?.addEventListener("click", () => location.href = "chat.html");
document.getElementById("menu-history")?.addEventListener("click", () => location.href = "history.html");
document.getElementById("menu-users")?.addEventListener("click", () => location.href = "users.html");

let allUsers = [];

async function loadUsers() {
  const snap = await getDocs(collection(db, "users"));
  allUsers = [];
  snap.forEach((docSnap) => {
    const d = docSnap.data() || {};
    const role = String(d.role || d.Role || "").toLowerCase();
    if (role === "user") {
      const department = d.department || d.Dept || d.dept || "-";
      allUsers.push({
        name: d.name || d.fullName || "-",
        email: d.email || "-",
        phone: String(d.contactNumber || d.phone || d.contact || "-").trim(),
        department,
        departmentKey: normalize(department)
      });
    }
  });
  render();
}

function digitsOnly(s = "") { return String(s).replace(/\D/g, ""); }
function normalize(s = "") { return String(s).trim().toLowerCase(); }

function render(list = allUsers) {
  const q = normalize(qInp?.value || "");
  const qDigits = digitsOnly(q);
  const depFilter = normalize(deptSel?.value || "");

  let data = list;

  if (q) {
    data = data.filter(u => {
      const hay = (
        (u.name || "") + " " +
        (u.email || "") + " " +
        (u.department || "")
      ).toLowerCase();
      const phoneDigits = digitsOnly(u.phone);
      return hay.includes(q) || (qDigits && phoneDigits.includes(qDigits));
    });
  }

  if (depFilter) {
    data = data.filter(u => u.departmentKey === depFilter);
  }

  bodyEl.innerHTML = "";
  if (!data.length) {
    emptyEl.style.display = "block";
    return;
  }
  emptyEl.style.display = "none";

  data.forEach(u => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapeHtml(u.name)}</td>
      <td>${escapeHtml(u.email)}</td>
      <td>${escapeHtml(u.phone || "-")}</td>
      <td class="uid-cell"><span>${escapeHtml(u.department || "-")}</span></td>
    `;
    bodyEl.appendChild(tr);
  });
}

function escapeHtml(s="") {
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

applyBtn?.addEventListener("click", () => render());
clearBtn?.addEventListener("click", () => {
  if (qInp) qInp.value = "";
  if (deptSel) deptSel.value = "";
  render();
});

loadUsers();
