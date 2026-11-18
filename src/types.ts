export interface QuizExample {
  prompt: string;
  answer: string;
}

export interface QuizMnemonic {
  sentence: string;
  columnCues: string[];
  rows: Array<{ label: string; cues: string[] }>;
}

/** A worksheet diagram (e.g. a labeled anatomy figure) shown above a section's questions. */
export interface QuizFigure {
  src: string;
  alt: string;
  caption?: string;
  /** Keep an original photographed page readable without shrinking it to diagram height. */
  fullPage?: boolean;
}

/** Which classical language a question's word element/vocabulary comes from. */
export type WordOrigin = 'greek' | 'latin';

export interface QuizQuestion {
  number: number;
  prompt: string;
  answers: string[];
  explanation: string;
  /** Curated answer choices for source-backed questions where typed variants add friction. */
  choices?: string[];
  /** Checkbox question: every answer must be selected, with no extra choices. */
  multipleAnswers?: boolean;
  /** Picture shown under the prompt for questions that ask about an image. */
  image?: QuizFigure;
  /** Lets a chapter be filtered to just its Greek or just its Latin questions. */
  origin?: WordOrigin;
  /** Accepted value for each cell when a section uses the table renderer. */
  tableAnswers?: string[];
}

/**
 * A source document a section's questions came from. The medical-terminology
 * chapters point into the scanned book via `book/store`; courses whose sources
 * are ordinary files point at them directly instead.
 */
export interface SourceDoc {
  /** Path under `private-assets/` (served from owner-only Storage), e.g. `course-files/test-3-practice/worksheet.pdf`. */
  file: string;
  /** Reader-facing name of the document. */
  title: string;
  /** Optional hint about which part of the document is relevant. */
  note?: string;
}

export interface QuizSection {
  id: string;
  title: string;
  instructions?: string;
  example?: QuizExample;
  mnemonic?: QuizMnemonic;
  figure?: QuizFigure;
  /**
   * Optional renderer: a worksheet-style interactive table, or `drag-drop`, where every
   * question is a drop slot filled from a shared bank of the section's answers.
   */
  mode?: 'declension-table' | 'pluralization-table' | 'drag-drop';
  /** Every source document behind this section, most relevant first. */
  sources?: SourceDoc[];
  questions: QuizQuestion[];
}

export interface ChapterQuiz {
  chapter: number;
  sourceFile: string;
  title: string;
  /**
   * Heading shown instead of `Chapter <number>`. Courses filed alongside the
   * medical-terminology book number their parts differently (for example,
   * "Unit 1"), so the number stays an internal sort/progress key and the label
   * is what the user reads.
   */
  label?: string;
  sections: QuizSection[];
}

export interface AiExplanation {
  text: string;
  source: 'ai' | 'fallback';
  provider: string;
  model?: string;
  updatedAt: number;
  /** The submitted word-analysis answer this explanation addresses. */
  answerValue?: string;
  answerCorrect?: boolean;
}

export interface AnswerRecord {
  value: string;
  correct: boolean;
  updatedAt: number;
  explanation?: AiExplanation;
  /** Ungraded word-analysis slots. Their presence marks this record as a draft. */
  wordAnalysisPartial?: string[];
  /** The shared word bank was graded before this draft, so its slots show right or wrong. */
  wordAnalysisGraded?: boolean;
}

export interface QuizAttempt {
  id: string;
  number: number;
  createdAt: number;
  updatedAt: number;
  answers: Record<string, AnswerRecord>;
}

export interface ChapterProgressData {
  chapter: number;
  currentAttemptId: string;
  attempts: QuizAttempt[];
}

export interface ChatAttachment {
  name: string;
  kind: 'image' | 'text';
  /** Image: downscaled data URL, kept in memory only. Text file: its contents. */
  data?: string;
}

export interface ChatMessageRecord {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  attachments?: ChatAttachment[];
}

export interface ChapterProgressSummary {
  answeredCount: number;
  correctCount: number;
}

/** Study tools a folder can carry alongside its chapters. */
export type FolderTool = 'grammar' | 'wordbank' | 'transliteration' | 'declensions' | 'counting' | 'soap';

export interface Folder {
  id: string;
  name: string;
  /** Chapter numbers filed here, in the order they should appear. */
  chapters: number[];
  /** Extra study tools pinned to this folder. */
  tools?: FolderTool[];
  /** Position used by the "Manual order" sort. */
  order: number;
  hidden: boolean;
  collapsed: boolean;
  createdAt: number;
  updatedAt: number;
}

export type FolderSort = 'manual' | 'name-asc' | 'name-desc' | 'created-desc' | 'created-asc';
