import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { firebaseApp, isUsingFirebaseEmulators } from './firebaseApp';

export const db = getFirestore(firebaseApp);

if (isUsingFirebaseEmulators) {
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}
