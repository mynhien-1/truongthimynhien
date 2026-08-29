import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut as fbSignOut, onAuthStateChanged, User, Auth } from 'firebase/auth';
import { getFirestore, doc, setDoc, getDoc, collection, Firestore } from 'firebase/firestore';
import { UserProfile, ResourceLink, Category } from '../types';

// Read config from Vite environment variables
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.authDomain &&
  firebaseConfig.projectId
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

if (isFirebaseConfigured) {
  try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
    auth = getAuth(app);
    db = getFirestore(app);
  } catch (error) {
    console.warn('Firebase initialization error:', error);
  }
}

export { auth, db };

export async function loginWithGoogle(): Promise<UserProfile | null> {
  if (!auth) {
    throw new Error('Firebase chưa được cấu hình biến môi trường trên Vercel. Bạn đang dùng chế độ lưu trữ cục bộ (Local Mode).');
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  const user = result.user;
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName || 'Giáo viên Khối 2',
    photoURL: user.photoURL,
  };
}

export async function logoutUser(): Promise<void> {
  if (auth) {
    await fbSignOut(auth);
  }
}

export function subscribeToAuth(callback: (user: UserProfile | null) => void): () => void {
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      callback({
        uid: user.uid,
        email: user.email,
        displayName: user.displayName || 'Giáo viên Khối 2',
        photoURL: user.photoURL,
      });
    } else {
      callback(null);
    }
  });
}

// Sync user data to Firestore
export async function syncUserDataToFirestore(
  userId: string,
  data: { links: ResourceLink[]; categories: Category[] }
): Promise<boolean> {
  if (!db || !userId) return false;
  try {
    const userDocRef = doc(db, 'teacher_vaults', userId);
    await setDoc(userDocRef, {
      ...data,
      updatedAt: new Date().toISOString(),
    }, { merge: true });
    return true;
  } catch (err) {
    console.error('Error syncing to Firestore:', err);
    return false;
  }
}

// Fetch user data from Firestore
export async function fetchUserDataFromFirestore(
  userId: string
): Promise<{ links: ResourceLink[]; categories: Category[] } | null> {
  if (!db || !userId) return null;
  try {
    const userDocRef = doc(db, 'teacher_vaults', userId);
    const snap = await getDoc(userDocRef);
    if (snap.exists()) {
      return snap.data() as { links: ResourceLink[]; categories: Category[] };
    }
    return null;
  } catch (err) {
    console.error('Error loading from Firestore:', err);
    return null;
  }
}
