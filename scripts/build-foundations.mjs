import fs from 'node:fs';

// Authored from book-index.json and checked against the scanned source pages.
// Each line is prompt | accepted answer(s), separated by ~ | explanation.
const section = (id, title, instructions, source, text) => ({id,title,instructions,questions:text.trim().split('\n').map((line,i)=>{
  const [prompt,answer,explanation]=line.split('|');
  if(!prompt||!answer||!explanation) throw new Error(`Invalid question: ${line}`);
  return {number:i+1,prompt,answers:answer.split('~'),explanation:`${explanation} Source: ${source}.`};
})});
const history = [
section('origins','Greek and Latin: origins and timeline','Recall the language, person or period requested. Dates follow the textbook’s historical account; BC/BCE and AD/CE are equivalent.','1.pdf, scan pages 1–8',`
Which language supplies over two thirds of medical/scientific terms, according to the book?|Greek~ancient Greek|Greek medical writing furnished much of the vocabulary subsequently transmitted through Latin.
Which two centuries BC mark the Greek medical-writing developments highlighted at the start of the book? Enter “5th and 4th”.|5th and 4th~fifth and fourth|The fifth and fourth centuries BC saw extensive Greek medical writing alongside other cultural changes.
What collection of about sixty Greek medical works became associated with Hippocrates?|Hippocratic Corpus~the Hippocratic Corpus|This is a collection by multiple authors; attributing every work to Hippocrates is unwarranted.
Is it certain which works in the Hippocratic Corpus Hippocrates personally wrote? Answer yes or no.|no|The book emphasizes uncertainty about his authorship.
In which century BC did Rome’s conquest of Greek lands promote Greek physicians’ migration? Enter a number.|2~2nd~second|The second century BC conquest helped bring Greek medical practitioners into the Roman world.
Which language did many Greek physicians continue writing in under Roman rule?|Greek|Roman political control did not make Greek physicians abandon Greek.
What language became a major medium of European scholarly exchange through the seventeenth century?|Latin|Latin translations helped transmit ancient medicine into European education.
What does Gr. mark in a medical etymology?|Greek~ancient Greek|Gr. identifies a Greek source.
What does L. mark in a medical etymology?|Latin~classical Latin|L. identifies a Latin source.
What does ML. stand for?|Medieval Latin|Medieval Latin includes vocabulary developed in translating Greco-Arabic sources.
What does NL. stand for?|New Latin|New Latin includes later scientific coinages and Latinized terminology.
What Greek-speaking empire preserved access to Greek texts when knowledge of Greek declined in the medieval West?|Byzantine Empire~the Byzantine Empire|The Greek-speaking East maintained a textual tradition that also fed Syriac and Arabic translation.
Which two languages received translations of Greek medical texts in the East? Enter “Syriac and Arabic”.|Syriac and Arabic~Arabic and Syriac|Those translations contributed to medieval Islamic medicine.
Which period of Islamic medicine is specified in the introductory chapter? Enter “900–1300 AD”.|900–1300 AD~900-1300 AD~900-1300 CE~900–1300 CE~900-1300|The introductory account identifies 900–1300 AD.
Who began translating Greco-Arabic medical writings into Latin around the eleventh century?|Constantinus Africanus~Constantine the African|His translations expanded Western access to this medical tradition.
By which century were many Greek and Arabic medical authors available in Latin? Enter a number.|12~12th~twelfth|The book identifies the twelfth century as a major stage of availability.
In which country did thirteenth-century medical schools provide a model for later European schools?|Italy|Italian curricula drew heavily on translated Greco-Arabic writings, especially Galen.
What cultural period, approximately the fifteenth to seventeenth centuries, renewed classical learning?|Renaissance~the Renaissance|Humanists promoted renewed knowledge of Greek and Latin culture.
In which century did increasing use of national languages substantially reduce medical writing in Latin? Enter a number.|18~18th~eighteenth|The eighteenth-century rise of vernacular science reduced Latin’s role as a working prose language.
Who devised the genus-and-species naming scheme discussed in the book?|Carolus Linnaeus~Carl Linnaeus~Linnaeus|Linnaeus (1707–1778) is associated with binomial classification and New Latin.
Which explorer’s Latinized name underlies americana in the book’s cockroach example?|Amerigo Vespucci~Vespucci|Americana illustrates adaptation of a modern name to Latin grammatical form.
The Latin word virus originally meant what?|poison|The original meaning does not supply the modern technical definition.
Does a term’s ancient literal meaning necessarily equal its modern clinical meaning? Answer yes or no.|no|Technical usage changes, so etymology supplies clues rather than a complete diagnosis.
What does lingua franca mean in the book’s account of Latin?|universal language~common language~shared language|Latin served as a shared scholarly language across different vernacular communities.
Which Latin abbreviation means nothing by mouth?|NPO|Nihil per os illustrates Latin surviving in medical shorthand.
Which Latin abbreviation means twice a day?|BID|Bis in die illustrates the same survival of technical Latin.
What was the original everyday meaning of Greek staphyle?|cluster of grapes~a cluster of grapes~grapes|The image helps explain both the uvula term and the name of clustered staphylococci.
The ancient Greek amneios, used for the fetal membrane by Herophilus, evoked what material?|lambskin~lamb skin|The everyday image described appearance and protection; the medical form is amnion.
Which Latin word for crab did Celsus use to convey Greek karkinos?|cancer|The ancient metaphor concerned destructive lesions and should not be equated with modern cellular pathology.
Name the author of The Breviarie of Health (1547).|Andrew Boorde~Boorde|His English medical writing exemplifies anglicized Latin and Greek vocabulary.
Which Renaissance anatomist, Harvey, Morgagni and Galvani are named as contributors to the Latin vocabulary of modern anatomy?|Andreas Vesalius~Vesalius|These authors expressed discoveries through Latin and Latinized Greek terms.
Which author named Giovanni is included in that list of medical Latin writers?|Giovanni Morgagni~Morgagni|The book lists Morgagni alongside Vesalius, Harvey and Galvani.
Which author named Aloysius is included in that list?|Aloysius Galvani~Luigi Galvani~Galvani|The book uses the Latinized name Aloysius Galvani.
What name was Ibn Sina known by in Latin Europe?|Avicenna|The book gives Ibn Sina’s dates as 980–1037 AD.
What name was Al-Razi known by in Latin Europe?|Rhazes|The book gives Al-Razi’s dates as 865–925 AD.
What name was Israeli ben Solomon known by in Latin Europe?|Isaac Judaeus|The book gives approximate dates of 832–932 AD.
What name was Al-Jazzar known by in Latin Europe?|Algizar|The book gives dates of 895–979 AD.
Approximately when did Hippocrates live, according to Chapter 1? Enter “460–375 BC”.|460–375 BC~460-375 BC~460-375 BCE~c. 460-c. 375 BC|These are the approximate dates used in the book.
Approximately when did Galen live, according to Chapter 1? Enter “129–216 AD”.|129–216 AD~129-216 AD~129-216 CE~c. 129-c. 216 AD|The book uses 129 to approximately 216 AD.
During which century AD did Aulus Cornelius Celsus write? Enter a number.|1~1st~first|Celsus belongs to the first-century Roman world.
What is the process of representing a word in a different writing system called?|transliteration|This differs from replacing the word with a synonym in another language.
Latin labi- and Greek cheil- both denote what body part?|lip~the lip|Their shared referent explains labioplasty and cheiloplasty.
The everyday Latin word tibia referred to what musical object?|flute~a flute|Medical terms often preserve names drawn from ordinary objects.
The everyday Latin word fibula referred to what fastening object?|brooch~a brooch|The object name was reused in anatomical vocabulary.
The everyday Latin word glans meant what?|acorn~an acorn|Its shape provides the metaphor behind the anatomical term.
The everyday Latin word murmur referred to what sound?|humming~a humming|Everyday descriptive language became specialized medical vocabulary.
Did Latin completely disappear when vernacular scientific writing grew? Answer yes or no.|no|Latin persisted in nomenclature and technical phrases.
Are genus-and-species names classified as Medieval Latin or New Latin in this chapter?|New Latin|The book places scientific binomials in the New Latin tradition.
What movement within the Renaissance promoted renewed study of classical Greek and Latin texts?|Humanism~Renaissance Humanism~Humanists|Humanist scholarship strengthened classical languages in education.
Greek medical texts were studied in early European universities primarily through translations into which language?|Latin|This is a major route by which Greek disease words entered modern medicine.
Did ancient physicians usually coin technical terms from completely meaningless syllables? Answer yes or no.|no|Many terms began as everyday Greek or Latin words with descriptive meanings.
Which modern disease-word example comes from Greek chole, bile?|cholera|The etymology reflects humoral thinking, not the current clinical cause.
What is the study of word origins and historical meanings called?|etymology|The textbook uses etymology as a strategy for learning terminology.
What is a name derived from a person or legendary figure called?|eponym|Eponyms preserve associations with people and mythological characters.
What is a newly coined word absent from its parent language called?|neologism|Many compound medical terms are neologisms.
Which figure’s surname gives Alzheimer disease its name?|Alois Alzheimer~Alzheimer|This is a medical eponym.
Which shape-changing sea god gives the bacterial genus Proteus its name?|Proteus|The name evokes changeable form rather than a literal description of a deity.
The word alphabet comes from which two Greek letters? Enter “alpha and beta”.|alpha and beta~alpha beta|The first two letter names form the word alphabet.
From which people did Greeks adapt their alphabet?|Phoenicians~the Phoenicians|The textbook distinguishes this historical origin from the mythic Cadmus narrative.
Around which century BC did Greeks adapt the Phoenician alphabet? Enter a number.|8~8th~eighth|The textbook places this development in the eighth century BC.
Which historian recounted Cadmus bringing Phoenician letters to Greece?|Herodotus|His narrative mixes myth with an underlying historical transmission.
How many letters are in the classical Greek alphabet?|24~twenty-four~twenty four|The classical system has twenty-four letters.
In the myth reported by Herodotus, who brought Phoenician letters to Greece?|Cadmus|Cadmus is a mythological figure, not a securely documented alphabet inventor.
What kind of statement is an aphorism?|maxim~short maxim~short pithy statement~pithy statement|An aphorism expresses an idea or ideal concisely.
In Hippocratic Aphorism 1.1, what does “the art” refer to?|medicine~the art of medicine|The statement frames medicine as a skill requiring prolonged learning.
Approximately how many sayings make up the Hippocratic Aphorisms, according to the book?|400~about 400|The collection draws upon multiple medical texts and authorities.
To which century BC does the book trace the Hippocratic Aphorisms? Enter a number.|4~4th~fourth|It traces the collection back to the fourth century BC.
Which French chemist coined oxygen from roots meaning acid-producer in 1777?|Antoine Laurent Lavoisier~Antoine Lavoisier~Lavoisier|The coinage reflected a mistaken belief about oxygen’s universal role in acid formation.
Who coined Natrium in 1814, according to the book?|Jons Jacob Berzelius~Jöns Jacob Berzelius~Berzelius|This is a New Latin chemical term with older linguistic ancestors.
Which earlier name for sodium was used by Ludwig Wilhelm Gilbert in 1809?|Natronium|The book uses this history to show that an immediate Latin etymology is not the whole history.
Which sixteenth-century alchemist and physician used the term Anatron?|Paracelsus|The word’s transmission passed through Arabic and older traditions.
What term names the study of meaning, as distinct from word origin?|semantics|Meanings change across time and contexts.
What is a term adopted with little or no spelling change called?|loan word~loanword|Apex and basis are examples discussed in the book.
What is a borrowed word with modified spelling called?|derivative|Ocular from ocularis illustrates this category.
What is a term built by joining several word elements called?|compound word~compound|Compounds can draw on Greek, Latin or both.
Can an etymology establish all the details of a modern technical definition? Answer yes or no.|no|A medical dictionary supplies usage that may not be recoverable from word elements alone.
What historical everyday meaning underlies Latin cerebrum in the book’s Greek/Latin comparison?|brain~the brain|Cerebrum can substitute for a Greek term of equivalent meaning.
Which Greek loan word originally meant judgment and became a term for a turning point in disease?|crisis|Its specialized medical meaning developed from an everyday sense.
What Greek word for art is the source of TECHN-?|techne~technē|Medicine was understood as a techne alongside other skilled crafts.
Which Greek word meaning life underlies BIO-?|bios|The history lesson connects aphorism vocabulary with modern word elements.
Which Greek adjective meaning short underlies BRACHY-?|brachys|Brachy- appears in compound medical terms.
What term describes adapting a Greek word’s ending so that it follows Latin grammar?|Latinization~Latinisation|Brachion becoming brachium is an example.
Are mythological stories about medical gods presented as documented clinical history? Answer yes or no.|no|They belong to myth and cultural history, which should be distinguished from evidence about practice.
What chronological abbreviation is equivalent to BC?|BCE|Before Common Era and Before Christ refer to the same numbered years.
What chronological abbreviation is equivalent to AD?|CE|Common Era and Anno Domini refer to the same numbered years.
In dates BC, does 460 BC come before or after 375 BC?|before|BC years count downward toward the era boundary.
Which comes first: the Roman conquest discussed here or the Renaissance?|Roman conquest~the Roman conquest|The conquest belongs to antiquity; the Renaissance is many centuries later.
Which comes first: Arabic-to-Latin medieval translation or the rise of eighteenth-century vernacular science?|Arabic-to-Latin translation~medieval translation~Arabic-to-Latin medieval translation|The medieval transmission precedes the eighteenth-century change in scientific writing.
What scholarly tradition helped connect ancient Greek medicine to both Islamic and Christian medical education?|Galenic medicine~Galenism~Galen|Galen’s writings and their translations crossed linguistic and religious boundaries.
Which anatomical system of names was published in 1895?|Nomina anatomica~Basle Nomina Anatomica|It established a coordinated Latin nomenclature.
In which Swiss city did the anatomical naming committee described in the book meet?|Basle~Basel|The resulting nomenclature is associated with Basle/Basel.
The 1895 nomenclature reduced more than 50,000 anatomical names to about how many? Use digits.|5528~5,528|The book gives 5,528 standardized terms.
Which language did that nomenclature require for anatomical terms?|Latin|This reinforced the Latin tradition of anatomical naming.
Which modern human-anatomy nomenclature is named as a successor in the book?|Terminologia anatomica|The book also names histological, embryological and veterinary nomenclatures.
Did standardization aim to increase or reduce redundant anatomical names?|reduce|Its goal was greater consistency, clarity and concision.
Which university city, alongside Bologna, held annual medieval anatomies?|Padua|These Italian medical schools incorporated dissection into teaching.
In which century AD did annual human anatomies enter those Italian curricula? Enter a number.|14~14th~fourteenth|The book identifies the fourteenth century.
Which historical period includes Vesalius’s 1543 anatomical publication?|Renaissance~the Renaissance|His work helped challenge inherited Galenic anatomy.
Which century includes the 1902 adoption of the caduceus by the U.S. Army Medical Corps? Enter a number.|20~20th~twentieth|1902 falls in the twentieth century, not the nineteenth.
Which century includes the 1895 anatomical nomenclature? Enter a number.|19~19th~nineteenth|1895 falls in the nineteenth century.
Which century includes the publication of De humani corporis fabrica in 1543? Enter a number.|16~16th~sixteenth|1543 falls in the sixteenth century.
Which century includes Galen’s arrival in Rome in 162 AD? Enter a number.|2~2nd~second|162 AD falls in the second century.
Which century includes Lavoisier’s 1777 oxygen coinage? Enter a number.|18~18th~eighteenth|1777 falls in the eighteenth century.
Which century includes Berzelius’s 1814 Natrium coinage? Enter a number.|19~19th~nineteenth|1814 falls in the nineteenth century.
Did Greek medical vocabulary stop influencing terminology when many original disease theories were rejected? Answer yes or no.|no|The vocabulary persisted even as meanings and explanations changed.
Name either Greek or Latin root used for the lip in the book’s surgery example.|labi~labi-~cheil~cheil-|Labi- and cheil- show how synonyms survive from both languages.
Which concept explains several meanings belonging to the same word element: context or spelling alone?|context|Usage helps resolve which meaning fits a term.
Does a shared ancient word origin guarantee identical present-day technical meanings? Answer yes or no.|no|The book’s Natrium/Natron discussion illustrates divergence in technical reference.
Which source language is indicated by the dictionary abbreviation Gr., rather than the modern country of a discoverer?|Greek|Etymological language labels concern word origin, not the researcher’s nationality.
Which source-language abbreviation identifies vocabulary coined in the later scientific Latin tradition?|NL.~NL|NL. means New Latin.
Which source-language abbreviation identifies vocabulary shaped by medieval translation traditions?|ML.~ML|ML. means Medieval Latin.
The book’s medical historical account concerns ancient theories; should humoral explanations be treated as current clinical fact? Answer yes or no.|no|They are studied to understand history and vocabulary, not to guide treatment.
Which term describes the everyday national languages that increasingly replaced Latin scientific prose?|vernacular~vernacular languages|The rise of vernacular writing changed the relationship between technical vocabulary and everyday speech.
Which island is associated with Hippocrates?|Cos~Kos|The epithet distinguishes this Hippocrates from others with the same name.
Which city is associated with Galen’s birth?|Pergamum~Pergamon|Galen was born in this Greek city in what is now Turkey.
Which classical philosopher, alongside Plato, praised Hippocrates in the book’s account?|Aristotle|Their references helped establish his reputation as an exemplar of medicine.
Which philosopher, alongside Aristotle, is named as a contemporary admirer of Hippocrates?|Plato|The book contrasts his contemporary reputation with later fanciful legends.
Which French scholar translated the Hippocratic Corpus for nineteenth-century doctors?|Emile Littre~Émile Littré~Littre~Littré|New disease theories overtook the intended clinical textbook project.
Which title is traditionally applied to Hippocrates?|Father of Medicine~the Father of Medicine|The title reflects later reputation rather than certainty about every attributed doctrine.
Which medical graduation tradition is associated with Hippocrates?|Hippocratic Oath~the Hippocratic Oath|Modern versions vary, and direct authorship by Hippocrates is not established.
Which Roman emperor appointed Galen as court physician?|Marcus Aurelius|This position supported his extensive intellectual work.
Before Rome, Galen served as physician to what group in Pergamum?|gladiators~a troupe of gladiators|This is one of the biographical stages described in the book.
In what year AD did Galen travel to Rome?|162~162 AD~162 CE|The book dates this move to 162 AD.
Name the humor associated with winter in On the Nature of Man.|phlegm|The seasonal scheme is an ancient theory, not current physiology.
Name the humor associated with spring in that ancient scheme.|blood|Spring’s wet quality was linked to blood.
Name the humor associated with summer in that ancient scheme.|yellow bile~bile|Summer’s heat was linked to bile.
Name the humor associated with autumn in that ancient scheme.|black bile|Autumn was linked to black bile and dryness.
Which medical tradition in India does the book connect with the Greco-Arabic transmission?|Unani~Unani medicine|The book identifies this as a continuation of that historical tradition.
Whose anatomical work challenged Galen’s reliance on animal dissection?|Andreas Vesalius~Vesalius|Direct investigation exposed errors when animal anatomy was applied to humans.
Name Vesalius’s anatomical work published in 1543.|De humani corporis fabrica~Fabrica|This work helped transform anatomy.
Whose work on blood circulation further undermined Galenic physiology?|William Harvey~Harvey|The discovery contributed to a major rethinking of physiology.
Which nerve’s vocal function did Galen demonstrate on a pig in the illustrated account?|recurrent laryngeal nerve~the recurrent laryngeal nerve|The illustration represents a demonstration in which the pig lost its voice.
Who translated Galen’s De methodo medendi into Latin in the 1530 edition discussed?|Thomas Linacre~Linacre|The frontispiece displays ancient medical authorities in a Christian Renaissance setting.
What does De methodo medendi mean in the textbook’s English title?|Therapeutic Method~the Therapeutic Method|It remained influential in medical education through the seventeenth century.
Which ancient physician is identified as “of Aegina” in that frontispiece discussion?|Paul of Aegina~Paul|The book gives his death as 642 AD.
Which physician of Pergamum, other than Galen, is named in that frontispiece discussion?|Oribasius~Oribasius of Pergamum|The book gives approximate dates of 320–400 AD.
Which physician is identified as “of Bithynia” in the frontispiece discussion?|Asclepiades~Asclepiades of Bithynia|Do not confuse the individual with the Asclepiades lineage of physicians.
Which physician is identified as “of Anazarbus” in that discussion?|Dioscorides~Dioscorides of Anazarbus|He is also central to the later history of materia medica.
Which figure is pictured healing above the medical authorities in the Christian Renaissance frontispiece?|Jesus~Jesus Christ~Christ|The image presents Greek medicine as compatible with a Christian worldview.
What kind of explanation sees nature’s structures as serving purposes?|teleological~teleology~teleological explanation|The book connects this feature of Greek medicine with its reception in monotheistic traditions.
Did Galen personally establish the modern theory of cellular disease? Answer yes or no.|no|Later cellular pathology represents a major departure from ancient theories.
Which is the older vocabulary source for many disease names: ancient Greek or modern English?|ancient Greek~Greek|The terminology often outlived the theories behind its original usage.
Which is the predominant formal language of the anatomical nomenclature discussed: Latin or ancient Greek?|Latin|Greek-derived terms often enter it in Latinized form.
In the book’s comparison, are anatomical structures named only from words already present in classical Roman Latin? Answer yes or no.|no|New discoveries and personal/place names can be Latinized.
What is the main practical value of learning historical word elements: clues to meaning or a complete substitute for a medical dictionary?|clues to meaning|Word analysis does not replace technical definitions.
Which of these is a historical medical collection: Hippocratic Corpus or Nomina anatomica?|Hippocratic Corpus|The latter is a standardized anatomical nomenclature rather than an ancient treatise collection.
Which of these is a naming standard: Nomina anatomica or Hippocratic Corpus?|Nomina anatomica|The distinction separates medical writings from organized anatomical terminology.
Which famous ancient physician’s works formed the backbone of medieval European medical education?|Galen~Galen of Pergamum|Their authority endured until major anatomical and physiological challenges.
Were the Greek disease words cholera and gonorrhea always used with exactly their current meanings? Answer yes or no.|no|Historical concepts and modern clinical usage differ.
In the book, what does Greek bios mean?|life|This is an everyday source of a widely used medical/scientific element.
In the book, what does Greek oxys mean in the oxygen coinage?|acid|Oxy- also has other senses, including sharp and swift.
What everyday Greek image explains the root STAPHYL in bacterial naming?|cluster of grapes~grapes~a cluster of grapes|Staphylococci form grape-like clusters.
What modern anatomical structure was described with the same grape image?|uvula~the uvula|The metaphor explains the otherwise surprising shared element.
What source label would a medical dictionary use for a classical Latin word: Gr., L., or NL.?|L.~L|Classical Latin is labeled L.; later scientific Latin may be NL.
What source label would a dictionary use for a Greek word: Gr., ML., or NL.?|Gr.~Gr|Gr. identifies Greek origin.
What century AD is associated with the beginning of Constantinus Africanus’s translations? Enter a number.|11~11th~eleventh|The book places the beginning of this transmission around the eleventh century.
Which came later: Hippocrates or Galen?|Galen|Hippocrates lived in the fifth/fourth centuries BC; Galen in the Roman imperial period.
Which came later: Galen or Vesalius?|Vesalius|Vesalius belongs to the Renaissance.
Which came later: Vesalius’s Fabrica or the 1895 Nomina anatomica?|Nomina anatomica~the 1895 Nomina anatomica|The standardization occurred centuries after the Fabrica.
Which came earlier: the Greek alphabet adaptation or Hippocrates?|Greek alphabet adaptation~the Greek alphabet adaptation~Greek alphabet|The adaptation is placed in the eighth century BC.
Which two historical languages remain a stock for new medical coinages? Enter “Greek and Latin”.|Greek and Latin~Latin and Greek|The book stresses their continued word-building role.
What does a biological binomial specify besides genus?|species|The two parts identify genus and species.
How many parts are in a binomial name?|2~two|Bi- indicates two.
Is Latin’s modern nomenclatural role evidence that everyone in modern medicine speaks conversational Latin? Answer yes or no.|no|A technical naming code is distinct from an everyday spoken language.
What was the historical language of ancient Rome?|Latin|Roman medical authors could translate or adapt Greek terminology into Latin.
Which group’s physicians supplied much of the medical writing in the Roman Empire: Greek-speaking or English-speaking?|Greek-speaking~Greek|The continuity helps explain Greek’s influence on medicine.
Does removing a noun’s inflectional ending usually remove its core lexical meaning? Answer yes or no.|no|The root retains that meaning; the ending marks grammatical function.
What grammatical form is usually the first noun form listed in a dictionary?|nominative singular|It is the naming form; the genitive may reveal the working stem.
Which grammatical form is especially helpful for identifying third-declension stems?|genitive singular~genitive|The nominative can hide part of the stem.
Does a Latinized Greek noun necessarily retain Greek declension endings? Answer yes or no.|no|Latinization can replace them with Latin endings.
What is the English term for a pair of words with equivalent meanings?|synonyms|Greek and Latin synonyms coexist in medical terminology.
What is the English term for same-looking word elements with different origins or meanings?|homographs|PED- from Greek child and Latin foot illustrates the problem.
What should settle an unclear technical meaning after word analysis: a medical dictionary or guesswork?|medical dictionary~a medical dictionary|The book explicitly distinguishes literal analysis from current technical usage.
Were the classical languages’ medical contributions limited to words, or did they also shape symbols? Answer “symbols too”.|symbols too~also symbols|The Rod of Asclepius and caduceus are examples of cultural inheritance.
Which is a Greek god of medicine: Asclepius or Linnaeus?|Asclepius|Linnaeus is a historical naturalist, not a mythological deity.
Which is a historical naturalist: Linnaeus or Asclepius?|Linnaeus~Carolus Linnaeus|This distinction separates biography from mythology.
Which is a nineteenth-century translator: Littré or Galen?|Littré~Littre~Emile Littre~Émile Littré|Galen is an ancient physician.
Which is a Renaissance anatomist: Vesalius or Hippocrates?|Vesalius~Andreas Vesalius|Hippocrates belongs to classical Greek antiquity.
Which term names making a person into a god in the Asclepius story?|apotheosis~deification|The myth describes Asclepius’s elevation to divine status.
Are the book’s approximate ancient birth/death dates always known with modern precision? Answer yes or no.|no|Ancient chronology often uses approximate dates; the book itself gives differing estimates for Herophilus.
Which phrase best describes the book’s historical approach: unchanged meanings or changing meanings?|changing meanings|The book repeatedly shows words retaining their forms while their technical meanings change.
Which process produced brachium from brachion: Latinization or eponymy?|Latinization~Latinisation|The ending was adapted to Latin grammar.
Which process produced Galenical from Galen’s name: eponymy or vowel gradation?|eponymy|The term commemorates a person.
Which broad period separates classical antiquity from the Renaissance in this account?|Middle Ages~the Middle Ages~medieval period|Translation and transmission during this period connected ancient texts to later scholarship.
What historical term refers to a short saying such as the opening of the Hippocratic Aphorisms?|aphorism|It is a concise maxim, not a full clinical case history.
In Aphorism 1.1, does the long art imply a short or lifelong learning task?|lifelong~lifelong learning|The comparison emphasizes how much medicine requires a learner to master.
Does the phrase “opportunity is fleeting” emphasize unlimited or limited time to act?|limited~limited time|The aphorism stresses a narrow opportunity for effective intervention.
Which describes the historical spread of Greek medical texts: only direct reading or also translation?|also translation~translation|Latin, Syriac and Arabic transmission were central.
Which language is the immediate source indicated by L. even if the word has still older ancestors?|Latin|An etymological label need not describe the earliest recoverable ancestor.
Which teaching distinction matters most for ancient humors: historical belief versus what?|modern physiology~current physiology~modern medicine~current medical knowledge|Historical terminology should not be mistaken for a current scientific explanation.
What noun names the basic meaning-bearing component used in modern medical compounds?|root|The book treats root, stem and base together for teaching purposes.
Which class of word element precedes a root to modify its meaning?|prefix|Prefixes commonly express position, quantity or time.
Which class of word element follows a root and can mark part of speech?|suffix|Suffixes help signal noun or adjective meanings.
Which kind of vowel links roots without adding a lexical meaning?|combining vowel|Its role is primarily ease of combination and pronunciation.
What is a root plus its combining vowel called?|combining form|HYDR/O is an example.
The word elements from which languages can be mixed in a single medical compound? Enter “Greek and Latin”.|Greek and Latin~Latin and Greek|The book’s microdentism example combines Greek and Latin elements.
Is every medical compound an unchanged word from ancient Greek? Answer yes or no.|no|Many are new formations from classical elements.
Which word describes the continued influence of an ancient author after that author’s lifetime: reception or inflection?|reception|The later study, translation and reinterpretation of ancient medicine are forms of reception.
Which change concerns grammatical endings rather than historical influence: inflection or reception?|inflection|Digitus, digiti and digitorum illustrate changing grammatical forms.
What geographical region’s early universities especially relied on Latin translations in this account?|Europe~Western Europe|These curricula helped establish the enduring classical vocabulary.
Which of the two classical languages has the stronger influence on everyday English according to the book’s contrast?|Latin|The book contrasts everyday English with medicine’s particularly strong Greek component.
Which of those languages has the stronger influence on medical/scientific terminology in that contrast?|Greek|The book estimates more than two thirds from Greek.
What proportion does the book estimate for medical terms from Greek and Latin together? Enter “over 90%”.|over 90%~more than 90%~over ninety percent|This is the textbook’s estimate, not a newly measured statistic.
Do labels such as Gr. and L. specify the current clinical definition by themselves? Answer yes or no.|no|They identify etymological language, not the entire technical meaning.
What is the best reason to learn everyday ancient meanings: to recognize word pictures or replace laboratory diagnosis?|recognize word pictures~to recognize word pictures|The practical aim is understanding and remembering terminology.
Which root’s grape image can help connect both anatomical and bacterial terminology?|STAPHYL~STAPHYL-|The root appears in uvula-related terms and staphylococci.
What Latin grammatical ending replaces Greek -on in the book’s brachion example?|-um~um|The result brachium follows Latin grammatical patterns.
What Latin grammatical ending commonly replaces Greek -os?|-us~us|This is one common pattern of Latinization.
Which ancient medical author wrote in Latin and is associated with the cancer/karkinos comparison?|Celsus~Aulus Cornelius Celsus|His wording shows translation of Greek medical ideas into Latin.
What is a technical term’s “literal meaning” based on?|word elements~its word elements~word analysis|It is assembled from components and can be less specific than the modern definition.
What is the broad historical reason Greek disease words remain in modern medicine?|Greek medical influence~ancient Greek medical influence~transmission of Greek medicine|Ancient writings were repeatedly studied, translated and reused.
Which of the book’s periods comes immediately after the medieval period: Renaissance or Roman conquest?|Renaissance|The Roman conquest occurred earlier, in antiquity.
What modern English word derives from Greek arteria in the historical examples?|artery|The changed ending exemplifies an English derivative.
What modern English word derives from Latin vena in those examples?|vein|Anglicization changed the spelling while preserving the anatomical referent.
Which naming component in Periplaneta americana evokes America?|americana|The modern geographical reference was adapted to a Latin adjective.
Which naming component in that example is formed from Greek words for around and wander?|Periplaneta|Greek-derived words can function in scientific Latin nomenclature.
What does binomial nomenclature’s use of Latin illustrate: New Latin or exclusively classical Latin?|New Latin|Modern names are not restricted to words attested in ancient Roman usage.
What is the historical relationship of Syriac and Arabic translations to medieval Islamic learned medicine?|foundation~a foundation~they formed a foundation|The translated Greek texts were a major intellectual source.
Were medieval Christian and Islamic scholars necessarily rejecting Greek medicine because its authors were pagan? Answer yes or no.|no|The book describes acceptance partly through perceived compatibility of purposive nature with religious beliefs.
Which label names the approach that treats bodily parts as designed for purposes?|teleology~teleological|This approach differs from modern evolutionary explanation.
What kind of historical text is De medicina: encyclopedia or modern clinical trial?|encyclopedia~an encyclopedia|Celsus organized an account of Greek medicine for a Roman audience.
Which language was De medicina written in?|Latin|This distinguished it from many Greco-Roman medical writings.
What is the English title of De medicina?|On Medicine~Medicine|It is the surviving medical portion of Celsus’s encyclopedic writing.
How many books follow the historical proemium in De medicina?|8~eight|The work organizes dietetics, diseases, drugs and surgery.
Which book of De medicina addresses dietetics and health preservation? Enter a Roman or Arabic numeral.|I~1|Book I deals with regimen and preserving health.
Which book addresses signs and symptoms of disease?|II~2|Book II develops diagnostic material.
Which books address surgery? Enter “VII and VIII”.|VII and VIII~7 and 8|The final two books treat surgical topics.
What Greek term for health corresponds to Latin sanitas in the Celsus lesson?|hygieia~hygeia|This word also connects with the vocabulary of hygiene.
In Celsus’s comparison, agriculture promises food while medicine promises what?|health~restoration of health|He treats medicine as an art worthy of study.
Is De medicina the only surviving work from Celsus’s encyclopedias according to the book? Answer yes or no.|yes|His other encyclopedic subjects are known but their works did not survive in the same way.
Which art did Celsus compare with medicine at the beginning of the lesson?|agriculture|The analogy contrasts nourishment of healthy bodies and restoration of sick bodies.
Which historical author is associated with Greek medicine in a Roman Latin encyclopedia?|Aulus Cornelius Celsus~Celsus|This is the central figure of the diagnostic and therapeutic history lessons.
What is an introductory preface called in the discussion of De medicina?|proemium|The proemium presents historical observations before the eight books.
Which adjective describes medical writing drawn from both Greek and Arabic transmission?|Greco-Arabic~Greco Arabic|The term summarizes a linguistic and intellectual transmission, not a single author.
What kind of anatomical study compares animals to infer human structures?|comparative anatomy|This approach was important in Aristotle and Galen but could produce errors when applied directly to humans.
What practice cuts into a dead body for anatomical investigation?|dissection~cadaveric dissection|It differs from vivisection, which involves a living subject.
What practice on living subjects is alleged of Herophilus and Erasistratus?|vivisection|The book presents these as historical allegations, not securely observed modern evidence.
Name either early Alexandrian anatomist associated with systematic human dissection.|Herophilus~Erasistratus|The pair conducted investigations in Hellenistic Alexandria.
Which early anatomist distinguished motor from sensory nerves in the book’s account?|Herophilus|He is credited with detailed anatomical differentiation.
Which early anatomist described the heart mechanically as a pump?|Erasistratus|The book compares his ideas with the much later recognition of circulation.
Which Hellenistic city fostered those anatomical investigations?|Alexandria|Royal patronage and a concentrated scholarly culture helped make them possible.
Which dynasty’s patronage supported that city’s scholarly institutions?|Ptolemies~Ptolemaic dynasty~the Ptolemies|The book lists patronage and access to bodies among contributing conditions.
What school of medicine opposed dissection as irrelevant to observable treatment results?|Empiricists~Empiricism~the Empiricists|Their argument emphasized clinical experience and the changes caused by death and dissection.
Around which century BC did the Empiricist movement discussed here develop? Enter a number.|3~3rd~third|The book places this position in the mid-third century BC.
Which philosopher’s animal dissections influenced later comparative anatomical inquiry?|Aristotle|He used animal structure and function in his biological studies.
Name either physician contemporary of Aristotle mentioned alongside animal dissection.|Praxagoras~Diocles of Carystus~Diocles|Both are named in the anatomical history lesson.
Which mathematician’s Elements is mentioned among Alexandria’s intellectual achievements?|Euclid|The book uses him to illustrate the city’s scientific environment.
Which inventor is associated with compressed air and pumps in that account?|Ctesibius|He also appears in the later history of the hydraulis.
Which astronomer is associated with placing the sun at the center?|Aristarchus of Samos~Aristarchus|The account lists him among scholars drawn to Alexandria.
What social concern made Greek human dissection difficult: proper burial or a lack of word roots?|proper burial|Funerary obligations and beliefs about corpse pollution constrained access.
Which Egyptian practice provided a possible precedent for handling corpses?|embalming~mummification|The book presents it as one contributing sociocultural factor.
Which historian’s interpretation of Alexandrian dissection is discussed repeatedly?|Heinrich von Staden~von Staden|His account emphasizes several social and intellectual conditions rather than a single cause.
Did routine human dissection continue without interruption after Herophilus and Erasistratus? Answer yes or no.|no|The book stresses its discontinuation and much later curricular revival.
The original Greek anatome means what act?|dissection~the act of dissection|Its modern scope also includes bodily structures and their study.
What Latin intestinal name preserves the notion “twelve” from Herophilus’s terminology?|duodenum|The Greek description concerned a length of twelve fingerbreadths.
What Latin intestinal name preserves the notion “empty” or “fasting”?|jejunum|The book links it to Greek nestis.
Which anatomical eponym preserves Herophilus’s description of a cranial venous confluence?|Torcular Herophili|The original image was a wine vat.
What everyday object underlies calamus scriptorius?|reed pen~a reed pen~scribal reed|The anatomical comparison derives from the shape of the ventricular floor.
Were medieval teaching dissections initially meant primarily to verify inherited descriptions or to create modern imaging?|verify inherited descriptions~verify inherited knowledge~verify Galen|They generally illustrated preexisting descriptions and theories.
What major source of error did Vesalius find in Galenic anatomy?|animal dissection~reliance on animal dissection~animal anatomy|Animal structures had been applied to human anatomy.
What year was Vesalius’s Fabrica published?|1543~1543 AD~1543 CE|This is a key Renaissance anatomical milestone.
Which later physician’s circulation research is compared with Erasistratus’s pump conception?|William Harvey~Harvey|The book places the later discovery in the seventeenth century.
Which century AD is associated with Harvey’s circulation work? Enter a number.|17~17th~seventeenth|It is part of the early modern challenge to Galenic physiology.
Which country contains the city of Alexandria discussed here?|Egypt|Its Hellenistic scholarly setting is central to the anatomical history.
Which period describes Herophilus and Erasistratus’s Alexandria: Hellenistic or medieval?|Hellenistic|They belong to the ancient Greek world after Alexander.
Does the book give fully consistent exact dates for Herophilus across its chapters? Answer yes or no.|no|Use his broad Hellenistic context; the introductory and anatomical sections give differing estimates.
What naming problem did the 1895 committee try to solve?|redundancy~inconsistency~redundancy and inconsistency|Many different terms had been used for the same structures.
What is the Latin title of the human-anatomy nomenclature named in the book?|Terminologia anatomica|It continues the standardizing tradition.
What is the Latin title of the veterinary-anatomy nomenclature named in the book?|Nomina anatomica veterinaria|It applies the naming tradition to veterinary anatomy.
Were anatomy’s Greek origins erased by its later use of Latin names? Answer yes or no.|no|Many Latin terms preserve translated or Latinized Greek names.
Which early anatomist’s discoveries included the choroid plexus according to the book?|Herophilus|He is credited with identifying several difficult structures.
Which early anatomist’s theories included junctions between arteries and veins?|Erasistratus|The Greek term is connected to anastomoses.
In the historical account, what term describes knowledge based on observable results?|experience~empirical experience|The Empiricists privileged this kind of medical knowledge.
What broad field did Aristotle study through animal dissections?|biology~biological studies|The book relates this to the later anatomical tradition.
Which is earlier: Alexandrian human dissection or medieval Italian annual anatomies?|Alexandrian human dissection~Alexandrian dissection|The ancient investigations precede medieval curricula by many centuries.
Which is later: Galen’s anatomical writings or Vesalius’s Fabrica?|Vesalius's Fabrica~Fabrica~Vesalius|Vesalius challenged a much older authority.
What is the main source of the app’s Chapter 0 historical facts?|the textbook~book~the book|These exercises are a study aid organized from the supplied book, with source locations in explanations.
`),
];

// Keep the opening section focused on its stated scope; later topics have their own sections.
const opening = history[0];
// The authoring list above includes a broad review; deduplicate exact prompts only.
opening.questions = opening.questions.filter((q,i,a)=>a.findIndex(x=>x.prompt===q.prompt)===i);
opening.questions.forEach((q,i)=>q.number=i+1);
history.push(section('symbols','Asclepius, mythology and medical symbols','Identify people and symbols. Mythological claims are labeled as stories, not documented events.','1.pdf, scan pages 8–15',`
Which god’s rod has one snake around an unwinged staff?|Asclepius~Aesculapius|The Rod of Asclepius has a longstanding medical association.
Which god’s caduceus is usually shown with two snakes and wings?|Hermes~Mercury|Hermes is called Mercury in Roman mythology.
In myth, who was Asclepius’s divine father?|Apollo|Apollo rescued the infant and placed him with Chiron.
Who is the mother of Asclepius in the main version recounted?|Coronis|The book also notes Arsinoe in other versions.
Which centaur taught Asclepius medicine?|Chiron|The mythical education included herbs and surgery.
Which god killed Asclepius with a thunderbolt in the myth?|Zeus|The story presents a conflict over mortals escaping death.
Which god of the underworld feared losing souls in one version?|Hades|This is one mythic explanation for the conflict.
Name the son of Asclepius associated with wound surgery.|Machaon|Later commentators distinguished his role from his brother’s.
Name the son associated with diet and healing herbs.|Podalirius~Podalirus|The brothers are depicted on the Royal College of Surgeons’ arms.
Which king’s wound did Machaon treat in the Trojan story?|Menelaus|The broken arrow in later imagery represents wound healing.
Under which leader did the brothers serve in the Trojan War?|Agamemnon|The book draws this association from epic tradition.
What were sanctuaries of Asclepius called? Give the plural.|Asclepeia~Asclepieia|The singular is Asclepeion.
What was the sleeping practice used to seek a healing dream called?|incubation|The sanctuary ritual culminated in lying down for a dream.
What was the sacred sleeping building called?|abaton|The book glosses it as the untrodden place.
What lineage of physicians claimed descent from Asclepius?|Asclepiades|Hippocrates was later connected with this lineage.
What Latin/Roman name corresponds to Hermes?|Mercury|The caduceus belongs to the messenger god.
Which sixteenth-century printer used a caduceus device with a dove?|Johann Froben~Froben|Printing medical texts helped associate the emblem with medicine.
Name either of the two early doctors the book associates with using the caduceus.|William Butts~John Caius|The book places both in sixteenth-century England.
Which nineteenth-century medical publisher promoted the caduceus image?|John Churchill~Churchill|His use preceded the twentieth-century military adoption.
In which year did the U.S. Army Medical Corps adopt the caduceus?|1902|The adoption helped spread the emblem in the United States.
How many snakes are on the Rod of Asclepius?|1~one|This distinguishes it from the caduceus.
How many snakes are on the usual medical caduceus?|2~two|It is also typically winged.
Which goddess’s name is associated with health in the image’s caption?|Hygeia~Hygieia|The caption associates her with health.
Which goddess’s name is associated with cure-all?|Panacea|Her name survives in the word panacea.
Which goddess’s name is associated with curing?|Iaso|The caption groups her with Hygeia and Panacea.
What role of Hermes led critics to associate the caduceus with commerce?|god of merchants~merchants~commerce|Critics contrasted his associations with Asclepius’s medical role.
What other role of Hermes involved the dead?|conductor of souls~conducting souls to the underworld~guide of souls|The book uses this to explain another objection to the emblem.
Was the caduceus as longstanding a medical emblem as the Rod of Asclepius? Answer yes or no.|no|Its medical association developed much later.
`));

history.push(section('science','Chemistry, pharmacy and the history of skin','These questions concern historical theories and naming, not treatment advice.','11.pdf, pages 1, 8–13; 12.pdf, pages 13–16; 13.pdf, pages 9–11',`
Which philosopher described attraction and repulsion as love and strife?|Empedocles|The terms expressed opposing physical forces in a naturalistic account.
Who described health as equality among powers and disease as one power’s domination?|Alcmaeon of Croton~Alcmaeon|The political metaphors were isonomia and monarchia.
What Greek term refers to powers or qualities in these theories? Give the plural.|dynameis|The singular is dynamis.
Name the philosopher linked with uncuttable matter and the void.|Democritus~Democritus of Abdera|Atomon is the source of atom, although ancient and modern theories differ.
What does atomon literally suggest?|uncuttable~indivisible|This is the historical word picture behind atom.
What Greek word for rudimentary elements also referred to alphabet letters?|stoicheia|Its uses connect material elements with basic components of a system.
Which four elements form the classical scheme? Enter “earth, water, air, fire”.|earth, water, air, fire~earth water air fire~earth, air, fire, water|The scheme differs from the modern chemical periodic table.
In Aristotle’s elemental scheme, fire is hot and what?|dry|These are historical paired qualities.
In Aristotle’s scheme, air is hot and what?|wet~moist|Air was assigned heat and moisture.
Which medieval author’s Liber abaci helped popularize Hindu-Arabic numerals in the West?|Leonardo of Pisa~Fibonacci|The book gives approximate dates of 1180–1250.
What Greek term for drugs, medicines or poisons is the singular source of PHARMAC-?|pharmakon|Its range did not coincide with the modern category of chemically defined drugs.
Which second-century BC author wrote Theriaca and Alexipharmaca?|Nicander of Colophon~Nicander|The poems discuss poisons and antidotes.
Which of those works concerns animal poisons?|Theriaca|Its title derives from therion, wild beast.
Which of those works addresses antidotes to poisons?|Alexipharmaca|It is paired with Theriaca in the history lesson.
Who wrote De materia medica in the first century AD?|Dioscorides|It catalogs medicinal materials and their claimed properties.
Did De materia medica mainly organize modern chemically isolated substances? Answer yes or no.|no|It treats plants, minerals and animals as medicinal materials.
Which botanist’s Enquiry into Plants is named among Dioscorides’s sources?|Theophrastus|The book gives approximate dates of 371–287 BC.
What modern name for traditional formula-based preparations preserves Galen’s name?|Galenicals~Galenics|The term reflects his influential pharmaceutical writings.
Which king of Pontus gives Mithridatum its name?|Mithridates VI~Mithridates|The book connects him with an alleged universal antidote.
Which ruler of Pergamum is also associated with alleged poison experiments?|Attalus III~Attalus the Third|The account gives his reign as 138–133 BC.
What was the supposed purpose of Mithridatum?|antidote~universal antidote~antidote to poisons|This is a historical claim about the compound, not an endorsement of efficacy.
Which legendary figure’s Cosmetics is associated with an alopecia recipe in Galen’s collection?|Cleopatra|The attribution helped lend the recipe authority.
Did ancient drug categories always distinguish clearly between food and medicine? Answer yes or no.|no|The book’s wine example illustrates overlap.
Which ancient author described skin as fundamentally earthy?|Aristotle|This reflects elemental theory rather than modern tissue science.
Which Greek word for skin also referred to hide or leather?|derma|Its verb ancestor derein referred to skinning or flaying.
Which Greek word distinguished flesh from derma?|sarx|The Latin comparison is cutis versus caro.
Which modern protein is shared by hair, nails and related outer structures?|keratin|The book contrasts a real material similarity with ancient elemental explanation.
Which physician described hand skin as especially suited for touch?|Galen|His explanation used an ideal mixture of qualities.
What everyday meaning did organon have?|tool~instrument~tool or instrument|The modern biological organ is a more specific structural concept.
Which Alexandrian engineer made the hydraulis?|Ctesibius|This water-powered instrument is linked with the history of the musical organ.
What is Galen’s divine-craftsman image of nature called?|Demiurge~demiurge|It expresses a purposive account rather than evolutionary adaptation.
What historical work of Galen concerns the purposes of bodily parts?|The Use of the Parts~De usu partium|The skin lesson uses it to discuss fingernails.
Does Galen’s purposive account of fingernails amount to modern evolutionary theory? Answer yes or no.|no|Similar observations about function can rest on different explanations of origin.
`));

const grammar = [
section('elements','Word elements, inflection and meaning','Learn: roots carry the core meaning; prefixes modify the beginning; suffixes modify the end and often indicate part of speech. A combining form is a root plus a connecting vowel.','2.pdf, scan pages 9–14; 3.pdf, pages 1–3',`
Which word element carries the basic lexical meaning?|root~stem~base|The book treats these labels together for teaching purposes.
Which word element is placed at the beginning to modify meaning?|prefix|Prefixes commonly express time, quantity, quality, position or direction.
Which word element is placed at the end and often identifies part of speech?|suffix|It can help distinguish nouns, adjectives, verbs and adverbs.
What is a root plus a combining vowel called?|combining form|HYDR/O is a combining form.
What term describes changing endings to show grammatical function?|inflection|Digitus, digiti and digitorum retain a core meaning while changing grammatical role.
Does an inflectional ending normally change the root’s basic lexical meaning? Answer yes or no.|no|The ending changes grammar, such as case and number.
What case is the naming form usually listed first in a dictionary?|nominative~nominative singular|The genitive can expose a stem hidden in this form.
What case reveals the stem in corpus, corporis?|genitive~genitive singular|Corporis reveals corpor-.
Give the stem of corpus, corporis without a hyphen.|corpor|Remove -is from the genitive.
Give the stem of Greek hepar, hepatos.|hepat|Remove the Greek genitive ending -os.
What part of speech does -ic commonly indicate?|adjective|The book commonly translates it as pertaining to.
What does -itis mean?|inflammation|Its modern medical meaning is inflammation.
What does -oma commonly mean?|tumor~swelling~tumor or swelling|Use the appropriate technical meaning in context.
What does the compound suffix -logy commonly mean?|study of~the study of|The book analyzes LOG plus Y but recommends the established compound meaning.
Does every compound medical term begin with a prefix? Answer yes or no.|no|Hepatology begins with a root.
What are word elements with matching spellings but different origins/meanings called?|homographs|PED- for child and PED- for foot illustrate this.
What are different words with the same referent called?|synonyms|Greek and Latin synonyms coexist in medicine.
What study concerns meanings rather than origins?|semantics|Technical meanings can diverge from historical senses.
Which element should generally be translated first in word analysis?|suffix|The book’s rule of thumb is suffix, then prefix, then roots.
What does a diminutive suffix indicate?|smallness~small~little|Arteriole is a small artery.
Does melanoma’s literal meaning “black tumor” fully specify its technical definition? Answer yes or no.|no|Literal word analysis omits important clinical information.
In respiratory context, PHREN in phrenoptosis most plausibly refers to what?|diaphragm|Context selects among the element’s meanings.
In bradyphrenia, PHREN refers to what?|mind~thought|The technical usage concerns slowness of thought.
How many declensions does Latin have?|5~five|Latin has five; Greek has three.
How many declensions does Greek have?|3~three|Do not project the five Latin groups onto Greek.
Which grammatical category distinguishes singular from plural?|number|Case and gender are separate categories.
Which case commonly translates as “of the”?|genitive|Genitive may be singular or plural.
Which dictionary abbreviation marks feminine?|f.~f|Gender should be learned with the noun.
Which dictionary abbreviation marks neuter?|n.~n|Neuter is a grammatical category, not a biological classification.
Which dictionary abbreviation marks masculine?|m.~m|Masculine nouns may name objects without biological sex.
What three properties must a Latin adjective share with its noun? Enter “gender, case, number”.|gender, case, number~case, number, gender~gender case number~number, case, gender|Agreement does not require identical-looking endings.
`),
section('combining','Combining vowels and synthesis','Learn: usually keep a connecting vowel between roots, even before a vowel. Before a suffix, usually use it if the suffix begins with a consonant and omit it if the suffix begins with a vowel. These are general principles, not universal spelling algorithms.','2.pdf, scan pages 14–18',`
Give the most common combining vowel.|o|The book also frequently uses i and less often a, y and u.
Name the other common combining vowel besides o.|i|Cerebellipetal illustrates i.
Does a combining vowel add its own lexical meaning? Answer yes or no.|no|It primarily eases combination and pronunciation.
Join HEPAT + LOGY using a combining vowel.|hepatology|The consonant-initial suffix is joined with o.
Join HEPAT + PTOSIS.|hepatoptosis|O joins the root to the consonant-initial suffix.
Join HEPAT + ITIS.|hepatitis|The suffix begins with a vowel, so no combining o is needed.
Join HEPAT + OMA.|hepatoma|The o here belongs to -oma; it is not an added combining vowel.
Join HEPAT + ENTER + ITIS with the usual connecting vowel between roots.|hepatoenteritis|O stays between hepat- and enter- even though enter- begins with a vowel.
Join HEMAT + POIESIS.|hematopoiesis|O connects the root and consonant-initial element.
Join VAS + ECTOMY.|vasectomy|No extra o is inserted before the vowel-initial suffix.
Join GASTR + ENTER + CELE.|gastroenterocele|O links the roots and links enter- with -cele.
Join VEN + VEN + STOMY.|venovenostomy|The two root/suffix junctions use o.
Join ANGI + ECTASIS without an extra combining vowel.|angiectasis|The suffix begins with a vowel.
Join HYDR + O + PHOB + IA.|hydrophobia|This separates the combining vowel from the roots and suffix.
Join CEREBELL + I + PET + AL.|cerebellipetal|I supplies the connection in this established spelling.
Is the o in hepatoma supplied by -oma or added separately? Answer “suffix”.|suffix~the suffix|-oma already begins with o.
Can a connecting vowel occur between two roots when the second starts with a vowel? Answer yes or no.|yes|Hepatoenteritis is the book’s example.
Do all roots always take the same combining vowel in every word? Answer yes or no.|no|The book warns that established usage varies.
`),
section('changes','Elision, assimilation and vowel gradation','Learn: elision drops a letter; assimilation changes a consonant in response to its neighbor; vowel gradation (ablaut) changes an internal vowel. Identify the process, then build the word.','2.pdf, scan pages 15–18',`
What process omits a letter to ease pronunciation?|elision|It commonly affects a final vowel of a prefix or root.
What process changes a prefix consonant in response to the next sound?|assimilation|The new consonant may match its neighbor or simply be easier to pronounce.
What is another name for vowel gradation?|ablaut|This is an internal vowel alternation used in word formation.
Join ENDO + ARTERI + AL using elision.|endarterial|The final o of endo- is omitted.
Join MESO + ENTER + ON using elision.|mesenteron|The final o of meso- is omitted.
Join PERI + CARDI + ITIS.|pericarditis|One of the adjacent i vowels is elided at cardi- plus -itis.
Join CORE + ECTASIA using elision.|corectasia|The final e of core- is omitted.
Join CARDI + ITIS.|carditis|The root’s final i is elided before -itis.
Join PARA + ENTER + AL.|parenteral|The final a of para- is omitted.
Join OSTE + ECTOMY using the book’s elision example.|ostectomy|The final e of oste- is omitted in this example.
Join EPI + ARTERI + AL using elision.|eparterial|The final i of epi- is omitted.
Name the process in endo- becoming end- before arteri-.|elision|A vowel disappears rather than changing to a different consonant.
Name the process in cardi- plus -itis becoming carditis.|elision|The repeated i is reduced at the junction.
Join DIS + FUSATE using assimilation.|diffusate|S changes to f before f.
Join CON + RUGATOR.|corrugator|N changes to r before r.
Join IN + PERFECT.|imperfect|N changes to m before p.
Join SYN + PATHY.|sympathy|N changes to m before p.
Join CON + LIG + ATE.|colligate|N changes to l before l.
Join SYN + BI + OSIS.|symbiosis|N changes to m before b.
Which process accounts for con- becoming col- in colligate?|assimilation|The final consonant changes to match the next consonant.
Which process accounts for syn- becoming sym- in symbiosis?|assimilation|The consonant change eases the transition to b.
In the book’s annus/perennis example, which process changes the internal vowel?|vowel gradation~ablaut|An internal vowel changes in related forms.
In pherein/phoros, which process changes the internal vowel?|vowel gradation~ablaut|The related roots exhibit e/o alternation.
Does elision occur universally at every eligible vowel junction? Answer yes or no.|no|The book explicitly describes it as common but not universal.
Must assimilation always create two identical consonants? Answer yes or no.|no|Imperfect and sympathy illustrate a change that eases pronunciation without doubling the next consonant.
Does ablaut primarily mean removing a final prefix vowel? Answer yes or no.|no|That is elision; ablaut concerns an internal vowel change.
`),
section('spelling','Transliteration, Latinization and spelling','Learn: letter conversion is transliteration; adapting endings to Latin is Latinization; substituting an equivalent word is translation. Use established spellings, not unrestricted mechanical replacement.','3.pdf, scan pages 3–8; 6.pdf, pages 3–4',`
Transliterate Greek φ.|ph|Phi is conventionally written ph in medical vocabulary.
Transliterate Greek χ.|ch|Chi is conventionally written ch.
Transliterate Greek θ.|th|Theta is conventionally written th.
Transliterate Greek ψ.|ps|Psi is conventionally written ps.
Give either standard spelling equivalent of Greek κ.|k~c|Kappa may appear as k or c.
Give either standard spelling equivalent of Greek υ.|y~u|Upsilon may appear as y or u.
What letter does initial rough breathing add?|h|Hepar illustrates the added h.
How is rough initial rho transliterated?|rh|Rhis and rhinitis preserve this spelling.
How is ordinary internal rho transliterated?|r|Derma illustrates internal r.
Give the medical suffix for rupture that retains rrh.|-rrhexis~rrhexis|This is an exception to simple internal r.
Give the medical suffix for discharge that retains rrh.|-rrhea~rrhea~-rrhoea~rrhoea|American and British forms differ in the vowel spelling.
Give one spelling of Greek ει in medical English.|ei~i|Cheiro- and chiro- illustrate the pair.
Give one spelling of Greek ου demonstrated by micropus and xanthopous.|u~ou|The book gives micropus and xanthopous as the examples for these established spellings.
Greek ai often becomes what two letters in scientific Latin?|-ae~ae|American English often simplifies ae to e.
Greek oi often becomes what two letters in scientific Latin?|-oe~oe|American English often simplifies oe to e.
Write anaemia in American spelling.|anemia|Ae simplifies to e.
Write diarrhoea in American spelling.|diarrhea|Oe simplifies to e.
Latinize Greek -on using the common neuter ending.|-um~um|Brachion → brachium illustrates the pattern.
Latinize Greek -os using the common masculine ending.|-us~us|Karpos → carpus illustrates the pattern.
Give the standard Latin form of brachion.|brachium|The Greek ending is adapted to Latin grammar.
Give the Latin genitive corresponding to Greek hepatos.|hepatis|The stem hepat- takes Latin -is.
Give the Latin genitive corresponding to Greek thorakos.|thoracis|The Latinized stem uses c and the Latin ending -is.
Transliterate ψυχή using y for upsilon.|psyche|Psi → ps, upsilon → y, chi → ch, eta → e.
Transliterate θώραξ.|thorax|Theta → th and xi → x.
Transliterate γλῶττα.|glotta|Double tau gives double t.
Transliterate χολέρα.|cholera|Chi gives ch.
Give the English derivative formed by dropping -is from ocularis.|ocular|An English derivative can lose inflectional endings.
Give the English derivative formed by dropping the final -la from fibrilla.|fibril|The book uses fibril as a Latin-derived English example.
Is replacing Greek enkephalos with Latin cerebrum translation or transliteration?|translation|The words share a referent rather than a letter sequence.
Does Latinization require all Greek loan words to lose every Greek-looking ending? Answer yes or no.|no|Ganglion and bregma preserve some Greek nominative forms.
`),
section('plurals','Classical plurals and noun patterns','Learn: use the dictionary form and the noun’s grammatical class. Not every -us noun takes -i. Third-declension stems can differ from the nominative; some conventional English plurals coexist with classical forms.','3.pdf, pages 8–9; 5.pdf, pages 4–9; 6.pdf, pages 3–4',`
Give the classical plural of vertebra.|vertebrae|First-declension -a becomes -ae.
Give the classical plural of fungus.|fungi|This second-declension -us noun takes -i.
Give the classical plural of brachium.|brachia|Second-declension neuter -um becomes -a.
Give the classical plural of phenomenon.|phenomena|Neuter -on becomes -a.
Give the classical plural of foramen.|foramina|Use the foramin- stem with neuter -a.
Give the classical plural of diagnosis.|diagnoses|-is becomes -es.
Give the classical plural of arthritis.|arthritides|The classical -itis plural is -itides.
Give the classical plural of neuroma.|neuromata|The requested classical form uses -omata.
Give the classical plural of cortex.|cortices|The stem gives cortic- and plural -es.
Give the classical plural of dens.|dentes|The dent- stem takes -es.
Give the classical plural of pons.|pontes|The pont- stem takes -es.
Give the classical plural of lumen.|lumina|Lumin- takes neuter -a.
Give the classical plural of corpus.|corpora|Corpus is third-declension neuter, not a second-declension -us noun.
Give the nominative plural of genu.|genua|Fourth-declension neuter -u becomes -ua.
Give the nominative plural of facies.|facies|Fifth-declension nominative singular and plural share the written form.
Give the nominative plural of manus in Latin without macrons.|manus|Without vowel-length marking, the nominative forms look alike.
Give the genitive plural of manus.|manuum|This form means of the hands.
Give the genitive plural of facies.|facierum|This form means of the faces/surfaces.
Which declension has genitive singular -ae? Enter 1–5.|1|The genitive identifies the first declension.
Which declension has genitive singular -i? Enter 1–5.|2|The genitive identifies the second declension.
Which declension has genitive singular -is? Enter 1–5.|3|The genitive identifies the third declension.
Which declension has genitive singular -us? Enter 1–5.|4|The genitive identifies the fourth declension.
Which declension has genitive singular -ei? Enter 1–5.|5|The genitive identifies the fifth declension.
In arteriae cervicis, is arteriae nominative or genitive?|nominative|It names the arteries, so it is nominative plural.
In corpus arteriae, is arteriae nominative or genitive?|genitive|It means of the artery, so it is genitive singular.
Can isolated venae have more than one case/number interpretation? Answer yes or no.|yes|It can be nominative plural or genitive singular, among other Latin uses.
What is the grammatical gender of corpus?|neuter~n|An -us ending does not guarantee masculine gender.
What is the grammatical gender of manus?|masculine~m|The book’s dictionary entry gives manus, us, m.
What is the grammatical gender of genu?|neuter~n|Its nominative plural is genua.
Does adjective agreement require identical noun and adjective endings? Answer yes or no.|no|Os longum illustrates agreement across different declensional forms.
`),
section('pronunciation','Pronunciation and phonetic notation','Learn: the book uses English medical pronunciation, which can vary by region. Transliteration gives spelling, while a phonetic guide gives sound. Check a dictionary for a particular term.','3.pdf, scan pages 9–12',`
What mark indicates a long vowel in phonetic spelling?|macron|The line above the vowel marks length in the book’s phonetic convention.
What mark indicates a short vowel in phonetic spelling?|breve|The curved mark identifies the short-vowel notation.
What does a stress mark identify?|stressed syllable~emphasized syllable~stress|It shows the syllable receiving emphasis.
What is a two-vowel combination producing one sound called?|diphthong|Not every pair of adjacent written vowels is a diphthong.
Does transliteration by itself specify the modern English pronunciation? Answer yes or no.|no|Psyche illustrates how English pronunciation differs from the source Greek.
Does the textbook claim only one regional pronunciation is invariably correct? Answer yes or no.|no|It acknowledges variation and provides general guidance.
In the book’s English-medical pronunciation rules, ph usually has what sound? Write one letter.|f|The written ph commonly sounds like f.
In the book’s English-medical rules, ch often has what sound? Write one letter.|k|Chiroplasty illustrates the pattern; consult a dictionary for individual words.
At the start of xerosis, x has what sound? Write one letter.|z|Initial x commonly sounds like z.
Within a word, x usually has what sound? Write two letters.|ks|The book contrasts this with initial x.
In scientific Latin, is the final vowel generally voiced or silent?|voiced|The book distinguishes these forms from some English suffix conventions.
Should modern medical English always be pronounced like reconstructed ancient Latin? Answer yes or no.|no|The textbook recommends the English medical conventions for this course.
`),
];

fs.writeFileSync('src/data/chapter0.json',JSON.stringify({chapter:0,sourceFile:'book_Chapter_1.pdf',title:'History of medical language, people and discoveries',sections:history},null,2)+'\n');
fs.writeFileSync('src/data/chapter0_1.json',JSON.stringify({chapter:0.1,sourceFile:'book_Chapter_2.pdf',title:'Word formation, sound changes and grammar foundations',sections:grammar},null,2)+'\n');
console.log(JSON.stringify({history:history.reduce((n,s)=>n+s.questions.length,0),grammar:grammar.reduce((n,s)=>n+s.questions.length,0)}));
