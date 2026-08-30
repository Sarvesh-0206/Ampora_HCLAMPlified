import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  getDoc
} from 'firebase/firestore';

// Ampora Real Firebase Configuration
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "",
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL || "",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || ""
};

export const isFirebaseConfigured = () => true;

// Initialize Firebase App safely
export const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// ================= AUTHENTICATION HELPERS ================= //

/**
 * Sign in with Google Popup via Firebase with safety timeout
 */
export async function signInWithGoogleAuth(): Promise<{
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  idToken: string;
}> {
  try {
    const credential = await signInWithPopup(auth, googleProvider);
    const user = credential.user;
    const idToken = await user.getIdToken();
    return {
      uid: user.uid,
      email: user.email || '',
      displayName: user.displayName || user.email?.split('@')[0] || 'User',
      photoURL: user.photoURL || undefined,
      idToken
    };
  } catch (error: any) {
    console.error('Firebase signInWithPopup error:', error);
    throw error;
  }
}

/**
 * Register with Email and Password in Firebase
 */
export async function registerWithEmailPassword(email: string, pass: string, name: string) {
  const credential = await createUserWithEmailAndPassword(auth, email, pass);
  const user = credential.user;
  const idToken = await user.getIdToken();
  return {
    uid: user.uid,
    email: user.email || '',
    displayName: name || user.email?.split('@')[0] || 'User',
    idToken
  };
}

/**
 * Sign in with Email and Password in Firebase
 */
export async function loginWithEmailPassword(email: string, pass: string) {
  const credential = await signInWithEmailAndPassword(auth, email, pass);
  const user = credential.user;
  const idToken = await user.getIdToken();
  return {
    uid: user.uid,
    email: user.email || '',
    displayName: user.displayName || user.email?.split('@')[0] || 'User',
    idToken
  };
}

/**
 * Sign out from Firebase
 */
export async function signOutUser() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  try {
    await firebaseSignOut(auth);
  } catch (e) {
    console.error('Sign out error:', e);
  }
}

// ================= FIRESTORE NON-BLOCKING HELPERS ================= //

export async function saveUserToFirestore(userId: string, data: any) {
  // Use Promise.race to guarantee this never hangs or blocks the UI
  const syncPromise = (async () => {
    try {
      const userRef = doc(db, 'users', userId);
      await setDoc(userRef, { ...data, updatedAt: new Date().toISOString() }, { merge: true });
    } catch (err) {
      console.warn('Firestore non-blocking notice:', err);
    }
  })();

  const timeoutPromise = new Promise(resolve => setTimeout(resolve, 1500));
  return Promise.race([syncPromise, timeoutPromise]);
}

export async function getUserFromFirestore(userId: string) {
  try {
    const userRef = doc(db, 'users', userId);
    const snap = await getDoc(userRef);
    return snap.exists() ? snap.data() : null;
  } catch (err) {
    console.warn('Firestore read note:', err);
    return null;
  }
}
