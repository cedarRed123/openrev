/**
 * Reference tables for the Latin and Greek grammar that medical terminology
 * relies on: case, gender, the declensions, and the plural rules that fall out
 * of them. Standard material, arranged to match how the Final Review quizzes
 * test it.
 */

import { SPINE_SECTION } from './spine';

export interface GrammarTable {
  id: string;
  title: string;
  blurb?: string;
  columns: string[];
  /** Each row is a list of cells matching `columns`. */
  rows: string[][];
  /**
   * Index of the column to hide in self-test mode — the "answer" column.
   * Omit for tables that are reference-only.
   */
  testColumn?: number;
  footnote?: string;
}

export interface GrammarSection {
  id: string;
  title: string;
  summary: string;
  tables: GrammarTable[];
  figures?: { src: string; alt: string; caption: string }[];
  sacrumDiagram?: boolean;
}

export const GRAMMAR: GrammarSection[] = [
  {
    id: 'cases',
    title: 'Cases',
    summary:
      'Latin and Greek are inflected: a noun changes its ending to show its job in the phrase. Medical terms are built almost entirely from two of the cases — the nominative (the dictionary form) and the genitive (which reveals the true stem).',
    tables: [
      {
        id: 'case-jobs',
        title: 'What each case does',
        columns: ['Case', 'Job in the sentence', 'Rough English', 'Medical example'],
        testColumn: 1,
        rows: [
          ['Nominative', 'Subject — the naming form', '“the muscle”', 'musculus'],
          ['Genitive', 'Possession, and the source of the stem', '“of the muscle”', 'musculi'],
        ],
      },
      {
        id: 'stem-rule',
        title: 'Finding the stem from the genitive',
        blurb:
          'This is the single most useful habit: the nominative often hides the stem, and the genitive exposes it. Drop the genitive ending and what remains is what combining forms are built on.',
        columns: ['Nominative', 'Genitive', 'Stem', 'Built term'],
        testColumn: 2,
        rows: [
          ['corpus', 'corporis', 'corpor-', 'corporeal'],
          ['cor', 'cordis', 'cord-', 'cardiac / cordis'],
          ['hepar (Gr.)', 'hepatos', 'hepat-', 'hepatitis'],
          ['pes', 'pedis', 'ped-', 'pedal'],
          ['dens', 'dentis', 'dent-', 'dental'],
          ['os (mouth)', 'oris', 'or-', 'oral'],
          ['os (bone)', 'ossis', 'oss-', 'osseous'],
          ['soma (Gr.)', 'somatos', 'somat-', 'somatic'],
        ],
        footnote:
          'Note the two different words spelled os: “mouth” (oris, or-) and “bone” (ossis, oss-). Only the genitive tells them apart.',
      },
    ],
  },
  {
    id: 'spot-case',
    title: 'Spot the case',
    summary:
      'Three quick checks tell a genitive from a nominative: read the ending, count the syllables, and try the English “of the”. In anatomical names the first noun is usually nominative and a later noun in the genitive says what it belongs to.',
    tables: [
      {
        id: 'spot-endings',
        title: 'Ending → which case, which declension',
        blurb:
          'Genitive singular endings are the fingerprint of each declension. If a noun ends in one of these, suspect genitive.',
        columns: ['Ending', 'Usually', 'Declension', 'Example'],
        testColumn: 1,
        rows: [
          ['-ae', 'Genitive sing. (or nom. plural)', '1st', 'vertebrae = of the vertebra'],
          ['-i', 'Genitive sing. (or nom. plural)', '2nd', 'nuclei = of the nucleus'],
          ['-is', 'Genitive sing.', '3rd', 'corporis = of the body'],
          ['-us', 'Nominative (2nd) — genitive if 4th', '2nd / 4th', 'musculus (nom.); sinus (4th, either)'],
          ['-ei', 'Genitive sing.', '5th', 'faciei = of the face'],
          ['-os', 'Genitive sing. (Greek 3rd)', 'Greek 3rd', 'hepatos = of the liver'],
          ['-orum / -arum / -um', 'Genitive plural', '2nd / 1st / 3rd', 'vertebrarum = of the vertebrae'],
          ['-a / -um / -ma', 'Nominative singular', '1st / 2nd n. / Greek', 'vertebra, ovum, stoma'],
        ],
        footnote:
          '-ae and -i are the trap: the same spelling is genitive singular and nominative plural. Use context — is it one thing owned by another, or several things?',
      },
      {
        id: 'spot-tests',
        title: 'Three quick tests',
        columns: ['Test', 'What to do', 'Genitive if…', 'Example'],
        testColumn: 2,
        rows: [
          ['“Of the” test', 'Translate the word with “of the” in front', 'it reads naturally', 'ligamentum teres hepatis → “ligament … of the liver”'],
          ['Stem test', 'Drop the ending and compare with the dictionary form', 'the stem is longer / different (3rd decl.)', 'corpus → corporis (corpor-)'],
          ['Position test', 'Look at the second noun in a name', 'it follows another noun and is not agreeing with it', 'musculus rectus abdominis — abdominis = of the abdomen'],
          ['Dictionary test', 'Lexicons list nominative, then genitive', 'it matches the second form listed', 'cor, cordis — cordis is genitive'],
        ],
        footnote:
          'An adjective copies its noun’s case (musculus rectus: both nominative). A genitive noun does not — it keeps its own ending and means “of”.',
      },
      {
        id: 'spot-pairs',
        title: 'Spot it in a real term',
        columns: ['Term', 'Nominative part', 'Genitive part', 'Reads as'],
        testColumn: 2,
        rows: [
          ['musculus rectus abdominis', 'musculus rectus', 'abdominis', 'straight muscle of the abdomen'],
          ['ligamentum teres hepatis', 'ligamentum teres', 'hepatis', 'round ligament of the liver'],
          ['arcus costarum', 'arcus', 'costarum', 'arch of the ribs'],
          ['apex cordis', 'apex', 'cordis', 'tip of the heart'],
          ['processus spinosus vertebrae', 'processus spinosus', 'vertebrae', 'spinous process of the vertebra'],
          ['foramen magnum', 'foramen magnum', '—', 'no genitive: noun + agreeing adjective'],
        ],
      },
    ],
  },
  {
    id: 'gender',
    title: 'Gender',
    summary:
      'Every Latin and Greek noun carries a grammatical gender — masculine, feminine or neuter. It has little to do with meaning, but it decides which plural ending a noun takes and which form an adjective must match.',
    tables: [
      {
        id: 'gender-cues',
        title: 'Gender by ending (Latin)',
        columns: ['Typical ending', 'Usual gender', 'Example', 'Plural'],
        testColumn: 1,
        rows: [
          ['-a', 'Feminine', 'vertebra', 'vertebrae'],
          ['-us', 'Masculine', 'nucleus', 'nuclei'],
          ['-um', 'Neuter', 'ovum', 'ova'],
          ['-er / -or', 'Masculine', 'tumor', 'tumores'],
          ['-is', 'Masculine or feminine', 'testis', 'testes'],
          ['-en', 'Neuter', 'foramen', 'foramina'],
          ['-ex / -ix', 'Masculine / feminine', 'appendix', 'appendices'],
        ],
        footnote:
          'These are strong tendencies, not laws. A handful of common exceptions matter clinically — notably neuter nouns in -us such as corpus (corpora) and viscus (viscera).',
      },
      {
        id: 'agreement',
        title: 'Adjectives agree with their noun',
        blurb:
          'In anatomical Latin the adjective follows the noun and matches it in gender, number and case. This is why the same adjective appears with three different endings.',
        columns: ['Noun gender', 'Noun', 'Adjective', 'Full term'],
        testColumn: 2,
        rows: [
          ['Masculine', 'musculus', 'rectus', 'musculus rectus'],
          ['Feminine', 'vena', 'cava', 'vena cava'],
          ['Neuter', 'foramen', 'magnum', 'foramen magnum'],
          ['Masculine plural', 'musculi', 'recti', 'musculi recti'],
          ['Feminine plural', 'venae', 'cavae', 'venae cavae'],
        ],
      },
    ],
  },
  {
    id: 'latin-declensions',
    title: 'Latin declensions',
    summary:
      'Latin nouns fall into five declension patterns. You identify a declension from the genitive singular ending, and the declension then tells you the plural.',
    tables: [
      {
        id: 'declension-id',
        title: 'Identifying the declension',
        columns: ['Declension', 'Genitive singular', 'Nom. sing. → Nom. plural', 'Example'],
        testColumn: 2,
        rows: [
          ['1st', '-ae', '-a → -ae', 'vertebra → vertebrae'],
          ['2nd (m.)', '-i', '-us → -i', 'nucleus → nuclei'],
          ['2nd (n.)', '-i', '-um → -a', 'ovum → ova'],
          ['3rd', '-is', 'varies → -es (n. -a / -ia)', 'pes → pedes; foramen → foramina'],
          ['4th', '-us', '-us → -us', 'sinus → sinus'],
          ['5th', '-ei', '-es → -es', 'facies → facies'],
        ],
        footnote:
          'The 4th declension is the trap: sinus, plexus and meatus keep the same spelling in the plural (the vowel is simply long). They are not 2nd-declension -us nouns and never take -i.',
      },
      {
        id: 'first-second',
        title: '1st and 2nd declension endings',
        columns: ['Case', '1st (fem.)', '2nd (masc.)', '2nd (neut.)'],
        rows: [
          ['Nom. sing.', 'vertebra', 'nucleus', 'ovum'],
          ['Gen. sing.', 'vertebrae', 'nuclei', 'ovi'],
          ['Nom. plural', 'vertebrae', 'nuclei', 'ova'],
          ['Gen. plural', 'vertebrarum', 'nucleorum', 'ovorum'],
        ],
      },
      {
        id: 'third',
        title: '3rd declension — the irregular one',
        blurb:
          'The largest and least predictable group. The nominative gives you little; the genitive gives you everything.',
        columns: ['Nominative', 'Genitive', 'Nom. plural', 'Gender'],
        testColumn: 2,
        rows: [
          ['pes', 'pedis', 'pedes', 'Masculine'],
          ['cortex', 'corticis', 'cortices', 'Masculine'],
          ['apex', 'apicis', 'apices', 'Masculine'],
          ['foramen', 'foraminis', 'foramina', 'Neuter'],
          ['corpus', 'corporis', 'corpora', 'Neuter'],
          ['viscus', 'visceris', 'viscera', 'Neuter'],
          ['os (bone)', 'ossis', 'ossa', 'Neuter'],
          ['paries', 'parietis', 'parietes', 'Masculine'],
        ],
      },
    ],
  },
  {
    id: 'greek-declensions',
    title: 'Greek declensions',
    summary:
      'Greek nouns entering medicine mostly follow three patterns. Many arrive through Latin, which is why some carry Latinised endings.',
    tables: [
      {
        id: 'greek-patterns',
        title: 'The three Greek patterns',
        columns: ['Declension', 'Nom. sing. → plural', 'Example', 'Gender'],
        testColumn: 1,
        rows: [
          ['1st', '-a / -e → -ai (Lat. -ae)', 'pleura → pleurae', 'Feminine'],
          ['2nd', '-os / -on → -oi / -a', 'ganglion → ganglia', 'Masc. / neuter'],
          ['3rd', 'varies → -es / -ta', 'stoma → stomata', 'All three'],
        ],
      },
      {
        id: 'greek-stems',
        title: 'Greek nouns whose stem shifts',
        blurb:
          'The -ma / -matos group is the one worth memorising: it produces the -mata plurals and the -mat- combining forms.',
        columns: ['Nominative', 'Genitive', 'Stem', 'Plural'],
        testColumn: 3,
        rows: [
          ['stoma', 'stomatos', 'stomat-', 'stomata'],
          ['soma', 'somatos', 'somat-', 'somata'],
          ['carcinoma', '—', 'carcinomat-', 'carcinomata'],
          ['hepar', 'hepatos', 'hepat-', '—'],
          ['nephros', '—', 'nephr-', 'nephroi'],
          ['ganglion', '—', 'gangli-', 'ganglia'],
        ],
      },
    ],
  },
  {
    id: 'plurals',
    title: 'Pluralization rules',
    summary:
      'The practical payoff. Change the ending according to the pattern the word came from — English -s and -es are only correct for words that have been fully naturalised.',
    tables: [
      {
        id: 'plural-rules',
        title: 'Singular → plural, by ending',
        columns: ['Singular ending', 'Plural ending', 'Example', 'Origin'],
        testColumn: 1,
        rows: [
          ['-a', '-ae', 'vertebra → vertebrae', 'Latin 1st'],
          ['-us', '-i', 'nucleus → nuclei', 'Latin 2nd'],
          ['-um', '-a', 'ovum → ova', 'Latin 2nd n.'],
          ['-is', '-es', 'diagnosis → diagnoses', 'Latin/Greek 3rd'],
          ['-ex / -ix', '-ices', 'apex → apices', 'Latin 3rd'],
          ['-en', '-ina', 'foramen → foramina', 'Latin 3rd n.'],
          ['-ma', '-mata', 'stoma → stomata', 'Greek 3rd'],
          ['-on', '-a', 'ganglion → ganglia', 'Greek 2nd'],
          ['-nx', '-nges', 'phalanx → phalanges', 'Greek 3rd'],
          ['-us (4th)', '-us', 'sinus → sinus', 'Latin 4th'],
          ['-ur', '-ora', 'femur → femora', 'Latin 3rd n.'],
          ['-yx', '-yces', 'calyx → calyces', 'Greek 3rd'],
        ],
      },
      {
        id: 'plural-practice',
        title: 'Common clinical plurals',
        columns: ['Singular', 'Plural', 'Meaning'],
        testColumn: 1,
        rows: [
          ['bacterium', 'bacteria', 'single-celled organism'],
          ['bronchus', 'bronchi', 'airway branch'],
          ['bulla', 'bullae', 'large blister'],
          ['calculus', 'calculi', 'stone'],
          ['cortex', 'cortices', 'outer layer'],
          ['diverticulum', 'diverticula', 'pouch'],
          ['epididymis', 'epididymides', 'duct behind the testis'],
          ['ganglion', 'ganglia', 'nerve cluster'],
          ['index', 'indices', 'pointer, forefinger'],
          ['iris', 'irides', 'coloured eye ring'],
          ['larynx', 'larynges', 'voice box'],
          ['lumen', 'lumina', 'inner channel'],
          ['metastasis', 'metastases', 'spread of disease'],
          ['phalanx', 'phalanges', 'finger or toe bone'],
          ['septum', 'septa', 'dividing wall'],
          ['thorax', 'thoraces', 'chest'],
          ['vertebra', 'vertebrae', 'spinal bone'],
          ['viscus', 'viscera', 'internal organ'],
        ],
        footnote:
          'Some of these have accepted English plurals too — “indexes”, “thoraxes”. In anatomical writing the classical form is the safer choice.',
      },
    ],
  },
  SPINE_SECTION,
];
