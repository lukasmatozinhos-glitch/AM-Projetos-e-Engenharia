import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCDqKC4IvgUALai2UHEa6KjDWdafUmVOY4",
  authDomain: "gen-lang-client-0728012572.firebaseapp.com",
  projectId: "gen-lang-client-0728012572",
  storageBucket: "gen-lang-client-0728012572.firebasestorage.app",
  messagingSenderId: "869192470674",
  appId: "1:869192470674:web:c96e26853c534e8b71d64b"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Auth
export const auth = getAuth(app);

// Initialize Firestore with custom database ID directly
export const db = getFirestore(app, "ai-studio-f88476ff-8def-4e73-b50f-049fdf5be189");

