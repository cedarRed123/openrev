export interface Drill {
  id: string;
  prompt: string;
  answers: string[];
  hint: string;
  explanation: string;
}
export interface Lesson {
  id: string;
  title: string;
  source: string;
  teaching: string[];
  example: string;
  drills: Drill[];
}
function drills(rows: string[][]): Drill[] {
  return rows.map(([prompt, answer, hint, explanation], i) => ({ id: String(i + 1), prompt: prompt!, answers: answer!.split('|'), hint: hint!, explanation: explanation! }));
}
export const ALPHABET = [
  ['Α α','alpha','a'],['Β β','beta','b'],['Γ γ','gamma','g'],['Δ δ','delta','d'],
  ['Ε ε','epsilon','e'],['Ζ ζ','zeta','z'],['Η η','eta','e'],['Θ θ','theta','th'],
  ['Ι ι','iota','i'],['Κ κ','kappa','k / c'],['Λ λ','lambda','l'],['Μ μ','mu','m'],
  ['Ν ν','nu','n'],['Ξ ξ','xi','x'],['Ο ο','omicron','o'],['Π π','pi','p'],
  ['Ρ ρ','rho','r / initial rh'],['Σ σ ς','sigma','s'],['Τ τ','tau','t'],['Υ υ','upsilon','y / u'],
  ['Φ φ','phi','ph'],['Χ χ','chi','ch'],['Ψ ψ','psi','ps'],['Ω ω','omega','o'],
];
export const TRANSLITERATION: Lesson[] = [
  {
    id: 'alphabet', title: '1. Read the Greek alphabet', source: 'Book 3.pdf, scan pages 3–8 (textbook Chapter 2).',
    teaching: ['Transliteration represents letters in another writing system; translation gives the meaning. Greek βίος becomes bios by transliteration and life by translation.', 'Learn the 24 letters below. Sigma has two lowercase shapes: σ inside a word and ς at the end. Eta and omega are conventionally long vowels, but medical spelling usually does not mark their length.', 'Several Greek letters need two English letters: θ → th, φ → ph, χ → ch, ψ → ps. These are spelling equivalents; English medical pronunciation is a separate step.'],
    example: 'θώραξ → θ + ω + ρ + α + ξ → th + o + r + a + x → thorax. Meaning: chest.',
    drills: [...ALPHABET.map(([letters, name, value], i) => ({ id: `letter-${i}`, prompt: `Transliterate ${letters} (${name}). Give one standard spelling.`, answers: value!.replace('initial ', '').split(' / '), hint: `Find ${name} in the alphabet chart.`, explanation: `${letters} is ${name}: ${value}.` })), ...drills([
      ['Transliterate βίος.','bios','Read β as b; ignore the accent for this exercise.','β + ι + ο + ς gives b + i + o + s: bios (life).'],
      ['Transliterate θώραξ.','thorax','θ uses two English letters.','θ → th; ω → o; ρ → r; ξ → x. Thorax means chest.'],
      ['Transliterate ψυχή using y for υ.','psyche','ψ is ps and χ is ch.','ψ + υ + χ + η → ps + y + ch + e. Psyche means mind or soul.'],
      ['Transliterate γλῶττα.','glotta','Double τ stays double t.','γλῶττα → glotta, tongue.'],
      ['Transliterate χολέρα.','cholera','χ is ch.','χολέρα → cholera. Its ancient disease meaning is not a modern diagnosis.'],
      ['Transliterate δέρμα.','derma','A rho inside this word is r.','δέρμα → derma, skin or hide.'],
    ]).map(d => ({...d, id: `word-${d.id}`}))],
  },
  {
    id: 'breathing', title: '2. Breathing marks and spelling variants', source: 'Book 3.pdf, scan pages 5–7.',
    teaching: ['A rough breathing mark at the start of a Greek word adds h: ἧπαρ → hepar. Initial rough rho becomes rh, as in rhis; internal rho is normally r.', 'The medical suffixes -rrhaphy, -rrhea, -rrhage and -rrhexis retain rrh inside compounds.', 'Kappa can appear as k or c; upsilon as y or u. Ei can appear as ei or i, and ou as ou or u. Greek ai/oi commonly become ae/oe in scientific Latin and British spellings, then e in American spellings.'],
    example: 'χείρ → cheir (direct spelling); the same hand element appears in chiro- and cheiro-. Do not assume every theoretically possible spelling is a standard medical word.',
    drills: drills([
      ['Transliterate ἧπαρ, retaining the rough breathing.','hepar','Start with h.','Rough breathing adds h: hepar, liver.'],
      ['Transliterate ῥίς.','rhis','Initial rho has rough breathing.','Initial rough rho becomes rh: rhis, nose.'],
      ['Give the alternative to k for Greek kappa.','c','Compare leukemia and leucine.','Kappa may become c in Latinized spellings.'],
      ['Give the alternative to y for Greek upsilon.','u','Compare glycogen and glucose.','Upsilon gives y or u in established medical spellings.'],
      ['Convert British anaemia to its American spelling.','anemia','ae becomes e.','Anemia is the American form; anaemia retains ae.'],
      ['Convert British diarrhoea to its American spelling.','diarrhea','oe becomes e.','Diarrhea simplifies oe, while retaining rrh.'],
      ['In micropus, which letter represents the ou of Greek pous?','u','Read the last three letters.','Greek ou is represented by u here; xanthopous retains ou.'],
      ['Complete the suffix meaning suture: -____.','rrhaphy','Retain the double r and h.','-rrhaphy is a compound-medical spelling exception to simple internal r.'],
    ]),
  },
  {
    id: 'latinization', title: '3. Turn Greek spellings into Latin forms', source: 'Book 1.pdf, scan pages 5–7; 3.pdf, pages 5–7; 6.pdf, pages 3–4.',
    teaching: ['Latin already uses the alphabet underlying English. Here the task is recognizing Latin spelling and endings, rather than converting it to a different alphabet.', 'Latinization may change Greek -os to Latin -us and Greek -on to Latin -um. Latinized words then follow Latin grammar. Some terms retain Greek endings: ganglion has nominative plural ganglia.', 'Greek third-declension nouns may need a Latin genitive: hepar, hepatos becomes hepar, hepatis; thorax, thorakos becomes thorax, thoracis.', 'English derivatives may drop endings (ocularis → ocular, fibrilla → fibril). Scientific Latin retains the endings needed for grammar. Replacing a Greek term with a Latin synonym is translation, not letter-for-letter transliteration.'],
    example: 'βραχίων → brachion → brachium. First convert the letters, then adapt the ending. The Latin plural is brachia.',
    drills: drills([
      ['Latinize Greek karpos by changing -os to -us.','carpus|karpus','The standard anatomical form uses c for k.','Carpus is the standard anatomical Latin spelling; karpus demonstrates the ending change only.'],
      ['Give the standard anatomical Latin form of brachion.','brachium','Replace the ending with -um.','Brachion becomes brachium, a second-declension neuter.'],
      ['Latinize perikardion to the standard medical spelling.','pericardium','Both k letters become c; -on becomes -um.','Perikardion → pericardium.'],
      ['Latinize strabismos.','strabismus','Change the final -os.','Strabismos → strabismus.'],
      ['Change Greek hepatos to its Latin genitive.','hepatis','Keep hepat- and add -is.','Hepar has genitive hepatos in Greek and hepatis in Latin.'],
      ['Give the Latin genitive corresponding to Greek thorakos.','thoracis','Use thorac- plus -is.','Latin thorax, thoracis uses a Latin third-declension genitive.'],
      ['Give the nominative plural of ganglion.','ganglia','The Greek-looking singular has a neuter Latin plural.','Ganglion retains -on, but its nominative plural is ganglia.'],
      ['Make the English derivative from ocularis by dropping -is.','ocular','Keep ocular-.','Ocular is an English derivative; ocularis remains a Latin adjective.'],
      ['Convert Latin caecalis to the American English adjective.','cecal','Simplify ae and drop -is.','Caecalis → cecal; British spelling may retain caecal.'],
      ['Replacing enkephalos with cerebrum is translation or transliteration?','translation','The words share a meaning, not letters.','Both refer to the brain; replacing one with its synonym is translation.'],
    ]),
  },
  {
    id: 'stems', title: '4. Find the stem and build a medical term', source: 'Book 2.pdf, scan pages 10–18; 5.pdf, pages 7–9; 6.pdf, pages 3–4.',
    teaching: ['Read both dictionary forms. The nominative names the thing; the genitive often exposes the stem hidden by the nominative.', 'Remove the genitive ending appropriate to that language and declension. Latin corporis minus -is gives corpor-. Greek somatos minus -os gives somat-.', 'A root plus a connecting vowel is a combining form. Connect roots with a vowel (often o); usually omit that vowel before a vowel-initial suffix. Joining two roots can retain o before a vowel.', 'Use these steps with the vocabulary in every book chapter: identify the language, read the dictionary forms, find the stem, then choose the attested medical spelling. The Word bank provides the full imported vocabulary for further practice.'],
    example: 'Greek ἧπαρ → hepar; genitive hepatos → hepat-; hepat- + -itis → hepatitis. No connecting o is needed before -itis.',
    drills: drills([
      ['Find the stem of corpus, corporis. Omit the hyphen.','corpor','Remove Latin -is from the second form.','Corporis − is = corpor-.'],
      ['Find the stem of Greek soma, somatos.','somat','Remove Greek -os.','Somatos − os = somat-.'],
      ['Find the stem of Greek derma, dermatos.','dermat','Use the genitive.','Dermatos reveals dermat-, as in dermatitis.'],
      ['Find the stem of Greek hepar, hepatos.','hepat','The nominative hides the t.','Hepatos reveals hepat-, as in hepatitis.'],
      ['Find the stem of Latin os, ossis (bone).','oss','Remove -is.','Ossis gives oss-. Os, oris (mouth) is a different noun.'],
      ['Find the stem of Latin os, oris (mouth).','or','Use oris, not ossis.','Oris gives or-, as in oral.'],
      ['Join HEPAT + ITIS.','hepatitis','The suffix begins with a vowel.','Hepatitis omits the connecting vowel before -itis.'],
      ['Join HEPAT + O + ENTER + ITIS.','hepatoenteritis','Retain o between the two roots.','Hepatoenteritis retains o between hepat- and enter-.'],
      ['Join PARA + ENTER + AL using elision.','parenteral','Drop the final a in para-.','Parenteral illustrates prefix-vowel elision.'],
      ['Join SYN + BI + OSIS using assimilation.','symbiosis','n changes to m before b.','Symbiosis illustrates consonant assimilation.'],
    ]),
  },
  {
    id: 'diagnostic-surgical', title: '5. Diagnostic signs and surgical terms', source: 'Ch. 3 In a nutshell.pptx (its slides identify the material as Chapter 4); textbook Chapter 4 review and Test 2 review.',
    teaching: ['A prognosis predicts the likely course or outcome of a disease. Acute describes a rapid onset; chronic describes a long-lasting condition.', 'Four classic signs of inflammation are rubor (redness), tumor (swelling), calor (heat), and dolor (pain). These are terms to interpret, not a diagnosis by themselves.', 'Surgical suffixes tell what procedure is performed: -tomy incision, -ectomy removal, -plasty reconstruction, -centesis puncture (often to withdraw fluid), -stomy creation of an opening, -rrhaphy suturing, and -pexy fixation.'],
    example: 'Rhinoplasty combines rhin/o (nose) with -plasty (surgical reconstruction): reconstruction of the nose. A rhinitis or an incision would describe something different.',
    drills: drills([
      ['Rubor means which sign?', 'redness|red', 'Think of the classic four signs of inflammation.', 'Rubor means redness.'],
      ['Tumor means which sign in the classic inflammation list?', 'swelling', 'Here it names a sign, not necessarily a neoplasm.', 'Tumor means swelling in the classic signs: rubor, tumor, calor, dolor.'],
      ['Calor means which sign?', 'heat', 'The Latin word is related to caloric.', 'Calor means heat.'],
      ['Dolor means which sign?', 'pain', 'This is the root in analgesia-related terminology.', 'Dolor means pain.'],
      ['A condition with a sudden or rapid onset is described as acute or chronic?', 'acute', 'Chronic describes a long-lasting condition.', 'Acute refers to rapid onset; chronic refers to long duration.'],
      ['A prediction of the likely course or outcome of disease is a diagnosis or a prognosis?', 'prognosis', 'Choose the term about what is likely to happen.', 'Prognosis is a prediction of the likely course or outcome.'],
      ['Which suffix means surgical incision into?', '-tomy|tomy', 'It names cutting into tissue.', '-tomy means an incision into; -ectomy means removal.'],
      ['Which suffix means surgical removal or excision?', '-ectomy|ectomy', 'Compare with -tomy, which means incision.', '-ectomy means surgical excision or removal.'],
      ['Which suffix means surgical reconstruction?', '-plasty|plasty', 'It appears in rhinoplasty.', '-plasty means surgical reconstruction.'],
      ['Which suffix means puncture, often to withdraw fluid?', '-centesis|centesis', 'The chapter example is paracentesis.', '-centesis means surgical puncture, often with aspiration.'],
      ['Which suffix means creation of an opening?', '-stomy|stomy', 'Differentiate it from -tomy (incision).', '-stomy means creating an opening.'],
      ['Which suffix means suturing?', '-rrhaphy|rrhaphy', 'The doubled r is part of the spelling.', '-rrhaphy means suturing.'],
      ['Which suffix means surgical fixation?', '-pexy|pexy', 'This appears in gastropexy and organopexy.', '-pexy means surgical fixation.'],
    ]),
  },
  {
    id: 'chemical-components', title: '6. Build chemical and pharmacological terms', source: 'Chemical Term Components.pptx and Chemical and Pharmaceutical Terms Drugs and Prescriptions.pptx; textbook Chapter 5 and its Test 2 review.',
    teaching: ['Break a medical chemical term into prefix, root, and suffix. In hypernatremia, hyper- means excessive, natr/o means sodium, and -emia means a blood condition: an abnormally high sodium level in the blood.', 'Greek number prefixes can describe atoms in a compound name: mono- means one, as in carbon monoxide (CO); penta- means five, as in pentachloride.', 'Some element symbols come from Latin names: Cu from cuprum (copper), Fe from ferrum (iron), Ag from argentum (silver), and Au from aurum (gold).', 'The deck’s Greek quality roots are hygr/o (wet), xer/o (dry), therm/o (hot), and psychr/o (cold). It also lists chlor/o (chlorine), selen/o (selenium), osm/o (osmium), krypt/o (krypton), and heli/o (helium).', 'Chemical terms may also use spatial and shape language: cis- means on this side, trans- means across, and chirality comes from Greek cheir, hand. Stoichiometry combines stoichi/o (element) with -metry (process of measuring). Isotopes are forms of the same element with different mass numbers; cations are positive ions and anions negative ions.'],
    example: 'hypernatremia = hyper- (excessive) + natr/o (sodium) + -emia (blood condition) → an abnormally high sodium level in the blood.',
    drills: drills([
      ['In hypernatremia, which element means sodium?', 'natr/o|natr', 'It is the same root listed for sodium in the chemical-elements review.', 'Natr/o means sodium; hyper- means excessive and -emia means a blood condition.'],
      ['Hypernatremia describes an abnormally high level of which substance in the blood?', 'sodium', 'Read the root natr/o.', 'Natr/o means sodium, so hypernatremia is an abnormally high blood sodium level.'],
      ['In carbon monoxide (CO), what number does mono- indicate?', 'one|1', 'The name tells how many oxygen atoms are present.', 'Mono- means one: CO contains one oxygen atom.'],
      ['How many chlorine atoms does penta- indicate in pentachloride?', 'five|5', 'Penta- is a Greek number element.', 'Penta- means five.'],
      ['Stoichiometry literally means the measurement of what?', 'elements|measurement of elements', 'Break the word into stoichi/o and -metry.', 'Stoichi/o refers to an element and -metry to measuring: measurement of elements.'],
      ['The symbol Cu comes from the Latin name cuprum. Which element is it?', 'copper', 'Cu does not use the first letters of the English name.', 'Cu is copper, from Latin cuprum.'],
      ['Which element has the symbol Fe, from Latin ferrum?', 'iron', 'Ferrum is the Latin name behind the symbol.', 'Fe is iron, from Latin ferrum.'],
      ['In chemical terminology, cis- means on this side or across?', 'on this side', 'Compare it with trans-.', 'Cis- means on this side.'],
      ['In chemical terminology, trans- means on this side or across?', 'across', 'Compare it with cis-.', 'Trans- means across.'],
      ['Chirality comes from the Greek word cheir, meaning what?', 'hand', 'The word is often explained using left and right hands.', 'Cheir means hand.'],
      ['What does enantiomer literally mean in the course text?', 'opposite part|opposite portion', 'Break it into enantios (opposite) and meros (part).', 'Enantiomer literally means opposite part.'],
      ['Which Greek quality element means wet: hygr/o, xer/o, therm/o, or psychr/o?', 'hygr/o|hygro', 'It appears in the deck’s wet/dry/hot/cold group.', 'Hygr/o means wet; xer/o means dry, therm/o hot, and psychr/o cold.'],
      ['Which Greek quality element means dry?', 'xer/o|xero', 'It contrasts with hygr/o (wet).', 'Xer/o means dry.'],
      ['Match the element roots to their elements: chlor/o and heli/o.', 'chlorine and helium|chlorine, helium', 'One is named from khloros; the other from helios.', 'Chlor/o means chlorine; heli/o means helium. The deck also lists selen/o (selenium), osm/o (osmium), and krypt/o (krypton).'],
      ['What is an isotope?', 'a form of an element with a different mass|same element with different mass', 'The word starts with iso-, meaning same.', 'Isotopes are forms of the same element with different mass numbers.'],
      ['A cation is positively charged or negatively charged?', 'positively charged|positive', 'Cation and anion are opposite ion labels.', 'A cation is a positively charged ion; an anion is negatively charged.'],

    ]),
  },
  {
    id: 'prescriptions', title: '7. Read drug names and prescriptions',
    source: 'Chemical and Pharmaceutical Terms Drugs and Prescriptions.pptx, slides 14–24; Chapter 5 prescription-abbreviation review and Chapter 0.2 translation practice.',
    teaching: [
      'The deck distinguishes three drug-name forms: a chemical name describes composition, a generic name is the standard drug name, and a brand name is a marketed name. Example: diazepam is the generic name; Valium is a brand name.',
      'Rx comes from Latin recipe, “take.” The slide describes a prescription as an evaluative, important legal document used to ensure proper patient care. Identify the patient and date, medication and directions, authorized prescriber, substitution choice, and refill count on the form.',
      'Directions combine amount or dosage form, route, timing, and reason. Common course abbreviations include p.o. (by mouth), SL (under the tongue), PR (through the rectum), PV (through the vagina), IM (intramuscular), ID (intradermal), IV (intravenous), and SC/SQ (subcutaneous).',
      'Other testable shorthand: STAT (immediately), p.r.n. (as needed), q6h (every six hours), t.i.d. (three times a day), p.c. (after meals), noc. (at night), and NPO (nothing by mouth). In this course’s eye/ear list, OD/OS mean right/left eye and AD/AS mean right/left ear.',
      'Latin marks shown in the deck include ā (before), p̅ (after), c̅ (with), and s̅ (without). These are vocabulary for reading the course examples, not instructions to take a medication.',
      'The deck also lists pharmak/o (pharmac/o) for drug or medicine and tox/o or toxic/o for poison; these Greek roots can appear in vocabulary about drugs and toxicity.',

    ],
    example: 'ii tab p.o. q6h p.r.n. pain = two tablets by mouth every six hours as needed for pain. This decodes a classroom example; it is not a real medication instruction.',
    drills: drills([
      ['In the deck’s diazepam example, which is the generic drug name?', 'diazepam', 'Compare the standard name with the marketed name.', 'Diazepam is the generic name; Valium is the brand name.'],
      ['Rx comes from Latin recipe. What does recipe mean here?', 'take', 'It is the traditional prescription symbol.', 'Recipe means “take.”'],
      ['What does p.o. mean?', 'by mouth|by mouth (per os)', 'It comes from Latin per os.', 'p.o. means by mouth.'],
      ['What does q6h mean?', 'every six hours', 'q means every; h means hour.', 'q6h means every six hours.'],
      ['What does p.r.n. mean?', 'as needed', 'It comes from pro re nata.', 'p.r.n. means as needed.'],
      ['In the course abbreviation list, OD means right eye or right ear?', 'right eye', 'The eye forms begin with oculus.', 'OD (oculus dexter) means right eye.'],
      ['In the course abbreviation list, AS means left eye or left ear?', 'left ear', 'The ear forms begin with auris.', 'AS (auris sinistra) means left ear.'],
      ['A prescription form says “Substitution permitted.” What is this field about?', 'whether a substitute may be dispensed|substitution', 'It records the prescriber’s substitution choice.', 'The form indicates whether substitution is permitted.'],
      ['Which form field indicates how many times a prescription may be refilled?', 'refills|refill count', 'Look near “May refill ___ times.”', 'The refill field records the allowed number of refills.'],
    ]),
  },

];

export const NOUNS = [
  ['vena','venae','feminine','1','ven','vein'],['arteria','arteriae','feminine','1','arteri','artery'],
  ['coxa','coxae','feminine','1','cox','hip'],['fibula','fibulae','feminine','1','fibul','fibula'],
  ['musculus','musculi','masculine','2','muscul','muscle'],['nervus','nervi','masculine','2','nerv','nerve'],
  ['brachium','brachii','neuter','2','brachi','upper arm'],['labium','labii','neuter','2','labi','lip'],
  ['corpus','corporis','neuter','3','corpor','body'],['cervix','cervicis','feminine','3','cervic','neck'],
  ['dens','dentis','masculine','3','dent','tooth'],['os','ossis','neuter','3','oss','bone'],
  ['os','oris','neuter','3','or','mouth'],['foramen','foraminis','neuter','3','foramin','opening'],
  ['manus','manus','masculine','4','man','hand'],['genu','genus','neuter','4','gen','knee'],
  ['facies','faciei','feminine','5','faci','face'],
];
export const DECLENSIONS: Lesson[] = [
  {
    id: 'identify', title: '1. Identify declensions 1–5', source: 'Book 5.pdf, scan pages 5–9.',
    teaching: ['The genitive singular, not the nominative alone, identifies a Latin noun’s declension: 1 = -ae, 2 = -i, 3 = -is, 4 = -us (long ū), 5 = -ei.', 'Read a dictionary entry as nominative singular, genitive singular, gender, meaning. A shortened second entry supplies the ending: vena, ae, f.', 'Do not classify every -us word as second declension: musculus, musculi is second; corpus, corporis is third; manus, manus is fourth. Greek has three declensions; the five-group drill here is specifically Latin.'],
    example: 'facies, faciei, f. → genitive -ei → fifth declension. corpus, corporis, n. → genitive -is → third declension.',
    drills: NOUNS.map(([nom, gen, gender, decl, , meaning]) => ({ id: `${nom}-${gen}`, prompt: `${nom}, ${gen}, ${gender} (${meaning}): which Latin declension? Enter 1–5.`, answers: [decl!], hint: 'Look at the ending of the second dictionary form.', explanation: `The genitive ${gen} identifies declension ${decl}; the nominative alone is not sufficient.` })),
  },
  {
    id: 'cases', title: '2. Nominative or genitive? Read the phrase', source: 'Book 5.pdf, scan pages 1–8.',
    teaching: ['Nominative names the structure; genitive usually expresses “of.” In cavitas nasi, cavitas names the cavity and nasi means of the nose.', 'Endings can overlap. Venae can be nominative plural (veins) or genitive singular (of a vein). Musculi has the same ambiguity. Without context, do not pretend one form has only one possible case.', 'In the simple anatomical phrases used here, start with the named structure and then identify “of” relationships. Case and number are distinct: genitive can be singular or plural.'],
    example: 'arteriae cervicis → arteries of the neck. Arteriae is nominative plural; cervicis is genitive singular.',
    drills: drills([
      ['In cavitas nasi (cavity of the nose), identify the case of cavitas.','nominative','Which word names the structure?','Cavitas names the cavity: nominative singular.'],
      ['In cavitas nasi, identify the case of nasi.','genitive','Translate “of the nose.”','Nasi is genitive singular of nasus.'],
      ['In arteriae cervicis (arteries of the neck), identify the case of arteriae.','nominative','The arteries are the named structures.','Arteriae is nominative plural here.'],
      ['In corpus arteriae (body of the artery), identify the case of arteriae.','genitive','Here the artery follows “of.”','Arteriae is genitive singular here, not nominative plural.'],
      ['In musculi cervicis (muscles of the neck), identify the case of musculi.','nominative','Muscles are the named structures.','Musculi is nominative plural.'],
      ['In corpus musculi (body of the muscle), identify the case of musculi.','genitive','The muscle follows “of.”','Musculi is genitive singular.'],
      ['In extensor digitorum longus, identify the case of digitorum.','genitive','It means “of the fingers.”','Digitorum is genitive plural. Longus agrees with extensor, not digitorum.'],
      ['In vasa nervorum (vessels of the nerves), is nervorum singular or plural?','plural','-orum is a genitive plural ending.','Nervorum means of the nerves: genitive plural.'],
      ['Without context, can venae be BOTH nominative plural and genitive singular? Answer yes or no.','yes','The endings coincide.','Yes. The spelling alone does not resolve the case and number.'],
      ['Does a genitive noun always refer to more than one thing? Answer yes or no.','no','Separate case from number.','No. Genitive singular means of one; genitive plural means of more than one.'],
    ]),
  },
  {
    id: 'gender', title: '3. Identify gender and adjective agreement', source: 'Book 5.pdf, scan pages 4–7; 7.pdf, pages 3–5.',
    teaching: ['Grammatical gender is masculine, feminine or neuter. It is a property of the noun, not the biological sex of the object. Dictionary abbreviations m., f. and n. provide the answer.', 'Endings are clues, not guarantees. Corpus is neuter despite -us; learn a noun’s gender from the dictionary entry supplied in the book.', 'An adjective agrees with its noun in gender, case and number. Agreement does not mean that their endings must look identical: os longum uses a third-declension noun with a second-declension adjective.'],
    example: 'musculus longus (masculine), arteria longa (feminine), os longum (neuter).',
    drills: [...NOUNS.map(([nom, gen, gender, , , meaning]) => ({ id: `${nom}-${gen}`, prompt: `Recall the gender of ${nom}, ${gen} (${meaning}): masculine, feminine or neuter?`, answers: [gender!, gender!.slice(0,1)], hint: 'Use the dictionary table below; endings alone are not a guarantee.', explanation: `${nom}, ${gen} is ${gender}. Learn gender with the dictionary entry.` })), ...drills([
      ['Choose longus, longa or longum to agree with arteria.','longa','Arteria is feminine nominative singular.','Arteria longa: feminine nominative singular agreement.'],
      ['Choose longus, longa or longum to agree with os (bone).','longum','Os is neuter.','Os longum: neuter nominative singular, despite different-looking endings.'],
      ['Choose longus, longa or longum to agree with musculus.','longus','Musculus is masculine.','Musculus longus: masculine nominative singular agreement.'],
    ]).map(d=>({...d,id:`agreement-${d.id}`}))],
  },
  {
    id: 'forms', title: '4. Stems, number and mixed practice', source: 'Book 5.pdf, scan pages 5–9; 6.pdf, pages 3–4.',
    teaching: ['To expose the working stem, remove the genitive singular ending: cervicis − is = cervic-. For the book’s word-element convention, faciei − ei = faci-.', 'Nominative plurals: venae, musculi, brachia, cervices, corpora, manus, genua, facies. Genitive plurals: venarum, musculorum, brachiorum, cervicum, corporum, manuum, genuum, facierum.', 'Third-declension i-stems require attention: os, ossis has genitive plural ossium. Learn the attested form rather than assuming all third-declension genitive plurals end in -um.', 'Some fourth- and fifth-declension forms look identical without vowel-length marks. Context distinguishes manus (hand/hands/of a hand) and facies (face/faces). Fourth-declension neuter genu does change in the plural: genua.'],
    example: 'corpus → corporis → corpor- → corpora (bodies) / corporum (of bodies).',
    drills: [...NOUNS.map(([nom, gen, , , stem]) => ({ id: `${nom}-${gen}`, prompt: `Find the book’s word-element stem of ${nom}, ${gen}. Omit the hyphen.`, answers: [stem!, `${stem}-`], hint: 'Remove the genitive singular ending for its declension.', explanation: `${gen} yields ${stem}- under the book’s stem convention.` })), ...drills([
      ['Give the nominative plural of vena.','venae','First declension.','Vena → venae.'],
      ['Give the nominative plural of brachium.','brachia','Second-declension neuter.','Brachium → brachia.'],
      ['Give the nominative plural of corpus.','corpora','Use corpor- and neuter -a.','Corpus → corpora, not corpi.'],
      ['Give the nominative plural of genu.','genua','Fourth-declension neuter.','Genu → genua.'],
      ['Give the nominative plural of facies.','facies','Fifth declension keeps -es.','Facies has the same nominative spelling in singular and plural.'],
      ['Give the genitive plural of manus.','manuum','Fourth-declension -uum.','Manuum means of the hands.'],
      ['Give the genitive plural of facies.','facierum','Use faci- plus -erum.','Facierum means of the faces or surfaces.'],
      ['Give the genitive plural of os, ossis (bone).','ossium','This is an i-stem exception.','Ossium means of the bones.'],
    ]).map(d=>({...d,id:`plural-${d.id}`}))],
  },
];

type CountingSystem = 'Roman numeral' | 'Roman subtraction' | 'Greek cardinal' | 'Greek ordinal'
  | 'Counting adverb' | 'Latin cardinal' | 'Latin ordinal';
type CountingRow = readonly [system: CountingSystem, form: string, meaning: string, answers: string];
const ROMAN: CountingRow[] = [
  ['Roman numeral', 'I', 'one', '1|one'], ['Roman numeral', 'V', 'five', '5|five'], ['Roman numeral', 'X', 'ten', '10|ten'],
  ['Roman numeral', 'L', 'fifty', '50|fifty'], ['Roman numeral', 'C', 'one hundred', '100|one hundred'], ['Roman numeral', 'D', 'five hundred', '500|five hundred'], ['Roman numeral', 'M', 'one thousand', '1000|one thousand'],
  ['Roman subtraction', 'IV', 'four', '4|four'], ['Roman subtraction', 'IX', 'nine', '9|nine'], ['Roman subtraction', 'XL', 'forty', '40|forty'], ['Roman subtraction', 'XC', 'ninety', '90|ninety'], ['Roman subtraction', 'CD', 'four hundred', '400|four hundred'], ['Roman subtraction', 'CM', 'nine hundred', '900|nine hundred'],
];
const GREEK_CARDINAL: CountingRow[] = [
  ['Greek cardinal', 'HEN/O', 'one', 'one|1'], ['Greek cardinal', 'MON/O', 'one, alone', 'one|alone|one, alone'], ['Greek cardinal', 'DY/O', 'two, a pair', 'two|a pair|two, a pair'], ['Greek cardinal', 'TRI/O', 'three', 'three|3'],
  ['Greek cardinal', 'TETR/A', 'four', 'four|4'], ['Greek cardinal', 'PENT/A', 'five', 'five|5'], ['Greek cardinal', 'HEX/A', 'six', 'six|6'], ['Greek cardinal', 'HEPT/A', 'seven', 'seven|7'],
  ['Greek cardinal', 'OKT/A, OCT/A', 'eight', 'eight|8'], ['Greek cardinal', 'ENNE/A', 'nine', 'nine|9'], ['Greek cardinal', 'DEC/A', 'ten', 'ten|10'], ['Greek cardinal', 'HENDEC/A', 'eleven', 'eleven|11'],
  ['Greek cardinal', 'DODEC/A', 'twelve', 'twelve|12'], ['Greek cardinal', 'HECAT/O, HECT/O', 'one hundred', 'one hundred|100'], ['Greek cardinal', 'CHILI/O, KIL/O', 'one thousand', 'one thousand|1000'], ['Greek cardinal', 'MYRI/O', 'ten thousand, innumerable', 'ten thousand|innumerable|ten thousand, innumerable'],
];
const GREEK_ORDER: CountingRow[] = [
  ['Greek ordinal', 'PROT/O', 'first', 'first|1st'], ['Greek ordinal', 'DEUTER/O', 'second', 'second|2nd'], ['Greek ordinal', 'TRIT/O', 'third', 'third|3rd'], ['Greek ordinal', 'TETART/O', 'fourth, one fourth', 'fourth|one fourth|4th'],
  ['Counting adverb', 'BIS', 'two times', 'two times|twice'], ['Counting adverb', 'TRIS, TER', 'three times', 'three times|three|thrice'], ['Counting adverb', 'TETRAKIS, QUATER', 'four times', 'four times|four'],
];
const LATIN_COUNTING: CountingRow[] = [
  ['Latin cardinal', 'UN/I', 'one', 'one|1'], ['Latin cardinal', 'DU/O', 'two', 'two|2'], ['Latin cardinal', 'TRI', 'three', 'three|3'], ['Latin cardinal', 'QUADR/I', 'four', 'four|4'],
  ['Latin cardinal', 'QUINQU/E', 'five', 'five|5'], ['Latin cardinal', 'SEX/A', 'six', 'six|6'], ['Latin cardinal', 'SEPT/I', 'seven', 'seven|7'], ['Latin cardinal', 'OCT/O', 'eight', 'eight|8'],
  ['Latin cardinal', 'NOV/I', 'nine', 'nine|9'], ['Latin cardinal', 'DEC/A', 'ten', 'ten|10'], ['Latin cardinal', 'CENT/O', 'one hundred', 'one hundred|100'], ['Latin cardinal', 'MILL/I', 'one thousand', 'one thousand|1000'],
  ['Latin ordinal', 'PRIM/I', 'first, one', 'first|one|1st'], ['Latin ordinal', 'SECUND/I', 'second, two', 'second|two|2nd'], ['Latin ordinal', 'TERTI/A', 'third, three', 'third|three|3rd'], ['Latin ordinal', 'QUART/A', 'fourth, four', 'fourth|four|4th'],
  ['Latin ordinal', 'QUINT/A', 'fifth, five', 'fifth|five|5th'], ['Latin ordinal', 'SEXT/I', 'sixth, six', 'sixth|six|6th'], ['Latin ordinal', 'SEPTIM/A', 'seventh, seven', 'seventh|seven|7th'], ['Latin ordinal', 'OCTAV/A', 'eighth, eight', 'eighth|eight|8th'],
  ['Latin ordinal', 'NON/A', 'ninth, nine', 'ninth|nine|9th'], ['Latin ordinal', 'DECIM/O', 'tenth, ten', 'tenth|ten|10th'],
];

export const COUNTING_REFERENCE: readonly (readonly [CountingSystem, string, string])[] = [...ROMAN, ...GREEK_CARDINAL, ...GREEK_ORDER, ...LATIN_COUNTING].map(([system, form, meaning]) => [system, form, meaning]);
export const numberKind = (system: CountingSystem) => system === 'Roman subtraction' ? 'Roman numeral' : system;
export const NUMBER_KINDS = new Set<string>(COUNTING_REFERENCE.map(([system]) => numberKind(system)));
const countDrills = (rows: CountingRow[], id: string): Drill[] => rows.map(([, form, meaning, answers], i) => ({
  id: `${id}-${i + 1}`,
  prompt: `What number or count does ${form} indicate?`,
  answers: answers.split('|'),
  hint: 'Use the counting forms reference below.',
  explanation: `${form} indicates ${meaning}.`,
}));

export const COUNTING: Lesson[] = [
  {
    id: 'roman', title: '1. Read Roman numerals', source: 'book-index-full.json, Chapter 5, page 1.',
    teaching: ['Roman numerals remain common in prescription directions. A larger symbol before a smaller one is added; a smaller symbol before a larger one is subtracted.', 'The six conventional subtraction forms are IV, IX, XL, XC, CD and CM. Lowercase prescription forms use the same values: iii tab. means three tablets.'],
    example: 'XVI = X + V + I = 16. IV = V − I = 4.', drills: countDrills(ROMAN, 'roman'),
  },
  {
    id: 'greek-cardinal', title: '2. Greek cardinal forms', source: 'book-index-full.json, Chapter 5, pages 2–4.',
    teaching: ['Cardinal forms express quantity: one, two, three and so on. Greek cardinal elements are especially common in chemical names and scientific terms.', 'These combining forms do not all use the usual connecting vowel o; learn the attested form, including alternatives such as okt/a and oct/a.'],
    example: 'Carbon monoxide contains one oxygen: mon/o + oxide. A dodecahedron has twelve faces: dodec/a + hedron.', drills: countDrills(GREEK_CARDINAL, 'greek-cardinal'),
  },
  {
    id: 'greek-order', title: '3. Order and repeated counts', source: 'book-index-full.json, Chapter 5, pages 4–5.',
    teaching: ['Ordinal forms identify position: first, second, third and fourth. In technical language, an ordinal can sometimes be translated with its corresponding cardinal number.', 'Bis, tris/ter and tetrakis/quater specify two, three and four occurrences. In prescriptions, BID is bis in die (twice a day) and TID is ter in die (three times a day).'],
    example: 'Tritanopia uses trit/o (third). Tetrakis describes four coordinating groups.', drills: countDrills(GREEK_ORDER, 'greek-order'),
  },
  {
    id: 'latin', title: '4. Latin cardinal and ordinal forms', source: 'book-index-full.json, Chapter 5, pages 6–7.',
    teaching: ['Latin cardinal forms express quantities and Latin ordinal forms express rank or position. Both remain productive in medical, anatomical and chemical vocabulary.', 'Do not confuse sex/a (six) with the English word sex, or non/a (ninth) with the negative prefix non-. Context and the book’s examples distinguish them.'],
    example: 'A unilateral structure is on one side (un/i). A quintuplet set has five (quint/a).', drills: countDrills(LATIN_COUNTING, 'latin'),
  },
];

export const SOAP_NOTES: Lesson[] = [
  {
    id: 'soap-basics', title: '1. Read a SOAP progress note',
    source: 'Textbook Chapter 4, p. 14 (learning objective: modern progress-note format); course examples: Chapter 8 and Chapter 9, IN CONTEXT progress notes.',
    teaching: [
      'SOAP is a way to organize a clinical progress note: Subjective, Objective, Assessment, Plan. Read the section letter first; it tells you what kind of information follows.',
      'S (Subjective) records what the patient reports: symptoms, timing, relevant history, and what they deny. O (Objective) records what the clinician observes or measures: vital signs, examination findings, and test results.',
      'A (Assessment) states the clinician’s interpretation, such as a working diagnosis or conditions to rule out. P (Plan) says what happens next: tests, treatment or advice, and follow-up.',
      'A sign is an observable or measurable finding; a symptom is experienced and reported by the patient. Use the section and wording together to find the evidence asked for.',
    ],
    example: 'In the supplied note, “Denies ... back pain” is S (patient report). “Moderate pitting crural edema in both legs” is O (exam finding). “Idiopathic pitting edema; rule out acute kidney failure and angiopathy” is A. Urinalysis, angiography, stopping alcohol, and return next week are P.',
    drills: drills([
      ['Which objective sign did the physician find in the supplied note?', 'moderate bilateral pitting crural edema|moderate pitting edema in both legs|bilateral pitting crural edema', 'Look in O for the lower-extremity examination.', 'The O section reports moderate pitting crural edema in both legs. This is an observed examination finding.'],
      ['The patient denies back pain. Which SOAP section is this?', 'S|subjective', 'This is something the patient reports.', 'Denials and reported symptoms belong in Subjective (S).'],
      ['The note records blood pressure 130/80 and pulse 60. Which section?', 'O|objective', 'These are measured vital signs.', 'Measured vital signs belong in Objective (O).'],
      ['“Rule out acute kidney failure and angiopathy” appears in which section?', 'A|assessment', 'This names the clinician’s working interpretation and differential.', 'Assessment (A) includes the suspected condition and diagnoses to rule out.'],
      ['Urinalysis and angiography are planned. Which section contains them?', 'P|plan', 'These are next steps.', 'Planned tests belong in Plan (P).'],
      ['“Return next week” belongs to which SOAP section?', 'P|plan', 'It tells when the patient should follow up.', 'Follow-up instructions belong in Plan (P).'],
      ['In the Chapter 9 example, green sputum is reported by the patient. Which section supports this?', 'S|subjective', 'The note says the patient reports a productive cough with green sputum.', 'The reported cough and sputum are Subjective (S).'],
      ['In the Chapter 9 example, mucosal edema is observed on exam. Which section contains it?', 'O|objective', 'It is an examination finding.', 'Exam findings such as mucosal edema belong in Objective (O).'],
    ]),
  },
  {
    id: 'soap-findings', title: '2. Interpret findings in a progress note',
    source: 'Chemical and Pharmaceutical Terms Drugs and Prescriptions.pptx, Chapter 4 progress-note example; textbook Chapter 4 SOAP format.',
    teaching: [
      'WNL means within normal limits. In the slide example, the thyroid panel is an objective test result (O), even though it is described as normal.',
      'A low lab value such as the example’s Hgb and Hct belongs in Objective (O); the clinician’s interpretation of anemia belongs in Assessment (A).',
      'R/O means rule out. It signals a possible condition being considered in Assessment, not a confirmed diagnosis.',
      'Tests, prescriptions, referrals, and follow-up instructions belong in Plan (P). Patient-reported fatigue belongs in Subjective (S).',
    ],
    example: 'The patient reports fatigue (S); a thyroid panel is WNL and CBC values are measured (O); anemia and menorrhagia are assessed, with another condition listed to rule out (A); iron, repeat labs, further testing, and referral are planned (P). This is a note-reading exercise, not medical advice.',
    drills: drills([
      ['In the slide example, what does WNL mean?', 'within normal limits', 'It describes a test result.', 'WNL means within normal limits.'],
      ['A thyroid panel is reported as WNL. Which SOAP section contains that test result?', 'O|objective', 'It is a measured result, even when normal.', 'Test results belong in Objective (O).'],
      ['The patient says she feels fatigue. Which section?', 'S|subjective', 'This is what the patient reports feeling.', 'A reported symptom belongs in Subjective (S).'],
      ['The clinician writes “R/O” before a possible condition. What does R/O mean?', 'rule out', 'It indicates something being considered, not confirmed.', 'R/O means rule out.'],
      ['The note’s interpretation of low Hgb/Hct as anemia belongs in which section?', 'A|assessment', 'Separate the measured values from their interpretation.', 'The values are Objective; the clinician’s interpretation is Assessment.'],
      ['A repeat CBC and referral are planned. Which section?', 'P|plan', 'These are next steps.', 'Planned tests and referrals belong in Plan (P).'],
    ]),
  },

];
