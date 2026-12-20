// Firebase setup (modular SDK via CDN – no build step needed, works on GitHub Pages)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getDatabase, ref, get, update } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import {
  getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged, sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// NOTE: Firebase web config values are NOT secrets – they identify your project.
// Real protection comes from database.rules.json (publish those rules!).
export const firebaseConfig = {
  apiKey: "AIzaSyD4daElYrYwt70dw-nO1pCb6kjYKWujgxw",
  authDomain: "result-card-b4a2d.firebaseapp.com",
  databaseURL: "https://result-card-b4a2d-default-rtdb.firebaseio.com",
  projectId: "result-card-b4a2d",
  storageBucket: "result-card-b4a2d.firebasestorage.app",
  messagingSenderId: "798826670113",
  appId: "1:798826670113:web:c6213bc59b9bb7ccbb9b60",
  measurementId: "G-LFQRT34B76"
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);
export const auth = getAuth(app);
export { ref, get, update, signInWithEmailAndPassword, signOut, onAuthStateChanged, sendPasswordResetEmail };
