// ======================= register.js =======================
// Import the functions you need from the SDKs you need
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-app.js";
import { 
  getAuth, 
  createUserWithEmailAndPassword, 
  updateProfile, 
  sendEmailVerification,
  signOut 
} from "https://www.gstatic.com/firebasejs/12.3.0/firebase-auth.js";

// Firebase config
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
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// =============== Form submit ===============
document.getElementById("submit").addEventListener("click", async (e) => {
  e.preventDefault();

  const form = document.querySelector(".container form");
  if (form && !form.checkValidity()) {
    form.reportValidity();
    return;
  }

  const fullname = document.getElementById("full-name").value.trim();
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const confirm = document.getElementById("confirm-password").value;

  if (password !== confirm) {
    alert("Passwords do not match");
    return;
  }

  try {
    // Step 1: Create the account
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    const user = cred.user;

    // Step 2: Update display name
    await updateProfile(user, { displayName: fullname });

    // Step 3: Send verification email
    await sendEmailVerification(user);
    alert(`A verification email has been sent to ${email}. Please verify before logging in.`);

    // Step 4: Sign out until they verify
    await signOut(auth);

    // Step 5: Redirect to login
    window.location.href = "index.html";
  } catch (err) {
    alert("Error: " + (err.message || err));
  }
});
