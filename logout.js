// logout.js

import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-app.js";
import { getAuth, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-auth.js";

// Firebase config (same as login.js)
const firebaseConfig = {
  apiKey: "AIzaSyAQnERziOOCtj8oHcVJzRXMsh5-ttA5nBc",
  authDomain: "aura-support-ticket-system.firebaseapp.com",
  projectId: "aura-support-ticket-system",
  storageBucket: "aura-support-ticket-system.firebasestorage.app",
  messagingSenderId: "363377520981",
  appId: "1:363377520981:web:2a691829a15977e5cb3fdc",
  measurementId: "G-ZZ0F1EYLHW"
};

// Initialize Firebase
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

document.addEventListener("DOMContentLoaded", () => {
  const logoutBtn = document.getElementById("menu-logout");

  // 🔹 Logout button
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      if (confirm("Are you sure you want to logout?")) {
        signOut(auth)
          .then(() => {
            sessionStorage.clear();
            localStorage.clear();
            window.location.replace("index.html");
          })
          .catch((error) => {
            alert("Error during logout: " + error.message);
          });
      }
    });
  }

  // 🔹 Auth state watcher
  onAuthStateChanged(auth, (user) => {
    const currentPage = window.location.pathname.split("/").pop();
    const isLoginPage = currentPage === "index.html";

    if (user) {
      // ✅ Logged in
      if (isLoginPage) {
        // Immediately bounce out of login page if already signed in
        const lastPage = sessionStorage.getItem("lastPage") || "main.html";
        window.location.replace(lastPage);
      } else {
        // Remember last protected page
        sessionStorage.setItem("lastPage", currentPage);
      }
    } else {
      // ❌ Not logged in
      if (!isLoginPage) {
        window.location.replace("index.html");
      }
    }
  });

  // 🔹 Always prevent back navigation tricks
  window.history.pushState(null, "", window.location.href);
  window.onpopstate = () => {
    window.history.pushState(null, "", window.location.href);
  };
});
