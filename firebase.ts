import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// TODO: Replace with your own Firebase project configuration.
// See: https://firebase.google.com/docs/web/setup#available-libraries
const firebaseConfig = {
  apiKey: "AIzaSyAqJEhAemvolHgPnb2az05IkJ7NkYut55M",
  authDomain: "quanlylichhoc-232b4.firebaseapp.com",
  projectId: "quanlylichhoc-232b4",
  storageBucket: "quanlylichhoc-232b4.firebasestorage.app",
  messagingSenderId: "481973274425",
  appId: "1:481973274425:web:f7637ed489bec871abcae8",
  measurementId: "G-B844GPD9B8"
};


// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();

export { auth, db, provider, signInWithPopup, signOut };