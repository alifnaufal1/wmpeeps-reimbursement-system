import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// Hanya autentikasi identitas dasar (email & profil) — tidak meminta scope sensitif Sheets/Drive
// sehingga seluruh karyawan dapat login tanpa verifikasi Workspace yang memblokir akun Gmail.
const provider = new GoogleAuthProvider();
provider.setCustomParameters({
  prompt: 'select_account',
});

export const initAuth = (
  onAuthSuccess?: (user: User) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      onAuthSuccess?.(user);
    } else {
      onAuthFailure?.();
    }
  });
};

export const googleSignIn = async (): Promise<User> => {
  const result = await signInWithPopup(auth, provider);
  return result.user;
};

export const getVerifiedIdToken = async (): Promise<string> => {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Sesi Google tidak ditemukan. Silakan masuk kembali.');
  }
  return currentUser.getIdToken();
};

export const logout = async (): Promise<void> => {
  await auth.signOut();
};
