// technicians.js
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
const db  = getFirestore(app);

// DOM
const bodyEl   = document.getElementById("techBody");
const emptyEl  = document.getElementById("emptyState");
const qInp     = document.getElementById("q");
const catSel   = document.getElementById("category");
const applyBtn = document.getElementById("apply");
const clearBtn = document.getElementById("clear");

// navigation
document.getElementById("menu-dashboard")?.addEventListener("click", () => location.href = "main.html");
document.getElementById("menu-chat")?.addEventListener("click", () => location.href = "chat.html");
document.getElementById("menu-history")?.addEventListener("click", () => location.href = "history.html");
document.getElementById("menu-techs")?.addEventListener("click", () => location.href = "technicians.html");

let allTechs = [];

async function loadTechnicians() {
  const snap = await getDocs(collection(db, "users"));
  allTechs = [];
  snap.forEach((docSnap) => {
    const d = docSnap.data() || {};
    const role = String(d.role || d.Role || "").toLowerCase();
    if (role === "technician") {
      allTechs.push({
        id: docSnap.id,                        // Firebase UID
        auraId: d.auraId || "",                // AURA-####
        name: d.name || d.fullName || "-",
        email: d.email || "-",
        category: d.category || "General",
        categoryKey: (d.categoryKey || (d.category || "general")).toLowerCase(),
        phone: String(d.contactNumber || d.phone || d.contact || "").trim()
      });
    }
  });
  render();
}

function digitsOnly(s = "") {
  return String(s).replace(/\D/g, "");
}

function render(list = allTechs) {
  const q = (qInp?.value || "").trim().toLowerCase();
  const qDigits = digitsOnly(q);
  const cat = (catSel?.value || "").trim().toLowerCase();

  let data = list;

  if (q) {
    data = data.filter(t => {
      const hay =
        (t.name || "").toLowerCase() + " " +
        (t.email || "").toLowerCase() + " " +
        (t.auraId || "").toLowerCase() + " " +
        (t.id || "").toLowerCase();
      const phoneDigits = digitsOnly(t.phone);
      return hay.includes(q) || (qDigits && phoneDigits.includes(qDigits));
    });
  }
  if (cat) data = data.filter(t => t.categoryKey === cat);

  bodyEl.innerHTML = "";
  if (!data.length) {
    emptyEl.style.display = "block";
    return;
  }
  emptyEl.style.display = "none";

  data.forEach(t => {
    const displayId = t.auraId || t.id;
    const phone = t.phone || "-";

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapeHtml(t.name)}</td>
      <td>${escapeHtml(t.email)}</td>
      <td>${escapeHtml(phone)}</td>
      <td class="uid-cell">
        <span>${escapeHtml(displayId)}</span>
        <button class="copy-btn" data-copy="${escapeAttr(displayId)}">Copy</button>
      </td>
      <td>${escapeHtml(t.category)}</td>
    `;
    bodyEl.appendChild(tr);
  });

  bodyEl.querySelectorAll(".copy-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      const text = btn.getAttribute("data-copy") || "";
      try {
        await navigator.clipboard.writeText(text);
        const prev = btn.textContent;
        btn.textContent = "Copied!";
        setTimeout(() => (btn.textContent = prev), 900);
      } catch {
        prompt("Copy value:", text);
      }
    });
  });
}

function escapeHtml(s="") {
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function escapeAttr(s="") {
  return String(s).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

applyBtn?.addEventListener("click", () => render());
clearBtn?.addEventListener("click", () => {
  if (qInp) qInp.value = "";
  if (catSel) catSel.value = "";
  render();
});

loadTechnicians();
