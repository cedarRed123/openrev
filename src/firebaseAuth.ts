import { GoogleAuthProvider, connectAuthEmulator, getAuth } from 'firebase/auth';
import { firebaseApp, isUsingFirebaseEmulators } from './firebaseApp';

export const auth = getAuth(firebaseApp);
export const googleProvider = new GoogleAuthProvider();

if (isUsingFirebaseEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
}
