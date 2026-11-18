import { deleteField, doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { participationBonus } from './participation';
import type { Grades } from './forecast';

/** Grades entered on the stats page. Participation is bonus points out of 10, separate from test percentages. */
const gradesRef = (uid: string) => doc(db, 'users', uid, 'testGrades', 'main');

export async function loadGradeRecord(uid: string): Promise<{ grades: Grades; participationPoints: number | null; participationRatio: string }> {
  const data = (await getDoc(gradesRef(uid))).data();
  const raw: unknown = data?.grades;
  const out: Grades = {};
  if (raw && typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw)) if (typeof v === 'number' && Number.isFinite(v)) out[Number(k)] = v;
  }
  const points: unknown = data?.participationPoints;
  const savedRatio = typeof data?.participationRatio === 'string' ? data.participationRatio : '';
  const bonus = participationBonus(savedRatio);
  const legacy = typeof points === 'number' && Number.isFinite(points) && points >= 0 && points <= 10 ? points : null;
  return {
    grades: out,
    participationRatio: bonus != null ? savedRatio : legacy != null ? `${legacy}/10` : '',
    participationPoints: bonus ?? legacy,
  };
}

export async function loadGrades(uid: string): Promise<Grades> {
  return (await loadGradeRecord(uid)).grades;
}

/** Writes one test's field only, so it can never clobber a grade saved elsewhere. Null clears it. */
export function saveGrade(uid: string, test: number, grade: number | null): Promise<void> {
  return setDoc(gradesRef(uid), { grades: { [test]: grade ?? deleteField() } }, { merge: true });
}

/** Merge only participation so saving it never overwrites test grades. Null clears it. */
export function saveParticipationPoints(uid: string, points: number | null, ratio: string): Promise<void> {
  return setDoc(gradesRef(uid), { participationPoints: points ?? deleteField(), participationRatio: ratio || deleteField() }, { merge: true });
}
