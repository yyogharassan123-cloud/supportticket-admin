// admin.js
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-auth.js";
import {
  getFirestore, doc, getDoc, collection, query, orderBy, onSnapshot, updateDoc,
  serverTimestamp, getDocs, addDoc, deleteDoc
} from "https://www.gstatic.com/firebasejs/12.3.0/firebase-firestore.js";
import { getFunctions } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-functions.js";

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
const auth = getAuth(app);
const db = getFirestore(app);
const functions = getFunctions(app, "asia-southeast1");

const ticketsEl = document.getElementById("tickets");
const logoutBtn = document.getElementById("menu-logout");

/* -------------------------- 🔔 POPUP --------------------------- */
function showPopup(message, type = "error") {
  document.querySelector(".custom-popup")?.remove();
  const overlay = document.createElement("div");
  overlay.className = "custom-popup";
  overlay.innerHTML = `
    <div class="popup-box ${type}">
      <p>${message}</p>
      <button id="popup-ok">OK</button>
    </div>`;
  document.body.appendChild(overlay);
  document.getElementById("popup-ok").addEventListener("click", () => overlay.remove());
}

const style = document.createElement("style");
style.textContent = `
.custom-popup {
  position: fixed; inset: 0; background: rgba(0,0,0,0.7);
  display: flex; justify-content: center; align-items: center; z-index: 9999;
}
.popup-box {
  background: #1f2937; border-radius: 10px; padding: 24px 28px;
  color: #f9fafb; text-align: center; width: 320px;
  box-shadow: 0 4px 20px rgba(0,0,0,0.4);
}
.popup-box button {
  background: #2563eb; border: none; color: white;
  padding: 8px 20px; border-radius: 8px; font-weight: 600; cursor: pointer;
}
.popup-box button:hover { background: #1d4ed8; }
`;
document.head.appendChild(style);

/* -------------------------- 🔐 LOGOUT --------------------------- */
logoutBtn?.addEventListener("click", async () => {
  if (!confirm("Are you sure you want to logout?")) return;
  await signOut(auth);
  try { sessionStorage.clear(); localStorage.clear(); } catch {}
  window.location.replace("index.html");
});

/* -------------------------- 🔑 AUTH GUARD --------------------------- */
onAuthStateChanged(auth, async (user) => {
  if (!user) return (window.location.href = "index.html");

  try {
    const uref = doc(db, "users", user.uid);
    const snap = await getDoc(uref);
    const data = snap.exists() ? snap.data() : {};
    const role = (data.role || data.Role || "").toLowerCase();

    if (role !== "super_admin") {
      await signOut(auth);
      window.location.href = "index.html";
      return;
    }

    await loadTickets();
  } catch (err) {
    console.error("Role check failed:", err);
    await signOut(auth);
    window.location.href = "index.html";
  }
});

/* -------------------------- 🧾 LOAD ALL TICKETS --------------------------- */
async function loadTickets() {
  const usersSnap = await getDocs(collection(db, "users"));
  const nameMap = {};
  usersSnap.forEach((u) => {
    const d = u.data();
    nameMap[u.id] = d.name || d.fullName || u.id;
  });

  const q = query(collection(db, "tickets"), orderBy("createdAt", "desc"));

  onSnapshot(q, (snap) => {
    ticketsEl.innerHTML = "";

    snap.forEach((d) => {
      const t = d.data();
      const id = d.id;
      const userDisplay = nameMap[t.userId] || t.userId || "-";
      const techDisplay = nameMap[t.assignedTo] || t.assignedTo || "-";

      const statusColors = {
        Pending: "#ff4d4d",
        "In Progress": "#ffb84d",
        Resolved: "#33cc33",
        Warranty: "#66ccff",
        Workshop: "#99ccff",
        Closed: "#777"
      };
      const statusColor = statusColors[t.status] || "#111";

      const row = document.createElement("div");
      row.style = `
        background: rgba(255, 255, 255, 0.85);
        backdrop-filter: blur(6px);
        color: black;
        border-radius: 12px;
        padding: 16px;
        margin: 10px 0;
        font-family: 'Poppins', sans-serif;
        box-shadow: 0 2px 6px rgba(0,0,0,0.15);
        transition: transform 0.2s ease;
      `;
      row.onmouseover = () => (row.style.transform = "scale(1.02)");
      row.onmouseout = () => (row.style.transform = "scale(1)");

      row.innerHTML = `
        <div style="font-weight:bold;font-size:17px;">
          ${t.subject || "(No Subject)"} 
          <span style="color:${statusColor};">[${t.status}]</span> — 
          <span style="font-weight:normal;font-size:14px;">${id}</span>
        </div>
        <div style="font-size:14px;margin-top:3px;color:black;">
          User: ${userDisplay} | Assigned: ${techDisplay}
        </div>
        <div id="action-${id}" style="margin-top:10px;display:flex;gap:10px;flex-wrap:wrap;align-items:center;"></div>
        <div id="details-${id}" style="display:none;margin-top:12px;padding:12px;border-radius:8px;background:rgba(0,0,0,0.05);">
          <p><strong>Description:</strong> ${t.description || "-"}</p>
          <p><strong>Category:</strong> ${t.category || "-"}</p>
          <p><strong>Created:</strong> ${t.createdAt?.toDate ? t.createdAt.toDate().toLocaleString() : "-"}</p>
          <p><strong>Updated:</strong> ${t.updatedAt?.toDate ? t.updatedAt.toDate().toLocaleString() : "-"}</p>
          ${
            t.photoURL || t.photoUrl
              ? `<img src="${t.photoURL || t.photoUrl}" alt="Ticket Photo"
                  style="max-width:100%;max-height:250px;height:auto;width:auto;margin-top:8px;border-radius:8px;display:block;object-fit:contain;box-shadow:0 2px 6px rgba(0,0,0,0.2);" />`
              : `<p><em>No photo uploaded</em></p>`
          }
        </div>
      `;
      ticketsEl.appendChild(row);

      const actionEl = document.getElementById(`action-${id}`);

      // 🟥 Close Ticket button logic
      if (t.status === "Resolved") {
        const closeBtn = document.createElement("button");
        closeBtn.textContent = "Close Ticket";
        closeBtn.style.background = "#dc2626";
        closeBtn.style.color = "white";
        closeBtn.style.border = "none";
        closeBtn.style.borderRadius = "8px";
        closeBtn.style.padding = "9px 15px";
        closeBtn.style.cursor = "pointer";
        closeBtn.style.fontWeight = "600";
        closeBtn.style.boxShadow = "0 2px 4px rgba(0,0,0,0.2)";
        closeBtn.onmouseover = () => (closeBtn.style.background = "#b91c1c");
        closeBtn.onmouseout = () => (closeBtn.style.background = "#dc2626");

        closeBtn.onclick = async () => {
          const closedTime = new Date().toLocaleString();
          const overlay = document.createElement("div");
          overlay.className = "custom-popup";
          overlay.innerHTML = `
            <div class="popup-box success">
              <p><strong>Technician:</strong> ${techDisplay}</p>
              <p><strong>UID:</strong> ${t.assignedTo}</p>
              <p><strong>Status:</strong> ${t.status}</p>
              <p><strong>Closed Time:</strong> ${closedTime}</p>
              <button id="confirm-close-${id}">Close Ticket</button>
            </div>`;
          document.body.appendChild(overlay);

          document.getElementById(`confirm-close-${id}`).onclick = async () => {
            try {
              // 1) Update ticket doc status to Closed and set closedAt
              await updateDoc(doc(db, "tickets", id), {
                status: "Closed",
                closedAt: serverTimestamp(),
              });

              // 2) Prepare a clean copy for history
              const cleanTicket = {
                subject: t.subject || "",
                description: t.description || "",
                category: t.category || "",
                userId: t.userId || "",
                assignedTo: t.assignedTo || "",
                handledBy: nameMap?.[t.assignedTo] || t.assignedTo || "",
                status: "Closed",
                createdAt: t.createdAt?.toDate ? t.createdAt.toDate().toISOString() : (t.createdAt || null),
                updatedAt: t.updatedAt?.toDate ? t.updatedAt.toDate().toISOString() : (t.updatedAt || null),
                closedAt: new Date().toISOString(),
                photoURL: t.photoURL || t.photoUrl || "",
                originalTicketId: id
              };

              // 3) Add to ticketHistory (auto id)
              const histRef = await addDoc(collection(db, "ticketHistory"), cleanTicket);

              // 4) Delete the original ticket document from 'tickets'
              await deleteDoc(doc(db, "tickets", id));

              overlay.remove();
              showPopup("✅ Ticket closed and moved to history!", "success");

            } catch (err) {
              // Detailed logging and user-visible error message
              console.error("Close Ticket Error:", err);
              let msg = "❌ Failed to close ticket. ";
              if (err?.code) msg += `(${err.code}) `;
              if (err?.message) msg += err.message;
              showPopup(msg);
            }
          };
        };

        actionEl.appendChild(closeBtn);
      } else {
        actionEl.innerHTML = `
          <label>Assign UID:</label>
          <input id="tech-${id}" placeholder="technician uid"/>
          <button id="as-${id}" class="btn">Assign</button>
          <label>Status:</label>
          <select id="st-${id}">
            ${["Pending","In Progress","Resolved","Warranty","Workshop"]
              .map((s) => `<option ${s === t.status ? "selected" : ""}>${s}</option>`)
              .join("")}
          </select>
          <button id="up-${id}" class="btn">Update</button>
          <button id="desc-${id}" class="btn">Description</button>
        `;
      }

      // 🎨 Button style
      row.querySelectorAll(".btn").forEach((b) => {
        b.style.background = "#2563eb";
        b.style.color = "white";
        b.style.border = "none";
        b.style.borderRadius = "8px";
        b.style.padding = "9px 15px";
        b.style.cursor = "pointer";
        b.style.fontWeight = "600";
        b.style.boxShadow = "0 2px 4px rgba(0,0,0,0.2)";
        b.onmouseover = () => (b.style.background = "#1d4ed8");
        b.onmouseout = () => (b.style.background = "#2563eb");
      });

      // 🔧 Assign technician
      const assignBtn = document.getElementById(`as-${id}`);
      if (assignBtn) assignBtn.onclick = async () => {
        const val = document.getElementById(`tech-${id}`).value.trim();
        if (!val) return showPopup("⚠️ Please enter a technician UID before assigning.");
        try {
          const techRef = doc(db, "users", val);
          const techSnap = await getDoc(techRef);
          if (!techSnap.exists()) return showPopup("⚠️ Invalid technician UID!");
          const techData = techSnap.data();
          if ((techData.role || "").toLowerCase() !== "technician")
            return showPopup("⚠️ This UID does not belong to a technician!");
          await updateDoc(doc(db, "tickets", id), {
            assignedTo: val,
            updatedAt: serverTimestamp(),
          });
          showPopup("✅ Technician assigned successfully!", "success");
        } catch (err) {
          console.error("Assign Error:", err);
          showPopup("❌ Failed to assign technician.");
        }
      };

      // 🔄 Update ticket status
      const updateBtn = document.getElementById(`up-${id}`);
      if (updateBtn) updateBtn.onclick = async () => {
        const s = document.getElementById(`st-${id}`).value;
        await updateDoc(doc(db, "tickets", id), { status: s, updatedAt: serverTimestamp() });
        showPopup("✅ Status updated successfully!", "success");
      };

      // 📜 Toggle description
      const descBtn = document.getElementById(`desc-${id}`);
      if (descBtn) descBtn.onclick = () => {
        const det = document.getElementById(`details-${id}`);
        det.style.display = det.style.display === "none" ? "block" : "none";
      };
    });
  });
}

/* -------------------------- 🧠 REFRESH GUARD --------------------------- */
window.addEventListener("pageshow", (e) => {
  if (e.persisted) window.location.reload();
});
