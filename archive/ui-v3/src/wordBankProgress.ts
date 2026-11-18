import { collection, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { fromLegacy, type SrsMap } from './scheduler';
import { loadTermCards, saveSrsBatch } from './srsStore';

export type WordBankCardStatus = 'known' | 'review';
export type WordBankCardStatuses = Record<string, WordBankCardStatus>;

const DAY = 86_400_000;

/**
 * One-time, per-user move of the old per-folder known/review flags into the shared term cards.
 * Term cards are global, so every folder's flags merge into one memory per word; 'review' beats
 * 'known' when folders disagree. The old `wordbank` docs are left untouched for rollback. The marker
 * is written only after the cards are saved, so any failure just retries on the next visit.
 */
export async function migrateWordBank(uid: string): Promise<void> {
  try {
    const marker = doc(db, 'users', uid, 'srs', 'migrations');
    if ((await getDoc(marker)).data()?.wordbank === true) return;

    const merged: WordBankCardStatuses = {};
    for (const folder of (await getDocs(collection(db, 'users', uid, 'wordbank'))).docs) {
      const raw = folder.data().statuses;
      if (!raw || typeof raw !== 'object') continue;
      for (const [key, value] of Object.entries(raw)) {
        if (value === 'review' || (value === 'known' && merged[key] !== 'review')) merged[key] = value;
      }
    }

    // A card the learner already reviewed under FSRS is newer truth than an old flag.
    const existing = await loadTermCards(uid, true); // strict: see loadCards
    const now = Date.now();
    const cards: SrsMap = {};
    for (const [key, status] of Object.entries(merged)) {
      const id = `t:${key}`;
      if (existing[id]) continue;
      cards[id] = status === 'known'
        ? fromLegacy({ ease: 2.5, interval: 6, due: now + 6 * DAY, reps: 1, lapses: 0 })
        : fromLegacy({ ease: 2.5, interval: 1, due: now, reps: 0, lapses: 1 });
    }
    await saveSrsBatch(uid, cards);
    await setDoc(marker, { wordbank: true }, { merge: true });
  } catch (error) {
    console.error('Failed to migrate word-bank progress', error);
  }
}
