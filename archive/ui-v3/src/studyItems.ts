import type { ChapterQuiz } from './types';
import { itemCardId } from './scheduler';

export function parseItemId(id: string): { chapter: number; sectionId: string; number: number } {
  const [chapter, sectionId, number] = id.split('__');
  return { chapter: Number(chapter), sectionId: sectionId!, number: Number(number) };
}

export function buildItems(chapters: ChapterQuiz[]): { id: string; chapter: number; stem: string }[] {
  const items: { id: string; chapter: number; stem: string }[] = [];
  for (const chapter of chapters ?? []) {
    for (const section of chapter?.sections ?? []) {
      if (section.mode || section.figure) continue;
      for (const question of section?.questions ?? []) {
        const prompt = question.prompt ?? '';
        if (question.tableAnswers?.length || !question.answers?.length || prompt.replace(/_{3,}/g, '').replace(/[=:]\s*$/, '').trim().length < 3) continue;
        items.push({
          id: itemCardId(chapter.chapter, section.id, question.number),
          chapter: chapter.chapter,
          stem: prompt.replace(/_{3,}/g, '___').replace(/\s{2,}/g, ' ').trim(),
        });
      }
    }
  }
  return items;
}
