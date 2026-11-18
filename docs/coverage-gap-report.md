# Coverage-gap report — Wiley Reader chapters 1–15

Second pass over the course book after the Test 1–7 format audit (`docs/quiz-audit-report.md`, untouched). For each book chapter the real page structure was read in order (OCR in `book-index-full.json`, page images where OCR was empty or garbled), compared with (a) the chapter's existing quizzes, (b) its History lessons in `src/views/history.ts` and (c) its Terminology lessons in `src/data/terminology.json`, and only **verified gaps** were added. Page references are scan ids `chunk_page` (e.g. `33_14` = `book-pages/33_14.webp`).

## Additions by destination

| Book ch. | Title | New quiz | New quiz questions | History guides extended | History checks added | Terminology guides extended | Terminology checks added |
|---|---|---|---|---|---|---|---|
| 1 | Historical Origins of Greek and Latin in Medical Terminology | 1.75 | 20 (19 choice / 1 typed) | 2 | 0 | 0 | 0 |
| 2 | Greek and Latin Word Elements in Medical Terminology | 2.75 | 37 (29 choice / 8 typed) | 0 | 0 | 0 | 0 |
| 3 | Anatomical Terminology | 3.75 | 17 (9 choice / 8 typed) | 0 | 2 | 3 | 4 |
| 4 | Diagnostic and Therapeutic Terminology | 4.75 | 56 (54 choice / 2 typed) | 4 | 0 | 6 | 0 |
| 5 | Chemical and Pharmacological Terminology | 5.75 | 16 (16 choice / 0 typed) | 0 | 0 | 0 | 0 |
| 6 | Integumentary System | 6.75 | 35 (32 choice / 3 typed) | 5 | 3 | 3 | 5 |
| 7 | Musculoskeletal System | 7.75 | 78 (78 choice / 0 typed) | 4 | 0 | 9 | 0 |
| 8 | Cardiovascular System, Blood, and Lymph | 8.75 | 46 (36 choice / 10 typed) | 3 | 1 | 6 | 0 |
| 9 | Respiratory System | 9.75 | 49 (49 choice / 0 typed) | 3 | 0 | 5 | 0 |
| 10 | Nervous System and Psychology | 10.75 | 47 (43 choice / 4 typed) | 4 | 0 | 4 | 4 |
| 11 | Eye, Ear, and Special Senses | 11.75 | 47 (42 choice / 5 typed) | 2 | 0 | 6 | 0 |
| 12 | Endocrine System | 12.75 | 55 (55 choice / 0 typed) | 2 | 3 | 4 | 7 |
| 13 | Gastrointestinal System | 13.75 | 62 (62 choice / 0 typed) | 3 | 0 | 5 | 0 |
| 14 | Urinary System | 14.75 | 39 (25 choice / 14 typed) | 3 | 0 | 0 | 0 |
| 15 | Male and Female Reproductive Systems | 15.75 | 46 (43 choice / 3 typed) | 5 | 0 | 3 | 0 |
| **Total** | | 15 quizzes | **650** | **40** | **9** | **54** | **20** |

Counts are computed against commit `397b81a` (the merged audit). A "guide extended" is a lesson whose reading-guide paragraph gained sentences; existing sentences were kept except where noted under chapters 8 and 12.

## How the new content is wired in

- **Quizzes** are new data sets `src/data/chapter<N>.75.json` (label "Ch. N Coverage Extras"; `sourceFile` `frev_Chapter_N.pdf`, so book-chapter citations resolve like every other quiz). Each is scheduled in `src/data/schedule.ts` right after its chapter's Final Review (Tests 1–7), ranked in `src/playlist.ts`, filed for existing accounts through `studyChapters` in `src/folders.ts`, and mapped to its book chunks in `scripts/refresh-med-book-index.mjs`. Existing quiz ids, sections and saved answers are untouched. Adding quizzes to a test shifts the derived due dates of that test's quizzes by up to a day (the Test 2 self-check was updated accordingly).
- **History / Terminology** additions are appended sentences in lesson `guide` paragraphs, `checks` (reveal-answer items) and `questions` links to the new quizzes. No page lists, lesson titles or vocabulary lists were changed; the Word Bank / flashcards were not touched.
- **Interactions** reuse the shared renderer: multiple choice with shuffled options, true/false, and typed answers where spelling or word-building is the skill. No new interaction system was added.

## Corrections to existing content made during the pass

- History, ch. 8: the Herophilus water-clock statement (guide and a check) was presented as fact; the book says it rests on Marcellinus alone and is unverifiable, so both were reworded.
- History, ch. 12: the guide said Starling introduced the term hormone in 1905, which the chapter pages do not support; it now says Bayliss and Starling discovered the first hormone, secretin, in 1902 and Starling used the term for such messengers.
- History, ch. 7: older guides for pages 16_5–16_9 and 16_20–17_1 describe material that is not on those pages; the old text was kept and sentences describing what the pages actually say were appended.

---

## Book chapter 1 — Historical Origins of Greek and Latin in Medical Terminology
**Reviewed pages:** 1_1–1_20 (20 pages; image-only pages viewed: 1_18; other pages read via OCR, which was clean)
**Actual structure (in order):**
- Learning objectives and intro, "over 90% Greek/Latin" (1_1)
- Historical Origins of Greek: Hippocratic Corpus, Greek physicians in Rome, everyday-word origins (amnion, staphyle/STAPHYL), Figs 1.1-1.2 (1_1-1_5)
- Historical Origins of Latin: transliteration, Latin replacements and synonyms, everyday Latin words, Celsus/cancer, Gr./L. abbreviations, Middle Ages, Greco-Arabic, ML., Renaissance, NL., Boorde, virus, compounds, vernacular, Latin nomenclature codes (1_5-1_8)
- Asclepius and the Symbols of Medicine: myth, Machaon/Podalirius and Fig 1.3 (RCS arms and motto), Asclepeia/abaton/incubation, caduceus vs Rod, Froben, Fig 1.4, criticisms (1_8-1_13)
- Famous Ancient Greek Physicians: Linacre/Galen frontispiece Fig 1.6, Hippocrates, Galen, Fig 1.7 (1_14-1_19)
- Suggested readings (1_19-1_20)
**Already covered by the app:** chapter0.json `origins` (277 items) and `symbols` (28 items) test the dates, Gr./L./ML./NL. abbreviations, Arabic author names, Celsus/cancer, everyday Latin words, transliteration and Latinization endings, NPO/BID, Linnaeus, Vesalius/Harvey/Littré, the Linacre frontispiece, Galen's career, the Asclepius myth, Machaon/Podalirius specialties, abaton/incubation, caduceus history and its criticisms. The History lessons in `HISTORY_BOOK[1]` summarize transmission, Hippocrates/Galen, symbols and everyday words; Terminology ch.1 covers the uvula figure, title page and readings.
**Verified gaps:**
| item | source evidence | destination |
|---|---|---|
| Why Islamic/Christian physicians accepted pagan Greek medicine (teleology) | 1_15 | chapter1.75 `transmission` #1 |
| Greek medicine supplanted traditional Roman medicine | 1_5 | chapter1.75 `transmission` #2 |
| Latin replacements produced Greek/Latin synonym pairs | 1_6 | chapter1.75 `transmission` #3 |
| Crab metaphor (burrowing, gnawing, grasping; pernicious ulcers) | 1_6 | chapter1.75 `transmission` #4 |
| Medieval West knew only a few Greek texts in Latin | 1_6 | chapter1.75 `transmission` #5 |
| Humanist reforms led to Greek/Latin preference in new English words | 1_7 | chapter1.75 `transmission` #6 |
| virus as a modern sense with no classical equivalent | 1_7 | chapter1.75 `transmission` #7 |
| Vernacular rise caused a gulf between medical and everyday language | 1_8 | chapter1.75 `transmission` #8 |
| Nomenclature codes require grammatical Latin; Latinized person/place names | 1_8 | chapter1.75 `transmission` #9-10 |
| periodontosis word-building (peri- = around) | 1_8 | chapter1.75 `transmission` #11 |
| Asclepius cures often via medical means; snake-licking accounts | 1_11 | chapter1.75 `people-symbols` #1-2; History lesson 'Healing gods, sanctuaries, and medical emblems' guide |
| Caduceus originally a herald's wand; RCS motto translation | 1_11 | chapter1.75 `people-symbols` #3-4 |
| "of Cos" purpose; Asclepiad read as literal descent | 1_17 | chapter1.75 `people-symbols` #5-6; History lesson 'Greek medicine, Hippocrates, and the Corpus' guide |
| Littré obsolete before publication; Corpus subject range | 1_17, 1_2 | chapter1.75 `people-symbols` #7-8 |
| Galen anastomosis / vein of Galen as eponyms | 1_18 | chapter1.75 `people-symbols` #9 |
| Reading list, Fig 1.4 scene, Fig 1.7 audience names, Galen's Smyrna/Corinth/Alexandria travel | 1_13, 1_19-20, 1_17 | left out: trivia or bare lists |
**Not verified / unavailable:** Fig 1.3 caption text is inconsistent (Podalirius holds the staff in the body text, a surgeon's knife in the caption), so it was not quizzed. Nothing else unreadable.

## Book chapter 2 — Greek and Latin Word Elements in Medical Terminology
**Reviewed pages:** 2_1-2_19, 3_1-3_15, 4_1-4_11 (45 pages; OCR read for all; images viewed: 3_11, 3_12, 3_13, 3_14). History pages 2_2-2_11 and 2_18-3_1 were checked only against the existing History lessons (aphorism, etymology, natron/oxygen).
**Actual structure (in order):**
- Objectives and Aphorism 1.1 / Rod of Asclepius (2_1-2_5); etymology, roots, compounds, eponyms (2_6-2_11).
- Roots and loan words: SOM/CORPOR/HEPAT/DERM (2_12). Prefixes, suffixes, compound suffixes (2_12-2_14).
- Combining vowel and combining form, elision, assimilation, vowel gradation, review (2_14-2_17).
- Multiple meanings (PHREN), synonyms (METR/HYSTER/UTER), homographs (PED), literal vs technical meaning (3_2).
- Alternate spellings of Greek and Latin words, review (3_5-3_8); classical plurals table (3_8-3_9).
- Pronunciation: phonetic spelling, vowels, final vowel, diphthongs, consonants, clusters, syllables, stress, word elements (3_9-3_15).
- Prefix vocabulary and reviews (3_15-4_6); suffix vocabulary and reviews (4_6-4_11).
**Already covered by the app:** Terminology lessons (all four) plus quiz `2` (alternate spellings, pluralization, pronunciation, prefix/suffix analysis and synthesis) and quiz `0.1` (elements, combining vowels, elision/assimilation/ablaut joins, transliteration rules, rho/rrh, plurals, phonetic marks, ph/ch/x sounds, semantics/PHREN/melanoma/PED/OXY). `0.5` midterm ch2 section, `0.3` homographs, `1` key concepts (loan word, synonym, literal vs technical).
**Verified gaps:** table
| item | source evidence | destination |
|---|---|---|
| Prefix origin (adverbs/prepositions) and concepts conveyed | 2_12 | chapter2.75 prefix-suffix-rules 1-2 |
| Prefix force literal vs abstract (pericardium vs perinatal) | 4_1 | prefix-suffix-rules 3 |
| Not every compound begins with a prefix; hyphen notation | 2_12-2_13 | prefix-suffix-rules 4-5 |
| Suffixes gained modern meanings; -ate/-ad part of speech | 2_13 | prefix-suffix-rules 6-8 |
| Compound suffixes -LOGY, -SOME; Greek noun PTOSIS as suffix | 2_13-2_14 | prefix-suffix-rules 9-11 |
| Latin suffixes formed by dropping inflection (alis=AL, eus=EOUS) | 4_7-4_8 | prefix-suffix-rules 12 |
| Combining vowel with consonant-initial suffix only; euphony; semicolon convention; synonym preference; loan-word field-specific meaning | 2_14, 3_2, 2_12 | combining-vowels-meaning 1-5 |
| Plural -s/-es preferred for some terms; dropped/changed Greek endings; ae to e; scientific Latin keeps spelling | 3_8, 3_5, 3_6-3_7 | spelling-and-plural-extras 1-4 |
| Classical pronunciation; y as long e; voiced final vowel exceptions (-cele, -ode); Latin ie and oi; ti=sh, g=j | 3_9, 3_11, 3_12 | pronunciation-details 1-7 |
| Initial silent clusters (pn, ps, gn), medial pronunciation; syllable count/division, x, single-consonant pairs; two-syllable stress; stress exceptions | 3_13, 3_14 | pronunciation-details 8-16 |
Left out: Taber soma definitions beyond the loan-word principle; three-syllable stress rules (book wording ambiguous on whether "last syllable" or penult is long); bare prefix/suffix vocabulary lists (already drilled in quiz `2`); history content (already in History lessons).
**Not verified / unavailable:** 2_1 OCR text truncated (intro, figure); phonetic respellings on 3_10 partly garbled, so no question depends on them.

## Book chapter 3 — Anatomical Terminology
**Reviewed pages:** 4_12-4_18, 5_1-5_14, 6_1-6_11, 7_1-7_13 (about 55 pages read via OCR; image-only pages viewed: 0, since 4_17 is a plate and Figs. 3.1-3.4 were not needed as images).
**Actual structure (in order):**
- Objectives and "Lessons from History: Alexandrian Origins of Human Dissection and the Rise of Anatomical Latin" (4_12-4_18, 5_1 readings): Herophilus and Erasistratus, taboos, Ptolemaic Alexandria, Empiricists, Galen, medieval annual anatomies, Vesalius, Nomina anatomica 1895.
- Latin Anatomical Nouns: inflection, cases, number, plural patterns, gender, declension table, dictionary use, roots (5_1-5_10).
- Latin nouns for general body parts, Fig. 3.3 and word-element tables (5_11-5_14, 6_1-6_2, 6_5).
- Greek anatomical nouns and Latinization rules (6_3-6_4), Greek elements (6_5-7_1), homograph boxes (6_1, 7_1).
- Latin anatomical adjectives: agreement, 1st/2nd and 3rd declension, comparatives, formation (7_2-7_6).
- Planes, positions and directions: anatomical position, planes, Fig. 3.4, element tables (7_7-7_12) and review (7_13).
**Already covered by the app:** History lessons 'The Alexandrian school and human dissection', 'From Alexandrian observations to anatomical names', 'Vesalius, comparative anatomy, and changing evidence', 'Standardizing anatomical nomenclature' plus quizzes 5.8 'alexandrian-dissection' and ch. 0 'origins' (Herophilus discoveries, torcular, duodenum/jejunum, Museum, Empiricists, Aristotle, Padua/Bologna, Nomina anatomica 50,000 to 5,528). Terminology lessons and quiz 3 (body parts, loan words, binomial terms, word analysis/synthesis), 0.1/0.3/0.5/0.6/0.7 (declensions, genitive keys, plurals, homographs, Latinization of -os/-on, -ma/-mata, adjective agreement basics).
**Verified gaps:**
| item | source evidence | destination |
|---|---|---|
| Human anatomical position | 7_8: standing, feet flat and together, arms at sides, palms forward | quiz chapter3.75 'position-and-planes' #1 |
| Coronal/sagittal/transverse plane definitions | 7_8 | chapter3.75 'position-and-planes' #2-4; Terminology 'Latin anatomical adjectives and body planes' guide + check |
| Quadruped anatomical position (dog anterior = face, ventral = belly) | 7_8 | chapter3.75 'position-and-planes' #5; same lesson guide |
| sagitta = arrow, corona = crown behind sagittal/coronal | 7_9, 7_12 | chapter3.75 'position-and-planes' #6-7 |
| Adjective may be separated from its noun (profundus modifies musculus) | 7_3 | chapter3.75 'adjective-agreement-formation' #1-2; lesson guide + check |
| Adjective formation with -alis/-aris, compounds | 7_5, 7_6 | chapter3.75 'adjective-agreement-formation' #3-5 |
| Third-declension adjective neuter (mediale), comparative neuter (inferius) | 7_4, 7_5 | chapter3.75 'adjective-agreement-formation' #6-7 |
| 4th/5th declension loan words pluralized with -es / rarely | 5_4 | chapter3.75 'dictionary-and-loan-word-notes' #1; Terminology 'Latin declensions and word elements for body parts' guide + check |
| Dictionary English equivalent may differ from medical use | 5_7 | chapter3.75 'dictionary-and-loan-word-notes' #2; same lesson guide |
| Retained Greek -on / -ma endings (ganglion, ganglii; bregma, bregmata) | 6_4 | chapter3.75 'dictionary-and-loan-word-notes' #3; Terminology 'Greek word elements and Latin anatomical adjectives' guide + check |
| Empiricists' argument (death alters the parts; anatomy does not yield cures) | 4_16 | History 'The Alexandrian school and human dissection' check |
| Medieval one male/one female cadaver per year, false belief Galen dissected humans | 4_16 | History 'The Alexandrian school and human dissection' check |
| Greek 3 declension tables, word-element tables, homograph boxes, review-answer lists | 6_3, 7_10-7_12 etc. | left out - bare vocabulary lists or already covered by Word Bank/quiz 3/0.3 homographs |
| Nominative/genitive only in taxonomy; -ae/-i ambiguity rule | 5_2, 5_6 | left out - already covered by 0.5/0.6 phrase and genitive questions |
**Not verified / unavailable:** OCR of 5_3, 6_1-6_2 and 7_7 is garbled (tables and labels); facts used were taken only from legible text. Figures 3.1-3.4 images were not inspected. Historical lesson page lists (6_1-6_5, 7_8-7_12) actually hold terminology pages, so plane content was placed in the Terminology lesson. Taber's not consulted.

## Book chapter 4 — Diagnostic and Therapeutic Terminology
**Reviewed pages:** 7_14–7_15, 8_1–8_24, 9_1–9_20, 10_1–10_15 (about 62 pages; image-only pages viewed: 8_16 and 8_18 (Hygeia statue and Hippocrates/miasma woodcut figures), 9_17 and 9_19 (review tables, to confirm garbled OCR)).
**Actual structure (in order):**
- Learning objectives and "Lessons from History: Celsus' Description of Greek Medicine": De medicina, its eight books, Latin, medicine as art, Greek medicine's features, iatros/medicus (7_14–8_5; figs 4.1, 4.2).
- Doctor/physician origins, Chaucer's Doctour of Phisyk (matula), regimen/drugs/surgery, barber surgeons, MB ChB, the Empiricist/Rationalist/Methodist sects, jeton and barber pole (8_6–8_11; figs 4.3–4.5).
- Word elements IATR, THERAP, PHARMAC, PHYSI, TECHN, ERG with review (8_12–8_14).
- "Celsus on the Preservation of Health": homo sanus, regimen by body/sex/age/season, pestilentia, epidemia, contagium, miasma (8_14–8_19; figs 4.6, 4.7).
- Word elements HYGIEN, SAN, ANTHROP, HOM, IDI, DEM, ETHN, GEN, ANDR, GYN, PED, GER and review (8_19–8_23).
- "Celsus and the Diagnosis of Disease": prognosis vs diagnosis, signs of death, acute/chronic and four classes, whole body vs part (8_23–8_24, 9_1).
- Disease-process vocabulary NOS to ECTASIS and review tables (9_7–9_20), plus Celsus on wasting, insania, inflammation, fever, carcinoma (9_1–9_6; figs 4.8, 4.9).
- "Celsus and Ancient Greek Surgery", surgical suffixes, TOM/STOM/PEX/RHAPH/CLAST/SCOP/SECT/TRYPAN and review (9_20, 10_1, 10_6–10_10); trepanation and instruments (10_2–10_5; figs 4.10–4.12).
- "Hippocratic Epidemics and Progress Notes": Philiscus, comparison, SOAP table, abbreviations, sample note with T/F (10_10–10_15).

**Already covered by the app:**
- Word elements (roots, suffixes, loan words, plurals, word analysis, word synthesis): Terminology lessons 'Word elements for ...' and Chapter 4 quiz sections loan-words, pluralization, latin-term-translation, word-analysis, word-synthesis, prefix-suffix-glossary, module-2-word-elements; cram quiz 5.9 cram-ch4.
- Sample progress note: Chapter 4 in-context-progress-note; ETOH and other prescription abbreviations: 0.2.
- Celsus: 5.8 celsus (author, homo sanus, four factors, prognosis/diagnosis Greek meanings, Asclepiades, acute/chronic, surgery, Alexandria, anesthesia); 9.8 celsus-ancient-physicians (no degrees, Phanostrate, doctor/physician universities, Chaucer, cheirourgia, Methodists path, Hygeia, epidemic/demos, ideal surgeon) and celsus-disease-and-inflammation (atrophia, cachexia, insania, melancholia, phrenesis, four signs, Virchow, phlegmone, fever cycles, Febris, malaria, karkinos, cacoethes); 11.8 ancient-surgery-and-trepanation (bone dust, meningophylax, trepan, Pompeii, burr holes) and hippocratic-epidemics (case studies, Philiscus, constitutions, deaths, unnamed diseases); 5.8 hippocratic-epidemics.
- History lessons (history.ts) 'Celsus and the survival of De medicina', 'Physicians, methods, health, and diagnosis', 'Celsus on signs, prognosis, fever, and inflammation', 'Hippocratic case histories and surgery before anesthesia' covered these at a general level only.

**Verified gaps:**
| item | source evidence | destination |
|---|---|---|
| Book-by-book plan of De medicina; only De medicina survives; medicine compared with agriculture; sanitas = hygieia | 7_14, 7_15 | quiz chapter4.75 celsus-and-greek-medicine 1–4; History lesson 'Celsus and the survival of De medicina' guide |
| Natural explanations; disagreement on cause (residues, humors, pneuma) | 8_4 | chapter4.75 celsus-and-greek-medicine 5–6; History 'Physicians, methods, health, and diagnosis' guide |
| "Doctor" = teacher/scholar; matula and uroscopy; opposites cure opposites; barbers and bone setters; MB ChB; Rationalists vs dissection; Methodist flux/constriction; 18th-century separation; barber pole | 8_6–8_11 | chapter4.75 celsus-and-greek-medicine 7–15; Terminology 'Origins of doctor, physician, and surgery terms' guide |
| Diluted vs undiluted wine by age; regimen in pestilentia; epidemia not contagion; contagium = "to touch" | 8_15, 8_17 | chapter4.75 celsus-health-and-disease 1–4; Terminology 'Word elements for medicine, therapy, and health' guide |
| Modern diagnosis vs prognosis; dying patients not treated; bloody sputum = lung defect | 8_24 | chapter4.75 celsus-health-and-disease 5–7; Terminology 'Word elements for people, gender, and age' guide |
| Third and fourth disease classes; systemic vs local; phthisis; benignus; carcinoma = epithelial; humoral inflammation; fever ancient vs modern; paroxysm | 9_1, 9_3, 9_4, 9_5 | chapter4.75 celsus-health-and-disease 8–15; History 'Celsus on signs, prognosis, fever, and inflammation' guide |
| Trepanation purpose; staphylagra; osteotome; -TOME devices; litholobos/lithoulkos; hedrodiastoleus; lithotomy risk | 10_1, 10_2, 10_3, 10_5 | chapter4.75 celsus-surgery-and-instruments 1–7; History 'Hippocratic case histories and surgery before anesthesia' guide; Terminology guides for lessons 5 and 6 |
| Epidemics stress critical days, modern note stresses diagnosis/treatment | 10_12 | chapter4.75 epidemics-and-progress-notes 1–2; History guide of the same lesson |
| SOAP letters and abbreviations CC, WNL, WDWN, R/O, RRR, RTC/RTO | 10_12–10_14 | chapter4.75 epidemics-and-progress-notes 3–10; Terminology 'SOAP notes and medical abbreviations' guide |
| Placebo/nocebo, euthanasia (original meaning), Thanatos/Hypnos, suicide (suus + -cide), lysis vs crisis, technetium, virile vs viral, GEN + -IC/-OUS, benign definition | 9_17, 9_19, 10_10, 8_14, 8_23 | chapter4.75 word-history-and-usage-notes 1–9; Terminology guides for lessons 2, 3, 5, 6 |
| Sect names by teacher/theory (Erasistrateans, Humoralists, Pneumatists); Loeb/suggested readings; 45 editions of De medicina; Hippocrates averting plague; Celsus's list of surgical scholars; surgical couching of cataracts | 8_2, 8_9, 8_19, 10_1 | left out, trivia or bare lists |

**Not verified / unavailable:** None. OCR of 8_6 to 8_11 was partly garbled in a few words but the prose was readable; review-table pages 9_17 and 9_19 were checked against the page images. Pages 8_16 and 8_18 are images only (Hygeia statue, Hippocrates woodcut) and hold no additional teachable text beyond their captions on 8_17 and 8_19.

## Book chapter 5 — Chemical and Pharmacological Terminology
**Reviewed pages:** 10_16-10_22, 11_1-11_17, 12_1-12_17, 13_1-13_8 (Terminology 23 pages read via OCR; 11_2 also viewed as image: 1 image-only page viewed). History pages 12_3-12_6, 13_3-13_5 read via OCR and compared with History lessons.
**Actual structure (in order):**
- Greek letters in science and medication names, review (10_21-10_22)
- Roman numeral subtraction rule and review (11_2)
- Greek cardinals (11_2-11_4), Greek ordinals (11_4-11_5), Greek/Latin adverbs BIS/TRIS/TETRAKIS (11_5), Latin cardinals and ordinals (11_6-11_7)
- Etymologies of elements, Greek (11_15-11_17) and Latin (12_1-12_2); Greek myth eponyms: Titanium, Promethium, Tantalum, Mercury, Hermes Trismegistus (12_2-12_6, History)
- Element review answers (12_7-12_9); chemical word elements HEDR/O ... STERE/O (12_9-12_12)
- Rx and Sig etymology (13_2-13_3), history of Latin abbreviations and theta nigrum/Venus/Mars symbols (13_3-13_5, History); abbreviation table and translation exercises (13_5-13_8)
**Already covered by the app:** Terminology lessons (all 5) guide text plus Ch.5 sections chemical-elements, module-2-pharmaceutical-chemical-terms, word-synthesis, pharmaceutical-latin, 5.7 number/adverb sets, 5.9 cram-ch5, 5.95 practice-test-two, 0.2 prescription-abbreviations/translation cover vocabulary-to-meaning mappings (element to combining form, numbers, abbreviations, Sig = indicate on label). History lessons plus 5.8 four-elements and 14.8 elements-and-mythology / medical-symbols-and-abbreviations already cover myths (Prometheus, Tantalus, Cronus, Hermes Trismegistus, Argent Vive), theta nigrum, Venus/Mars and medieval scribal abbreviation. History guides needed no change.
**Verified gaps:**
| item | source evidence | destination |
|---|---|---|
| Latin di-/non- used instead of Greek numbers in chemical names | 11_2 "the word elements di and non, which come from Latin, are used ... instead of their corresponding Greek numbers" | chapter5.75 sec. chemical-number-naming-rules #1 |
| Compound numbers 11-19 use deka/deca attached | 11_2 (18 octadeca, 15 pentadeca) | #2 |
| Greek ordinals sometimes translated as cardinals | 11_4 | #3 |
| Number roots' combining vowel often not O | 11_2, 11_6 | #4 |
| Adverbs count ligands; BIS/TER in BID/TID | 11_5 | #5 |
| Oxygen "acid creator" (vs hydrogen/nitrogen) | 11_15 | element-name-rationales #6 |
| Selenium confused with tellurium ("earth") | 11_16 | #7 |
| Krypton named for difficulty of discovery | 11_16 | #8 |
| Thallium green spectral line | 11_17 | #9 |
| Potassium K from kalium / Arabic al qaliy (alkali) | 12_1 | #10 |
| BAR/O (weight, pressure) vs BARY/O (heavy) | 11_16, 12_9 | #11 |
| Titanium: Klaproth, Titans are children of Ouranos and Gaia | 12_2 | #12 |
| CALC/O takes combining vowel I for calcium | 12_2 | #13 |
| Recipe meaning changed to food instructions in early 1800s | 13_2 | prescription-conventions #14 |
| Sig. portion gives administration instructions (body: name, strength, quantity) | 13_2 | #15 |
| Duration written X + Arabic number (X 5 d) | 13_6 | #16 |
Left out: Greek-letter symbol trivia (pi/Archimedes, eta meson) and the Roman subtraction rule (already in Ch. 5/5.7 roman-numerals), centipede/myriapod leg counts (trivia), Hesiod titainein etymology (mythology detail beyond course need; History covers Cronus).
**Not verified / unavailable:** Some OCR in 12_10-12_12 tables is garbled (column alignment); not used for any new item. Taber's not consulted.

## Book chapter 6 — Integumentary System
**Reviewed pages:** 13_9–13_15, 14_1–14_18, 15_1–15_27, 16_1–16_4 (chapter 6 pages; 13_12, 13_14, 13_15 viewed as images for Fig. 6.1/6.2 labels and the Fig. 6.3 page; all other pages read from OCR). Figure pages 14_8 and 15_19 have no OCR text (figures only).
**Related data files checked:** `chapter6.1.json` and `chapter6.2.json` are unscheduled instructor-slide sets (pathology slides: lesions, theriomorphic terms, grafts; and skin/hair/nails/sweat/fat slides). They cover vocabulary, not the book's historical prose, so they do not close the gaps below.
**Actual structure (in order):**
- Learning objectives and "Ancient and Modern Concepts of Skin" (13_9–13_13, Figs. 6.1 hydraulis, 6.2 skin layers): skin facts and layers, derma/pellis/corium/cutis, Aristotle on skin and hair, keratin, Galen organon and fingernails, Malpighi rete mucosum, Mayer histology, tela, tunica, integumentum (Fig. 6.3 toga/tunica, 13_14).
- Etymological Explanations: anatomy (13_14–14_5): flesh, tissue, epithelium (Ruysch), word-element tables, review answers.
- "Hippocrates' On Ulcers and Dermatology" (14_6–14_10): birth of dermatology, helkos, pus, treatments, recipes, modern lesion assessment.
- Etymological Explanations: lesions (14_10–14_17): primary/secondary lesions, purpuric/vascular lesions, common names, tables.
- "Skin Color in Ancient Greek Medicine and Science" (14_18–15_3): Celsus color signs, vitiligo, albino, Physiognomonica, Linnaeus; color word-element table (15_4, 15_5).
- "Terms for Skin Diseases in Ancient Greek and Modern Medicine" (15_5–15_20): elephantiasis, gangrene, phagedena, impetigo/eczema, pediculosis, cancer, herpes, scabies, psoriasis, exanthema, lupus, tinea, ichthyosis/keratosis; word-element tables (15_20–15_25).
- "Cosmetics and Plastic Surgery in Ancient Greek Medicine" (15_25–16_2) and grafts etymologies and table (16_2–16_4).
**Already covered by the app:** Terminology lessons "Word elements for skin, flesh, and tissue", "Naming primary and secondary skin lesions", "Skin lesion word elements and color roots", "Etymologies of herpes, scabies, and psoriasis", "Lupus, ringworm, and scaly-skin word elements", "Skin disease roots and graft terminology" explain the roots; Final Review `6` covers loan words, plurals, word analysis/synthesis. History lessons plus quizzes 7.8 `skin-and-derma` (Q1-19: derma, Aristotle, dermatology and microscope, helkos, suppuration, erysipelas, vitiligo/melanin, Cleopatra, kosmetikos vs kommotikos, corium, Malpighi, histology, tela, integumentum, organon, nails) and 14.8 `skin-history` cover the skin history readings. 7.9 is a cram drawn from `6`.
**Verified gaps:**

| Item | Source evidence | Destination |
|---|---|---|
| Ruysch 1703 Thesaurus Anatomicus, tunica papillosa; mesothelium and endothelium vs epithelium (germ layers) | 14_1: "Ruysch... 1703"; "mesothelium... pleura, peritoneum, mediastinum, pericardium"; "endothelium... mesoderm; epithelium... ectoderm and endoderm" | New quiz `chapter6.75` `skin-and-tissue-terms` Q1-4; Terminology lesson "Word elements for skin, flesh, and tissue" guide + 2 checks |
| Keratin as the shared substance of skin and appendages; stratum basale melanocytes; English "skin" from Old Norse | 13_9, 13_10-13_11 | `chapter6.75` `skin-and-tissue-terms` Q5-6; History lesson "Skin, touch, and ancient anatomy" guide |
| Lorry 1777; skin signs as internal-disease markers before the 18th century | 14_6 | `chapter6.75` `history-of-skin-medicine` Q1-2; History lesson "Ulcers, skin disease, and ancient terminology" guide |
| On Ulcers: healthy vs bad pus, bleeding, factors assessed, recipes (honey/wine/alum, copper oxide, fig latex) | 14_7, 14_9 | `chapter6.75` `history-of-skin-medicine` Q3-6; same History lesson guide |
| Hippocratic Diseases of Women II; alopecia explanations; Celsus skin-flap repair; cosmetic vs reconstructive surgery | 15_25-15_27, 16_1 | `chapter6.75` `history-of-skin-medicine` Q7-10; History lesson "Cosmetics, reconstructive surgery, and body ideals" guide |
| Physiognomonica, Linnaeus and humoral temperaments, albino etymology, Celsus livid ulcer | 14_18, 15_1-15_3 | `chapter6.75` `history-of-skin-medicine` Q11-13 (Physiognomonica Q11, Linnaeus Q12, albino Q13); History lesson "Skin color, medicine, and social prejudice" guide + 1 check |
| Elephantiasis, lepra, gangrene, phagedena, impetigo, eczema, pediculus, cancer: ancient vs modern meanings; "attack/animal" theme | 15_5-15_9 | `chapter6.75` `skin-disease-names` Q1-7, 11-12; History lesson "From microscopy to dermatology" guide + 2 checks |
| Herpes from yellow bile; zoster girdle reasoning; rubeola/rubella/varicella | 15_10, 15_15 | `chapter6.75` `skin-disease-names` Q8-10; Terminology lesson "Etymologies of herpes, scabies, and psoriasis" guide + 1 check |
| Primary vs secondary lesion lists; plaque, crust, scale, excoriation; purus/pure | 14_9-14_12 | `chapter6.75` `lesion-terms` Q1-4; Terminology lesson "Naming primary and secondary skin lesions" guide + 2 checks |
| Figure 6.2 Latin layer labels (stratum corneum, lucidum, sulci cutis, panniculus adiposus), hydraulis, toga/tunica | 13_12 | left out — layer labels already in `chapter6.2`; hydraulis in 14.8 |
| Suggested readings lists; skin weight (8 lb) and area (20 sq ft) | 13_9, 14_10 | left out — trivia / bibliography |

New quiz totals: 35 questions in 4 sections (6 / 13 / 12 / 4). Not linked from any lesson `questions` (quiz id 6.75 is for the lead to register).
**Not verified / unavailable:** Fig. 6.4/6.5 (referenced on 13_14) are not on any scanned page; 14_8 and 15_19 have no extractable text. Scarlet fever is listed by the book among viral exanthemas (used as given).

## Book chapter 7 — Musculoskeletal System
**Reviewed pages:** 16_5–16_21, 17_1–17_24, 18_1–18_22, 19_1–19_27, 20_1–20_5 (about 110 pages; image-only pages viewed: 5 — 16_16 long-bone figure, 17_2 Galen skeleton engraving, 18_6 lictor with fasces, 19_3 tree-splint plate, 19_15 fracture-type figure; the other figure-only pages, e.g. 17_16, 19_7, 19_17/19/21/25, were read from their captions in the OCR).
**Actual structure (in order):**
- General parts of the musculoskeletal system: bone, joint, ligament, cartilage/menisci, muscle, tendon, fascia, bursa (16_5–16_10; word-element table 16_11–16_13; review 16_14–16_15).
- Parts of bones: head/neck/body, physis and its prefixes, marrow, periosteum/endosteum, foramen, lamina (16_15–16_20, Fig. 7.4 on 16_16–16_17).
- Lessons from History: Galen’s Bones for Beginners (16_20–17_7, Figs. 7.5–7.7).
- Skeletal bones: axial and appendicular Latin roots (17_8–17_17), word tables (17_18–17_24), review (18_1–18_2).
- Parts and movements of muscles: types, belly, tendon, sarcomere, myofibers, fascicle, myo-sheaths (18_3–18_9, review 18_9–18_10).
- Lessons from History: Muscles in ancient Greek medicine, naming conventions, Vesalius, action roots (18_10–19_2, Figs. 7.17–7.19).
- Lessons from History: Orthopedics and Hippocratic medicine: Andry, On Fractures, On Joints, tools, spine, hip, foot, necrosis, arthritis (19_2–19_12, Figs. 7.20–7.24).
- Orthopedic terms: general terms, fracture types (Fig. 7.25), spine pathologies, joint/bone/muscle pathologies (19_13–19_27), word table and review (20_1–20_5).
**Already covered by the app:** Quiz 7 (Final Review) tests Latin translation, muscle-function phrases, plurals, about 50 word-analysis and 20 word-synthesis items on these roots, bone identification, SOAP notes, and directional terms; 7.8 "galen-bones-muscles" tests bones-before-muscles, skeletos, Alexandria, heart-not-a-muscle, ventricles, Andry and PEDIA; 7.9 repeats 15 Quiz 7 items. Terminology lessons (all 10, pages 16_10–20_5) already give the root lists, the Achilles etymology, fasces, Galen’s two-part muscle theory, masseter/sphincter, Vesalius, talipes/cavus/planus/varus/valgus, the fracture list and spine pathologies in summary form. History lessons cover Galen, fracture reduction, Mochlion/Pompeii, clubfoot, Andry, gout and necrosis at a general level.
**Verified gaps:** (quiz = new `chapter7.75`, 78 questions in 5 sections; History/Terminology edits are guide appendices)

| Item | Source evidence | Destination |
|---|---|---|
| Galen’s diarthrosis/synarthrosis, synovial = diarthrosis, three symphyses, syndesmos, synovia vs synovium, egg-white origin, Paracelsus | 16_6, 16_8 | Quiz 7.75 `joints-and-bone-parts` 1–6; History lesson "Galen’s anatomy of bones and muscles" guide (note: that lesson’s pages 16_5–16_9 are the joint pages, not the existing muscle text) |
| Bones = earth; mouse/muscle; bursa money bag; Heister and Achilles; Statius; Demosthenes pebbles | 16_5, 16_6, 16_9, 16_10 | Quiz `joints-and-bone-parts` 7–12; History L1 guide |
| Myelos dual meaning and Galen, red vs yellow marrow, apophysis/metaphysis, PHYT/PHYMA, bone shape classes | 16_15–16_18 | Quiz 13–17; Terminology "Word elements for joints, tendons, and bone parts" guide |
| Ape/Barbary macaque skeleton, head-to-heel survey, lambdoid suture | 17_1 | Quiz `galen-skeleton-names` 1–3; History lesson "Fractures, dislocations, and practical orthopedics" guide |
| Atlas not an ancient name, what Atlas held, 24 vertebrae, Geococcyx, korax raven, hebe, myle/MYL, astragalos die, perone brooch, phalanx battle formation, 56 phalanges | 17_3–17_6, 17_12, 17_15 | Quiz `galen-skeleton-names` 4–14; Terminology "Galen’s Greek names…" and "Anatomical Latin roots…" guides |
| Striated types, insertion vs origin, myo-sheath hierarchy | 18_3–18_7, 18_9–18_10 review | Quiz `muscle-structure-and-naming` 1–3; Terminology "Word elements for muscle structure" guide |
| Nerve vs tendon injury, psychikon pneuma, glossocomion, two-part muscle theory | 18_11–18_13 | Quiz 4–7; History lesson "Clubfoot, posture, and corrective devices" guide |
| Masseteres in On Joints, sphincter/Sphinx, Vesalius action name, 1895 standardization, origin-then-insertion compounds, sternocleidomastoid, ligament naming, muscle adjectives | 18_13–18_18 | Quiz 8–16; Terminology "History and conventions of naming muscles" guide |
| Cheirourgikos, Head Wounds, open/closed reduction, internal fixation, narthekes, sepsis, olisthanon, tools (mochlos, ostagra, osteotome, scamnon), kyphotic/lordotic regions, scoliosis side, hip dislocation in children, genu varum/valgum and hallux valgus, club foot, foot management, osteonecrosis, gutta/humors | 19_2–19_12, 19_24 | Quiz `hippocratic-orthopedics` 1–20; History lessons (clubfoot guide, gout/necrosis guide); Terminology "Muscle action roots and foot deformities" and "Spine, joint, and bone pathology terms" guides |
| Fracture types (impacted, greenstick, avulsion, compound), sprain vs strain, reduction = leading back, prosthesis, DJD, podagra, 2.5 SD, frozen shoulder | 19_13–19_16, 20_4–20_5, 16_14 | Quiz `orthopedic-term-distinctions` 1–11; Terminology "Orthopedic terms…" and "Orthopedic word elements…" guides |
| Andry/PEDIA, desmorrhexis, reductions already tested | 19_2, 19_14 | left out — already in 7.8 / Quiz 7 |
| Bibliographic "Some Suggested Readings", tempus/gray-hair speculation, fibra’s classical meaning, Pechys unit of length, ~650 muscles, Popeye sign | 17_7, 18_13, 18_5, 17_5 | left out — trivia or bibliography |

**Not verified / unavailable:** No OCR was garbled enough to need guessing. Figure-only pages other than the five listed were not opened as images; nothing was taken from them beyond their OCR captions. Two book inconsistencies were noted and not used: spondylosis is "degenerative changes" on 19_10 but "ankylosing of vertebrae" on 19_22; the History lesson guides for pages 16_5–16_9 and 16_20–17_1 describe muscle/Galen material that is not on those pages (existing text left unchanged; new sentences were appended for what the pages actually say). The lead must register `7.75` in schedule/playlist/folders.

## Book chapter 8 — Cardiovascular System, Blood, and Lymph
**Reviewed pages:** 20_6–24_3 (chunks 20 p6 to 24 p3; 20_1–20_5 and 24_4 onward belong to Ch. 7 and Ch. 9) (about 130 pages read as OCR; image-only pages viewed: 3 — 20_8 Galen's cardiovascular diagram with "animal/vital spirits", 22_22 physician relief with the bloodletting cup, 23_9 Brunschwig plague woodcut; other figure pages are captioned photos/diagrams whose captions are in the OCR).
**Actual structure (in order):**
- Learning objectives and "Lessons from History: Galen's Theory of Blood Flow and the Circulation of Blood" — Galen's venous/arterial model, liver origin of veins, septal pores, Leonardo's heart, Harvey 1628, Malpighi 1661, anastomoses (20_6–20_15).
- Etymological Explanations: anatomy of the cardiovascular system — heart, CORD/CHORD, cardium layers, atrium/auricle, ventricle/koiliai, septum, valves/mitral, pulmonary vessels, aorta, carotid/jugular, coronary/coroner (20_16–20_24); blood vessels, lumen, tunicae, ostium, forks/arch/plexus/rete (21_1–21_2); word-element table and review (21_3–21_8).
- "Lessons from History: The Pulse and the Diagnosis of Disease" — Herophilus, Erasistratus' pneuma/horror vacui, rhythmos, clepsydra caveat, Galen's pulse names, Erasistratus and lovesickness (21_9–21_13).
- Physiology terms: systole/diastole, TENS, arrhythmia, brady-/tachycardia, paroxysm, fibrillation, flutter, PVC, sphygmus (21_14).
- Cardiovascular pathologies: aneurysm/Europa, varix and votive relief, phlebitis, carditis, coarctation, tamponade, stenosis, ischemia, claudication, occlusion, infarction, atherosclerosis, angina, palpitation, diaphoresis (22_1–22_13); word table and review (22_12–22_16).
- "Lessons from History: Changing Concepts of Blood" — blood in religion (Leviticus, Yom Kippur, taurobolium/Prudentius), humors and seasons (On the Nature of Man), venesection, plethos/dyscrasia/phlegmone, microscope, cell theory, Virchow (22_17–22_23); hematopoiesis, platelets, coagulation/fig sap, erythrocytes, lymphoid lineage, immunity, modern blood tests, hemostat (22_24–23_2).
- Blood and lymph etymology: plasma, serum, corpuscle, leukocyte types, lymph, chyle, nodes/bubo, thymus, marrow, spleen, tonsil (23_3–23_10); word table and review (23_10–23_15).
- Pathologies of blood and lymph: epistaxis, hemorrhage, effusion, transfusion, plethora, embolus, thrombus, hemophilia, mononucleosis, -cytosis and -penia terms, anemia, polycythemia, toxemia, septicemia (Pasteur, Lister), leukemia, lymphoma, lymphedema; table and review (23_16–24_3).
**Already covered by the app:**
- Ch. 8 Final Review (`chapter8.json`: anatomical-latin translate/vocabulary/plurals, word-analysis, word-synthesis, in-context) tests the roots and loan words in the tables and review answers.
- `chapter9.8.json` section galen-blood (8 items) tests Harvey's overthrow of Galen, venous vs arterial blood, liver origin of veins, Herophilus and the pulse, vessel systole/diastole, Mouseion and rhythm, sanguis, taurobolium.
- Terminology lessons for Ch. 8 (guides) already explain: CORD/CHORD and heartstrings, mitral valve/Persian hat, corona and coroner, septal pores, Leonardo, Harvey's valve experiment, Malpighi/capillus/capillamenta, anastomosis, Erasistratus lovesickness, tamponade signs, ischemia/infarction roots, Virchow's principle, immunity, Hunter, bubo, tonsil/almond, autologous/homologous, Pasteur/Lister. I did not duplicate these as quiz items.
- History lessons for Ch. 8 covered Herophilus, humors/bloodletting in outline, taurobolium/Prudentius.
**Verified gaps:**
| Item | Source evidence | Destination |
|---|---|---|
| Harvey's 540 lb/hour argument; tourniquet/valve conclusion; pulmonary-vein colour; Malpighi 1661; septal pores; Leonardo's pores; Galen/Erasistratus anastomoses; psychic pneuma | 20_10, 20_12, 20_13 | Quiz `chapter8.75` section harvey-and-galen #1–8; History lesson 'Pulse, blood, and the Alexandrian physicians' guide + check |
| Erasistratus: pneuma-only arteries, horror vacui; cadaver arteries mistaken for maximum expansion; clepsydra claim unverifiable (Marcellinus); myrmekizon, dorkadizon; Stratonice legend (no pulse specific to lovesickness) | 21_10–21_13 | Quiz `chapter8.75` pulse-history #1–7; History lesson 'Seasons, humors, and Galen's bloodletting' guide |
| Existing History guide/check stated the water-clock as fact | 21_10–21_11 "unverifiable… somewhat dubious" | Corrected guide and check in History lesson 'Pulse, blood, and the Alexandrian physicians' |
| Four humors and seasons (On the Nature of Man); four-humor scheme not pervasive in Hippocratic Corpus; venesection as one remedy among many, cup iconography; plethos by filling; diversion; Schwann/Schleiden 1839; Yom Kippur purification | 22_17–22_23 | Quiz `chapter8.75` blood-humors-and-venesection #1–9; History lesson 'Blood in worship, poetry, and medical memory' guide |
| Auricles before 1870, koiliai, Aristotle first to use aorta, karotides "voiceless" etymology, lumen = light, rate cutoffs 60/100, paroxysm vs fibrillation vs flutter, infarcire | 20_17, 20_21, 20_23, 21_2, 21_14, 22_10 | Quiz `chapter8.75` heart-and-vessel-etymology #1–8; Terminology lessons 'Word elements for the heart…', 'Blood vessel parts, the pulse…', 'Cardiovascular pathology…' guides |
| Serum = whey vs plasma; agranulocytes; lymphocyte distribution; lymph/nymphe; aden in On Glands; reticulocytes and anemia; hemophilia; embolos warship ram; toxon; fig-sap myth; anemia misnomer; echinocyte vs acanthocyte; Hct, MCV, PT, PTT | 23_1–23_7, 23_16–23_20 | Quiz `chapter8.75` blood-and-lymph-extras #1–14; Terminology lessons 'Blood cell formation…', 'Blood cell types…', 'Blood pathologies…' guides |
| Europa/eurys-ops myth; Asclepius votive with varix; Eos as Titan; Gospel accounts of the woman bleeding 12 years; coroner's medieval duties; Tampax; Aristoxenus's definition of rhythm; toxophilist/embololalia examples | 22_1–22_6, 23_4–23_5, 22_23, 20_23–24 | left out — trivia or side anecdotes without assessable course value |
| Bare vocabulary tables, review-answer blanks | 21_3–21_8 etc. | left out — already tested by Ch. 8 Final Review |
**Not verified / unavailable:** Page 20_1–20_5 and 24_4+ are Ch. 7/9 (excluded). The OCR shows a duplicated paragraph on 23_1 with blanked terms, read against 22_25. The book's line that blood "from the pulmonary vein into the right atrium" was bright red (20_12) looks like an author slip; the quiz item says only "before it reached the left ventricle". Quiz ids `8.75` still need registering by the lead.

## Book chapter 9 — Respiratory System
**Reviewed pages:** 24_4–26_18 (53 pages; image-only pages viewed: 1 — 25_9, the Fig. 9.10 etherization engraving with no text). Figures 9.1–9.15 have captions in OCR.
**Actual structure (in order):**
- Learning objectives; Lessons from History: Aristotle's Theory of Respiration (24_4–24_8): Galen's survey of theories (Asclepiades, Praxagoras, Philistion, Diocles), algor mortis, Aristotle's bellows and heart cooling, gills vs lungs, Scala Naturae (Figs. 9.1–9.2).
- Etymological Explanations: anatomy (24_9–25_5): nose/naris, sinus/antrum, pharynx, larynx/glottis, trachea, bronchus/carina/hilum, bronchiole, alveolus (Malpighi), lung (pneumon vs pleumon/pulmo), lobe, thorax, pleura, mediastinum, diaphragm/PHREN; vocabulary table; review answers (25_4–25_6).
- Lessons from History: Ancient and Modern Notions of Air (25_6–25_10): aer/aither/pneuma, Anaximenes, Empedocles, Aristotle's elements, ether and Morton 1842 (Fig. 9.10).
- Etymological Explanations: Respiration and Air (25_10–25_16): -pnea terms, SPIR, HAL, gases (AER, PNEUMAT, ATM, PHYS, ANEM, NEBUL), oxygen (Lavoisier), carbon dioxide; vocabulary table; review answers.
- Lessons from History: Hippocratic Diagnosis and Treatment of Empyema (26_1–26_7): Disease II passage, auscultation, Laënnec 1816/1819 (Fig. 9.12), named breath sounds, endoscopy/CT, comparison with modern thoracocentesis/thoracostomy.
- Etymological Explanations: Pathologies (26_7–26_18): signs/symptoms, -ITIS terms, effusions, pneumoconiosis, emphysema, asthma, TB (Koch 1882, phthisis), atelectasis, bronchospasm, pertussis, croup; vocabulary table; review answers.

**Already covered by the app:**
- Final Review quiz 9 (sections anatomical-latin-translate, anatomical-loan-word-meanings, anatomical-nominative-plurals, word-analysis, word-synthesis, identification, in-context-*) and the cram set 9.9 cover vocabulary, word-building and loan-word plurals; Terminology lessons (all 7) already explain the roots, homomorphs (PNEUM, PHREN, SPIR-adjacent, PHYS, OXY/OX, CAPN/CARB) and word-building rules.
- 9.8 quiz 'respiration' (Q1-7) covers Asclepiades, Aristotle's bellows, pneuma meanings, Anaximenes, Empedocles' four elements, aither/quintessential, and peripleumonia. History lessons already give a paragraph on Laënnec, Koch and phthisis.

**Verified gaps:**
| item | source evidence | destination |
|---|---|---|
| Praxagoras (strengthens soul), Philistion and Diocles (cooling) | 24_4–24_5 | quiz 9.75 ancient-respiration-theories 1-2; History 'Breath, lungs, and ancient explanations' guide |
| Algor mortis; Aristotle's reason humans need hotter-heart cooling; gills vs lungs; Scala Naturae | 24_5–24_7 | 9.75 ancient-respiration-theories 3-6; same History guide |
| Air = wet and hot; aither from aithein; Morton 1842; Lavoisier named oxygen wrongly for acids | 25_6–25_8, 25_12 | 9.75 ancient-respiration-theories 7-10; History 'Stethoscope…' guide (pages 25_6–25_7 live there) |
| arteria applied to windpipe; bronchos old meaning (1700s); ANTR = maxillary sinus; GLOSS vs GLOTT | 24_11, 24_13–24_16 | 9.75 respiratory-word-histories 1-2, 9-10; Terminology 'Anatomical Latin for the upper…' guide |
| pulmo from pleumon, jellyfish, pulmonarius, BRANCHI/BRACHI, visceral/parietal pleura, mediastinus, thorax=breastplate, lung size asymmetry reasons | 24_17–24_22 | 9.75 respiratory-word-histories 3-8, 11-12; Terminology 'Word elements for the lungs…' guide |
| SPIR vs speira; aspiration's three meanings; incentive spirometry; AER/-BIC | 25_10–25_12 | 9.75 respiratory-word-histories 13-16; Terminology 'Word elements for breathing…' guide |
| orthopnea vs platypnea, polypnea, hyper/hypopnea | 25_11 | 9.75 respiratory-pathology-and-diagnosis 1-3; same Terminology guide |
| pneumonia vs pneumonitis; restrictive vs obstructive; status asthmaticus; tubercle/TB before Koch; atelectasis definition | 26_8–26_12, 26_16 | 9.75 respiratory-pathology-and-diagnosis 4-9; Terminology 'Signs, symptoms, and inflammations…' guide; History 'From phthisis…' guide |
| pertussis vs croup; rales/stridor/stertor/rhonchus; CT TOM; angiography; thoracocentesis vs thoracostomy | 26_5–26_6, 26_13, 26_16–26_18 | 9.75 respiratory-pathology-and-diagnosis 10-13, 18-20; Terminology 'Respiratory pathologies, auscultation…' guide |
| Hippocratic empyema: shaking/listening, pus prognosis, wine-and-oil infusion (lavage, -CLYSIS), likely harm | 26_2–26_3, 26_6 | 9.75 respiratory-pathology-and-diagnosis 14-17; History 'Stethoscope…' and 'From phthisis…' guides |
| Laënnec 1816 context (obese patient, improper direct auscultation), stethoscope misnomer, 1819 treatise | 26_3–26_4 | 9.75 respiratory-pathology-and-diagnosis 21-23; History 'Stethoscope…' guide |
Quiz 9.75 has 49 questions in 3 sections (all multiple choice, 4 options). Quiz links added to the History and Terminology lessons above (history.ts, terminology.json key '9').

Left out: nose idiom (muktrizein, naso suspendere adunco), Hesiod's Aither genealogy (kept only in an explanation), halitosis coined 1874, bronchiole 1849, carbon dioxide naming 1869, pleura first in Latin 15th century, suggested-reading bibliographies, caseous necrosis in TB, ancient phrenitis (trivia or already in 9.8/terminology).

**Not verified / unavailable:** None blocking. Taber's Cyclopedic Medical Dictionary was not consulted; all claims come from the book pages cited (Taber's content appears only as quoted in the chapter).

## Book chapter 10 — Nervous System and Psychology
**Reviewed pages:** 26_19-26_22, 27_1-27_22, 29_1-29_18, 30_1-30_19 (about 82 OCR pages read; image-only pages viewed: 0; blank/figure-only pages 27_2, 30_3, 30_13 have no text; OCR was legible throughout)
**Actual structure (in order):**
- Learning objectives and "Lessons from History: Mental Faculties and the Ventricles" (26_19-26_22): fMRI/EEG brain mapping, Galen De usu partium, three vs four ventricles, ventricle incision experiments, root CELI/COEL.
- Autonomic nervous system (27_1-27_3): sympathetic/parasympathetic, sympatheia, hypothalamus, ganglion.
- Brain/spinal word-element tables and review answers (27_3-27_14).
- Physiology and pathophysiology tables: memory/Mnemosyne/Lethe, sensation, gnosia, movement, speech, reading, consciousness/sleep (27_14-27_20); muscle health (27_21-27_22); paralysis, seizure, sacred disease (29_1-29_3); infection/inflammation incl. polio (29_3-29_4); tumors (29_4-29_5); TBI/hematoma (29_5-29_6).
- Vocabulary tables and review answers (29_6-29_15).
- "Lessons from History: Mental Illness in Ancient Greek Medicine" (29_15-30_5): psyche, Celsus insania, Galen pathos/hamartia, melancholy, Rufus, Paulus, hypochondriasis, temperament, Figs. 10.19-10.20.
- Psychological terms (30_6-30_13): neurosis/psychosis, neuroticism, depression, dysmorphia, complexes, narcissism, affect, apathy, mania, catatonia, hallucination, delusion, dementia, delirium, deviant, anxiety, phobia, panic; vocabulary table and review answers (30_14-30_19).
**Already covered by the app:** Final Review `10` (word-analysis, word-synthesis, anatomical Latin/loanwords, figure labels, in-context MRI/EEG/vocabulary); History quiz `11.8` section "ventricles-and-mind" (ventricles as seat of faculties, Galen's Nature, psyche meanings, Celsus insania and three types); cram `11.9` cram-ch10. History lessons already state Galen/ventricles/pneuma, Celsus, humors/black bile, Problemata, Rufus, Burton, Cullen 1769, Kahlbaum 1874. Terminology lessons already explain ANS roots, brain-structure etymologies, MNESIA/ESTHESIA/GNOSIA/KINESIA roots, roots for paralysis/seizure/tumor, mythic origins of narcissism/mania/phobia/panic, and the vocabulary tables/answer keys.
**Verified gaps:** (all quizzed items cite the page in their explanation)
| item | source evidence | destination |
|---|---|---|
| Galen's 3 vs modern 4 ventricles; experiment results; psychic pneuma functions; root CELI/COEL; fMRI/EEG mapping; psychology vs psychiatry vs psychotherapy | 26_19-26_22, 29_16 | quiz `chapter10.75` section galen-ventricles-and-mental-illness #1-7; History lessons 'The ventricles, pneuma, and the seat of thought' and 'Celsus, Galen, ...' guides |
| Galen pathos vs hamartia, "talk therapy" advice | 29_17 | quiz 10.75 s1 #8-9; History lesson 'Celsus, Galen, and ancient descriptions of mental illness' guide |
| Paulus lycanthropy, hypochondriasis/spleen, temperamentum, seasons-humors, Problemata genius, Rufus lovesickness | 29_18, 30_1-30_2 | quiz 10.75 s1 #10-16; History lesson 'Melancholy, temperament...' guide |
| Canstatt 1841 psychosis, neuroticism/Big Five, PHREN = diaphragm, thumos/Achilles, bulimia vs anorexia, Electra, Palamedes/delirium, deviant, Pan/Pheidippides, Phobos, Maenads, flat affect | 30_6-30_12 | quiz 10.75 section psychological-terms-and-myths #1-12; History lesson 'Psyche, emotion, and self-observation' guide (neurosis/psychosis/PHREN/neuroticism); Terminology lesson 'Greek myths behind mood and anxiety disorders' guide + check |
| Sympathetic effects; Aristotelian heart-cools-by-brain answer | 27_3 | quiz 10.75 s3 #1-2; Terminology 'Word elements for the autonomic nervous system' guide |
| Mnemosyne, Lethe/lethalis, Plato gnostikos, Huntington 1872, Sydenham/St Vitus, athetosis, Galen synkope | 27_15-27_18 | quiz 10.75 s3 #3-9; Terminology 'Word elements for memory, movement, and speech disorders' guide + 2 checks |
| Hypnos/Thanatos, opisthotonos/tetanus, petit mal, Sacred Disease (phlegm), Kussmaul 1874 and Salk/Sabin, cerebral palsy, concussion motto, hydrocephalus, oligodendroglia | 27_20-27_21, 29_2-29_5 | quiz 10.75 s3 #10-21; Terminology 'Sleep, muscle tone, paralysis, and brain tumor terms' guide + check |
Quiz `chapter10.75.json` has 47 questions in 3 sections (43 multiple choice, 4 typed).
Left out: Figs. 10.11-10.23 captions other than polio vaccines (decorative), suggested-reading list (30_6), hematoma, tumors already named in guides, bare vocabulary tables (Word Bank scope).
**Not verified / unavailable:** Nothing relied on unreadable OCR. Taber's dictionary was not consulted; all additions come from the Wiley chapter pages.

## Book chapter 11 — Eye, Ear, and Special Senses
**Reviewed pages:** 30_20–30_23, 31_1–31_19, 32_1–32_24, 33_1–33_7 (about 63 pages, OCR read in full; scans not individually viewed because OCR was clean; image-only pages viewed: 0).
**Actual structure (in order):**
- Lessons from History: Aristotle's Hierarchy of Senses, incl. Max Planck 2015 study, media of the senses, touch as most primitive, ethics, Celsus on ears (30_20–31_3).
- Etymological Explanations: receptors/exteroceptors, roots for touch, smell, taste, vision, hearing (31_3–31_7).
- Eye anatomy: adnexa, eyelid, lashes, conjunctiva, lacrimal apparatus (Fig. 11.1), iris, pupil, ciliary body, sclera, choroid, retina (retiarius mosaic Fig. 11.3), cornea, lens, humors, macula/fovea/optic disc, word table, review answers (31_7–31_19).
- Eye pathologies: vision terms, blindness, refractive errors (Figs 11.4, 11.5), cataract, glaucoma, strabismus (11.6), nystagmus, paralysis, inflammations, pterygium (11.7), iris/pupil (11.8), retina, eyelid (hordeolum, chalazion), lacrimal, epiphora, word table (32_1–32_15).
- Ear anatomy: ear divisions, auricle, meatus, eardrum, ossicles, Eustachian tube/salpinx (Fig. 11.10), oval window, labyrinth/Minotaur (Fig. 11.11), vestibule, cochlea, word table (32_15–33_1).
- Ear pathologies: hearing disorders, sound roots, tinnitus, OTIA, otitis, bath/bar roots, mastoiditis, ceruminosis, atresia, otosclerosis, word table, review answers (33_1–33_7).
**Already covered by the app:** Quiz 11 (Final Review) covers anatomical Latin translation/plurals/loan words, 40 word-analysis and 20 word-synthesis items, eye/ear identification, number roots, in-context items; Quiz 11.8 `senses-and-glands` 1-3 covers sight as top sense, koine aisthesis, and touch/taste needing no medium; Quiz 11.9 is a cram of Quiz 11 items. Terminology lessons already explain the roots for each sense, eye anatomy, vision pathologies, ear anatomy, and hearing pathologies at root level; History lessons give a short Aristotle summary.
**Verified gaps:**
| Item | Source evidence | Destination |
|---|---|---|
| Touch is the most primitive sense; external-media senses only in animals with locomotion; humans best at touch | 31_1, 31_2 | quiz `chapter11.75` `aristotle-senses-details` 1, 2, 6; History lessons 1 and 2 guide |
| Hearing contributes most to intelligence (audible discourse); vision gives most distinctions/common sensibles | 30_22 | `aristotle-senses-details` 3, 4; History lesson 1 guide |
| Nicomachean Ethics: touch/taste pleasures breed appetites | 30_22, 30_23 | `aristotle-senses-details` 5; History lesson 2 guide |
| Celsus VI.7.1 ears next to eyes; Max Planck 2015 study | 31_2, 30_20 | `aristotle-senses-details` 7, 8; History lesson 2 guide |
| Exteroceptors vs interoceptors, CEPT/capere, tango not from tangere, OSM and OPS homographs | 31_3, 31_4 | `sense-word-elements-details` 1-5; Terminology lesson 'Aristotle on the senses and their word roots' guide |
| Adnexa, tear drainage path, Galen's inner tunics, retiarius, pupil-doll reason, ciliary processes, fovea, optic disc | 31_7, 31_8, 31_10–31_12 | `eye-anatomy-etymology` 1-8; Terminology lesson 'Anatomical Latin for the parts of the eye' guide (retiarius already in a lesson guide, kept as quiz only) |
| Hordeolum, chalazion, trichiasis, trachoma, nyctalopia, hemianopia, esotropia/exotropia, myopia etymology, astigmatism, glaucoma/cataract in antiquity, scotoma, presbyter, sicca, corectopia, ophthalmoplegia | 32_1–32_9 | `eye-pathology-etymology` 1-15; Terminology lesson 'Vision pathologies: refractive errors to glaucoma' guide |
| Ear divisions, Eustachio, endolymph and balance | 32_16, 32_17, 32_21 | `ear-anatomy-etymology` 1-3; Terminology lesson 'Anatomical Latin for the ear' guide |
| Organ of Corti, tinnituses plural, sone/phone/acousma, anacusia | 32_21, 33_2 | `ear-anatomy-etymology` 4-7; Terminology lesson 'Ear anatomy review and roots for hearing disorders' guide |
| Acoustic neuroma, bath not from BATH, fenestration, tympanoplasty/otoplasty | 33_3, 33_5, 33_6 | `ear-anatomy-etymology` 8-11; Terminology lesson 'Ear inflammations, earwax, and hearing loss terms' guide |
| Labyrinth/Minotaur myth, Roman windows (lapis specularis), salpinx horn, tympanon/Cybele, hailstone/dioscorides iris-flower details | 32_10, 32_17–32_20 | left out — trivia; salpinx and labyrinth are already in lesson guides |
**Not verified / unavailable:** nothing material; the OCR was readable throughout. The 11.75 quiz is not yet registered in schedule/playlist/folders (lead task).

## Book chapter 12 — Endocrine System
**Reviewed pages:** 33_8–33_16, 34_1–34_21, 35_1–35_9 (39 pages; image-only pages viewed: 0, OCR in book-index-full.json was clean and complete; figure pages 33_10, 33_11, 33_14 caption, 34_4, 34_6, 34_9, 35_3, 35_5 are captions only).
**Actual structure (in order):**
- Learning objectives, "Lessons from History: Paradigm, Perception, and the Pineal Gland": pineal anatomy, konarion, Qusta ibn Luqa, Descartes, Willis, Lerner 1958 (33_8–33_11).
- Paradigm etymology and Kuhn (normal science, anomalies, revolution, duck-rabbit) (33_12–33_14).
- Galen's rejection of the pneuma-valve theory and the aden claim; Hippocratic On Glands and lymph nodes; why Galen was not a paradigm shift (33_14–33_16).
- Lerner, Bayliss and Starling (secretin), hormon etymology, impact on freak-show conditions, suggested readings (34_1–34_2).
- Etymological explanations: types of glands and secretions (glans, krinein, holo/mero/apocrine, exo/endocrine) (34_2–34_5).
- Endocrine glands: pineal, pituitary (hormones, adeno/neurohypophysis), thyroid/parathyroid (thureos), thymus (homomorph), adrenal, pancreas, gonads (34_6–34_10), word-element tables (34_10–34_13), review answers (34_13–34_14).
- Hormone action suffixes: TROP/TROPH, LIBERIN, STATIN, KININ, POIETIN, TONIN, AGOGUE/glucagon, insulin, GESTIN, TOCIN, GEN, estrogen and gadfly, testosterone (34_14–34_17), tables and review (34_17–34_21).
- Physiology and pathology: thyroid signs, goiter, myxedema, cretinism, hypercalcemia, diabetes mellitus and insipidus, gigantism (Gigantomachy), dwarfism, adrenal virilism, hypernatremia and hyperkalemia, tables and review (35_1–35_9).
**Already covered by the app:**
- Quiz 12 (Final Review): Latin translation of gland names, loan-word plurals, word analysis and synthesis of gland and hormone terms (thyroadenitis, hypophysitis, somatotrophin, progestin, corticotropin, acromegaly, myxedema, hirsutism, erythropoietin etc.), chemistry elements, figure identification, in-context items. These test forms and roots, not the explanations behind them.
- Quiz 11.8 `senses-and-glands` 4-7 (konarion/konos, Descartes, Willis, Lerner and melatonin); History lesson guides for the pineal, Kuhn duck-rabbit and the hormone/secretin idea; Terminology lesson guides (Galen aden, root lists, suffix list, pathology roots).
- Quiz 14.8 has no Chapter 12 content (gut, uroscopy, etc.); 14.9 `cram-ch12` re-uses Quiz 12 items.
**Verified gaps:**
| Item | Source evidence | Destination |
|---|---|---|
| Galen's two arguments against pneuma valve; vessels as proof of aden; On Glands = lymph nodes; why not a paradigm shift; Lerner not revolutionary; Kuhn's crisis | 33_12–33_16, 34_1 | quiz `chapter12.75` section `galen-kuhn-hormone-history` Q1-7; Terminology lesson 'Galen's pineal gland...' guide + check; History lesson 'Paradigms...' guide + checks |
| Bayliss/Starling experiment vs Pavlov; hormon in On Epidemics; freak-show reframing | 34_1 | quiz `galen-kuhn-hormone-history` Q8-10; History lesson 'Glands, hormones...' guide |
| glans/glandula = acorn; krinein; holo/mero/apocrine and exo/endocrine distinctions | 34_2–34_5 | quiz `gland-secretion-types` Q11-16; Terminology lesson 'Word elements...' guide |
| Gland name origins and hormone functions (pituitarius, Sömmerring, pituitary hormones, thureos, THYM homomorph/thymus, adrenal, pancreas "all flesh", gonad, testis "witness") | 34_6–34_10, 34_12 | quiz `endocrine-gland-etymology` Q17-29; History lesson 'Paradigms...' checks |
| Hormone suffix rules (tropic vs nontropic, TROP/TROPH, LIBERIN, STATIN, KININ, POIETIN, TONIN, AG, INSUL, PRO in progestin, TOC, estrogen gadfly, testosterone) | 34_14–34_17 | quiz `hormone-suffix-distinctions` Q30-42; Terminology lesson 'Word elements...' guide + checks |
| Pathology signs and term origins (hyper/hypothyroid signs, goiter/guttur, myxedema, cretinism, hypercalcemia, diabetes mellitus/insipidus, gigantism/GH, Gigantomachy, achondroplasia, virilism, aldosterone electrolytes, PRIV) | 35_1–35_6 | quiz `endocrine-pathology-etymology` Q43-55; Terminology lessons 'Endocrine hormone review...' and 'Dwarfism, virilism...' guide + checks |
| Left out: suggested readings, Fig. captions, Merriam-Webster paradigm definition, Wittgenstein attribution | 33_12, 33_14, 34_2 | left out - bibliography/trivia |
**Not verified / unavailable:**
- The existing History lesson 'Glands, hormones, and the changing endocrine model' says Starling introduced the term hormone in 1905. The chapter pages say Bayliss and Starling discovered the first hormone in 1902 and that Starling used "hormon" for the class; the year 1905 does not appear on the reviewed pages. Left unchanged; please verify or remove the date.
- Book table on 34_11 says hypophysis is "undergrowth" while text (34_7) says "outgrowth"; the quiz avoids asking it.
- The book text in 34_6 places the pineal "in the corpus callosum"; not used (not verified against a second source).
- Taber's not consulted (book sources were sufficient).

## Book chapter 13 — Gastrointestinal System
**Reviewed pages:** 35_10–35_22, 36_1–36_14, 36_15, 37_1–37_27, 38_1–38_12 (about 79 pages; image-only pages viewed: 2 — 37_17 ascites photo, 37_26 colon polyps figure; other figure pages 35_19, 35_20, 37_21 had no OCR text and were not opened, captions are in OCR of neighbouring pages).
**Actual structure (in order):**
- Lessons from History: GI System and Figures of Speech (35_10–35_14): dead metaphors, gut/viscera idioms, Homeric phrenes, splanchna/splanchneuein, haruspicy, Piacenza Liver (Fig. 13.1), lily-livered idiom and Galenic liver.
- Etymological Explanations: GI anatomy (35_15–36_4): oral cavity, palate, tongue, teeth, salivary glands, fauces, tonsil, uvula; abdomen and nine regions, peritoneum, esophagus, stomach, sphincters (Sphinx), intestines, Herophilus's names, cecum, appendix, sigmoid, rectum, anus, pancreas, liver, gallbladder; vocabulary tables and review answers (36_5–36_14).
- Lessons from History: Hippocratic vs modern diet and digestion (36_15–37_6): modern digestion/diet, diaita, Regimen works, Airs Waters Places, pepsis/sepein, On Ancient Medicine, trophe/dynamis, cyceon.
- Etymological Explanations: aliment, digestion, defecation (37_7–37_13): SIT/parasite, nutrients, enzymes, chyme/chyle, feces words; vocabulary table and review answers.
- Etymological Explanations: GI pathologies (37_14–38_5): signs and symptoms, -itis list, esophageal, intestinal, liver/gallbladder, anorectal, therapeutic and surgical terms; vocabulary and review (38_6–38_12).
**Already covered by the app:**
- Gut idioms/phrenes/dead metaphor, digestion from digerere, diet as Hippocratic primary treatment: History lesson "The gut, emotion, and figures of speech", quiz 14.8 section gut-figures-of-speech (Q1–4).
- Root/anatomical-Latin vocabulary (mouth, lip, jaw, tongue, tooth, gum, stomach, intestines, liver, pancreas etc.), -itis terms, hernia/prolapse suffixes, nausea, halitosis, steatorrhea, hemorrhoid, plication, anastomosis: quiz 13 sections anatomical-latin-translation, loan-word-*, word-analysis, word-synthesis, identification-gi-tract, in-context-*; Terminology lessons' guides; quiz 14.9 cram-ch13.
**Verified gaps:**
| Item | Source evidence | Destination |
|---|---|---|
| Herophilus names: duodenum "12 fingers", jejunum "fasting", ileum/ilium ILE/ILI | 36_1 | Quiz 13.75 sec. 1 Q1, Q2, Q10; Terminology lesson "Digestive roots: sphincters, intestines, and liver" guide |
| Cecum/TYPHL "blind", sigma, anus "ring", fauces/faux, tonsil "almond", uvula "grape", hard vs soft palate, oisophagos, parotid, ptyalin, abdominal region alt names | 35_16–35_18, 36_2–36_3 | Quiz 13.75 sec. 1 Q3–Q9, Q11–Q15; Terminology lesson 1 and 2 guides |
| Sphincter/Sphinx, pylorus "gatekeeper" (recognition, not previously tested) | 35_21–35_22 | Quiz 13.75 sec. 1 Q16–Q17 |
| SIT/parasitos, dextrose/levulose, galaxy, celiac, albumen, anabolism/catabolism, massein/masseter, excreta/faeces/stool images | 37_7–37_10 | Quiz 13.75 sec. 1 Q18–Q24; Terminology lesson "Nutrition, digestion, and signs of GI disease" guide |
| Achalasia vs cardiochalasia, intussuscipiens/-ceptum, volvere, hirnia from hira, diverticulum/-osis | 37_18–37_24 | Quiz 13.75 sec. 1 Q25–Q29; Terminology lesson "GI inflammations, hernias..." guide |
| Laennec/kirrhos, hepatomegaly/jaundice, Syrinx/Pan, humoral hemorrhoid theory, BAR, kauterion, katharsis upper/lower, enemata 1400 BC, askos | 37_15, 38_1–38_5 | Quiz 13.75 sec. 1 Q30–Q38; Terminology lesson "Liver disease, hemorrhoids, and GI surgical terms" guide |
| phrenes as diaphragm (anachronistic), darkened phrenes, gut idiom from nausea, splanchneuein, haruspicy/Etruscans, Piacenza Liver, lily-liver humoral logic, idioms do not imply same physiology | 35_11–35_14 | Quiz 13.75 sec. 2 Q1–Q8; History lesson "The gut, emotion, and figures of speech" guide |
| diaita qualitative effects and confidentiality, Airs Waters Places, acute-disease regimen, pepsis/sepein, septic cavity, Hippocrates vs Diocles, On Ancient Medicine, trophe/dynamis, cyceon, peristalsis, hyperalimentation, avoid-fatty-foods example, 11 hours/dietitian, siton edontes | 36_15–37_7 | Quiz 13.75 sec. 2 Q9–Q24; History lessons "Digestion, diet, and the Hippocratic regimen" and "Food, grains, and ancient social life" guides |
| Lucian, The Parasitic Art | 37_7 | History lesson "Food, grains..." guide only (trivia, not quizzed) |
| Left out: rhaphe, omphalos/umbilicus, bolus, chezia, dyspepsia/dysphagia list, -itis vocabulary lists, "Volvo" joke, recommended readings | 35_16, 37_14–37_18 | already covered or bare vocabulary / trivia |
**Totals:** 62 new quiz questions (38 + 24) in `src/data/chapter13.75.json`; 3 History guides and 5 Terminology guides extended; 0 checks.
**Not verified / unavailable:** Figures 13.11, 13.12 (pages 37_20–37_21) and 35_19/35_20 not viewed; no claim in the additions depends on them. The book's "Somatitis" typo for stomatitis on 37_18 was not added.

## Book chapter 14 — Urinary System
**Reviewed pages:** 38_13–38_16, 39_1–39_21, 40_1–40_13 (41 pages; image-only pages viewed: 39_6 nephron figure, 39_12 matula/physician miniature)
**Actual structure (in order):**
- Objectives and "Lessons from History: Greek explanations of urinary physiology" (Erasistratus, Asclepiades, Galen; mechanism vs vitalism), 38_13–38_16
- Etymological explanations: kidney, ureters, bladder, urethra, nephron and filtration, with Figs. 14.1–14.3 and word-element tables, 39_1–39_8
- Review answers, then "Lessons from History: Uroscopy and Urinalysis" (Aphorisms IV.72/IV.76, Theophilus, matula, Israeli, urine wheel, Gilles de Corbeil), 39_9–39_12
- Figs. 14.4–14.5, urine pigments (-in), urinalysis and -URIA terms, 39_13–39_15
- Urine, nitrogenous wastes, urination terms, uroplania, tables of chemistry and color roots, 39_15–39_21, 40_1
- "Lessons from History: Lithotomy and the Hippocratic Oath" (Oath text, authorship, Celsus lithotomy, Fig. 14.6), 40_2–40_7
- Lithiasis, lithotomy/lithotripsy/lithoclasty/litholapaxy, catheter, kidney pathologies, renal failure, electrolytes, tables and review, 40_8–40_13

**Already covered by the app:**
- Terminology lessons (all four) give guide summaries of anatomy roots, pigments, URIA/URESIS terms, stones and pathologies; `chapter14.json` tests translations, plurals, word analysis and synthesis for these, and `chapter14.9` (cram-ch14) repeats a sample.
- History lessons plus `chapter14.8` urinary-history Q1-6 cover mechanism vs vitalism (Q1), uroscopy, Theophilus, matula, the Oath's specialization reading and its divine witnesses.

**Verified gaps:**
| item | source evidence | destination |
|---|---|---|
| horror vacui, Asclepiades' vapor theory, Epicurus link, materialism, vitalism definition, doubt about Galen's experiment | 38_14-38_16 | `chapter14.75` urinary-history-extras Q1-6; History lesson 'Kidney physiology in Greek and Roman medicine' guide |
| Aphorism IV.76, Israeli's Kitab al-Baul, urine wheel (20 colors), Gilles de Corbeil poem, coction of blood rationale, urinalysis definition | 39_9-39_11, 39_14-39_15 | Q7-11; History lesson 'Uroscopy, Theophilus, and the urine flask' guide |
| Life of Hippocrates, authorship, teacher's guild reading, no specialization, Celsus age/season and technique, phthorion, poison clause, lithotomy position | 40_3-40_7 | Q12-19; History lesson 'The Hippocratic Oath...' guide |
| trigone, efferent arteriole, ureteral ostia valves, UR homomorph, urea/deamination, 95% water, ischuria, antegrade/retrograde | 39_3-39_6, 39_15-39_18 | `chapter14.75` urinary-terms-extras Q1-8 |
| oliguria, dysuria, pyuria, hypercalciuria, ketonuria, hyposthenuria, dialysis meaning, hydronephrosis, nephrosis, lithoclasty, catheter | 39_14-39_19, 40_8-40_10 | Q9-19 of the terms section |
| PKD, renal capsule/cortex/pyramid details, Egyptian origin of pyramis | 39_3, 40_9 | left out — low assessment value or covered by the lesson guide |

**Not verified / unavailable:** none; OCR was clear and the two image-only pages were viewed. New quiz questions are not in the old audit report (expected "report records=" lines).

## Book chapter 15 — Male and Female Reproductive Systems
**Reviewed pages:** 40_14–43_20 (66 pages; image-only pages viewed: 4 — 41_9 Priapus fresco, 42_6 Vesalius Tabulae plate, 42_10 Roman clay votive uterus, 42_13 medieval horned-uterus illustration; OCR-empty, all figure pages with no extra text)
**Actual structure (in order):**
- Learning objectives and "Lessons from History: Ancient Greek and Roman Conceptions of the Penis" — penis terms, circumcision, decircumcision, Fig. 15.1–15.2 (40_14–41_1)
- Scythian impotence, eunuchs, testis = witness, herms, satyrs, Priapus, Carmina Priapia; Fig. 15.3–15.5; readings (41_2–41_10)
- Etymology: male external/internal genitalia, sperm/semen, sperm, prostate, scrotal, testicular and penile disorders (41_10–41_19)
- Word-element table (41_19–41_24); Review Answers (42_1–42_3)
- "Lessons from History: Society and Ancient Greek Medicine's Interpretation of the Female Genitalia": Stoller, Galen's one-sex view, Vesalius, breasts/Amazons/Sauromatae, uterus images, wandering womb, fumigation, hysteria (42_3–42_14)
- Female etymology: vulva, mons pubis, labia, clitoris, hymen, breast; vagina, uterus, tubes, ovary, menstruation, displacement, fistula (42_15–43_7); word table (43_7–43_12); Review Answers (43_12–43_14)
- "Lessons from History: Fetus, Abortion, Birth Defects": two-seed/pangenesis, Galen's stages, Soranus, birth defects, infanticide, Amundsen/imago Dei, Paré (43_14–43_19)
- Etymology: Obstetrics, pediatrics, neonate, puerperium, coitus, pareunia (43_19–43_20)

**Already covered by the app:** History lessons (circumcision/penis, sex-gender and women's bodies, wandering womb, conception/pangenesis/stages, contraception/abortion/infanticide) cover the broad arcs, with quiz 15.8 `reproductive-history` (18 items: penis tail/colis, 30% circumcision, Stoller, spongy flesh, seeds, pangenesis, gone/embryon/paidion, David, Basel-Florence, Abraham, Amazons, hysteria, atokion, Valentinian). Terminology lessons cover the roots; quiz 15 covers Latin translation, loan words and plurals, 60 word-analysis and 66 word-synthesis items (incl. azoospermia, hypospadias, menstrual terms, hernias, fistulas, introitus, puerperium, obstetrics, dyspareunia), identification and in-context sets; 15.9 is a cram sweep of those.

**Verified gaps:**
| Item | Source evidence | Destination |
|---|---|---|
| Celsus' decircumcision (causa decorum), I Maccabees weight, circumcision as race/religion marker | 40_17 | Quiz `chapter15.75` history-extras 1-2; History lesson 'Penis terminology, circumcision, and cultural identity' guide |
| Scythian cause (vessels behind ears, Diogenes), eunuch "bed guard", four Roman types and inheritance, thladiae/thlibiae | 41_2–41_3 | `15.75` history-extras 3-6; Terminology lesson 'Ancient impotence, eunuchs…' guide |
| Herm apotropaic role; large penis as curse, Priapus impotent old god | 41_4, 41_8 | `15.75` history-extras 7-8; same Terminology guide |
| Galen one-sex model, Vesalius influence, breasts/Sauromatae | 42_4–42_8 | `15.75` history-extras 9-11; History lesson 'Sex, gender…' guide |
| Horned uterus (kerata, Superfetation); "planein" never used; dry-womb/intercourse theory | 42_8, 42_11 | `15.75` history-extras 12-14; History lesson 'wandering womb' guide |
| Two-seed rule for sex/resemblance; Galen's kuema stage; purpose of Galen's stages | 43_14–43_15 | `15.75` history-extras 15-17; History lesson 'Conception…' guide |
| Ekbolion, abortion law rationale, prodigium/teras, parents decide, imago Dei/acquired value | 43_16–43_18 | `15.75` history-extras 18-22; History lesson 'Contraception…' guide |
| Orchid etymology, cremaster, prostare, Cowper gland, brachytherapy, spadon/spaein, PHIM "muzzle", syphilis (Fracastoro) | 41_6, 41_12–41_18 | `15.75` etymology-extras 12-19; Terminology lessons 'Ancient impotence…' and 'Male genital anatomy…' guide |
| Mons pubis/veneris, pudendum/volva, kolpos, CLEIST/-CLEISIS, hymen myth, orchis=ovary, ovarius, Fallopius, adnexa, menostaxis, insect nymph | 42_15–42_17, 43_1–43_4 | `15.75` etymology-extras 1-11, 20; Terminology lesson 'Word elements for female reproductive anatomy' guide |
| -TRIX, obstare, PAREUNIA "lying alongside", apareunia | 43_19–43_20 | `15.75` etymology-extras 21-24 (linked from History lesson 'Contraception…', where these pages live) |
| Left out: Juvenal satire details, Amazon statue caption, Paré, Fig. captions, reading lists, Hylas myth, Hippocratic book titles, Aretaeus fumigation recipe | — | left out — trivia or already in guide/bibliography |

Totals: 46 quiz questions (24 etymology, 22 history; 43 multiple-choice/True-False, 3 typed); guide extensions in 5 History and 3 Terminology lessons; question links to `15.75` added to those lessons. Lead must register chapter 15.75 (schedule/playlist/folders); until then the lesson links resolve to nothing.

**Not verified / unavailable:** Taber's not consulted. The eunuch-type meanings follow the book's hedged wording ("seems to refer"), and the quiz phrases it as "the chapter's reading of Soranus".

