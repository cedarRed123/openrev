import { loadBookPage, type BBox } from '../book/store';
import { escapeHtml } from '../dom';
import { iconPlay } from '../icons';
import { flaps } from '../ui/flaps';
import { chapterByNumber, loadChapters } from '../quizzes';
import type { QuizQuestion } from '../types';
import { openReader, type Track } from './readAloud';
import './history.css';
import './readAloud.css';

type QuestionSource = [quizChapter: number, sectionId: string, ranges: string];
type GuideQuestion = { prompt: string; answer: string; explanation?: string };
type BookLesson = {
  title: string;
  pages: string[];
  guide?: string;
  questions: QuestionSource[];
  checks?: GuideQuestion[];
};
export type BookChapter = { title: string; lessons: BookLesson[] };
/** What differs between the History and Terminology views of the same book. */
type BookView = { route: string; eyebrow: string; intro: string; navLabel: string; listen?: boolean };

const q = (quiz: number, section: string, ranges: string): QuestionSource => [quiz, section, ranges];

const HISTORY_BOOK: Record<number, BookChapter> = {
  1: {
    title: 'Historical Origins of Greek and Latin in Medical Terminology',
    lessons: [
      {
        title: 'Greek medicine, Hippocrates, and the Corpus',
        pages: ['1_1', '1_15', '1_16'],
        guide: 'Greek medical writing flourished especially in the fifth and fourth centuries BCE. The Hippocratic Corpus is a collection of roughly sixty works by multiple authors; the surviving evidence cannot tell us which texts Hippocrates personally wrote. Later physicians made Hippocrates a professional ideal, while the medical graduation oath that bears his name reflects a long history of reinterpretation. Galen, born in Pergamum in the second century CE, trained in philosophy and medicine, treated gladiators, practiced in Rome, and wrote on anatomy and treatment. The book’s approximate dates and biographies should be read as historical reconstructions, not modern birth records. “of Cos” distinguished Hippocrates from other Greek men of the same name, and later legends read his title Asclepiad as literal descent from Asclepius.',
        questions: [
          q(0, 'origins', '1-6,38-39,105,114-123,146,148'),
          q(0, 'origins', '180'),
        ],
      },
      {
        title: 'How Greek medical learning reached Latin Europe',
        pages: ['1_2', '1_5', '1_6', '1_7', '1_8'],
        guide: 'Greek remained a language of medicine in the Roman world. As political and language boundaries changed, Greek works were preserved in the Byzantine world and translated into Syriac and Arabic. Medieval Islamic scholars translated and interpreted Greek authorities, while Constantinus Africanus helped carry Greco-Arabic learning into Latin in the eleventh century. By the later Middle Ages, Latin translations supported European medical schools, including those in Italy. Renaissance humanists returned to Greek and classical sources, and New Latin let scholars name new discoveries. Vernacular writing grew over time, but Latin continued in scholarship, anatomical naming, prescriptions, and scientific naming.',
        questions: [
          q(0, 'origins', '7-19,24,30-37,47-50,84-89,113,128,156,184,188,200-203,211-219,234'),
          q(0, 'origins', '109-111'),
        ],
      },
      {
        title: 'Hippocrates, Galen, and the authority of ancient medicine',
        pages: ['1_15', '1_16', '1_17', '1_18', '1_19'],
        guide: 'Ancient authors acquired authority through teaching and repeated use, not because every claim remained correct. Galen’s works became a foundation for medieval medical education. His account of purposeful bodily design joined anatomy to philosophy, and he demonstrated nerves and organs through animal experiments. Vesalius later used human dissection to expose errors inherited from animal anatomy; Harvey’s account of blood circulation further challenged Galenic physiology. Renaissance translators and printers presented Galen beside other ancient authorities, keeping his work influential even as anatomical evidence changed.',
        questions: [
          q(0, 'origins', '102,131-139,141,157'),
          q(0, 'origins', '177'),
        ],
      },
      {
        title: 'Healing gods, sanctuaries, and medical emblems',
        pages: ['1_9', '1_10', '1_11', '1_12', '1_13'],
        guide: 'Asclepius, son of Apollo in the familiar myth, became a Greek healing god. His sanctuaries joined ritual to care: visitors could sleep in an abaton during incubation and seek a healing dream. Physicians who claimed Asclepiad descent linked professional identity to the god. His single-serpent rod is distinct from Hermes’ winged caduceus with two snakes. Printers and medical organizations helped spread the caduceus as a medical emblem, including the U.S. Army Medical Corps in 1902. The neighboring figures Hygeia, Panacea, and Iaso represent health, cure-all, and healing; mythic stories explain cultural meaning, not documented clinical practice. Ancient healing accounts describe cures that were miraculous yet often used medical means such as a salve, and some have a snake licking the injured part, which partly explains the snake on his staff.',
        questions: [
          q(0, 'origins', '83,99,174-175,179'),
          q(0, 'symbols', '1-28'),
        ],
      },
      {
        title: 'Everyday words that became medical language',
        pages: ['1_2', '1_3', '1_6', '1_7', '1_8'],
        guide: 'Medical vocabulary preserves images from ordinary life: a grape cluster, a flute, a pin, a nut, or an animal tail can become a name for an anatomical structure. Greek and Latin terms were borrowed, transliterated, and given endings that fit a new language. Eponyms preserve the names of people, while disease terms can outlast the theories that first explained them. These histories help explain how a word entered medicine, but a literal origin alone does not define its modern clinical meaning.',
        questions: [
          q(0, 'origins', '20-23,25-29,42-46,82,106,142,152-155,161-166,182,206-209'),
          q(0, 'origins', '176'),
        ],
      },
    ],
  },
  2: {
    title: 'Greek and Latin Word Elements in Medical Terminology',
    lessons: [
      {
        title: 'The Greek alphabet, transliteration, and word travel',
        pages: ['2_3', '2_4', '2_5', '3_3', '3_4'],
        guide: 'The Greek alphabet developed by adapting Phoenician signs and adding ways to write Greek vowels. Herodotus’ story of Cadmus bringing letters from Phoenicia is a foundation myth, distinct from evidence about how the script developed. As medical vocabulary moved into Latin and English, writers transliterated words into another alphabet and often changed their endings. Dictionary labels such as Gr., L., ML., and NL. identify the language or period from which a form entered medical usage; they do not by themselves give its full modern definition.',
        questions: [q(0, 'origins', '41,58-63,160,189')],
      },
      {
        title: 'Aphorisms and the work of medical judgment',
        pages: ['2_2', '2_3', '2_4'],
        guide: 'An aphorism is a compact saying that expresses a general observation. Hippocratic Aphorism 1.1 is commonly translated as “Life is short, the art long, opportunity fleeting, experience fallacious, and judgment difficult.” Here “art” means the learned craft of medicine. The saying presents practice as a demanding discipline: a physician must learn over time, act when opportunities arise, and judge under uncertainty. It is a historical reflection on medical work, not a modern treatment rule.',
        questions: [q(0, 'origins', '64-67,185-187')],
      },
      {
        title: 'Word roots, compounds, eponyms, and changing meanings',
        pages: ['2_6', '2_7', '2_8', '2_9', '2_10', '2_11'],
        guide: 'Etymology studies a word’s origins and historical meanings; semantics studies meaning. Medical terms may be compounds built from roots, prefixes, and suffixes, and they may combine elements from Greek and Latin. A prefix modifies a root, a suffix can shape meaning or grammatical form, and a combining vowel links elements. Borrowed words may keep or change their spelling, while eponyms take a person’s name. Meanings also shift: ancient disease words such as cholera or gonorrhea need not match current definitions. Use word history as a clue, then use medical context and a reliable definition to establish present meaning.',
        questions: [
          q(0, 'origins', '51-57,72-81,107-108,145,149-150,167-173,181,183,191-199,204-205,210'),
          q(0, 'science', '29'),
        ],
      },
      {
        title: 'From natron and oxygen to scientific names',
        pages: ['2_18', '2_19', '3_1'],
        guide: 'Chemical vocabulary records the movement of substances and ideas across languages. Natron, anatron, and natrium show a chain of names that eventually produced sodium; Jöns Jacob Berzelius proposed Natrium in 1814. Antoine Lavoisier coined oxygen in 1777 from Greek elements meaning “acid” and “producer.” His name reflected an incorrect theory that oxygen was essential to every acid, but the word survived after the explanation was rejected. Scientific names can outlast the theory that gave rise to them.',
        questions: [q(0, 'origins', '68-71,103-104,151')],
      },
    ],
  },
  3: {
    title: 'Anatomical Terminology',
    lessons: [
      {
        title: 'The Alexandrian school and human dissection',
        pages: ['4_12', '4_13', '4_14', '4_15', '4_16', '4_17'],
        guide: 'In Hellenistic Alexandria, Herophilus and Erasistratus carried out systematic human dissections under the Ptolemies’ scholarly patronage. Herophilus distinguished sensory from motor nerves and described structures of the brain and reproductive system; Erasistratus studied the heart and vessels. Their work belonged to an exceptional setting that joined royal support, the Mouseion, and medical inquiry. Later writers disputed or sensationalized claims about vivisection, while Empiricists questioned whether dissection improved treatment. Routine human dissection did not continue uninterrupted after Alexandria’s early anatomists.',
        questions: [
          q(0, 'origins', '235-253,271-276'),
          q(0, 'science', '30'),
          q(5.8, 'alexandrian-dissection', '1-17'),
        ],
        checks: [
          {
            prompt: 'What was the Empiricists’ argument against human dissection?',
            answer: 'They held that anatomy does not by itself lead to cures, and that death and opening the body alter the true nature of the internal parts, so what is seen is irrelevant to living physiology.',
            explanation: 'Source: 4.pdf, page 16 (4_16).',
          },
          {
            prompt: 'What did medieval medical schools do each year, and what mistaken belief lay behind it?',
            answer: 'They dissected one male and, if possible, one female cadaver per year to teach Galen’s anatomy, believing wrongly that Galen had dissected humans; his descriptions actually came largely from animals.',
            explanation: 'Source: 4.pdf, page 16 (4_16).',
          },
        ],
      },
      {
        title: 'From Alexandrian observations to anatomical names',
        pages: ['4_18', '5_1', '5_2', '5_3', '5_4'],
        guide: 'Herophilus’ names recorded the shapes and functions he observed. The duodenum was described as about twelve fingerbreadths long, while jejunum referred to an “empty” section; the torcular Herophili preserves an eponym. Some terms were literal images, such as calamus scriptorius, the “writer’s reed.” The original Greek anatome means cutting up. Later anatomical vocabulary accumulated Greek roots, Latin forms, and local variants, so the same structure could have several competing names.',
        questions: [
          q(0, 'origins', '90-98,100-101,129-130,143-144,147,158-159,178,254-258'),
          q(5.9, 'cram-ch4', '14'),
          q(5.95, 'practice-test-one', '18'),
        ],
      },
      {
        title: 'Vesalius, comparative anatomy, and changing evidence',
        pages: ['6_1', '6_2', '6_3', '6_4', '6_5'],
        guide: 'Galen’s anatomical observations often came from animals, so some structures did not match human bodies. Vesalius’ 1543 Fabrica used human dissection and illustrations to correct inherited errors. Comparative anatomy continued to use animal structures to reason about humans, but direct human observation changed the evidence base. Harvey’s later work on circulation also challenged Galen’s physiology. Each correction depended on returning to bodies and methods rather than relying only on an ancient authority.',
        questions: [q(0, 'origins', '259-266')],
      },
      {
        title: 'Standardizing anatomical nomenclature',
        pages: ['7_8', '7_9', '7_10', '7_11', '7_12'],
        guide: 'By the nineteenth century, anatomical synonyms and inconsistent labels made comparison difficult. In 1895, the Basel committee published Nomina anatomica, reducing more than 50,000 names to about 5,528 standardized Latin terms. Later standards extended the project to other fields, including veterinary anatomy. Standardization made professional communication clearer, while the Greek roots and older discoveries behind many names remained part of anatomy’s history.',
        questions: [q(0, 'origins', '267-270')],
      },
    ],
  },
  4: {
    title: 'Diagnostic and Therapeutic Terminology',
    lessons: [
      {
        title: 'Celsus and the survival of De medicina',
        pages: ['7_14', '7_15', '8_1', '8_2', '8_3'],
        guide: 'Aulus Cornelius Celsus wrote De medicina as part of a wider encyclopedia; it is the only major surviving part of that project. Written in Latin, the work helped preserve Greek medical learning for later readers. Its opening compares medicine with agriculture and discusses the limits of medical skill. The work is arranged around diet and health preservation, signs and symptoms, and treatment including surgery. Renaissance printing renewed interest in Celsus and made him a major source for the history of Roman medicine. Celsus also wrote on agriculture, rhetoric, philosophy, law, and military practice, but only De medicina survives; after its opening history of Greek medicine come eight books: I diet and health, II signs and symptoms, III–IV treatment of whole-body and part-specific diseases, V–VI drugs, and VII–VIII surgery. Because it was written in Latin rather than Greek, it reached a Roman audience and helped shape Latin medical terminology in the Renaissance.',
        questions: [
          q(0, 'origins', '40,221-233'),
          q(5.8, 'celsus', '1-9'),
        ],
      },
      {
        title: 'Physicians, methods, health, and diagnosis',
        pages: ['8_1', '8_2', '8_3', '8_4', '8_5'],
        guide: 'Ancient medicine was not one unified profession. Celsus described physicians who favored experience, those who sought hidden causes, and those who treated broad patterns. Training, reputation, and practical skill mattered even before modern licensing systems; the grave inscription for Phanostrate is evidence that women also practiced medicine. Celsus used health and disease categories inherited from Greek thought, but his accounts are historical descriptions, not modern diagnostic criteria. Greek medicine was distinctive for seeking natural explanations of disease, but authors disagreed on the cause: residues, imbalanced humors (blood, bile, black bile, phlegm, which became the dominant theory by late antiquity), restricted pneuma (breath), or failure of the body to function. Titles such as iatros and medicus said what a person did, not what degree he held.',
        questions: [
          q(9.8, 'celsus-ancient-physicians', '1-9'),
          q(9.8, 'celsus-disease-and-inflammation', '1-4'),
        ],
      },
      {
        title: 'Celsus on signs, prognosis, fever, and inflammation',
        pages: ['9_1', '9_2', '9_3', '9_4', '9_5', '9_6'],
        guide: 'For Celsus, prognosis required watching how symptoms changed over time. His list of inflammation’s signs—redness, heat, swelling, and pain—was later expanded by Rudolf Virchow. Ancient writers observed recurring fever patterns associated with malaria without knowing the parasite that causes it. Celsus compared some tumors to a crab, preserving the image in carcinoma. These observations are historically important, but ancient labels and explanations do not map neatly onto present-day diseases. Celsus added a third class of disease that is at times acute and at times chronic (some fevers) and a fourth that is neither; his split between whole-body and part-specific disease resembles the modern systemic versus local distinction. Ancient humoral theory blamed the swelling and heat of inflammation on excess blood flowing into an area, and Hippocratic writers treated fevers as diseases with humoral causes, where modern medicine treats fever as a sign of another disease.',
        questions: [
          q(9.8, 'celsus-disease-and-inflammation', '5-11'),
        ],
      },
      {
        title: 'Hippocratic case histories and surgery before anesthesia',
        pages: ['10_2', '10_3', '10_4', '10_5', '10_11', '10_12'],
        guide: 'The Hippocratic Epidemics records seasons, communities, and individual illness courses. Philiscus’ case follows symptoms day by day, including a critical change and death; the value lies in its chronology, not a successful cure. Ancient surgery ranged from wound care to trepanation. Celsus described gradual removal of damaged skull bone and a guard placed between the bone and dura. Before anesthesia, patients remained conscious during operations, so ancient surgical skill must be understood within severe practical limits. Trepanation removed black or decaying bone, and instrument names such as litholobos and lithoulkos (stone forceps and scoop for lithotomy), staphylagra (uvula forceps), and osteotome (bone-cutting chisel) show that many tools were built for one operation. The Epidemics differ from a modern progress note: they stress the days of dramatic change and often leave the disease unnamed, while a progress note centers on diagnosis and treatment.',
        questions: [
          q(5.8, 'hippocratic-epidemics', '1-3'),
          q(9.8, 'celsus-ancient-physicians', '10-12'),
          q(11.8, 'hippocratic-epidemics', '1-5'),
          q(11.8, 'ancient-surgery-and-trepanation', '1-6'),
        ],
      },
    ],
  },
  5: {
    title: 'Chemical and Pharmacological Terminology',
    lessons: [
      {
        title: 'Letters as numbers, isopsephy, and mathematical writing',
        pages: ['10_16', '10_17', '10_18', '10_19', '10_20', '11_1'],
        guide: 'Greek numerals used the 24 familiar letters plus three archaic signs to create a 27-character number system. Isopsephy assigned values to letters and added them to make a word’s total. Ancient writers used number play for jokes and interpretation, including traditions around Nero and the readings 666 and 616. The same chapter traces mathematical notation and the later spread of Hindu-Arabic numerals through Fibonacci’s Liber abaci. These systems should not be confused with modern place-value notation.',
        questions: [
          q(11.8, 'greek-alphabet-and-isopsephy', '1-6'),
          q(0, 'science', '10'),
          q(5.8, 'hippocratic-epidemics', '4-5'),
        ],
      },
      {
        title: 'Elements, qualities, and the four humors',
        pages: ['11_8', '11_9', '11_10', '11_11'],
        guide: 'Greek natural philosophers proposed different ways to explain matter and change. Empedocles described four roots—earth, water, air, and fire—and forces of love and strife; Democritus imagined indivisible atoms and void. Aristotle connected elements with hot, cold, wet, and dry qualities. Hippocratic and later writers linked bodily health to four humors, while Galen systematized connections between humors, temperaments, and seasons. This was a historical explanatory framework, not current physiology or chemistry.',
        questions: [
          q(0, 'science', '1-9'),
          q(0, 'origins', '112,124-127,190'),
          q(5.8, 'four-elements', '1-5'),
          q(11.8, 'four-elements-and-humoral-theory', '1-3'),
        ],
      },
      {
        title: 'Alchemy, Paracelsus, and the names of substances',
        pages: ['11_12', '11_13', '11_14', '12_3', '12_4', '12_5', '12_6'],
        guide: 'Alchemy joined practical work with theories about transforming matter. Paracelsus rejected the four-humor system and emphasized sulfur, salt, and mercury, while using mineral remedies such as mercury for syphilis. Later chemical names carried myths and images: promethium recalls Prometheus and fire, tantalum recalls Tantalus and unattainable water, and mercury connects Roman Mercurius with Greek Hermes and the phrase “water-silver.” A name’s mythic origin tells us about the naming tradition, not the substance’s behavior.',
        questions: [
          q(11.8, 'four-elements-and-humoral-theory', '4-6'),
          q(14.8, 'elements-and-mythology', '1-6'),
        ],
      },
      {
        title: 'Ancient drugs, antidotes, and pharmacology',
        pages: ['12_13', '12_14', '12_15', '12_16', '12_17', '13_1'],
        guide: 'Pharmakon could mean remedy, drug, or poison. Nicander wrote about venomous animals and antidotes; Dioscorides’ De materia medica catalogued plant, animal, and mineral substances; Hippocratic authors recorded recipes; and Galen described compounding medicines. The Mithridatum tradition connects King Mithridates’ alleged poison experiments with antidote lore, Pompey, and recipes recorded by Celsus. Ancient categories often overlapped food, drug, and poison. These texts are landmarks in pharmacy, not proof that a recipe was effective or safe.',
        questions: [
          q(0, 'science', '11-23'),
          q(5.8, 'four-elements', '6-8'),
          q(14.8, 'ancient-pharmacology', '1-6'),
        ],
      },
      {
        title: 'Medical symbols, prescriptions, and abbreviated Latin',
        pages: ['13_3', '13_4', '13_5'],
        guide: 'Prescription traditions preserved Latin even as other scientific writing moved into vernacular languages. Medieval scribes shortened repeated words to save copying time, and later practitioners inherited many of those forms. Medical signs also carried religious and planetary associations, such as theta, Mars, and Venus. Their meanings changed between manuscripts and institutions, so an abbreviation or emblem should be interpreted from its context.',
        questions: [q(14.8, 'medical-symbols-and-abbreviations', '1-3')],
      },
    ],
  },
  6: {
    title: 'Integumentary System',
    lessons: [
      {
        title: 'Skin, touch, and ancient anatomy',
        pages: ['13_9', '13_10', '13_11', '13_12', '13_13'],
        guide: 'Greek authors did not describe skin as one simple covering. Aristotle treated it as earthy in composition; Galen emphasized the hand and skin as instruments of touch. Greek derma could refer to skin, hide, or leather, while other words distinguished flesh and outer tissue. The Latin tunica, first a short-sleeved garment under a toga, became a name for a body covering. Galen’s account sits within a purposeful model of the body, where structures are explained by what they do. These ancient models predate microscopy and modern cell biology. The chapter opens with the modern picture for comparison: skin has three layers (epidermis, dermis or corium, and hypodermis), and melanocytes in the lowest epidermal layer, the stratum basale, make the pigment melanin. English “skin” comes from an Old Norse word for animal hide, much as derma could mean hide. Aristotle’s theory that skin and its analogs are earthy has been disproven, yet modern science does find that outer skin, hair, nails, hooves, and talons share the protein keratin.',
        questions: [
          q(7.8, 'skin-and-derma', '1-3,18-19'),
          q(14.8, 'skin-history', '1-3,6'),
          q(0, 'science', '24-28,31-33'),
          q(0, 'origins', '140,220'),
        ],
      },
      {
        title: 'Ulcers, skin disease, and ancient terminology',
        pages: ['14_6', '14_7', '14_8', '14_9', '14_10'],
        guide: 'Hippocratic writing on ulcers describes visible lesions and their course, while later Greek and Roman authors built more specialized vocabularies for skin diseases. Celsus distinguished visible forms of vitiligo and recorded terms for redness, whiteness, and pigment. Greek words for a wound or skin change could cover a wider set of conditions than a modern diagnosis. Historical labels must be handled carefully: a familiar ancient name may describe a different condition from the modern diagnosis that inherited it. Before the 18th century, visible skin changes were mostly read as signs of an unseen internal condition; the idea that the skin is an organ with its own diseases is modern, with Lorry (1777), Alibert (1806), and Willan (1808) helping to found dermatology. On Ulcers used the broad word helkos for wounds, burns, and skin changes, weighed the color, shape, location, drainage, and swelling of a lesion, and treated by cleaning, bandaging, medication, diet, and surgery. It also favored bleeding old lesions and encouraging “healthy” pus, which was thought to be blood altered by heat (a belief that lasted into the 19th century), and its recipes mixed useful ingredients such as honey and wine with harmful ones such as copper oxide and fig latex, which actually slows clotting.',
        questions: [q(7.8, 'skin-and-derma', '5-8,11-13')],
      },
      {
        title: 'Skin color, medicine, and social prejudice',
        pages: ['14_18', '15_1', '15_2', '15_3'],
        guide: 'Ancient explanations of skin color mixed observation with theories about heat, climate, humors, and inherited traits. Later medical authors interpreted bodily difference through their own social categories, sometimes repeating racial or gender assumptions as if they were anatomy. Read the historical claims as evidence about the writers and their societies, not as valid biological rankings. Modern knowledge of pigmentation and skin structure developed through different methods and should not be collapsed into ancient speculation. Celsus used color as a diagnostic sign: a livid, hardened ulcer margin meant a wound was worsening, and erysipelas (erythros, red + pella, skin) was named for its redness. The pseudo-Aristotelian Physiognomonica read complexion as a sign of character and judged both very dark and very white people cowardly, placing courage in a middle color, yet it still used skin color to justify notions of male and racial superiority. Linnaeus later tied four human “species” to humoral temperaments, carrying that logic into modern taxonomy. The word “albino” comes from an 18th-century Portuguese word applied to Africans with vitiligo, not albinism.',
        questions: [],
        checks: [
          {
            prompt: 'Why should an ancient theory linking skin color to climate not be treated as a modern scientific explanation?',
            answer: 'It reflects the observations and assumptions available to ancient authors, not modern evidence about pigmentation.',
          },
          {
            prompt: 'Why does the Physiognomonica passage about dark and white complexions not show simple racial superiority of white skin?',
            answer: 'It calls both too-dark and too-white people cowards and places bravery in the middle color, but it still served as a biological justification for male and racial superiority by modern standards.',
          },
        ],
      },
      {
        title: 'From microscopy to dermatology',
        pages: ['15_5', '15_6', '15_7', '15_8', '15_9'],
        guide: 'Microscopy changed the study of skin by making hidden layers and cells visible. Marcello Malpighi described a pigmented layer, and the language of histology emerged as tissues became a distinct object of study. Robert Willan helped organize dermatology by describing skin diseases through consistent visible patterns in the early nineteenth century; Jean-Louis-Marc Alibert and other physicians developed classification systems. Such schemes advanced observation while also carrying the limits and biases of their period. Celsus’ skin disease names survive, but their meanings shifted. Elephantiasis described a deadly thickening of skin like an elephant’s, perhaps Hansen disease, whereas today it means swelling from lymphatic obstruction. Lepra (scaly) first named psoriasis-like scaling, not Hansen disease. Gangrene (“gnaws away”) and phagedena (“eats”) named spreading, putrid sores; impetigo (“to attack”) and eczema (“to boil out”) named sudden eruptions; cancer (crab) first meant spreading skin ulcers. Many of these names convey an attack on the body or a resemblance to an animal.',
        questions: [
          q(7.8, 'skin-and-derma', '4,14-17'),
          q(14.8, 'skin-history', '4-5'),
        ],
        checks: [
          {
            prompt: 'How did the ancient meaning of elephantiasis differ from its modern meaning?',
            answer: 'Ancient authors used it for a deadly disease that thickened the skin like an elephant’s and affected the whole body (possibly Hansen disease); today it means large swelling of the extremities from lymphatic obstruction, caused by filarial parasites or malignancies.',
          },
          {
            prompt: 'What did early Greek authors mean by lepra?',
            answer: 'Scaly or plaque-like conditions such as psoriasis, not Hansen disease; lepra and elephantiasis became synonyms only in late antiquity, and lepra later became the preferred term.',
          },
        ],
      },
      {
        title: 'Cosmetics, reconstructive surgery, and body ideals',
        pages: ['15_25', '15_26', '15_27', '16_1', '16_2'],
        guide: 'Cosmetic practices connected medicine with social ideas about beauty. Galen preserved recipes and observations about hair and skin, while Cleopatra became associated with later traditions of cosmetics. Ancient surgical writers also described reconstructive skin flaps, including procedures for injuries of the nose. These accounts show technical knowledge and cultural ideals together; they should not be mistaken for modern cosmetic surgery or current standards of evidence. Hippocratic Diseases of Women II already gave remedies for hair loss and complexion changes. Ancient authors often blamed alopecia on a cold or dry head, though a recipe from Galen quoting Cleopatra’s Cosmetics may have rested on less rational ideas. Galen’s kosmetikos (restoring natural beauty) versus kommotikos (adornment) parallels the modern split of plastic surgery into reconstructive surgery and cosmetic surgery. Celsus described correcting mutilations of the nostrils, earlobes, and lips by drawing flaps of neighboring skin over the wound and suturing them, with semilunar cuts to relieve tension.',
        questions: [q(7.8, 'skin-and-derma', '9-10')],
      },
    ],
  },
  7: {
    title: 'Musculoskeletal System',
    lessons: [
      {
        title: 'Galen’s anatomy of bones and muscles',
        pages: ['16_5', '16_6', '16_7', '16_8', '16_9'],
        guide: 'Galen investigated muscles through animal anatomy and distinguished muscles that act under conscious control from those that do not. His descriptions became influential, although animal bodies sometimes led him to conclusions that did not fit human anatomy. The chapter’s terms for muscle and bone reflect both shape and motion, while later anatomical naming carried many Galenic ideas forward. The opening pages add that Greek medicine thought bones were the hardest, driest parts because they were mostly earth, and that Galen sorted joints into diarthrosis (visible motion) and synarthrosis (none) and described three kinds of symphysis: synchondrosis (cartilage), synsarkosis (flesh), and synneurosis (sinew). The word synovial (Latin ovum, “egg,” for egg-white-like joint fluid) is believed to have been coined by Paracelsus, and Demosthenes’ pebbles, told by Plutarch, is an early speech-therapy story tied to the word articulate.',
        questions: [q(7.8, 'galen-bones-muscles', '1-4')],
      },
      {
        title: 'Fractures, dislocations, and practical orthopedics',
        pages: ['16_20', '16_21', '18_10', '17_1'],
        guide: 'Hippocratic surgical writing describes reducing fractures and dislocations, applying traction, and using splints to hold a limb in position. Mochlion preserves descriptions of tools and mechanical methods. Pompeii’s medical instruments, buried in 79 CE, offer archaeological evidence that can be compared with written accounts. Ancient treatment relied on careful manipulation and prolonged support, without modern imaging, sterile technique, or anesthesia. In Bones for Beginners Galen surveyed the skeleton a capite ad calcem (“from head to heel”), gave the skull the most text, and named the back suture of the cranium the lamboeide for the Greek letter lambda; when no human skeleton was available he advised using an ape skeleton, probably the Barbary macaque.',
        questions: [],
        checks: [
          {
            prompt: 'What kinds of evidence help historians reconstruct ancient orthopedic treatment?',
            answer: 'Medical texts such as Mochlion, archaeological instruments, and descriptions of injuries and their treatment.',
          },
        ],
      },
      {
        title: 'Clubfoot, posture, and corrective devices',
        pages: ['18_10', '18_11', '19_2', '19_4', '19_5'],
        guide: 'Ancient descriptions include spinal curvature, hip dislocation, and clubfoot. Writers sometimes explained deformity through myth, including stories about Amazons, but myths are not clinical records. Practical devices and bandaging could support or gradually reposition a limb. The history of orthopedics therefore includes both observation and cultural stories about what counted as a normal body. Galen also explained muscle movement through the psychikon pneuma carried from the brain’s ventricles by the nerves, noting that cutting a nerve costs motion, tone, and sensation while tendon damage affects only movement; he compared the recurrent laryngeal nerve’s loop to the glossocomion, a traction device for reducing fractures. Hippocratic On Fractures distinguished closed from compound and comminuted fractures and used wooden-rod narthekes splints (an orthosis); an open reduction requires surgically cutting to reach the fracture, internal fixation uses screws or plates, and, without anesthesia or knowledge of infection, compound fractures often ended in fatal sepsis.',
        questions: [q(7.8, 'galen-bones-muscles', '5-7')],
        checks: [
          {
            prompt: 'What did Nicolas Andry’s 1741 work contribute to the history of orthopedics?',
            answer: 'It helped establish orthopedics as a named field and popularized the image of correcting a child’s crooked limb.',
          },
        ],
      },
      {
        title: 'Gout, necrosis, and the long history of bone disease',
        pages: ['19_6', '19_7', '19_8', '19_9', '19_10'],
        guide: 'Ancient physicians described gout, painful joints, and damaged bone using the concepts available to them. Galen linked symptoms to humoral imbalance; later writers revised these accounts as anatomy and pathology changed. A historical disease name may span several modern conditions, so compare symptoms and context before equating ancient terminology with a current diagnosis. On Joints describes reducing a dislocated shoulder with the hand, heel, pole, ladder, or Thessalian chair, and its tools have modern counterparts: the mochlos (lever) resembles the bone lever, the ostagra the bone forceps, and the scamnon, the “Hippocratic Bench,” applied traction; olisthanon (“to slip”) gave -OLISTHESIS, and an unreduced hip dislocation in a growing child was said to leave the muscles weaker and the bones shorter.',
        questions: [],
        checks: [
          {
            prompt: 'Why can an ancient disease label not automatically be translated into one modern diagnosis?',
            answer: 'Its meaning, observed symptoms, and explanatory theory may differ from modern diagnostic categories.',
          },
        ],
      },
    ],
  },
  8: {
    title: 'Cardiovascular System, Blood, and Lymph',
    lessons: [
      {
        title: 'Pulse, blood, and the Alexandrian physicians',
        pages: ['20_6', '20_7', '20_8', '20_9'],
        guide: 'Herophilus studied the pulse in Alexandria, but the report that he timed it with a water clock comes only from Marcellinus (2nd century AD) and is unverifiable, so scholars treat it cautiously. On these pages Galen’s model treats venous blood, made from food in the liver, as nourishment for the parts, while arterial blood, made in the left ventricle where innate heat rarefies venous blood that seeps through pores in the septum, carries pneuma and warmth; Harvey’s 1628 experiments (about 540 pounds of blood per hour, and venous valves that let blood pass only toward the heart) later replaced this outward-only flow with a continuous circuit. Blood also carried religious and symbolic meaning: ancient communities used it in sacrifice, healing, and rites such as the taurobolium associated with Cybele. These practices belong to different settings and should not be collapsed into one medical theory. The history of blood includes bodily observation as well as ritual meaning.',
        questions: [q(9.8, 'galen-blood', '1-3')],
        checks: [
          {
            prompt: 'Why do scholars treat the story of Herophilus timing the pulse with a water clock cautiously?',
            answer: 'It rests only on Marcellinus (2nd century AD) and cannot be verified, although water clocks did exist around 325 BC.',
            explanation: 'Herophilus is still credited with classifying pulses by rhythm, size, speed, and strength. Source: 21_11.',
          },
          {
            prompt: 'What did Harvey’s calculation of about 540 pounds of blood per hour show against Galen’s model?',
            answer: 'Venous blood could not be made continually from food (a person would have to eat 540 pounds an hour), so blood must circulate.',
            explanation: 'He took 2 ounces per left-ventricular contraction at about 72 beats a minute. Source: 20_12.',
          },
        ],
      },
      {
        title: 'Seasons, humors, and Galen’s bloodletting',
        pages: ['21_9', '21_10', '21_11', '22_1', '22_2'],
        guide: 'Hippocratic writings connect some illnesses with seasonal patterns and describe blood alongside phlegm and bile. Galen systematized humoral medicine, and later physicians used the model to guide bloodletting and venesection. The four-humor scheme was influential for centuries but did not describe blood circulation in the modern physiological sense. Its later medical authority came from teaching traditions as well as clinical practice. The pages on the pulse add that Erasistratus held that arteries contained only pneuma and explained blood from a cut artery by horror vacui (blood drawn in from the veins through supposed anastomoses), that Galen named pulses vividly (myrmekizon, “ant-like,” for a rapid feeble pulse; dorkadizon, “capering” like a deer, for an irregular one), and that the legend of Erasistratus reading Prince Antiochus’ lovesickness from his pulse was not backed by any pulse Galen considered specific to it.',
        questions: [q(9.8, 'galen-blood', '4-8')],
      },
      {
        title: 'Blood in worship, poetry, and medical memory',
        pages: ['22_17', '22_18', '22_19', '22_20'],
        guide: 'The book places bloodletting beside religious ceremonies and literary references to show how bodily substances carried several kinds of meaning. Prudentius described the taurobolium, while later writers debated the ritual’s power and purpose. Such texts are evidence for cultural interpretation rather than direct measurement of medical outcomes. Within the book’s account, the four-humor scheme (phlegm with winter, blood with moist spring, bile with summer, black bile with autumn) appears only in On the Nature of Man, so calling it simply Hippocratic is a mistake, and venesection was one remedy among many, used as an evacuation of peccant blood or as a diversion of flow, with regimen often preferred and the followers of Erasistratus not practicing it.',
        questions: [],
        checks: [
          {
            prompt: 'What does a literary account of the taurobolium tell us most directly?',
            answer: 'How a writer represented and interpreted the ritual, rather than a medical effect proven by experiment.',
          },
        ],
      },
    ],
  },
  9: {
    title: 'Respiratory System',
    lessons: [
      {
        title: 'Breath, lungs, and ancient explanations',
        pages: ['24_4', '24_5', '24_6', '24_7'],
        guide: 'Ancient physicians recognized breathing as essential to life but explained it through frameworks such as pneuma, heat, and bodily balance. Greek terms for breath and spirit overlapped, leaving traces in later medical vocabulary. The historical models did not include modern oxygen exchange or germ theory, even when an observation about breathing was accurate. Galen listed rival theories: Asclepiades said respiration generates the soul, Praxagoras said it strengthens the soul, and Philistion and Diocles said it cools the innate heat. Aristotle agreed with the cooling view, likening the lungs to bellows that keep the heart’s heat in check; because only humans have a rational faculty, he reasoned they have the hottest hearts and need blood-filled lungs to cool them, an ordering that fed the hierarchical Scala Naturae with humans at the top. Observing death tied breath, life, and heat together, and the fall in body temperature after death is still called algor mortis.',
        questions: [q(9.8, 'respiration', '1-3'), q(9.75, 'ancient-respiration-theories', '1-6')],
      },
      {
        title: 'Stethoscope, auscultation, and tuberculosis',
        pages: ['25_6', '25_7', '26_1', '26_2', '26_3', '26_4'],
        guide: 'In 1816, René Laënnec developed the stethoscope after examining a patient and comparing sounds heard through a rolled sheet with findings at autopsy. The instrument made auscultation more systematic and helped physicians describe chest sounds. In 1882, Robert Koch identified the bacillus that causes tuberculosis. The disease had earlier names such as phthisis, reflecting its wasting symptoms before its infectious cause was established. These pages also cover the ancient vocabulary of air: Anaximenes tied aer, pneuma, and the soul together, Empedocles named four elements, Aristotle paired air with the qualities wet and hot, and aither (from aithein, “to burn, shine”) was his unchanging fifth element. William T.G. Morton used ether for dental anesthesia in 1842, and Lavoisier named oxygen in 1790 because he wrongly believed it was essential to forming acids. The Hippocratic treatise Disease II describes empyema: the physician shook the seated patient by the shoulders and listened to learn which side held the pus, then incised low on that side, drained it, and judged the outcome by the pus (white, clean, and blood-streaked was favorable). Laënnec, in 1816, rolled a quire of paper into a cylinder to listen to a young woman whose heart sounds percussion could not reveal and whom it was improper to examine by direct ear contact; his 1819 De l’auscultation médiate made listening through an instrument standard, although “stethoscope” is a misnomer since -scope implies looking.',
        questions: [q(9.8, 'respiration', '4-7'), q(9.75, 'ancient-respiration-theories', '7-10'), q(9.75, 'respiratory-pathology-and-diagnosis', '14-16,21-23')],
        checks: [
          {
            prompt: 'How did Laënnec connect a patient’s chest sounds with the stethoscope’s development?',
            answer: 'He used a rolled sheet to listen indirectly, then compared what he heard with findings after death.',
          },
        ],
      },
      {
        title: 'From phthisis to infectious disease',
        pages: ['26_5', '26_6', '26_11'],
        guide: 'The older word phthisis described wasting and could refer to more than one disease. Nineteenth-century clinical observation, pathology, and bacteriology gradually distinguished tuberculosis as a particular infectious illness. This history shows why disease names should be read in context: a symptom-based label may not identify the same cause as a modern diagnosis. Tuberculosis itself comes from the tubercle (Latin tuber, “hump, knob, swelling”), and before Koch’s 1882 discovery the term could cover any disease marked by tubercles. The Hippocratic drainage of empyema probably did more harm than good, since physicians knew nothing of bacterial infection and the opening could cause a pneumothorax; wine-and-oil infusions resemble a lavage, for which modern terms use -CLYSIS, and modern thoracocentesis and thoracostomy are the descendants of draining the pleural space.',
        questions: [q(9.75, 'respiratory-pathology-and-diagnosis', '8,17-18')],
        checks: [
          {
            prompt: 'Why did the older term phthisis not identify tuberculosis as precisely as the modern name?',
            answer: 'It described wasting illness by its symptoms before the specific infectious cause was known.',
          },
        ],
      },
    ],
  },
  10: {
    title: 'Nervous System and Psychology',
    lessons: [
      {
        title: 'The ventricles, pneuma, and the seat of thought',
        pages: ['26_19', '26_20', '26_21', '26_22'],
        guide: 'Galen connected the brain’s ventricles with psychic pneuma and mental functions. Aristotle placed greater importance on the heart, showing that ancient thinkers disagreed about where perception and thought belonged. The Greek psyche could mean breath, life, soul, mind, or understanding. These accounts join anatomy with philosophy and do not match modern neurological models. Galen counted three ventricles, lumping the two lateral ones into an anterior ventricle, so his middle ventricle is our third and his posterior ventricle our fourth; he reported that incising the posterior ventricle harmed an animal most, with loss of sensation, motion, and consciousness. Modern “brain mapping” instead locates function in the cerebrum, using fMRI (activity seen while a person performs a task) or quantitative EEG (electrical activity of parts of the cerebrum), although the chapter notes these methods have methodological and theoretical limits.',
        questions: [q(11.8, 'ventricles-and-mind', '1-2')],
      },
      {
        title: 'Celsus, Galen, and ancient descriptions of mental illness',
        pages: ['29_15', '29_16', '29_17', '29_18'],
        guide: 'Celsus used terms such as insania and described disturbances through behavior, sleep, and bodily symptoms. Galen distinguished suffering from error and connected emotional states with bodily conditions. Ancient authors used categories such as melancholia and mania, but those words shifted across centuries. Their accounts offer evidence about how people interpreted distress, not a set of modern psychiatric diagnoses. Celsus’ insania (“unhealthy”) was not localized to one body part, and he sorted it by duration as acute (phrenitis), longer (melancholia), and longest (mania). Galen separated a pathos (an irrational impulse such as anger or envy) from a hamartia (an error of reasoning or false opinion, not Christian “sin”) and advised awareness, a mentor, and self-monitoring for the former, which resembles modern talk therapy. Psychology (study of normal and abnormal mental processes) and psychiatry (medical treatment, including drugs) both come from PSYCH, “mind.”',
        questions: [q(11.8, 'ventricles-and-mind', '3-5')],
      },
      {
        title: 'Melancholy, temperament, and the long history of diagnosis',
        pages: ['29_18', '30_1', '30_2', '30_3', '30_4'],
        guide: 'Humoral explanations linked melancholy with black bile, while Aristotle’s Problemata associated melancholy with exceptional intellectual ability. Rufus of Ephesus and later physicians elaborated these ideas. Robert Burton’s Anatomy of Melancholy (1638) gathered medical, literary, and moral accounts; William Cullen used neurosis in 1769; Karl Kahlbaum described catatonia in 1874. Each term belongs to a specific medical setting and should not be treated as timeless. Aristotle’s Problemata XXX.1 suggested that a balance of melancholy’s hot and cold qualities could yield “genius,” and Rufus linked melancholy to fear, hallucinations, and even lovesickness. Paulus of Aegina (7th century AD) blamed lycanthropy on black bile, and hypochondriasis (“under the cartilage”) points to the spleen, thought to produce black bile. Temperament comes from Latin temperamentum, “proper proportion of things mixed together”; humors were tied to the seasons (cold, dry autumn with black bile), birth stars, and the modern terms choleric, phlegmatic, sanguine, and melancholic.',
        questions: [],
        checks: [
          {
            prompt: 'What is gained by placing words such as melancholy, neurosis, and catatonia in their dates and medical settings?',
            answer: 'It shows that diagnostic categories and their meanings changed rather than describing one unchanging condition.',
          },
        ],
      },
      {
        title: 'Psyche, emotion, and self-observation',
        pages: ['30_5', '30_6', '30_7'],
        guide: 'The history of psychology is also a history of how people explained inner experience. Ancient accounts used bodily balance, pneuma, and philosophical ideas about the soul; later traditions made observation and classification more systematic. Keeping those explanations distinct makes it possible to follow the history without treating ancient theories as current clinical fact. The same pages note that psychosis was introduced by Carl Canstatt in 1841 (PSYCH, “mind”) after Cullen’s neurosis (1769, from NEUR, “nerve”), that PHREN means both “mind” and “diaphragm” because the Greeks placed emotion in the midriff, and that neuroticism is a separate Big Five personality trait, not a synonym for neurosis.',
        questions: [],
        checks: [
          {
            prompt: 'Which ancient explanations in this chapter differ most from modern psychology?',
            answer: 'The use of humors, pneuma, and a single bodily seat of mental functions as complete explanations of thought and emotion.',
          },
        ],
      },
    ],
  },
  11: {
    title: 'Eye, Ear, and Special Senses',
    lessons: [
      {
        title: 'Aristotle’s hierarchy and coordination of the senses',
        pages: ['30_20', '30_21', '30_22', '31_1', '31_2', '31_3'],
        guide: 'Aristotle compared the senses and treated sight and hearing as especially important for knowledge and communication. He described koine aisthesis, or common sense, as a capacity that coordinates sensations rather than as an additional sense organ. His account connects the sensory system to questions about intelligence, speech, and how animals experience their environment. Modern theories use a different physiological framework but still study how signals are integrated. He also held that sight, hearing, and smell work through external media (the visible/clear, air, and water or air), while touch and taste work by direct contact; that every animal has touch, the most primitive sense, because a body is tangible; and that only humans have the intellectual part of the soul that turns sensation into true knowledge. Sight ranks first for perceiving the common sensibles (figure, magnitude, motion, number), but hearing contributes most to intelligence because rational discourse is audible.',
        questions: [q(11.8, 'senses-and-glands', '1-3'), q(11.75, 'aristotle-senses-details', '1-4')],
        checks: [
          {
            prompt: 'In Aristotle’s account, what did common sense do?',
            answer: 'It coordinated information from the separate senses.',
          },
        ],
      },
      {
        title: 'Sight, hearing, touch, and the language of perception',
        pages: ['31_1', '31_2', '31_3', '31_4'],
        guide: 'Ancient discussions of perception ranked sight, hearing, touch, and taste in relation to learning and social life. The Greek aisthesis gave rise to words about sensation, while the idea of shared perception attempted to explain how a person recognizes one object through multiple senses. These philosophical categories shaped later writing even as anatomy and sensory science developed. In the Nicomachean Ethics Aristotle judged touch and taste inferior because their pleasures breed bodily appetites that distract from thought, yet he claimed humans excel all animals in touch because of how finely we discriminate sensations. Celsus (De medicina VI.7.1) treats the ears right after the eyes as next in value to eyesight, and a 2015 Max Planck study of 13 languages found vision terms most frequent everywhere but no fixed order after that, suggesting biology and culture both shape the hierarchy.',
        questions: [q(11.75, 'aristotle-senses-details', '5-8')],
      },
    ],
  },
  12: {
    title: 'Endocrine System',
    lessons: [
      {
        title: 'The pineal gland from ancient anatomy to Descartes',
        pages: ['33_8', '33_9', '33_10', '33_11', '33_12', '33_13'],
        guide: 'The pineal gland’s name comes from its pine-cone shape; ancient anatomists called it konarion. Galen rejected the idea that it controlled the flow of psychic pneuma, describing it instead as glandular tissue. Qusta ibn Luqa transmitted anatomical writing into Arabic. Descartes later proposed the pineal as a meeting point of mind and body, while Thomas Willis challenged that account. Each theory reflected the anatomy and philosophy of its period.',
        questions: [q(11.8, 'senses-and-glands', '4-5')],
      },
      {
        title: 'Glands, hormones, and the changing endocrine model',
        pages: ['34_1', '34_2', '34_3', '34_4', '34_5'],
        guide: 'Ancient writers used gland names and humoral explanations without a modern concept of hormones. William Bayliss and Ernest Starling’s work on secretin helped establish chemical signaling between organs: they discovered the first hormone, secretin, in 1902, and Starling used the term hormone for such chemical messengers. In 1958, melatonin’s discovery clarified an endocrine function of the pineal gland in circadian timing. These findings replaced older speculative accounts with experimental physiology. In their experiments on anesthetized dogs, Bayliss and Starling cut the nerves to the small intestine yet still produced pancreatic secretion, disproving Pavlov’s view of a neural reflex and isolating secretin; the Greek hormon (“that which sets in motion”) was used in the Hippocratic On Epidemics for a faculty or vital principle, not a chemical. Source: 34_1.',
        questions: [q(11.8, 'senses-and-glands', '6-7')],
        checks: [
          {
            prompt: 'What changed when secretin helped establish the idea of hormones?',
            answer: 'Researchers recognized chemical messengers carried between organs as a way the body coordinates function.',
          },
        ],
      },
      {
        title: 'Paradigms and the interpretation of body structures',
        pages: ['34_6', '34_7', '34_8', '34_9'],
        guide: 'Thomas Kuhn used paradigm shifts to describe changes in scientific frameworks; the duck-rabbit image illustrates how the same evidence can be seen differently under different assumptions. The pineal gland’s changing interpretations—from a conduit to a mind-body seat to an endocrine organ—make a case study in that process. A new framework needs evidence, but evidence is interpreted through the questions researchers are prepared to ask. In Kuhn’s scheme, “normal science” solves puzzles inside a paradigm until anomalies build into a crisis that leads to a revolution; the book argues that neither Galen’s aden theory nor Lerner’s melatonin finding was itself a revolution, because the real shift was the discovery of hormones. Source: 33_12, 33_13, 33_16, 34_1.',
        questions: [],
        checks: [
          {
            prompt: 'How does the pineal gland’s history illustrate a change in scientific framework?',
            answer: 'Its role was reinterpreted as anatomy, physiology, and experimental evidence changed.',
          },
          {
            prompt: 'Why did Galen reject the idea that the pineal gland regulates psychic pneuma like the pylorus?',
            answer: 'Its body and apex lie outside the ventricles and it cannot move itself; he saw nearby blood vessels as showing it was an aden (gland).',
            explanation: 'Source: 33_14, 33_15.',
          },
          {
            prompt: 'Why is the thymus gland not named for the herb thyme?',
            answer: 'Rufus of Ephesus and Galen linked its name to warty excrescences (Gr. thymos), not to thyme; THYM is a homomorph that also means emotion (thymos, soul).',
            explanation: 'Source: 34_9.',
          },
          {
            prompt: 'What do the names pituitary and thyroid preserve from ancient ideas and objects?',
            answer: 'Pituitary (L. pituitarius, “phlegm producing”) reflects Galen’s view of it as a drain for brain phlegm; thyroid comes from thureos, the oval shield of Hellenistic soldiers.',
            explanation: 'Source: 34_7.',
          },
        ],
      },
    ],
  },
  13: {
    title: 'Gastrointestinal System',
    lessons: [
      {
        title: 'The gut, emotion, and figures of speech',
        pages: ['35_10', '35_11', '35_12', '35_13', '35_14'],
        guide: 'Greek phrenes could refer to organs inside the chest and to a person’s thoughts or feelings. Expressions such as “gut feeling” preserve a bodily image; when speakers no longer notice the image, it becomes a dead metaphor. Ancient language therefore links anatomy with emotion in ways that survive in modern speech. A word’s metaphorical history can illuminate usage without making the metaphor a literal description of physiology. In Homer, phrenes can name a physical location near the heart or liver and also carry anger, distress, sorrow, or thought, which is why later commentators read it as the diaphragm, a reading the chapter calls anachronistic. The Greek splanchna (innards) also had a religious sense: splanchneuein meant both to eat a sacrificed animal’s innards and to prophesy from them, like Etruscan and Roman haruspicy and hepatoscopy, illustrated by the bronze Piacenza Liver. Idioms such as “lily-livered” draw on Galenic ideas in which the liver made blood and bile and blood shaped temperament, so the book warns that similar idioms do not mean the same physiology.',
        questions: [
          q(14.8, 'gut-figures-of-speech', '1-4'),
          q(0, 'origins', '277'),
        ],
      },
      {
        title: 'Digestion, diet, and the Hippocratic regimen',
        pages: ['36_15', '36_16', '37_1', '37_2', '37_3'],
        guide: 'Hippocratic medicine treated diaita, the whole regimen of food, drink, activity, and rest, as a central part of care. Ancient models of digestion described food being transformed and separated in the body, though they did not include modern enzymes or metabolism. Later physicians kept diet in practice while adding new anatomical and chemical explanations. The Greek word for digestion, pepsis, meant softening or ripening by heat (“coction”), and a second verb, sepein, meant to ferment or putrefy (the source of sepsis). By contrast, modern medicine uses diet mostly for prevention, and the chapter notes that medical students receive only about 11 hours of nutrition training while the registered dietitian nutritionist is the recognized diet expert.',
        questions: [],
        checks: [
          {
            prompt: 'What does Hippocratic diaita include beyond food alone?',
            answer: 'A broader regimen of drink, activity, rest, and daily routine.',
          },
        ],
      },
      {
        title: 'Food, grains, and ancient social life',
        pages: ['37_4', '37_5', '37_6', '37_7'],
        guide: 'The chapter connects digestion with the cultural history of food. Grain shaped daily diets in the ancient Mediterranean, while stories such as the Odyssey’s lotus eaters used food to explore memory and identity. Herodotus and other writers described customs that later readers interpreted through their own ideas about diet and civilization. Because ancient physicians likened digestion to heat acting on food, On Anatomy calls the stomach the “septic cavity,” and Hippocrates and Diocles disagreed whether the heat came from putrefaction or from innate bodily heat. On Ancient Medicine even traces medicine’s origin to modifying food for the sick, and On Nutrition counts breath as trophe for the lungs, each trophe needing a power (dynamis). Regimen II describes foods by such powers, for example cyceon, a barley drink whose “nourishing” quality thickens and “laxative” quality thins the body. The examples show that food history belongs to both medicine and social history. Herodotus (2.168) called humans siton edontes, “eaters of grain,” and the Greek parasitos, “one who eats at another’s table,” shares the root SIT, which Lucian mocked in his satire The Parasitic Art.',
        questions: [],
        checks: [
          {
            prompt: 'What can literary stories about food reveal that a physiological account cannot?',
            answer: 'They reveal cultural meanings and social ideas attached to eating.',
          },
        ],
      },
    ],
  },
  14: {
    title: 'Urinary System',
    lessons: [
      {
        title: 'Kidney physiology in Greek and Roman medicine',
        pages: ['38_13', '38_14', '38_15', '38_16'],
        guide: 'Ancient physicians knew the kidneys and urinary passages but disagreed about how urine formed. Erasistratus proposed a more mechanical account in which fluid moved downward; Galen described natural faculties that attracted and expelled urine. Asclepiades offered another approach to bodily function. These competing explanations show observation developing alongside philosophical assumptions about matter and purpose. Erasistratus’s followers relied on horror vacui and the heavier-fluid argument, which anticipate modern mechanism, while Galen’s kidney faculties are vitalist; Asclepiades, linked by Galen to atomists such as Epicurus, had drink turn to vapor and condense in the bladder, which fits modern materialism better. The chapter doubts that Galen’s ureter-ligation demonstration was a genuine experiment, since it aimed to prove what he already believed.',
        questions: [q(14.8, 'urinary-history', '1-2')],
      },
      {
        title: 'Uroscopy, Theophilus, and the urine flask',
        pages: ['39_9', '39_10', '39_11', '39_12'],
        guide: 'Uroscopy developed from observations of urine into a specialized diagnostic art. Theophilus, writing in the seventh century, produced a handbook that helped shape later Byzantine and Latin practice. Medieval physicians used a matula flask to inspect color and sediment, and the urine wheel organized interpretations by appearance. Such readings offered clues but also invited overconfident conclusions when signs were treated as a complete diagnosis. Hippocratic Aphorisms IV.72 and IV.76 already read urine color and contents as signs; Isaac Israeli’s Kitab al-Baul chart preceded the urine wheel, which typically showed about 20 colors, and Gilles de Corbeil’s 13th-century poem De urinis explained them through the belief that urine was a byproduct of the coction of blood and so tied to the humors.',
        questions: [q(14.8, 'urinary-history', '3-4')],
        checks: [
          {
            prompt: 'What does the urine wheel represent in the history of medicine?',
            answer: 'A structured medieval system for interpreting urine by its visible qualities.',
          },
        ],
      },
      {
        title: 'The Hippocratic Oath, bladder stones, and surgical specialization',
        pages: ['40_2', '40_3', '40_4', '40_5', '40_6', '40_7'],
        guide: 'The Hippocratic Oath invokes healing gods and establishes obligations to teachers, patients, and the medical community. Its restriction on cutting for bladder stones has been interpreted as a division of labor between physicians and specialist surgeons, although scholars debate that reading and the Oath’s authorship and reach. Celsus describes lithotomy as painful surgery performed without anesthesia. Ancient professional ethics must be read in their historical setting rather than as a single universal code. The chapter notes that Hippocratic authorship is unproven, that the earliest mention of swearing the Oath is in the anonymous Life of Hippocrates, and that its pledge to a teacher’s family suggests training opening to outsiders; Celsus limited lithotomy to boys of about 9 to 14 in spring, and the “destructive pessary” (phthorion) and poison clauses concern dangerous drugs.',
        questions: [q(14.8, 'urinary-history', '5-6')],
        checks: [
          {
            prompt: 'Why is the Oath’s restriction on cutting for bladder stones historically debated?',
            answer: 'It may indicate specialization, but the wording, authorship, and intended scope of the Oath are uncertain.',
          },
        ],
      },
    ],
  },
  15: {
    title: 'Male and Female Reproductive Systems',
    lessons: [
      {
        title: 'Penis terminology, circumcision, and cultural identity',
        pages: ['40_14', '40_15', '40_16', '40_17', '41_1'],
        guide: 'Latin penis first meant an animal’s tail; Celsus also used colis, “plant stalk,” while Greek phallos survives in medical vocabulary. Circumcision carried different meanings across Jewish, Greek, Roman, and Christian settings and was often used to mark cultural identity. Ancient authors also described eunuchs, Scythian practices, and phallic images, sometimes through hostile stereotypes. These sources reveal social boundaries as much as anatomy. Because circumcision marked Jewish identity, Celsus (De medicina VII.25) describes an operation to create a new foreskin “for the sake of what is fitting” (causa decorum), and I Maccabees tells of Jews stretching the skin with a weight to hide it.',
        questions: [q(15.8, 'reproductive-history', '1-4,12-14'), q(15.75, 'history-extras', '1-2')],
      },
      {
        title: 'Sex, gender, and ancient accounts of women’s bodies',
        pages: ['42_3', '42_4', '42_5', '42_7', '42_8', '42_10'],
        guide: 'Hippocratic and later writers explained women’s bodies through theories of moisture, menstruation, and bodily heat. Galen placed women on a colder and less fully developed position in a hierarchy of bodies, reflecting ancient assumptions rather than modern biology. Stories about Amazons have often been reshaped by later folk etymology; Greek art usually shows Amazons with both breasts. Robert Stoller’s twentieth-century distinction between sex and gender provides one modern lens for reading these earlier ideas. Galen described the female genitalia as the male parts turned inward, left inside because women are colder, and Vesalius’s Tabulae anatomicae sex still draws them as near-analogues. Hippocratic writers read the breasts as a sign of moist, soft bodies, and Airs, Waters, and Places says Sauromatae girls’ right breasts were cauterized so strength would pass to the right arm.',
        questions: [q(15.8, 'reproductive-history', '5-6,15'), q(15.75, 'history-extras', '9-11')],
      },
      {
        title: 'The wandering womb and the history of hysteria',
        pages: ['42_11', '42_12', '42_13', '42_14'],
        guide: 'Some Hippocratic authors described a uterus that could move through the body, associating it with dryness, sexual abstinence, and bodily imbalance. Aretaeus imagined the womb drawn toward pleasant smells and pressing on other organs; fumigation was one proposed treatment. These ideas helped shape the long history of hysteria and were also present in traditions beyond Greece, including Babylonian medicine. The history shows social beliefs about women influencing medical explanations. Hippocratic authors never actually used the verb “to wander” (planein); the uterus “turns,” “rushes,” or “clings,” and was said to move when dry toward moister organs, which made intercourse seem therapeutic. Medieval images show the womb with two horns (kerata), an idea the Hippocratic Superfetation linked to twins.',
        questions: [
          q(15.75, 'history-extras', '12-14'),
          q(15.8, 'reproductive-history', '16'),
          q(15.9, 'cram-ch15', '17'),
        ],
      },
      {
        title: 'Conception, pangenesis, and fetal development',
        pages: ['43_14', '43_15', '43_16'],
        guide: 'Ancient reproductive theories often used the image of seeds: Greek gone and sperma and Latin semen all carry that meaning. Pangenesis proposed that material from each parent’s body contributed to the child. Galen described development in stages, from congealing fluids to a formed infant, and associated the liver, heart, and brain with successive stages. These theories predate embryology but show sustained attempts to explain inheritance and development. In the two-seed account of On Seed, the parent whose gone was stronger or greater in volume determined both resemblance and the sex of the child, and Galen’s stage names (gone, kuema, embryon, paidion) served philosophical questions about semen and the soul rather than obstetric practice.',
        questions: [
          q(15.75, 'history-extras', '15-17'),
          q(15.8, 'reproductive-history', '7-11'),
          q(15.9, 'cram-ch15', '18'),
        ],
      },
      {
        title: 'Contraception, abortion, birth, and the value of infants',
        pages: ['43_16', '43_17', '43_18', '43_19', '43_20'],
        guide: 'Soranus distinguished a contraceptive, an abortive, and an expulsive remedy, separating prevention, ending a pregnancy, and inducing expulsion. His descriptions record ancient theories and risks, not modern reproductive science. Texts also discuss childbirth, birth defects, infant care, and exposure of children. Valentinian’s 374 CE prohibition on infanticide appears alongside Christian arguments about human value, showing how medicine, law, religion, and family life shaped one another. Soranus’ third category, the ekbolion, expelled a congealed seed; Roman law restricted abortion because it deprived the father of an heir and the state of a citizen, and parents, not the midwife, decided whether a newborn was reared. Amundsen contrasts the ancient view that human value is acquired with the Judeo-Christian imago Dei, and the obstetrix (“midwife,” from obstare, “to stand before”) gives obstetrics its root.',
        questions: [q(15.8, 'reproductive-history', '17-18'), q(15.75, 'history-extras', '18-22'), q(15.75, 'etymology-extras', '21-24')],
      },
    ],
  },
};


/** Turns the compact "1-6,38-39,105" question ranges of a reading into the quiz questions they name. */
function selectedQuestions(sources: QuestionSource[]): QuizQuestion[] {
  return sources.flatMap(([quizNumber, sectionId, spec]) => {
    const section = chapterByNumber(quizNumber)?.sections.find((candidate) => candidate.id === sectionId);
    if (!section) return [];
    const numbers = new Set<number>();
    for (const part of spec.split(',')) {
      const [start, end = start] = part.split('-').map(Number);
      for (let number = start; number <= end; number++) numbers.add(number);
    }
    return section.questions.filter((question) => numbers.has(question.number));
  });
}

/** One practice question: the prompt, then the answer hidden behind a native disclosure. */
function questionHtml(question: QuizQuestion, n: number): string {
  const answers = question.answers.length ? question.answers : question.tableAnswers ?? [];
  return '<li class="rd-q"><span class="rd-q-n" aria-hidden="true">' + n + '</span><div class="rd-q-body"><p class="rd-q-prompt">' + escapeHtml(question.prompt) + '</p>' +
    '<details class="rd-reveal"><summary class="button button--small">Reveal answer and explanation</summary><div class="rd-answer"><p><strong>Answer:</strong> ' +
    answers.map(escapeHtml).join(' · ') + '</p>' +
    (question.explanation ? '<p>' + escapeHtml(question.explanation) + '</p>' : '') +
    '</div></details></div></li>';
}

function guideQuestionHtml(question: GuideQuestion, n: number): string {
  return '<li class="rd-q"><span class="rd-q-n" aria-hidden="true">' + n + '</span><div class="rd-q-body"><p class="rd-q-prompt">' + escapeHtml(question.prompt) + '</p>' +
    '<details class="rd-reveal"><summary class="button button--small">Reveal answer</summary><div class="rd-answer"><p><strong>Answer:</strong> ' +
    escapeHtml(question.answer) + '</p>' +
    (question.explanation ? '<p>' + escapeHtml(question.explanation) + '</p>' : '') +
    '</div></details></div></li>';
}

/** A reading is one slab: a header that opens it, then the guide beside its book scans, then the questions. */
function lessonHtml(lesson: BookLesson, index: number, listen: boolean, id: string): string {
  const questions = selectedQuestions(lesson.questions);
  const guideQuestions = lesson.checks ?? [];
  const allQuestions = questions.map((x, i) => questionHtml(x, i + 1))
    .concat(guideQuestions.map((x, i) => guideQuestionHtml(x, questions.length + i + 1)));
  return '<details class="panel panel--flush rd-lesson" id="' + id + '"' + (index === 0 ? ' open' : '') + '>' +
    '<summary class="rd-lesson-head"><span class="rd-lesson-n" aria-hidden="true">' + (index + 1) + '</span>' +
    '<span class="rd-lesson-title"><span class="rd-lesson-kicker">Reading ' + (index + 1) +
    ': ' + lesson.pages.length + ' book scans, ' + allQuestions.length + ' questions</span>' +
    '<strong>' + escapeHtml(lesson.title) + '</strong></span><span class="rd-lesson-caret" aria-hidden="true"></span></summary>' +
    '<div class="rd-lesson-body"><div class="rd-text">' +
    (listen ? '<button type="button" class="button button--go rd-listen" data-listen="' +
      index + '">' + iconPlay + 'Listen to this reading</button>' : '') +
    (lesson.guide ? '<section class="rd-guide"><h3>Reading guide</h3><div class="reading"><p>' + escapeHtml(lesson.guide) + '</p></div></section>' : '') +
    (allQuestions.length ? '<section class="rd-questions"><h3>Questions for this reading</h3>' +
      '<ol class="rd-q-list">' + allQuestions.join('') + '</ol></section>' : '') +
    '</div><div class="rd-scans" role="group" aria-label="Selected book pages">' +
    lesson.pages.map((page) => {
      const url = '/book-pages/' + page + '.webp';
      return '<figure class="rd-fig"><div class="rd-scan" data-scan="' + page + '"><img src="' + url +
        '" alt="Book scan ' + page + '" loading="lazy" decoding="async" /></div><figcaption>Book scan ' +
        page + '</figcaption></figure>';
    }).join('') + '</div></div></details>';
}

type ReadingParagraph = { text: string; scan: string; bbox: BBox };

const readingId = (chapter: number, index: number): string => 'reading-' + chapter + '-' + index;

/** The OCR paragraphs of a reading's scans, in page order. A scan without text adds nothing. */
async function readingText(pages: string[]): Promise<ReadingParagraph[]> {
  const loaded = await Promise.all(pages.map((id) => {
    const [chunk, page] = id.split('_').map(Number);
    return loadBookPage('', chunk, page);
  }));
  return loaded.flatMap((page, at) => page?.paragraphs.map(({ text, bbox }) => ({ text, scan: pages[at], bbox })) ?? []);
}

/** Each reading's paragraphs once the player has loaded them, by reading id. Kept out here because a
 *  re-render hands the player fresh tracks while it plays on from the text it already has. */
const loadedReadings = new Map<string, ReadingParagraph[]>();
/** Scroll along's highlight over the paragraph being read; one, moved from scan to scan. */
let readingMark: HTMLElement | null = null;

/**
 * Scroll along: opens the reading, outlines the paragraph on its scan and scrolls it into view. When
 * the reading is not on this page, `jump` (a track that just started) goes to its chapter, whose
 * render shows it; otherwise the listener is left browsing.
 */
function followReading(id: string, href: string, paragraph: ReadingParagraph | null, jump: boolean): void {
  if (!paragraph) return readingMark?.remove();
  const lesson = document.getElementById(id) as HTMLDetailsElement | null;
  if (!lesson) {
    if (jump) location.hash = href;
    return;
  }
  const scan = lesson.querySelector<HTMLElement>('[data-scan="' + paragraph.scan + '"]');
  if (!scan) return;
  lesson.open = true;
  readingMark ??= Object.assign(document.createElement('div'), { className: 'rd-mark' });
  const [left, top, right, bottom] = paragraph.bbox.map((edge) => edge * 100);
  readingMark.style.cssText = 'left:' + left + '%;top:' + top + '%;width:' + (right - left) + '%;height:' + (bottom - top) + '%';
  scan.append(readingMark);
  const reveal = (): void => {
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (readingMark?.isConnected) readingMark.scrollIntoView({ block: 'center', behavior: smooth ? 'smooth' : 'auto' });
  };
  reveal();
  // Scans load lazily with no set height, so the mark moves as they arrive: aim again once each has.
  for (const img of lesson.querySelectorAll('img')) {
    if (img.complete) continue;
    img.loading = 'eager';
    img.addEventListener('load', reveal, { once: true });
  }
}

/** Fetches the quiz chapters a book's reading questions are drawn from. */
export const loadBookQuestions = (book: Record<number, BookChapter>): Promise<unknown> =>
  loadChapters([...new Set(Object.values(book).flatMap((c) => c.lessons.flatMap((l) => l.questions.map(([quiz]) => quiz))))]);

export function renderBookReadings(root: HTMLElement, book: Record<number, BookChapter>, requestedChapter: number, view: BookView): void {
  const chapterNumber = book[requestedChapter] ? requestedChapter : 1;
  const chapter = book[chapterNumber];
  const listen = !!view.listen && 'speechSynthesis' in window;
  const lessonCount = chapter.lessons.length;
  const readingTotal = (lesson: BookLesson): number => selectedQuestions(lesson.questions).length + (lesson.checks?.length ?? 0);
  root.innerHTML = '<div class="view view--wide rd-view">' +
    '<header class="sign"><div><p class="sign-where">Chapter ' + chapterNumber + ': ' + view.eyebrow + '</p>' +
    '<h1>' + escapeHtml(chapter.title) + '</h1>' +
    '<p>' + view.intro + '</p></div>' +
    '<div class="figure">' + flaps(lessonCount, 'md', lessonCount + (lessonCount === 1 ? ' reading' : ' readings')) + '<small>' + (lessonCount === 1 ? 'reading' : 'readings') + ' in this chapter</small></div></header>' +
    '<nav class="panel panel--snug rd-picker" aria-label="' + view.navLabel + '"><div class="tabs rd-seg">' +
    Object.keys(book).map(Number).map((number) => {
      const active = number === chapterNumber;
      return '<a href="' + view.route + number + '"' + (active ? ' aria-current="page"' : '') +
        '>Chapter ' + number + '</a>';
    }).join('') + '</div></nav>' +
    '<div class="rd-layout"><aside class="panel rd-index" aria-label="Readings in this chapter"><h2>In this chapter</h2><div class="board">' +
    chapter.lessons.map((lesson, index) =>
      '<button type="button" class="board-row rd-goto" data-goto="' + index + '"><span class="board-lead">' + (index + 1) + '</span>' +
      '<span class="board-main">' + escapeHtml(lesson.title) + '<small>' + lesson.pages.length + ' scans, ' + readingTotal(lesson) + ' questions</small></span></button>').join('') +
    '</div></aside><section class="rd-readings" aria-label="Chapter readings">' +
    chapter.lessons.map((lesson, index) => lessonHtml(lesson, index, listen, readingId(chapterNumber, index))).join('') +
    '</section></div></div>';
  // The side board jumps to a reading, opens it and moves focus there (a hash link would change the route).
  root.querySelector('.rd-index')!.addEventListener('click', (event) => {
    const index = (event.target as HTMLElement).closest<HTMLElement>('[data-goto]')?.dataset.goto;
    if (index === undefined) return;
    const lesson = document.getElementById(readingId(chapterNumber, Number(index))) as HTMLDetailsElement | null;
    if (!lesson) return;
    lesson.open = true;
    lesson.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    lesson.querySelector<HTMLElement>('summary')?.focus({ preventScroll: true });
  });
  root.querySelector('.rd-seg [aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  if (!listen) return;
  // The player lists every reading of the book by chapter, so it can move on without this page.
  const tracks: Track[] = Object.entries(book).flatMap(([number, { lessons }]) => lessons.map((lesson, index) => {
    const id = readingId(Number(number), index);
    return {
      group: 'Chapter ' + number,
      title: lesson.title,
      load: async () => {
        const paragraphs = await readingText(lesson.pages);
        loadedReadings.set(id, paragraphs);
        return paragraphs.map((paragraph) => paragraph.text);
      },
      follow: (paragraph: number | null, jump: boolean) =>
        followReading(id, view.route + number, paragraph === null ? null : loadedReadings.get(id)?.[paragraph] ?? null, jump),
    };
  }));
  const firstTrack = Object.keys(book).map(Number).filter((number) => number < chapterNumber)
    .reduce((count, number) => count + book[number].lessons.length, 0);
  root.querySelector('.rd-readings')!.addEventListener('click', (event) => {
    const index = (event.target as HTMLElement).closest<HTMLElement>('[data-listen]')?.dataset.listen;
    if (index !== undefined) openReader(tracks, firstTrack + Number(index), true);
  });
  openReader(tracks, firstTrack, false);
}

export async function renderHistory(root: HTMLElement, requestedChapter: number): Promise<void> {
  await loadBookQuestions(HISTORY_BOOK);
  renderBookReadings(root, HISTORY_BOOK, requestedChapter, {
    route: '#/history/',
    eyebrow: 'Book-grounded learning',
    intro: 'Study selected scans from this printed book chapter, read the guide, then answer questions tied to the reading. Scan labels are source-file references; open an image to inspect the full page. Answers remain hidden until you reveal them.',
    navLabel: 'Book history chapters',
    listen: true,
  });
}
