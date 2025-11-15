import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

// TODO: Replace the following with your app's Firebase project configuration
// See: https://firebase.google.com/docs/web/learn-more#config-object
const firebaseConfig = {
  apiKey: "AIzaSyClxJMidwRzfQAbTVlI2laLV7VrHKGbWRw",
  authDomain: "crash-gis.firebaseapp.com",
  projectId: "crash-gis",
  storageBucket: "crash-gis.firebasestorage.app",
  messagingSenderId: "641560181314",
  appId: "1:641560181314:web:407308c5d04267f5b64bdb",
  measurementId: "G-NSESWBT9KX"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase services
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

export { auth, db, storage };
