# Flashcard set audit

The Flashcards page and flashcard games read one hard-coded set, `src/data/flashcards.json`. This ledger
records how it was built: the runtime-derived deck on main was snapshotted (1,981 card ids, book table rows
included; `scripts/flashcards-baseline-ids.json`), kept card-for-card apart from the Wiley-only cleanup below, and every vocabulary table and
word-element list in book chapters 1-15 was then checked against the page scans (`book-pages/<chunk>_<page>.webp`).

Baseline ids: 1981. Cards now: 2927. Added from the Wiley book and the course prescription table: 1060.
Wiley-only cleanup: 195 baseline cards removed, 81 course-wording cards put back (see the last section).

Every card is Wiley material: the Wiley Reader course book (`book/*.pdf`, scans in `book-pages/`), its course quizzes and the
course prescription table. Taber's Cyclopedic Medical Dictionary is a reference only and is never a card source.

Page references are scan ids `<chunk>_<page>`. Loan-word cards carry their table row's current-usage gloss.

## Added cards by book chapter

### Prescription abbreviations (course table, chapter 0.2 answer key; book pp. 13_5-13_6) (48)

| Term | Meaning | Kind | Page |
|---|---|---|---|
| a.c. | Ante cibum — Before food | medical abbreviation |  |
| a.d. | Auris dextra — Right ear | medical abbreviation |  |
| a.m. | Ante meridiem — Before midday (morning) | medical abbreviation |  |
| a.s. | Auris sinistra — Left ear | medical abbreviation |  |
| a.u. | Auris utraque — Each ear (both ears) | medical abbreviation |  |
| ad | Ad — To / up to | medical abbreviation |  |
| ad lib. | Ad libitum — As desired (at pleasure) | medical abbreviation |  |
| alt.h. | Alternis hora — Every other hour | medical abbreviation |  |
| aq. | Aqua — Water | medical abbreviation |  |
| aur. | Auris — Ear | medical abbreviation |  |
| b.i.d. | Bis in die — Twice a day | medical abbreviation |  |
| bis | Bis — Twice | medical abbreviation |  |
| c.c. | Cum cibo — With food | medical abbreviation |  |
| d | Dies — Day | medical abbreviation |  |
| et | Et — And | medical abbreviation |  |
| h. | Hora — Hour | medical abbreviation |  |
| h.s. | Hora somni — At bedtime (hour of sleep) | medical abbreviation |  |
| ID | Intradermal | medical abbreviation |  |
| IM | Intramuscular | medical abbreviation |  |
| IV | Intravenous | medical abbreviation |  |
| noc. | Nocte — At night | medical abbreviation |  |
| NPO | Nihil per os — Nothing by mouth | medical abbreviation |  |
| o.d. | Oculus dexter — Right eye | medical abbreviation |  |
| o.m. | Omni mane — Every morning | medical abbreviation |  |
| o.n. | Omni nocte — Every night | medical abbreviation |  |
| o.s. | Oculus sinister — Left eye | medical abbreviation |  |
| o.u. | Oculus uterque — Each eye (both eyes) | medical abbreviation |  |
| p | Post — After | medical abbreviation |  |
| p.c. | Post cibum — After food (after a meal) | medical abbreviation |  |
| p.m. | Post meridiem — After midday (afternoon) | medical abbreviation |  |
| p.o. | Per os — By mouth | medical abbreviation |  |
| p.r.n. | Pro re nata — As needed | medical abbreviation |  |
| per | Per — Through | medical abbreviation |  |
| PR | Per rectum — Through the rectum | medical abbreviation |  |
| PV | Per vaginam — Through the vagina | medical abbreviation |  |
| q | Quaque — Every | medical abbreviation |  |
| q.d. | Quaque die — Every day | medical abbreviation |  |
| q.h. | Quaque hora — Every hour | medical abbreviation |  |
| q.i.d. | Quater in die — Four times a day | medical abbreviation |  |
| Rx | Recipe — Prescription | medical abbreviation |  |
| S or Sig. | Signa — Indicate on label | medical abbreviation |  |
| SC | Subcutaneous | medical abbreviation |  |
| SL | Sub linguam — Sublingual | medical abbreviation |  |
| ss | Semis — One half | medical abbreviation |  |
| stat. | Statim — Immediately | medical abbreviation |  |
| t.i.d. | Ter in die — Three times a day | medical abbreviation |  |
| ut dict. | Ut dictum — As directed | medical abbreviation |  |
| ā | Ante — Before | medical abbreviation |  |

### Chapter 2 (3)

Table pages checked: 2_9, 2_10, 2_11, 2_12, 2_13, 2_14, 2_15, 3_8, 3_9, 3_15, 4_1, 4_2, 4_3, 4_4, 4_7, 4_8, 4_9

| Term | Meaning | Kind | Page |
|---|---|---|---|
| -itis (plural ending) | plural: -itides | suffix | 3_8 |
| -oma (plural ending) | plural: -omata | suffix | 3_8 |
| Derma | skin, hide | word | 2_12 |

### Chapter 3 (74)

Table pages checked: 5_11, 5_12, 5_13, 5_14, 5_15, 5_16, 5_17, 5_18, 5_19, 5_20, 5_21, 5_22, 6_4, 6_5, 6_6, 6_7, 6_8, 6_9, 7_4, 7_7, 7_8, 7_9, 7_10, 7_11, 7_12

| Term | Meaning | Kind | Page |
|---|---|---|---|
| aden/o- | gland | combining form | 6_6 |
| angi/o- | vessel | combining form | 6_7 |
| anter/o- | front, anterior | combining form | 7_12 |
| Anterior | anterior | word | 7_12 |
| Arteria | artery | word | 5_14 |
| Calx | heel | word | 5_21 |
| cardi/o- | heart | combining form | 6_5 |
| caud/o- | tail, tail like | combining form | 7_11 |
| caudalis | caudal | word | 7_9 |
| Cavitas | cavity | word | 5_12 |
| cel/o- | cavity, abdomen | combining form | 6_5 |
| cephal/o- | head | combining form | 6_7 |
| Clunes | buttocks, clunes | word | 5_20 |
| coron/o- | on the coronal suture of the skull, crown, circular, coronary arteries | combining form | 7_12 |
| coronalis | coronal (on the coronal suture of the skull) | word | 7_9 |
| cranialis | cranial | word | 7_9 |
| Cranium | cranium, skull | word | 5_15 |
| cyst/o- | bladder, sac, cyst | combining form | 6_6 |
| Dactyl | finger or toe | word | 6_8 |
| Dexter | right | word | 7_10 |
| dist/o- | farthest (from a given part of the center of the body) | combining form | 7_11 |
| distalis | distal | word | 7_9 |
| dorsalis | dorsal | word | 7_9 |
| enter/o- | intestine (usually the small intestine) | combining form | 6_5 |
| externus | external | word | 7_8 |
| frontalis | frontal | word | 7_9 |
| Gaster | stomach, belly | word | 5_13 |
| Hallux | big toe | word | 5_22 |
| Hepar | liver | word | 5_13 |
| infer/o- | below, inferior | combining form | 7_12 |
| Inferior | inferior | word | 7_12 |
| internus | internal | word | 7_8 |
| Intestinum | intestine | word | 5_13 |
| Lateralis | lateral | word | 7_10 |
| Latus | side | word | 7_10 |
| longitudinalis | longitudinal | word | 7_9 |
| major | greater | word | 7_9 |
| medialis | medial | word | 7_8 |
| Medius | middle | word | 7_10 |
| Membrum | limb | word | 5_18 |
| Membrum inferius | inferior limb | word | 5_11 |
| Membrum superius | superior limb | word | 5_11 |
| Metatarsus | metatarsus | word | 5_22 |
| Natis | buttock | word | 5_11 |
| nephr/o- | kidney | combining form | 6_6 |
| Olecranon | elbow | word | 6_8 |
| Organa genitalia | genital organs | word | 5_11 |
| oste/o- | bone | combining form | 6_6 |
| ot/o- | ear | combining form | 6_7 |
| palmaris | palmar | word | 7_9 |
| Pars | part | word | 5_12 |
| phleb/o- | vein | combining form | 6_7 |
| Planta | sole (of foot), sprout or cutting, plant | word | 5_22 |
| plantaris | plantar | word | 7_9 |
| pod/o- | foot, foot like structure, stalk | combining form | 6_9 |
| Poples | hollow of the knee, poples | word | 5_21 |
| poster/o- | behind, posterior | combining form | 7_12 |
| Posterior | posterior | word | 7_12 |
| proxim/o- | nearest (to a given part or center of body) | combining form | 7_11 |
| proximalis | proximal | word | 7_9 |
| rostr/o- | snout, beak | combining form | 7_11 |
| sagittalis | sagittal (on or parallel to the sagittal suture of the skull) | word | 7_9 |
| Sinister | left | word | 7_10 |
| stomat/o- | mouth, outlet, opening | combining form | 6_7 |
| superficialis | superficial | word | 7_9 |
| Superior | superior | word | 7_12 |
| Tarsus | ankle, flat of the foot, edge of the eyelid | word | 5_21 |
| transversalis | transverse | word | 7_9 |
| transversus | transverse | word | 7_8 |
| Truncus | trunk, cut off | word | 5_17 |
| Vena | vein | word | 5_14 |
| ventr/o- | belly, abdomen, cavity | combining form | 7_11 |
| Ventralis | ventral | word | 7_11 |
| volaris | volar | word | 7_9 |

### Chapter 4 (119)

Table pages checked: 8_13, 8_20, 8_21, 9_7, 9_8, 9_9, 9_10, 9_11, 9_12, 9_13, 9_14, 9_15, 10_6, 10_7, 10_8, 10_9, 10_13

| Term | Meaning | Kind | Page |
|---|---|---|---|
| -algesia | sense of pain | suffix | 9_11 |
| -algia | painful condition | suffix | 9_11 |
| -centesis | surgical puncture for aspiration | suffix | 10_7 |
| -clasis | a breaking of something | suffix | 10_8 |
| -clast | a breaker of things | suffix | 10_8 |
| -desis | surgical binding, fusion | suffix | 10_6 |
| -ectasis | dilation, expansion | suffix | 9_13 |
| -ectomy | excision | suffix | 10_6 |
| -emia | condition of blood | suffix | 9_8 |
| -gnomy | a means of knowing | suffix | 9_7 |
| -gram | a record or image of something | suffix | 9_15 |
| -graph | a device for an image or written record, or the record itself | suffix | 9_15 |
| -graphy | process of recording, writing | suffix | 9_15 |
| -metry | the process of measuring something | suffix | 9_15 |
| -nomy | knowledge/laws of | suffix | 8_13 |
| -odynia | painful condition | suffix | 9_11 |
| -oxia | oxygen condition | suffix | 9_12 |
| -path | one affected by a disease, one who treats a disease | suffix | 9_8 |
| -penia | decrease, deficiency | suffix | 9_13 |
| -pexy | surgical fixation | suffix | 10_6 |
| -plasia | condition of formation, growth | suffix | 9_14 |
| -plast | forming cell or organelle | suffix | 9_14 |
| -plasty | surgical reconstruction | suffix | 10_6 |
| -rrhagia | rupture with profuse discharge of a fluid (typically blood) | suffix | 9_12 |
| -rrhaphy | surgical suturing | suffix | 10_6 |
| -rrhea | a discharge (of a fluid) | suffix | 9_12 |
| -rrhexis | a rupture | suffix | 9_12 |
| -scope | a device for looking into a body part | suffix | 10_6 |
| -scopy | examination, esp. with a device | suffix | 10_6 |
| -section | a cutting | suffix | 10_7 |
| -stat | a device for stopping, ceasing something | suffix | 9_14 |
| -stomy | surgical creation of an opening (stoma) | suffix | 10_6 |
| -tome | device for making an incision | suffix | 10_6 |
| -tomy | incision | suffix | 10_6 |
| -tripsy | crushing | suffix | 10_6 |
| A | assessment: evaluation of the patient's signs/symptoms and progress | medical abbreviation | 10_13 |
| acu/o- | needle, sharpness, pointed | combining form | 9_12 |
| alg/o- | pain | combining form | 9_11 |
| andr/o- | male, masculine, stamen of a flower | combining form | 8_20 |
| BP | blood pressure | medical abbreviation | 10_13 |
| c/o | complains of | medical abbreviation | 10_13 |
| cal/o- | heat, calorie | combining form | 9_9 |
| Cancer | cancer, crab | word | 9_10 |
| cancer/o- | cancer, crab | combining form | 9_10 |
| carcin/o- | cancer, crab | combining form | 9_10 |
| CC | chief complaint | medical abbreviation | 10_13 |
| Cellula | cell | word | 9_10 |
| Centesis | surgical puncture for aspiration | word | 10_7 |
| chron/o- | time (prolonged) | combining form | 9_12 |
| cis/o- | kill, cut | combining form | 10_9 |
| clast/o- | broken, breaking | combining form | 10_8 |
| CP | chest pain | medical abbreviation | 10_13 |
| cyt/o- | cell | combining form | 9_10 |
| dem/o- | people | combining form | 8_20 |
| Desis | surgical binding, fusion | word | 10_6 |
| dolor/o- | pain | combining form | 9_11 |
| edemat/o- | swelling | combining form | 9_9 |
| erythr/o- | red, redness (red blood cells) | combining form | 9_9 |
| esthesi/o- | sensation, feeling | combining form | 9_7 |
| eti/o- | cause | combining form | 9_7 |
| ETOH | alcohol | medical abbreviation | 10_13 |
| fac/o- | to make, cause | combining form | 9_14 |
| Genus | race, kind, hereditary, gene | word | 8_20 |
| grammat/o- | something written or drawn | combining form | 9_15 |
| graph/o- | writing | combining form | 9_15 |
| Hx | history | medical abbreviation | 10_13 |
| kak/o- | bad, faulty | combining form | 9_11 |
| LE | lower extremity | medical abbreviation | 10_13 |
| lys/o- | breakdown, dissolving | combining form | 9_13 |
| macr/o- | large, long | combining form | 9_13 |
| mal/o- | bad, faulty | combining form | 9_10 |
| malac/o- | soft, abnormal softening | combining form | 9_13 |
| malign/o- | cancerous, becoming worse | combining form | 9_10 |
| metr/o- | measure, measurement | combining form | 9_15 |
| micr/o- | small | combining form | 9_13 |
| mort/o- | death | combining form | 9_8 |
| mult/i- | many | combining form | 9_9 |
| necr/o- | dead body, dead | combining form | 9_8 |
| NKDA | no known drug allergies | medical abbreviation | 10_13 |
| noc/o- | pain | combining form | 9_11 |
| O | objective: observable signs and the results of tests that the clinician has performed | medical abbreviation | 10_13 |
| odyn/o- | pain | combining form | 9_11 |
| oxy/o- | sharpness, quick, acid, oxygen | combining form | 9_12 |
| P | plan: determination of how to proceed or alter the plan of care | medical abbreviation | 10_13 |
| P | pulse | medical abbreviation | 10_13 |
| path/o- | disease, feeling, suffering | combining form | 9_8 |
| ped/o- | child | combining form | 8_21 |
| pex/o- | fixation, binding | combining form | 10_8 |
| Phlegmasia | inflammation | word | 9_11 |
| Phlegmon | inflammation | word | 9_11 |
| phlog/o- | inflammation | combining form | 9_11 |
| poiet/o- | to make, produce | combining form | 9_14 |
| poly- | many | prefix | 9_9 |
| pt | patient | medical abbreviation | 10_13 |
| py/o- | pus | combining form | 9_12 |
| R | respiration | medical abbreviation | 10_13 |
| R/O | rule out (meaning that this needs to be determined) | medical abbreviation | 10_13 |
| rhe/o- | flow | combining form | 9_12 |
| RRR | regular rate and rhythm | medical abbreviation | 10_13 |
| RTC | return to the clinic | medical abbreviation | 10_13 |
| RTO | return to the office | medical abbreviation | 10_13 |
| rubr/o- | red, redness | combining form | 9_9 |
| Rubrum | red, redness | word | 9_9 |
| S | subjective: patient's experiences, personal views, or feelings | medical abbreviation | 10_13 |
| s/p | status post | medical abbreviation | 10_13 |
| schiz/o- | a splitting, a cleft | combining form | 9_14 |
| scop/o- | to view | combining form | 10_9 |
| sect/o- | cut, a section | combining form | 10_9 |
| SOB | shortness of breath | medical abbreviation | 10_13 |
| stas/o- | a standing, stoppage, cause to stand | combining form | 9_14 |
| stom/o- | a mouth, an opening | combining form | 10_8 |
| Sx | symptoms | medical abbreviation | 10_13 |
| T | temperature | medical abbreviation | 10_13 |
| tom/o- | cut, a section | combining form | 10_8 |
| tum/o- | swelling, tumor, abnormal mass | combining form | 9_9 |
| UE | upper extremity | medical abbreviation | 10_13 |
| WDWN | well developed and well nourished | medical abbreviation | 10_13 |
| WNL | within normal limits | medical abbreviation | 10_13 |
| y.o. | year old | medical abbreviation | 10_13 |

### Chapter 5 (13)

Table pages checked: 11_3, 11_5, 11_6, 11_7, 11_15, 11_16, 11_17, 12_1, 12_2, 12_9, 12_10, 12_11, 13_5, 13_6

| Term | Meaning | Kind | Page |
|---|---|---|---|
| -therm | heat, temperature | suffix | 12_10 |
| aktin/o- | ray, ray like, radiation, actinium | combining form | 11_17 |
| bar/o- | weight, pressure | combining form | 11_16 |
| calc/o (calcium)- | calcium, lime | combining form | 12_2 |
| calor/o- | heat, calorie | combining form | 12_10 |
| chrom/o- | color | combining form | 11_16 |
| chromi/o- | chromium | combining form | 11_16 |
| hygr/o- | moisture, wet, humidity | combining form | 12_10 |
| molecul/o- | molecule | combining form | 12_11 |
| ne/o- | new, recent | combining form | 11_15 |
| neon/o- | neon | combining form | 11_15 |
| pyr/o- | fire, fever | combining form | 12_10 |
| therm/o- | heat, temperature | combining form | 12_10 |

### Chapter 6 (91)

Table pages checked: 14_1, 14_2, 14_3, 14_4, 14_13, 14_14, 14_15, 14_16, 15_4, 15_20, 15_21, 15_22, 15_23, 16_3

| Term | Meaning | Kind | Page |
|---|---|---|---|
| Adeps | fat | word | 14_4 |
| adip/o- | fat | combining form | 14_4 |
| alb/o- | white | combining form | 15_4 |
| anth/o- | flower | combining form | 15_22 |
| aut/o- | self, same | combining form | 16_3 |
| bull/o- | bulla, large blister | combining form | 14_15 |
| cancr/o- | ulcer (rapidly spreading) | combining form | 15_22 |
| carn/o- | flesh | combining form | 14_2 |
| cicatric/o- | scar | combining form | 14_14 |
| comed/o- | pimple, blackhead, whitehead | combining form | 14_15 |
| cori/o- | skin, dermis | combining form | 14_2 |
| Corium | skin, dermis | word | 14_2 |
| Cornu | horn, hard, horn like, cornea | word | 14_3 |
| cosm/o- | universe, world, beautification, cosmetic | combining form | 16_3 |
| cre/o- | flesh, muscle | combining form | 14_2 |
| Cyst | cyst, sac, bladder | word | 14_15 |
| ecchym/o- | broad bruising, ecchymosis | combining form | 14_16 |
| erythem/o- | erythema, a redness of skin | combining form | 15_4 |
| exanthem/o- | rash | combining form | 15_21 |
| flav/o- | yellow (bright yellow) | combining form | 15_4 |
| follicul/o- | little bag, follicle | combining form | 14_3 |
| Folliculus | little bag, follicle | word | 14_3 |
| fung/o- | fungus | combining form | 15_22 |
| furuncul/o- | furuncle, boil | combining form | 14_15 |
| graft- | tissue transplant | root | 16_3 |
| helc/o- | ulcer | combining form | 14_13 |
| Herpes | reptile, herpes (spreading blisters) | word | 15_22 |
| herpet/o- | reptile, herpes (spreading blisters) | combining form | 15_22 |
| hidr/o- | sweat | combining form | 14_4 |
| histi/o- | tissue | combining form | 14_2 |
| ichthy/o- | fish, fish like (e.g. scaly) | combining form | 15_20 |
| kerat/o- | horn, hard, horn like, keratin, cornea | combining form | 14_3 |
| lepid/o- | scaly | combining form | 15_20 |
| lepr/o- | leprosy, scaly | combining form | 15_21 |
| Lepra | leprosy, scaly | word | 15_21 |
| leuc/o- | white | combining form | 15_4 |
| lip/o- | fat | combining form | 14_4 |
| lup/o- | wolf, lupus | combining form | 15_22 |
| Lupus | wolf, lupus | word | 15_22 |
| macul/o- | macule, spot | combining form | 14_14 |
| melan/o- | black, dark | combining form | 15_4 |
| myc/o- | fungus, mold | combining form | 15_22 |
| nev/o- | mole | combining form | 14_14 |
| nigr/o- | black, dark | combining form | 15_4 |
| nod/o- | knot like, node nodule | combining form | 14_14 |
| Nodulus | knot like, node nodule | word | 14_14 |
| Oncus | swelling, tumor, abnormal mass | word | 15_23 |
| onych/o- | fingernail, toenail, claws, talon, hoof | combining form | 14_4 |
| Onyx | fingernail, toenail, claws, talon, hoof | word | 14_4 |
| Pallid | pale, globus pallidus | word | 15_4 |
| pallid/o- | pale, globus pallidus | combining form | 15_4 |
| papill/o- | nipple, nipple like structure | combining form | 14_3 |
| Papilla | nipple, nipple like structure | word | 14_3 |
| papul/o- | papule | combining form | 14_15 |
| pedicul/o- | louse, lice | combining form | 15_22 |
| pell/o- | skin | combining form | 14_2 |
| petechi/o- | petechia, red spots | combining form | 14_16 |
| Petechia | petechia, red spots | word | 14_16 |
| prurit/o- | severe itch | combining form | 15_21 |
| Pruritus | severe itch | word | 15_21 |
| psor/o- | itch, psoriasis | combining form | 15_21 |
| Psoriasis | itch, psoriasis | word | 15_21 |
| purpur/o- | purpura, purple | combining form | 14_16 |
| Purpura | purpura, purple | word | 14_16 |
| pustul/o- | pustule | combining form | 14_15 |
| Pustula | pustule | word | 14_15 |
| rhytid/o- | wrinkle | combining form | 15_23 |
| Rhytide | wrinkle | word | 15_23 |
| Ruga | crease, fold | word | 15_23 |
| sarc/o- | flesh, muscle | combining form | 14_2 |
| scabi/o- | scabies (caused by mites) | combining form | 15_21 |
| Scabies | scabies (caused by mites) | word | 15_21 |
| seb/o- | sebum | combining form | 14_4 |
| sicc/o- | dry | combining form | 15_21 |
| squam/o- | scale, scaly | combining form | 15_20 |
| stear/o- | sebum, fat | combining form | 14_4 |
| strat/o- | layer | combining form | 14_2 |
| Stratum | layer | word | 14_2 |
| sud/o- | sweat | combining form | 14_4 |
| tel/o- | end, complete, purpose | combining form | 14_16 |
| tele- | distant | root | 14_16 |
| Thrix | hair | word | 14_3 |
| trich/o- | hair | combining form | 14_3 |
| Ulcer | ulcer | word | 14_14 |
| ulcer/o- | ulcer | combining form | 14_14 |
| ungu/o- | fingernail, toenail, claws, talon, hoof | combining form | 14_4 |
| urtic/o- | wheal, hive | combining form | 14_15 |
| Urtica | wheal, hive | word | 14_15 |
| verruc/o- | wart | combining form | 14_14 |
| Vesicula | vesicle, small blister | word | 14_15 |
| xanth/o- | yellow | combining form | 15_4 |

### Chapter 7 (138)

Table pages checked: 16_11, 16_12, 16_13, 16_14, 16_18, 16_19, 16_20, 17_7, 17_18, 17_19, 17_20, 17_21, 17_22, 17_23, 17_24, 18_7, 18_8, 18_9, 18_19, 18_20, 18_21, 18_22, 20_1, 20_2, 20_3, 20_4

| Term | Meaning | Kind | Page |
|---|---|---|---|
| -olisthesis | slipping | suffix | 20_3 |
| -pedia | education in X | suffix | 20_1 |
| -phyma | a growth, tumor | suffix | 16_19 |
| abduct/o- | to lead or convey away (midline) | combining form | 18_19 |
| Abductor | to lead or convey away (midline) | word | 18_19 |
| adduct/o- | to lead or convey toward (midline) | combining form | 18_19 |
| Adductor | to lead or convey toward (midline) | word | 18_19 |
| ankyl/o- | stiff, fused, crooked | combining form | 20_2 |
| Arrector | to lift up | word | 18_22 |
| articul/o- | joint, to join, to speak clearly | combining form | 16_11 |
| Articulatio | joint, to join, to speak clearly | word | 16_11 |
| astragal/o- | talus bone | combining form | 17_23 |
| Astragalus | talus bone | word | 17_23 |
| Bifid | split in two | word | 20_3 |
| bifid/o- | split in two | combining form | 20_3 |
| burs/o- | bursa (anatomical), bag, pouch | combining form | 16_13 |
| Bursa | bursa (anatomical), bag, pouch | word | 16_13 |
| Calcaneus | calcaneus bone | word | 17_23 |
| campt/o- | bent, curved | combining form | 20_3 |
| capsul/o- | capsule | combining form | 16_12 |
| Capsula | capsule | word | 16_12 |
| cartilag/o- | cartilage | combining form | 16_12 |
| Cartilago | cartilage | word | 16_12 |
| cav/o- | hollow | combining form | 20_2 |
| chondr/o- | cartilage | combining form | 16_12 |
| clavicul/o- | clavicle, collarbone | combining form | 17_20 |
| coccyg/o- | coccyx, tailbone | combining form | 17_19 |
| Coccyx | coccyx, tailbone | word | 17_19 |
| Costa | rib | word | 17_20 |
| crepit/o- | creak, crackle | combining form | 20_1 |
| depress/o- | to press down | combining form | 18_21 |
| Depressor | to press down | word | 18_22 |
| desm/o- | ligament, band, bond | combining form | 16_12 |
| dilat/o- | to spread out | combining form | 18_21 |
| Dilatator | to spread out | word | 18_21 |
| duc/o- | to lead, convey | combining form | 18_19 |
| erect/o- | to lift up | combining form | 18_22 |
| Erector | to lift up | word | 18_22 |
| extens/o- | to stretch out, straighten, extend | combining form | 18_20 |
| fasci/o- | fascia, band | combining form | 16_13 |
| Fascia | fascia, band | word | 16_13 |
| fascicul/o- | a small bundle of rod like structures, fascicle | combining form | 18_8 |
| Fasciculus | a small bundle of rod like structures, fascicle | word | 18_8 |
| fibr/o- | fiber, fibril (muscle fiber) | combining form | 18_8 |
| Fibrilla | fiber, fibril (muscle fiber) | word | 18_8 |
| flex/o- | to bend, flex | combining form | 18_20 |
| Flexor | to bend, flex | word | 18_20 |
| foramin/o- | a hole or passageway in a bone (foramen) | combining form | 16_19 |
| frang/o- | break, broken | combining form | 20_1 |
| humer/o- | humerus | combining form | 17_21 |
| Humerus | humerus | word | 17_21 |
| ili/o- | ilium bone | combining form | 17_22 |
| Ischium | ischium bone | word | 17_22 |
| jug/o- | joint, a joining | combining form | 16_11 |
| Junctura | joint, a joining | word | 16_11 |
| kyph/o- | bent forward (convex posteriorly) | combining form | 20_2 |
| lamin/o- | plate (lamina) | combining form | 16_19 |
| Lamina | plate (lamina) | word | 16_20 |
| lei/o- | smooth | combining form | 18_7 |
| lemm/o- | membrane, husk, sheath like structure | combining form | 18_8 |
| levat/o- | to lift, raise | combining form | 18_22 |
| Levator | to lift, raise | word | 18_22 |
| ligament/o- | ligament | combining form | 16_11 |
| Ligamentum | ligament | word | 16_11 |
| ligat/o- | to bind, tie | combining form | 16_11 |
| lord/o- | bent backward (convex anteriorly) | combining form | 20_2 |
| lumb/o- | loin, lumbar | combining form | 17_19 |
| Lumbus | loin, lumbar | word | 17_19 |
| lux/o- | dislocated | combining form | 20_1 |
| mandibul/o- | mandible | combining form | 17_18 |
| Mandibula | mandible | word | 17_18 |
| maxill/o- | maxilla | combining form | 17_18 |
| Maxilla | maxilla | word | 17_18 |
| menisc/o- | meniscus, crescent | combining form | 16_12 |
| Meniscus | meniscus, crescent | word | 16_12 |
| myel/o- | bone marrow, spinal cord | combining form | 16_18 |
| oppon/o- | to place opposite (oppose) | combining form | 18_21 |
| Opponens | to place opposite (oppose) | word | 18_21 |
| orth/o- | straight, correct, normal, upright | combining form | 20_1 |
| patell/o- | patella bone | combining form | 17_22 |
| Patella | patella bone | word | 17_22 |
| Perone | fibula bone | word | 17_23 |
| perone/o- | fibula bone | combining form | 17_23 |
| phyt/o- | a growth, plant | combining form | 16_19 |
| plan/o- | flat | combining form | 20_2 |
| pon/o- | to place, put | combining form | 18_21 |
| por/o- | passage, pore | combining form | 20_1 |
| press/o- | to press | combining form | 18_21 |
| pron/o- | face down, lying prone | combining form | 18_20 |
| Pronator | face down, lying prone | word | 18_20 |
| pub/o- | pubic bone, adult, puberty | combining form | 17_22 |
| Pubis | pubic bone, adult, puberty | word | 17_22 |
| rach/o- | vertebral column, spinal cord | combining form | 17_18 |
| Rachis | vertebral column, spinal cord | word | 17_19 |
| radi/o- | radius, ray, radioactive | combining form | 17_21 |
| Radius | radius, ray, radioactive | word | 17_21 |
| rect/o- | straight, correct | combining form | 18_22 |
| rhabd/o- | striated, rod, rod like | combining form | 18_7 |
| Rheum | flow, discharge, rheumatoid arthritis | word | 20_2 |
| rheum/o- | flow, discharge, rheumatoid arthritis | combining form | 20_2 |
| Rheuma | flow, discharge, rheumatoid arthritis | word | 20_2 |
| rot/o- | to turn around | combining form | 18_19 |
| Rotator | to turn around | word | 18_20 |
| sacr/o- | sacrum bone, sacred | combining form | 17_19 |
| Sacrum | sacrum bone, sacred | word | 17_19 |
| scaph/o- | scaphoid, shaped like the hull of a boat | combining form | 17_24 |
| scapul/o- | scapula, shoulder blade | combining form | 17_20 |
| Scapula | scapula, shoulder blade | word | 17_20 |
| scoli/o- | bent sideways, crooked | combining form | 20_3 |
| sequestr/o- | fragment of bone/tissue | combining form | 20_2 |
| Sequestrum | fragment of bone/tissue | word | 20_2 |
| skelet/o- | skeleton | combining form | 17_18 |
| spasm/o- | spasm | combining form | 20_3 |
| Sphincter | to bind/constrict, ringlike muscle of an orifice (sphincter) | word | 18_21 |
| sphincter/o- | to bind/constrict, ringlike muscle of an orifice (sphincter) | combining form | 18_21 |
| spin/o- | spine, thorn, vertebral column | combining form | 17_18 |
| Spina | spine, thorn, vertebral column | word | 17_18 |
| stern/o- | sternum, breastbone | combining form | 17_20 |
| Sternum | sternum, breastbone | word | 17_20 |
| supin/o- | face up, lying supine | combining form | 18_20 |
| synovi/o- | synovial fluid | combining form | 16_12 |
| Synovia | synovial fluid | word | 16_12 |
| tal/o- | talus bone, ankle | combining form | 17_23 |
| talip/o- | deformity of foot and ankle | combining form | 20_2 |
| Talipes | deformity of foot and ankle | word | 20_2 |
| Talus | talus bone, ankle | word | 17_23 |
| ten/o- | tendon | combining form | 16_13 |
| tendin/o- | tendon | combining form | 16_13 |
| Tendo | tendon | word | 16_13 |
| tibi/o- | tibia bone | combining form | 17_23 |
| Tibia | tibia bone | word | 17_23 |
| ton/o- | tension, tone | combining form | 18_9 |
| tors/o- | twist, turn | combining form | 20_3 |
| tract/o- | to draw, pull | combining form | 20_3 |
| Ulna | ulna | word | 17_21 |
| valg/o- | bent outward | combining form | 20_2 |
| var/o- | bent inward | combining form | 20_2 |
| xiph/o- | xiphoid process, sword like | combining form | 17_20 |

### Chapter 8 (118)

Table pages checked: 21_2, 21_3, 21_4, 21_5, 21_6, 21_7, 22_12, 22_13, 22_14, 23_10, 23_11, 23_12, 23_13, 23_14, 23_21, 23_22, 23_23

| Term | Meaning | Kind | Page |
|---|---|---|---|
| -poiesis | to make, produce | suffix | 23_11 |
| -staxis | dripping, oozing | suffix | 23_22 |
| acanth/o- | thorn, spine, spiny | combining form | 23_21 |
| Acantha | thorn, spine, spiny | word | 23_21 |
| Aneurysm | abnormal widening of a vessel | word | 22_14 |
| aneurysm/o- | abnormal widening of a vessel | combining form | 22_14 |
| angin/o- | angina pectoris, choking | combining form | 22_13 |
| Angina | angina pectoris, choking | word | 22_13 |
| anis/o- | unequal | combining form | 23_21 |
| Aorta | aorta | word | 21_4 |
| arc/o- | arch, a curved structure, a bow | combining form | 21_6 |
| Arcus | arch, a curved structure, a bow | word | 21_6 |
| arteriol/o- | arteriole | combining form | 21_5 |
| Arteriola | arteriole | word | 21_5 |
| ather/o- | fatty plaque | combining form | 22_14 |
| atri/o- | atrium (a chamber of the heart), a central room | combining form | 21_3 |
| Atrium | atrium (a chamber of the heart), a central room | word | 21_3 |
| bas/o- | base, foundation, step, a walking | combining form | 23_12 |
| blast/o- | embryonic cell, formative cell or layer, bud or shoot | combining form | 23_11 |
| brady- | slow | prefix | 22_13 |
| bubon/o- | swollen lymph node(s) | combining form | 23_14 |
| capillar/o- | capillary | combining form | 21_6 |
| Capillary | capillary | word | 21_6 |
| Carotid | carotid | word | 21_4 |
| carotid/o- | carotid | combining form | 21_4 |
| chord/o- | cord, tendon | combining form | 21_3 |
| claudic/o- | limping | combining form | 22_14 |
| clus/o- | shut, closed off | combining form | 22_14 |
| coagul/o- | thickening of liquid into a gel or solid, particularly blood | combining form | 23_13 |
| coarct/o- | to confine | combining form | 22_14 |
| corpuscul/o- | corpuscle, small mass or body | combining form | 23_12 |
| cras/o- | mixture, temperament | combining form | 23_21 |
| cresc/o- | increasing, grow, crescent | combining form | 21_3 |
| crit/o- | separate, decide | combining form | 23_21 |
| cuspid/o- | cuspid, point | combining form | 21_3 |
| diastol/o- | expansion | combining form | 22_13 |
| Diastole | expansion | word | 22_13 |
| dilat/o- | expand | combining form | 22_13 |
| echin/o- | spiny | combining form | 23_21 |
| embol/o- | a moving clot in the blood (embolus), an interjection | combining form | 23_22 |
| eos/o- | dawn, early, morning red | combining form | 23_12 |
| eosin/o- | red dyes used in histology (Eosine) | combining form | 23_12 |
| Eosine | red dyes used in histology (Eosine) | word | 23_12 |
| eury- | wide | root | 22_14 |
| fibrill/o- | fibril, fiber, *quivering of the heart | combining form | 22_13 |
| furc/o- | a forking, splitting | combining form | 21_6 |
| fus/o- | a pouring, melting | combining form | 23_23 |
| glob/o- | ball, sphere | combining form | 23_12 |
| granul/o- | granule, small grain | combining form | 23_12 |
| immun/o- | free from, safe | combining form | 23_23 |
| isch/o- | hold back | combining form | 22_14 |
| jugul/o- | jugular vein, throat | combining form | 21_4 |
| Jugulum | jugular vein, throat | word | 21_4 |
| kary/o- | center of cell (nucleus), nut, kernel | combining form | 23_12 |
| Karyon | center of cell (nucleus), nut, kernel | word | 23_12 |
| leuk/o- | white, white blood cell | combining form | 23_11 |
| lumin/o- | light, lumen (the open space between walls of a vessel) | combining form | 21_7 |
| lun/o- | moon | combining form | 21_3 |
| Lymph | lymph, water | word | 23_13 |
| lymph/o- | lymph, water | combining form | 23_13 |
| mitr/o- | mitral valve | combining form | 21_3 |
| morph/o- | shape, form | combining form | 23_12 |
| nucle/o- | center of cell (nucleus), nut, kernel | combining form | 23_12 |
| Nucleus | center of cell (nucleus), nut, kernel | word | 23_12 |
| osti/o- | orifice, opening | combining form | 21_5 |
| Ostium | orifice, opening | word | 21_5 |
| palpit/o- | sensation of rapid beating of the heart | combining form | 22_13 |
| pariet/o- | wall | combining form | 21_4 |
| phil/o- | attraction, love | combining form | 23_13 |
| phor/o- | to bear, convey; (-phor, -phore) bearer; (-phoresis) transmission | combining form | 22_14 |
| plasm/o- | fluid portion of blood (plasma), something formed or shaped | combining form | 23_11 |
| Plasma | fluid portion of blood (plasma), something formed or shaped | word | 23_11 |
| ple/o- | more, increased | combining form | 23_21 |
| pleth/o- | excess, overfullness | combining form | 23_23 |
| Plethora | excess, overfullness | word | 23_23 |
| plex/o- | plexus (an interwoven network of vessels or nerves), to plait, interweave | combining form | 21_6 |
| poikil/o- | irregular, varied, spotted, mottled | combining form | 23_21 |
| port/o- | gate, entrance (port of entry of a vessel or nerve into an organ) | combining form | 21_5 |
| ram/o- | ramus (a branching of vessels), branch, branchlike | combining form | 21_6 |
| ret/o- | net, network | combining form | 21_6 |
| reticul/o- | net, network | combining form | 23_12 |
| Rhythm | rhythm | word | 22_12 |
| rhythm/o- | rhythm | combining form | 22_12 |
| sanguin/o- | blood | combining form | 23_10 |
| saphen/o- | saphenous vein | combining form | 21_5 |
| Saphena | saphenous vein | word | 21_5 |
| scler/o- | hard | combining form | 22_14 |
| Sepsis | sepsis | word | 23_22 |
| septic/o- | sepsis | combining form | 23_22 |
| Septum | a wall dividing two cavities | word | 21_4 |
| ser/o- | fluid left over after blood clotting (blood serum), a watery fluid | combining form | 23_11 |
| Serum | fluid left over after blood clotting (blood serum), a watery fluid | word | 23_11 |
| Spasmus | convulsion, spasm | word | 22_13 |
| sphygm/o- | pulse | combining form | 22_12 |
| Sphygmus | pulse | word | 22_12 |
| splen/o- | spleen | combining form | 23_13 |
| Staxis | dripping, oozing | word | 23_22 |
| steth/o- | chest | combining form | 22_13 |
| strict/o- | to narrow, bind, compress | combining form | 22_13 |
| systol/o- | contraction | combining form | 22_12 |
| Systole | contraction | word | 22_12 |
| tachy- | quick, rapid | combining form | 22_13 |
| tens/o- | stretch | combining form | 22_13 |
| thromb/o- | a clot | combining form | 23_11 |
| Thrombus | a clot | word | 23_11 |
| thym/o- | thymus gland | combining form | 23_13 |
| tonsill/o- | tonsil | combining form | 23_13 |
| tox/o- | poison, bow, and arrow | combining form | 23_21 |
| valv/o- | valve | combining form | 21_3 |
| Valva | valve | word | 21_3 |
| valvul/o- | valvule | combining form | 21_3 |
| varic/o- | a swollen, tortuous vein | combining form | 22_14 |
| ventricul/o- | ventricle, a small cavity | combining form | 21_4 |
| Ventriculus | ventricle, a small cavity | word | 21_4 |
| venul/o- | venule | combining form | 21_6 |
| Venula | venule | word | 21_6 |
| viscer/o- | organ | combining form | 21_4 |
| Viscus | organ | word | 21_4 |

### Chapter 9 (53)

Table pages checked: 25_1, 25_2, 25_3, 25_4, 25_13, 25_14, 26_13, 26_14, 26_15

| Term | Meaning | Kind | Page |
|---|---|---|---|
| -loquy | voice, speech | suffix | 26_13 |
| aether/o- | ether | combining form | 25_14 |
| alveol/o- | alveolus, cavity, socket, sac | combining form | 25_3 |
| anem/o- | wind | combining form | 25_14 |
| antr/o- | cave; cavity or sinus | combining form | 25_1 |
| asthm/o- | asthma | combining form | 26_14 |
| Asthma | asthma | word | 26_14 |
| atel/o- | incomplete, imperfect | combining form | 26_14 |
| atm/o- | vapor, air, gas | combining form | 25_14 |
| auscultat/o- | to listen | combining form | 26_13 |
| blenn/o- | mucus | combining form | 26_14 |
| bronch/o- | bronchus | combining form | 25_2 |
| bronchiol/o- | bronchiole | combining form | 25_2 |
| Bronchiolus | bronchiole | word | 25_2 |
| capn/o- | carbon dioxide, smoke | combining form | 25_14 |
| coni/o- | dust | combining form | 26_14 |
| Diaphragm | diaphragm | word | 25_3 |
| diaphragm/o- | diaphragm | combining form | 25_3 |
| epiglott/o- | epiglottis | combining form | 25_1 |
| Epiglottis | epiglottis | word | 25_2 |
| fus/o- | pour, melt | combining form | 26_15 |
| glott/o- | vocal cords, tongue | combining form | 25_2 |
| hal/o- | breath, breathing | combining form | 25_13 |
| Halitus | breath, breathing | word | 25_13 |
| lob/o- | lobe, pod | combining form | 25_3 |
| mediastin/o- | mediastinum | combining form | 25_4 |
| Mediastinum | mediastinum | word | 25_4 |
| muc/o- | mucus | combining form | 26_14 |
| Mucus | mucus | word | 26_14 |
| nar/i- | nostril | combining form | 25_1 |
| nebul/o- | cloud, cloud like, mist | combining form | 25_14 |
| Phlegm | phlegm | word | 26_13 |
| phlegmat/o- | phlegm | combining form | 26_13 |
| phlegmon/o- | inflammation | combining form | 26_13 |
| phon/o- | voice, sound | combining form | 26_13 |
| phragm/o- | obstruction, wall | combining form | 25_3 |
| phys/o- | air, gas, air bubble | combining form | 25_14 |
| platy- | flat, broad | prefix | 25_13 |
| pleur/o- | pleura, rib, side | combining form | 25_3 |
| Pleura | pleura, rib, side | word | 25_3 |
| pne/o- | breath, breathing | combining form | 25_13 |
| pneum/o- | wind, gas, air | combining form | 25_13 |
| ptyal/o- | spit, spitting | combining form | 26_14 |
| Ptysis | spit, spitting | word | 26_14 |
| rhin/o- | nose | combining form | 25_1 |
| Spasm | spasm | word | 26_15 |
| spir/o- | breath, breathing | combining form | 25_13 |
| sput/o- | sputum, spit | combining form | 26_13 |
| tachy- | rapid, quick, speed | prefix | 25_13 |
| trach/o- | rough | combining form | 25_2 |
| trache/o- | trachea | combining form | 25_2 |
| Trachea | trachea | word | 25_2 |
| tubercul/o- | tubercle, TB | combining form | 26_14 |

### Chapter 10 (89)

Table pages checked: 27_3, 27_4, 27_5, 27_6, 27_7, 27_8, 27_9, 27_10, 29_6, 29_7, 29_8, 29_9, 29_10, 29_11, 30_14, 30_15, 30_16

| Term | Meaning | Kind | Page |
|---|---|---|---|
| -lagnia | lust, sexual arousal | suffix | 30_16 |
| amygdal/o- | amygdala (almond-shaped nuclei in the temporal lobe), almond, tonsil | combining form | 27_5 |
| Amygdala | amygdala (almond-shaped nuclei in the temporal lobe), almond, tonsil | word | 27_5 |
| arachn/o- | arachnoid membrane, spider, spider-like | combining form | 27_6 |
| ax/o- | axon (long process of a neuron), axle, axis | combining form | 27_10 |
| Axon | axon (long process of a neuron), axle, axis | word | 27_10 |
| cerebell/o- | cerebellum | combining form | 27_4 |
| Cerebellum | cerebellum | word | 27_4 |
| cerebr/o- | cerebrum (largest part of the brain), brain | combining form | 27_4 |
| chore/o- | chorea (i.e. involuntary dancing/writhing movement), dance | combining form | 29_9 |
| Chorea | chorea (i.e. involuntary dancing/writhing movement), dance | word | 29_9 |
| clon/o- | clonus (i.e. spasmodic alteration of muscle contractions) | combining form | 29_9 |
| Clonus | clonus (i.e. spasmodic alteration of muscle contractions) | word | 29_9 |
| Coma | coma (i.e. state of unconsciousness that cannot be aroused from) | word | 29_10 |
| comat/o- | coma (i.e. state of unconsciousness that cannot be aroused from) | combining form | 29_10 |
| Cortex | cortex (cerebrum), outer layer, bark | word | 27_8 |
| cortic/o- | cortex (cerebrum), outer layer, bark | combining form | 27_8 |
| dendr/o- | dendrite (part of neuron), tree, branched structure | combining form | 27_10 |
| Dendron | dendrite (part of neuron), tree, branched structure | word | 27_10 |
| dur/o- | dura mater membrane, hard | combining form | 27_6 |
| fid/o- | split, cleave | combining form | 27_7 |
| fissur/o- | fissure, deep groove | combining form | 27_7 |
| fun/o- | rope, cord | combining form | 27_9 |
| funicul/o- | funicle, rope-like | combining form | 27_8 |
| Funis | rope, cord | word | 27_9 |
| gangli/o- | ganglion (groups of nerve cells) | combining form | 27_9 |
| gli/o- | glia (supporting tissue of the nervous system), glue | combining form | 27_9 |
| Glia | glia (supporting tissue of the nervous system), glue | word | 27_9 |
| gnost/o- | knowledge | combining form | 29_6 |
| gyr/o- | gyrus (a convolution of the cerebrum), circle, ring | combining form | 27_7 |
| Gyrus | gyrus (a convolution of the cerebrum), circle, ring | word | 27_7 |
| hallucin/o- | a false sensory perception | combining form | 30_15 |
| hedon/o- | pleasure | combining form | 30_15 |
| hippocamp/o- | hippocampus, seahorse | combining form | 27_5 |
| Hippocampus | hippocampus, seahorse | word | 27_5 |
| hypn/o- | sleep | combining form | 29_10 |
| ict/o- | seizure, stroke (CVA), blow | combining form | 29_8 |
| kinesi/o- | movement | combining form | 29_7 |
| lal/o- | speech | combining form | 29_10 |
| leps/o- | seizure | combining form | 29_8 |
| lept/o- | thin | combining form | 27_6 |
| leth/o- | forgetfulness | combining form | 29_7 |
| letharg/o- | mental sluggishness, drowsiness | combining form | 29_7 |
| lex/o- | word, speech, reading | combining form | 29_10 |
| limb/o- | limbic system, border | combining form | 27_5 |
| Limbus | limbic system, border | word | 27_5 |
| mani/o- | frenzy, madness | combining form | 30_15 |
| Mania | frenzy, madness | word | 30_15 |
| ment/o- | mind | combining form | 30_14 |
| mnemon/o- | memory | combining form | 29_7 |
| mot/o- | movement | combining form | 29_7 |
| narc/o- | stupor, sleep | combining form | 29_9 |
| narciss/o- | self-love | combining form | 30_15 |
| no/o- | mind, thought | combining form | 30_14 |
| Noesis | mind, thought | word | 30_14 |
| not/o- | the back | combining form | 27_10 |
| oneir/o- | dream | combining form | 29_11 |
| orect/o- | appetite | combining form | 30_16 |
| pachy- | thick | root | 27_6 |
| Palsy | paralysis | word | 29_9 |
| Panic | panic | word | 30_15 |
| Paresis | partial paralysis | word | 29_9 |
| phag/o- | eat, swallow | combining form | 29_11 |
| phaner/o- | evident, visible | combining form | 30_15 |
| phant/o- | illusion, hallucination | combining form | 30_15 |
| phob/o- | fear, avoidance | combining form | 30_15 |
| phor/o- | bearing (*in psychology, a mental state in respect to emotional well being), carrying, bringing | combining form | 30_14 |
| phras/o- | speech, phrase | combining form | 29_10 |
| pleg/o- | paralysis, stroke | combining form | 29_9 |
| poli/o- | gray, gray matter of CNS | combining form | 27_8 |
| Pons | pons (of the brain), bridge-like structure | word | 27_5 |
| praxi/o- | activity, doing, practice | combining form | 29_7 |
| Praxis | activity, doing, practice | word | 29_7 |
| psych/o- | mind, soul | combining form | 30_14 |
| Psyche | mind, soul | word | 30_14 |
| pykn/o- | thick, dense, frequent | combining form | 29_8 |
| radicul/o- | nerve root, root | combining form | 27_9 |
| rhiz/o- | nerve root, root | combining form | 27_9 |
| somn/o- | sleep | combining form | 29_10 |
| sopor/o- | sleep | combining form | 29_10 |
| sthen/o- | strength | combining form | 29_9 |
| tax/o- | coordination, order | combining form | 29_8 |
| Taxis | coordination, order | word | 29_8 |
| thalam/o- | thalamus (mass of gray matter located in the diencephalon), chamber, inner room | combining form | 27_5 |
| thym/o- | emotion, state of mind | combining form | 30_14 |
| trem/o- | shaking, trembling | combining form | 29_11 |
| Tremor | shaking, trembling | word | 29_11 |
| vert/o- | turning | combining form | 29_11 |
| vertebr/o- | vertebra, back bone | combining form | 27_10 |

### Chapter 11 (94)

Table pages checked: 31_4, 31_5, 31_6, 31_14, 31_15, 31_16, 31_17, 31_18, 32_10, 32_11, 32_12, 32_21, 32_22, 32_23, 32_24, 33_3, 33_4, 33_5

| Term | Meaning | Kind | Page |
|---|---|---|---|
| Acousma | sound | word | 33_4 |
| acousmat/o- | sound | combining form | 33_4 |
| acust/o- | listening, sense of hearing | combining form | 31_6 |
| ambly/o- | dull | combining form | 32_10 |
| aqu/o- | water, water-like | combining form | 31_15 |
| Aqua | water, water-like | word | 31_15 |
| audit/o- | listening, sense of hearing | combining form | 31_6 |
| bath/o- | depth, deep | combining form | 33_4 |
| blephar/o- | eyelid | combining form | 31_18 |
| bleps/o- | sense of sight | combining form | 31_5 |
| camer/o- | chamber, cavity | combining form | 31_15 |
| cataract/o- | cataract | combining form | 32_12 |
| cer/o- | wax | combining form | 33_5 |
| cerumin/o- | earwax | combining form | 33_4 |
| chalas/o- | loose, slack | combining form | 32_12 |
| Choroid | choroid (*middle tunic of the eye) | word | 31_15 |
| choroid/o- | choroid (*middle tunic of the eye) | combining form | 31_15 |
| cili/o- | ciliary body, eyelash, hair-like process | combining form | 31_16 |
| Cilium | ciliary body, eyelash, hair-like process | word | 31_16 |
| cochle/o- | cochlea of the inner ear, spiral shell | combining form | 32_23 |
| Cochlea | cochlea of the inner ear, spiral shell | word | 32_23 |
| conch/o- | auricle (visible external ear), shell, shell-like | combining form | 32_21 |
| Concha | auricle (visible external ear), shell, shell-like | word | 32_21 |
| conjunctiv/o- | conjunctiva | combining form | 31_18 |
| Conjunctiva | conjunctiva | word | 31_18 |
| Cornea | cornea, hard, horn-like | word | 31_16 |
| cycl/o- | ciliary body of the eye, circle, wheel | combining form | 31_16 |
| dacry/o- | tear | combining form | 31_18 |
| dipl/o- | double | combining form | 32_10 |
| fenestr/o- | opening, window | combining form | 32_23 |
| Fenestra | opening, window | word | 32_23 |
| geus/o- | tasting, sense of taste | combining form | 31_5 |
| glauc/o- | silver, gray, or bluish green | combining form | 32_12 |
| gust/o- | tasting, sense of taste | combining form | 31_5 |
| hapt/o- | touching, sense of touch, to seize | combining form | 31_6 |
| hyal/o- | glass, glass-like (*vitreous humor of the eye) | combining form | 31_15 |
| incud/o- | incus (one of the ossicles of the ear), anvil | combining form | 32_22 |
| Incus | incus (one of the ossicles of the ear), anvil | word | 32_22 |
| ir/o- | iris of the eye, rainbow, rainbow-like | combining form | 31_17 |
| Iris | iris of the eye, rainbow, rainbow-like | word | 31_17 |
| junct/o- | to join, joined | combining form | 31_18 |
| labyrinth/o- | labyrinth of the ear, maze | combining form | 32_22 |
| lacrim/o- | tear | combining form | 31_18 |
| Lacrima | tear | word | 31_18 |
| Lens | lens, lentil, lentil shaped | word | 31_16 |
| lent/o- | lens, lentil, lentil shaped | combining form | 31_16 |
| malle/o- | malleus (one of the ossicles of the ear), hammer | combining form | 32_22 |
| Malleus | malleus (one of the ossicles of the ear), hammer | word | 32_22 |
| Mastoid | mastoid (process of the temporal bone) | word | 33_4 |
| mastoid/o- | mastoid (process of the temporal bone) | combining form | 33_4 |
| mi/o- | less, smaller | combining form | 32_12 |
| mitt/o- | to send, let go | combining form | 31_18 |
| mydriat- | enlargement of the pupil | root | 32_12 |
| myring/o- | eardrum, membrane | combining form | 32_24 |
| Myringa | eardrum, membrane | word | 32_24 |
| noct/o- | night | combining form | 32_11 |
| nyct/o- | night | combining form | 32_11 |
| nystagm/o- | nystagmus (*disorder involving involuntary movement of the eye) | combining form | 32_11 |
| olfact/o- | smelling, sense of smell | combining form | 31_5 |
| op/o- | seeing, sense of sight | combining form | 31_4 |
| ophthalm/o- | eye | combining form | 31_15 |
| opt/o- | seeing, sense of sight | combining form | 31_4 |
| Osmesis | smelling, sense of smell | word | 31_5 |
| osphresi/o- | smelling, sense of smell | combining form | 31_5 |
| palpebr/o- | eyelid | combining form | 31_17 |
| phac/o- | lens, lentil | combining form | 31_16 |
| phot/o- | light | combining form | 32_10 |
| pinn/o- | auricle (visible external ear), feather, fin, wing | combining form | 32_21 |
| pteryg/o- | wing, wing-like | combining form | 32_12 |
| pup/o- | pupa (developmental stage after a larva) | combining form | 31_17 |
| Pupa | pupa (developmental stage after a larva) | word | 31_17 |
| pupill/o- | pupil of the eye | combining form | 31_17 |
| Pupilla | pupil of the eye | word | 31_17 |
| retin/o- | retina (*innermost tunic of the eye) | combining form | 31_15 |
| saccul/o- | saccule of the inner ear, bag, sack | combining form | 32_23 |
| Sacculus | saccule of the inner ear, bag, sack | word | 32_23 |
| schist/o- | split, cleft | combining form | 32_11 |
| scler/o- | sclera of the eye, hard | combining form | 31_17 |
| scot/o- | darkness | combining form | 32_11 |
| son/o- | sound | combining form | 33_3 |
| Sone | sound | word | 33_3 |
| staped/o- | stapes (one of the ossicles of the ear), stirrup | combining form | 32_22 |
| stigmat/o- | spot, point, shame/disgrace | combining form | 32_10 |
| strabism/o- | strabismus (*disorder of the eye in respect to the optic axis) | combining form | 32_11 |
| Strabismus | strabismus (*disorder of the eye in respect to the optic axis) | word | 32_11 |
| tact/o- | touching, sense of touch | combining form | 31_6 |
| tinnit/o- | a ringing, buzzing, hissing sound in the ear | combining form | 33_4 |
| tret/o- | perforated, bored | combining form | 33_4 |
| Tympanum | eardrum, drum | word | 32_24 |
| utricul/o- | utricle of the inner ear, bag, sack | combining form | 32_23 |
| Utriculus | utricle of the inner ear, bag, sack | word | 32_23 |
| Vestibulum | vestibule of the inner ear, an entrance | word | 32_22 |
| vis/o- | seeing, sense of sight | combining form | 31_4 |
| vitre/o- | glass, glass-like (*vitreous humor of the eye) | combining form | 31_15 |

### Chapter 12 (30)

Table pages checked: 34_10, 34_11, 34_12, 34_13, 34_17, 34_18, 34_19, 34_20, 35_7

| Term | Meaning | Kind | Page |
|---|---|---|---|
| ag/o- | hormone that promotes something; leading forth, duct | combining form | 34_18 |
| cretin/o- | cretinism | combining form | 34_7 |
| crin/o- | to secrete | combining form | 34_10 |
| dips/o- | thirst | combining form | 34_7 |
| estr/o- | estrogen, estrus cycle (breeding period), sexual desire | combining form | 34_19 |
| Estrus | estrogen, estrus cycle (breeding period), sexual desire | word | 34_19 |
| gest/o- | hormone that helps with bearing (progestin); to carry, produce, bear | combining form | 34_18 |
| Glans | glandule, gland | word | 34_10 |
| gluc/o- | sugar, glucose | combining form | 34_19 |
| gonad/o- | testicle or ovary | combining form | 34_12 |
| hirsut/o- | hairy | combining form | 34_7 |
| hol/o- | whole, entire | combining form | 34_10 |
| hormon/o- | hormone | combining form | 34_17 |
| hypophys/o- | an undergrowth, pituitary gland | combining form | 34_11 |
| Hypophysis | an undergrowth, pituitary gland | word | 34_11 |
| insul/o- | insulin, island | combining form | 34_19 |
| kin/o- | hormone or chemical that stimulates activity, movement (-kinin), action | combining form | 34_18 |
| liber/o- | a hormone or chemical that releases another hormone (-liberin), to free | combining form | 34_19 |
| melit/o- | honey, sugar, bees | combining form | 34_7 |
| myx/o- | mucus, slime | combining form | 34_7 |
| orex/i- | appetite | combining form | 34_7 |
| ovari/o- | ovary | combining form | 34_12 |
| parathyroid/o- | parathyroid gland | combining form | 34_11 |
| pine/o- | pineal gland, pine cone | combining form | 34_11 |
| priv/o- | deprived of | combining form | 34_7 |
| stat/o- | hormone that inhibits/stops something (-statin); to stand or stop | combining form | 34_18 |
| supraren/o- | suprarenal gland, adrenal gland | combining form | 34_12 |
| test/o- | testicle, testis, witness | combining form | 34_12 |
| toc/o- | labor, parturition | combining form | 34_20 |
| ur/o- | urine | combining form | 34_7 |

### Chapter 13 (104)

Table pages checked: 36_5, 36_6, 36_7, 36_8, 36_9, 36_10, 36_11, 36_12, 37_10, 37_11, 37_12, 38_6, 38_7, 38_8, 38_9

| Term | Meaning | Kind | Page |
|---|---|---|---|
| -ase | enzyme | suffix | 37_11 |
| -chezia | defecation | suffix | 37_12 |
| albumin/o- | albumin, protein | combining form | 37_11 |
| aliment/o- | food | combining form | 37_10 |
| amyl/o- | starch | combining form | 37_11 |
| an/o- | anus | combining form | 36_11 |
| Anus | anus | word | 36_11 |
| aphth/o- | ulcer of the mouth, thrush | combining form | 38_8 |
| append/o- | appendix (something hanging onto another part/body) | combining form | 36_10 |
| asc/o- | sac, saclike | combining form | 38_6 |
| bil/i- | bile | combining form | 37_12 |
| bol/o- | mass of masticated food, lump, mass | combining form | 37_11 |
| carp/o- | fruit | combining form | 37_10 |
| Catharsis | evacuation (of the bowels) | word | 38_9 |
| cathart/o- | evacuation (of the bowels) | combining form | 38_9 |
| caus/o- | to burn, burnt | combining form | 38_9 |
| Cecum | cecum (caecum) | word | 36_10 |
| chol/e- | bile | combining form | 37_12 |
| chyl/o- | chyle (fluid of the lymph system) | combining form | 37_12 |
| chym/o- | chyme (nearly liquid mass of digested food) | combining form | 37_12 |
| cib/o- | food, meal | combining form | 37_10 |
| cirrh/o- | cirrhosis, yellow | combining form | 38_8 |
| Colon | colon | word | 36_10 |
| copr/o- | feces | combining form | 37_12 |
| dent/o- | tooth | combining form | 36_5 |
| diverticul/o- | diverticulum (an outpouching of a structure, particularly an intestine) | combining form | 38_7 |
| doch/o- | duct, receptacle | combining form | 36_8 |
| duct/o- | duct, to draw, lead, or convey | combining form | 36_9 |
| Ductus | a duct | word | 36_9 |
| duoden/o- | duodenum (first part of the small intestine) | combining form | 36_9 |
| emet/o- | vomiting | combining form | 38_6 |
| enem/o- | enema | combining form | 38_9 |
| Enema | enema | word | 38_9 |
| Esophagus | esophagus | word | 36_7 |
| excret- | defecation | root | 37_12 |
| Excreta | defecation | word | 37_12 |
| fec/o- | feces | combining form | 37_12 |
| Feces | feces | word | 37_12 |
| fistul/o- | fistula, tube, pipe like | combining form | 38_7 |
| flat/o- | gas in the GI, to blow | combining form | 38_8 |
| Flatus | gas in the GI | word | 38_8 |
| fruct/o- | fruit, fructose | combining form | 37_10 |
| galact/o- | milk, galactose, galaxy | combining form | 37_10 |
| gingiv/o- | gum | combining form | 36_6 |
| gloss/o- | tongue | combining form | 36_6 |
| Gluten | gluten | word | 37_11 |
| glutin/o- | sticky, adhesive, gluten | combining form | 37_11 |
| gnath/o- | jaw | combining form | 36_6 |
| halit/o- | bad breath | combining form | 38_8 |
| hemorrhoid/o- | hemorrhoid, pile | combining form | 38_8 |
| herni/o- | hernia | combining form | 38_8 |
| Hernia | hernia | word | 38_8 |
| hiat/o- | an opening, gap (hiatus of the diaphragm) | combining form | 36_9 |
| Hiatus | an opening, gap (hiatus of the diaphragm) | word | 36_9 |
| icter/o- | jaundice | combining form | 38_8 |
| ile/o- | ileum (third portion of the small intestine) | combining form | 36_10 |
| Ileum | ileum (third portion of the small intestine) | word | 36_10 |
| jejun/o- | jejunum (second portion of the small intestine) | combining form | 36_10 |
| labi/o- | lip | combining form | 36_5 |
| lact/o- | milk, lactose | combining form | 37_10 |
| lav/o- | washing | combining form | 38_8 |
| lax/o- | loosen, relax | combining form | 38_9 |
| lingu/o- | tongue | combining form | 36_6 |
| mesenter/o- | mesentery | combining form | 36_11 |
| nause/o- | nausea, ship, sailor, sailing | combining form | 38_7 |
| Nausea | nausea | word | 38_7 |
| odont/o- | tooth | combining form | 36_5 |
| oment/o- | omentum | combining form | 36_12 |
| omphal/o- | navel, umbilicus, center | combining form | 36_8 |
| Omphalos | navel, umbilicus, center | word | 36_8 |
| oul/o- | gum | combining form | 36_6 |
| palat/o- | palate | combining form | 36_7 |
| Palatum | palate | word | 36_7 |
| pept/o- | digestion | combining form | 37_12 |
| peritone/o- | peritoneum | combining form | 36_12 |
| Peritoneum | peritoneum | word | 36_12 |
| plic/o- | to fold, a fold | combining form | 38_9 |
| Polyp | polyp | word | 38_7 |
| polyp/o- | polyp | combining form | 38_7 |
| proct/o- | anus and rectum | combining form | 36_11 |
| prote/o- | protein, first, primary | combining form | 37_11 |
| pyl/o- | orifice, portal vein | combining form | 36_11 |
| Pylorus | pylorus (portion of stomach that empties into the duodenum) | word | 36_11 |
| Rectum | rectum (the straight terminal part of the colon) | word | 36_11 |
| sacchar/o- | sugar | combining form | 37_11 |
| saliv/o- | saliva | combining form | 37_12 |
| Saliva | saliva | word | 37_12 |
| scat/o- | feces | combining form | 37_12 |
| sial/o- | saliva | combining form | 37_12 |
| Sigmoid | sigmoid colon | word | 36_11 |
| sigmoid/o- | sigmoid colon | combining form | 36_11 |
| sit/o- | food, grain | combining form | 37_10 |
| splanchn/o- | viscera (internal organs enclosed in a cavity, particularly the abdominal cavity) | combining form | 36_7 |
| Splanchna | viscera (internal organs enclosed in a cavity, particularly the abdominal cavity) | word | 36_7 |
| steat/o- | fat, sebum | combining form | 37_11 |
| sterc/o- | feces | combining form | 37_12 |
| typhl/o- | cecum (caecum), blindness | combining form | 36_10 |
| umbilic/o- | navel, umbilical cord | combining form | 36_8 |
| Umbilicus | navel, umbilical cord | word | 36_8 |
| uvul/o- | uvula | combining form | 36_7 |
| Uvula | uvula | word | 36_7 |
| volv/o- | to roll | combining form | 38_8 |
| vor/o- | to devour, eat | combining form | 37_11 |
| zym/o- | enzyme, fermentation | combining form | 37_11 |

### Chapter 14 (32)

Table pages checked: 39_7, 39_8, 39_17, 39_18, 39_19, 39_20, 39_21, 40_11

| Term | Meaning | Kind | Page |
|---|---|---|---|
| -lapaxy | surgical evacuation (of a stone) | suffix | 40_11 |
| -tripsy | to rub, crush | suffix | 40_11 |
| acid/o- | acidic, acid | combining form | 39_19 |
| albin/o- | white | combining form | 39_21 |
| Albumin | albumin, protein | word | 39_19 |
| alkal/o- | basic, alkali | combining form | 39_19 |
| Alkali | basic, alkali | word | 39_19 |
| azot/o- | nitrogenous waste; nitrogen | combining form | 39_18 |
| calcul/o- | stone | combining form | 40_11 |
| calyc/o- | renal calices, cup like structure | combining form | 39_7 |
| cather/o- | catheter | combining form | 40_11 |
| Catheter | catheter | word | 40_11 |
| cerul/o- | sky blue color; dark blue | combining form | 39_20 |
| creatin/o- | creatine | combining form | 39_18 |
| cyan/o- | blue | combining form | 39_20 |
| fusc/o- | brown | combining form | 39_20 |
| glomerul/o- | glomerulus of the nephron, little ball | combining form | 39_7 |
| grad/o- | step, walk, go | combining form | 39_18 |
| ket/o- | ketone | combining form | 39_19 |
| lute/o- | yellow (pale or orangish) | combining form | 39_20 |
| Luteum | yellow (pale or orangish) | word | 39_20 |
| mict/o- | to urinate | combining form | 39_17 |
| Micturition | to urinate | word | 39_17 |
| nitrit/o- | nitrite (a salt of nitrous acid) | combining form | 39_18 |
| phae/o- | gray | combining form | 39_21 |
| plan/o- | wandering | combining form | 39_17 |
| porphyr/o- | purple, dark red | combining form | 39_20 |
| pyel/o- | renal pelvis, basin | combining form | 39_7 |
| ure/o- | urea (chief nitrogenous waste in urine) | combining form | 39_17 |
| uric/o- | uric acid (crystalline acid present in urine) | combining form | 39_17 |
| urin/o- | urine | combining form | 39_17 |
| virid/o- | green | combining form | 39_20 |

### Chapter 15 (54)

Table pages checked: 41_19, 41_20, 41_21, 41_22, 41_23, 41_24, 43_7, 43_8, 43_9, 43_10, 43_11, 43_12

| Term | Meaning | Kind | Page |
|---|---|---|---|
| aphrodisi/o- | sex, sexual desire | combining form | 41_23 |
| cleist/o- | closed; *suffix surgical closure | combining form | 43_12 |
| clitor/o- | clitoris (*female erectile organ) | combining form | 43_10 |
| Clitoris | clitoris (*female erectile organ) | word | 43_10 |
| colp/o- | the female vagina | combining form | 43_9 |
| didym/o- | testicle, twin, conjoined twin | combining form | 41_20 |
| Epididymis | epididymis (seminal organ resting on the posterior aspect of the testicle) | word | 41_21 |
| episi/o- | pubic region, vulva | combining form | 43_9 |
| Fimbria | fringe of the Fallopian tube, fringe, border | word | 43_8 |
| gland/o- | gland, glans penis, glans clitoris, acorn | combining form | 41_21 |
| gon/o- | generation, genitals, semen | combining form | 41_23 |
| gonorrhe/o- | gonorrhea | combining form | 41_23 |
| Gonorrhea | gonorrhea | word | 41_23 |
| Hymen | membrane, the female hymen | word | 43_10 |
| hymen/o- | membrane, the female hymen | combining form | 43_10 |
| ithy- | straight | root | 41_24 |
| labi/o- | labia of the vulva (i.e. labia majora, labia minora), lips | combining form | 43_10 |
| mamm/o- | breast | combining form | 43_11 |
| Mamma | breast | word | 43_11 |
| mammill/o- | nipple, nipplelike structure | combining form | 43_11 |
| mast/o- | breast | combining form | 43_11 |
| maz/o- | breast | combining form | 43_11 |
| men/o- | menstruation | combining form | 43_11 |
| menstru/o- | menstruation | combining form | 43_12 |
| nymph/o- | labia minora, young female, developmental stage of insects | combining form | 43_10 |
| o/o- | egg, Ovum | combining form | 43_8 |
| orch/o- | testicle; orchid (the flower) | combining form | 41_20 |
| ov/o- | egg, Ovum | combining form | 43_8 |
| pen/i- | penis | combining form | 41_19 |
| Penis | penis | word | 41_20 |
| perine/o- | perineum (area between the genitals and anus on males and females) | combining form | 41_22 |
| phall/o- | penis | combining form | 41_20 |
| Phallus | penis | word | 41_20 |
| preputi/o- | foreskin | combining form | 41_21 |
| Preputium | foreskin | word | 41_22 |
| priap/o- | penis, erection | combining form | 41_23 |
| Priapus | penis, erection | word | 41_23 |
| prostat/o- | prostate | combining form | 41_21 |
| Puber | signs of becoming an adult, puberty | word | 43_10 |
| pubi/o- | pubic region, pubic bone | combining form | 43_10 |
| pudend/o- | external genitalia (esp. female), vulva | combining form | 43_9 |
| Pudendum | external genitalia (esp. female), vulva | word | 43_9 |
| satyr/o- | satyr-like, sexual desire | combining form | 41_23 |
| scrot/o- | scrotum (pouch of skin containing the testicles) | combining form | 41_21 |
| Scrotum | scrotum (pouch of skin containing the testicles) | word | 41_21 |
| sperm/o- | sperm (part of the male ejaculate), seed | combining form | 41_22 |
| syphil/o- | syphilis | combining form | 41_23 |
| Syphilis | syphilis | word | 41_23 |
| thely/o- | female | combining form | 43_7 |
| vagin/o- | the female vagina, a sheathlike structure | combining form | 43_9 |
| venere/o- | sex, sexual desire, sexually transmitted | combining form | 41_23 |
| vulv/o- | vulva (external female genitalia), covering | combining form | 43_9 |
| Vulva | vulva (external female genitalia), covering | word | 43_9 |
| zo/o- | something living; animal | combining form | 41_23 |

## Chapter 1

Prose and figures only; no vocabulary tables or word-element lists.

## Left out

- `Acute` = "needle, sharpness, pointed" (p. 9_12): the book prints Acute only as a loan-word example of
  the ACU/O row and gives it no gloss of its own; the row's "needle" gloss would be wrong for it.
- `Mole` (p. 12_11): loan word in the MOL/O row with no gloss of its own (the row is covered by `mol/o-`).
- Roots defined only in running prose (chapter 7: PERIOSTE, ENDOSTE, FORAMIN, LAMELL, SUTUR, RAPH, TROPH, CHIR, ...),
  figure 3.4 plane labels with no English gloss, and entries the book marks "Derivative:" (not loan words).
- Greek alphabet letter names (not vocabulary-table terms).

## Repeated rows merged into one card

A row the book prints again in a later chapter (or that the deck already had in other words) became one card;
for two added rows the card is studied for both chapters' tests.

- gen/o- = race, kind, hereditary, gene  ->  gen/o (race)- = race, kind, hereditary, gene
- gen/o- = to become, be produced  ->  gen/o (become)- = to become, be produced
- cis/o- = cut, kill  ->  cis/o- = kill, cut
- cyst/o- = cyst, sac, bladder  ->  cyst/o- = bladder, sac, cyst
- erythr/o- = red  ->  erythr/o- = red, redness (red blood cells)
- rubr/o- = red  ->  rubr/o- = red, redness
- necr/o- = dead, dead tissue  ->  necr/o- = dead body, dead
- carcin/o- = cancer, crab, crab like  ->  carcin/o- = cancer, crab
- tum/o- = tumor, swelling  ->  tum/o- = swelling, tumor, abnormal mass
- hom/o- = same, like  ->  hom/o (same)- = same
- Cranium = cranium (portion of the skull that encloses the brain)  ->  Cranium = cranium, skull
- Metatarsus = metatarsus bone  ->  Metatarsus = metatarsus
- ventr/o- = belly (of a muscle), cavity, abdomen  ->  ventr/o- = belly, abdomen, cavity
- malac/o- = soft, softening  ->  malac/o- = soft, abnormal softening
- coron/o- = coronary vessels, a circular structure, crown  ->  coron/o- = on the coronal suture of the skull, crown, circular, coronary arteries
- spasm/o- = convulsion, spasm  ->  spasm/o- = spasm
- Fibrilla = fibril, fiber, *quivering of the heart  ->  Fibrilla = fiber, fibril (muscle fiber)
- erythr/o- = red, red blood cell  ->  erythr/o- = red, redness (red blood cells)
- nod/o- = node (lymph), swollen, knot-like  ->  nod/o- = knot like, node nodule
- fibr/o- = fiber  ->  fibr/o- = fiber, fibril (muscle fiber)
- macr/o- = long, large  ->  macr/o- = large, long
- orth/o- = upright, straight, correct, normal  ->  orth/o- = straight, correct, normal, upright
- poly- = many, much  ->  poly- = many
- -staxis = a dripping/oozing of blood  ->  -staxis = dripping, oozing
- Cranium = cranium (portion of the skull that encloses the brain)  ->  Cranium = cranium, skull
- nucle/o- = nucleus (group of neuronal cell bodies), core, little nut or kernel  ->  nucle/o- = center of cell (nucleus), nut, kernel
- Nucleus = nucleus (group of neuronal cell bodies), core, little nut or kernel  ->  Nucleus = center of cell (nucleus), nut, kernel
- lob/o- = lobe  ->  lob/o- = lobe, pod
- ventricul/o- = ventricle, small cavity  ->  ventricul/o- = ventricle, a small cavity
- Ventriculus = ventricle, small cavity  ->  Ventriculus = ventricle, a small cavity
- myel/o- = spinal cord, marrow  ->  myel/o- = bone marrow, spinal cord
- fascicul/o- = fascicle, bundle of longitudinal fibers  ->  fascicul/o- = a small bundle of rod like structures, fascicle
- Fasciculus = fascicle, bundle of longitudinal fibers  ->  Fasciculus = a small bundle of rod like structures, fascicle
- ram/o- = nerve branch, branch  ->  ram/o- = ramus (a branching of vessels), branch, branchlike
- plex/o- = plexus (interwoven network of nerves, blood, lymphatic vessels)  ->  plex/o- = plexus (an interwoven network of vessels or nerves), to plait, interweave
- esthesi/o- = sensation, perception  ->  esthesi/o- = sensation, feeling
- ton/o- = tension, stretching, tone (esp. in muscles)  ->  ton/o- = tension, tone
- spasm/o- = spasm (a sudden involuntary muscle contraction)  ->  spasm/o- = spasm
- Spasmus = spasm (a sudden involuntary muscle contraction)  ->  Spasmus = convulsion, spasm
- path/o- = feeling, disease  ->  path/o- = disease, feeling, suffering
- phil/o- = attraction, love (*in psychology, the suffix PHILIA means sexual arousal)  ->  phil/o- = attraction, love
- macul/o- = spot, macule (macula lutea retinae of the eye)  ->  macul/o- = macule, spot
- kerat/o- = cornea, horn, hard, horn-like  ->  kerat/o- = horn, hard, horn like, keratin, cornea
- scler/o- = sclera of the eye, hard  ->  scler/o- = hard
- metr/o- = measure, measuring (*METER, device for measure)  ->  metr/o- = measure, measurement
- lumin/o- = light, lumen (unit of light)  ->  lumin/o- = light, lumen (the open space between walls of a vessel)
- phon/o- = sound, voice  ->  phon/o- = voice, sound
- cortic/o- = cortex, outer surface of organ or gland, bark  ->  cortic/o- = cortex (cerebrum), outer layer, bark
- Cortex = cortex, outer surface of organ or gland, bark  ->  Cortex = cortex (cerebrum), outer layer, bark
- poiet/o- = hormone that stimulates the production/making of something (-poietin); to make or produce  ->  poiet/o- = to make, produce
- andr/o- = male, man, stamen of a flower  ->  andr/o- = male, masculine, stamen of a flower
- ton/o- = a hormone that produces a healthy strength or tension (-tonin) of something; tension, stretching, tone (esp. in muscles)  ->  ton/o- = tension, tone
- Vesicula = small blister, vesicle  ->  Vesicula = vesicle, small blister
- cyst/o- = bladder, cyst, sac  ->  cyst/o- = bladder, sac, cyst
- rect/o- = straight, rectum (the straight terminal part of the colon, intestinum rectum "straight intestine")  ->  rect/o- = straight, correct
- sphincter/o- = sphincter (ringlike muscle of an orifice)  ->  sphincter/o- = to bind/constrict, ringlike muscle of an orifice (sphincter)
- Sphincter = sphincter (ringlike muscle of an orifice)  ->  Sphincter = to bind/constrict, ringlike muscle of an orifice (sphincter)
- cardi/o- = the cardiac sphincter, heart  ->  cardi/o- = heart
- phag/o- = to swallow, eat  ->  phag/o- = eat, swallow
- chalas/o- = relaxation (of a sphincter), slack  ->  chalas/o- = loose, slack
- Cyst = bladder, sac, cyst  ->  Cyst = cyst, sac, bladder
- calc/o- = calcium, lime  ->  calc/o (calcium)- = calcium, lime
- sthen/o- = strength, specific gravity  ->  sthen/o- = strength
- melan/o- = black  ->  melan/o- = black, dark
- test/o- = testicle, Testis  ->  test/o- = testicle, testis, witness
- campt/o- = bent, crooked  ->  campt/o- = bent, curved
- metr/o- = uterus  ->  metr/o (uterus)- = uterus
- papill/o- = nipple, nipplelike structure  ->  papill/o- = nipple, nipple like structure
- Papilla = nipple, nipplelike structure  ->  Papilla = nipple, nipple like structure

## Book transcription notes (unclear cells)

- Ch. 4, p. 9_9: MULT/I examples: "Multi  infection, multifid" — gap/glyph between Multi and infection; only multifid used as example
- Ch. 4, p. 8_20: GEN/O row etymology "L. genus, eris, n." — genitive printed as "eris" with a missing leading hyphen glyph (generis); kept as printed
- Ch. 5, p. 12_11: Loan word Mole (mol) in Examples cell of MOL/O row — no separate English meaning printed beyond 'Mass, mole'; not added as own card
- Ch. 5, p. 11_17: bACTIN/O (ak ti no) printed second spelling of AKTIN/O — stray 'b' before ACTIN/O, treated as printing artifact (form actin/o-)
- Ch. 5, p. 13_5: aur.; a  (auris) — second abbreviation form is a bare 'a' (probably a with a mark); not added as form
- Ch. 5, p. 13_5: c(math missing) / s and ss with bars — overbar abbreviations; deck already has c̄, s̄, ss so treated as present
- Ch. 6, p. 15_20: Examples cell "ichyotoxin" for ICHTHY/O — printed spelling looks like a typo for ichthyotoxin; kept as printed
- Ch. 6, p. 15_21: SQUAMAT/O row (usage/etymology blank) — continuation of the SQUAM/O row split across pages; treated as form of squam/o-
- Ch. 7, p. 16_19: PHYTE, PHYMA, PHYSIS, LEMMA, MER, MERE, PEDIA, RHEXIS, MALACIA, SCHISIS, CAMPSIA, CAMPSIS, OLISTHESIS, AGRA, PENIA, FLEX — Hyphen before suffix-type forms is not visible on the scans (printed as a space); suffix hyphen assumed from the book calling them suffixes / from standard usage.
- Ch. 7, p. 16_18: Prose boxes (Parts of bones) define roots PERIOSTE, ENDOSTE, FORAMIN, FOR, FORAT, LAMIN, LAMELL; later prose pages define SUTUR, RAPH, NEUR, PLEUR, HEB, MYL, TARS, PELV, TROPH, ALGIA, ODYNIA, LOC, CHIR, CHEIR, ERG, PRACT, TOME, LYSIS — Running prose, not table rows; out of scope per brief, not added.
- Ch. 8, p. 22_14: PHOR/O examples column: "phromatophore" — third example looks like a misprint (chromatophore?); omitted from examples of phor/o-
- Ch. 8, p. 23_21: indented suffix rows (EMIA, PHOR, PLASM, BLAST, CYTE, CRIT, CRASIA, PENIA, STAXIS, POIESIS, ECTASIA, SPHYGMIA) print without a leading hyphen — hyphen inferred from indent/position (suffix forms); verify
- Ch. 11, p. 31_5: OP/O row etymology ends "Gr. opsis, a sight, vision; Gr." at the page break (31_4 to 31_5) and the following cells of the OPS/O sub-row are empty — etymology truncated in book; origin on op/o- card recorded only up to the printed text
- Ch. 11, p. 32_22: Vestibulum etymology "an entrance court, entrance to a place" has a gap glyph between words — minor; printed as read
- Ch. 12, p. 34_18: suffix forms (-poietin, -statin, -gen, -kinin) and leading marker on AGOGUE/GER/POIESIS/KINESIS/CINESIS — a glyph (presumably a hyphen) is blank on the scan; hyphens added by convention
- Ch. 14, p. 40_11: TRIPSY etymology: Gr. tribein (trips ), to rub, crush — glyph inside the parentheses did not render; parenthetical omitted from origin
- Ch. 14, p. 39_19: ALKAL/O etymology: fr. Arabi al qali — printed "Arabi"; normalised to "Arabic"
- Ch. 15, p. 43_10: PUB/O row: Current usage cell blank; loan word Puber listed there — Puber meaning taken from the PUBI/O etymology cell (puber, puberis, m. signs of becoming an adult, puberty); pl. not printed
- Ch. 15, p. 41_24: CAMPYL/O, CAMPSIA, CAMPSIS rows have blank usage/etymology/examples — treated as extra forms of CAMPT/O (bent, crooked); p41_19 prose confirms CAMPSIS = suffix meaning bent
- Ch. 15, p. 43_12: CLEIST/O row: *Suffix surgical closure printed with CLEISIS — folded into one card with form -cleisis; kept the book asterisk wording

## Existing cards whose meaning disagrees with the book (not changed)

Renaming a term or meaning changes the card id and orphans saved progress, so these were left as they are and
reported instead. Where the book sense was missing, a new card with the book wording was added beside it.

- `-ize` = "to make, to treat with" — book (p. 4_7): "to do; to become; to use; to engage in"
- `-or` = "one that, agent" — book (p. 4_9): "something (usually a muscle) that performs an action; quality of condition"
- `Pelvis` = "basin" — book (p. 5_18): "pelvis (etymology: a basin, basin shaped cavity)"
- `physic/o-` = "Form, nature" — book (p. 8_13): "physical, natural"
- `hom/o-` = "human being" — book (p. 16_3): "same, like"
- `Pons` = "Pontes" — book (p. 27_5): "pons (of the brain), bridge-like structure"
- `Cortex` = "Cortices" — book (p. 27_8): "cortex (cerebrum), outer layer, bark"
- `Cortex` = "Cortices" — book (p. 34_12): "cortex, outer surface of organ or gland, bark"
- `cel/o-` = "hernia, protrusion" — book (p. 36_8): "abdomen, cavity, hollow (CEL/O is a spelling of COEL/O)"

## Wiley-only cleanup

An earlier pass had replaced the course wording of 104 cards with Taber's definitions and kept the course wording as
"X (old definition)" duplicates. Each pair was checked against the Wiley text (share of the definition's words printed
next to the term): where Wiley prints the newer wording it was kept and the duplicate dropped; otherwise the Taber's card
was removed and the course wording became the plain card again. Ten dictionary-list cards that appear in neither the Wiley
book nor any course quiz were removed too (e.g. the geology terms Uplift and Intrusive from a paper title).
Removed ids, each with its reason, are in `scripts/flashcards-removed-ids.json`; their saved review history stays stored
but no longer shows.

| Term | Kept wording | Removed wording | Why |
|---|---|---|---|
| -ate | to make, to cause, to act upon; (also forms an adjective) having the form of, possessing | possessing, pertaining to; to apply, perform | Wiley prints it |
| Abarognosis | condition of without knowledge of weight | loss of the ability to sense weight (a- without + baro weight + gnosis knowledge) | Taber's definition; course wording restored |
| Aconad | in the direction of the elbow | in a direction away from a cone-shaped structure | Wiley prints it |
| Aerostat | device for stopping the flow of air | lighter-than-air craft that stays aloft in the air (aero- air + -stat standing, stationary) | Taber's definition; course wording restored |
| Allotropic | pertaining to another form/turning | pertaining to an element existing in two or more distinct forms | Taber's definition; course wording restored |
| Anaerobic | pertaining to without air | living or occurring without oxygen (an- without + aer/o air) | Taber's definition; course wording restored |
| Anaphoresis | condition of carrying/moving upward | flow of positively charged particles toward the anode in electrophoresis (ana- up + -phoresis carrying) | Taber's definition; course wording restored |
| Angiotome | a surgical cutting device for a vessel | instrument for cutting a vessel (angi/o vessel + -tome cutting); in embryology, the vascular part of a somite | Taber's definition; course wording restored |
| Atrophy | wasting; abnormal decrease in the size of a cell, organ or tissue (a- without + troph nourishment) | condition without nourishment/development | Wiley prints it |
| Brachycephalic | pertaining to a short head | having a short, broad head | Taber's definition; course wording restored |
| Bradykinin | hormone of slow movement/action | vasodilating plasma kinin of nine linked amino acids (brady- slow + kinin) | Taber's definition; course wording restored |
| Cachexia | condition of a bad habit of body | general wasting and ill health (kakos bad + hexis habit of body) | Taber's definition; course wording restored |
| Cacosmia | condition of bad/distorted smell | an unpleasant odor, or a distorted perception of smell | Taber's definition; course wording restored |
| Chymase | enzyme in chyme | enzyme in gastric juice that accelerates the action of pancreatic enzymes | Taber's definition; course wording restored |
| Craniotomy | a surgical incision into the head | surgical incision into the skull (cranium) | Taber's definition; course wording restored |
| Cystosarcoma | fleshy tumor of a sac (cyst) | sarcoma (connective-tissue tumor) containing cysts | Taber's definition; course wording restored |
| Diverticulum | small pouch off a tube | outpouching of the wall of a canal or organ | Taber's definition; course wording restored |
| Dyslexia | condition of difficulty with words/reading | impaired ability to read or interpret words (reading disorder) | Taber's definition; course wording restored |
| Dysthymia | chronic mild depression (dysthymic disorder) | condition of abnormal mood | Wiley prints it |
| Endometriosis | growth of endometrial tissue outside the uterus | abnormal condition of endometrial tissue (outside the uterus) | Wiley prints it |
| Endoplasm | formative substance within (a cell) | the central, more fluid portion of a cell's cytoplasm | Taber's definition; course wording restored |
| Epidural | pertaining to upon/above the dura mater | on or outside the dura mater | Taber's definition; course wording restored |
| eponym | a term (for an animal, disease, organ, or function) derived from the name of a particular person | a term derived from the name of a person or place | Taber's definition; course wording restored |
| Estrogen | group of female sex hormones (originally an estrus producer) | hormone that creates estrus (female sex hormone) | Wiley prints it |
| Ethnography | process of recording race/culture | systematic description of a people or culture | Taber's definition; course wording restored |
| Euthanasia | condition of a good death | intentional painless ending of life to relieve suffering (eu- good + thanatos death) | Taber's definition; course wording restored |
| Fasciculation | process affecting a small bundle (of muscle fibers) | involuntary twitch of a small bundle of muscle fibers | Taber's definition; course wording restored |
| Fibula | lateral lower-leg (calf) bone (L. fibula, pin or brooch) | pin, brooch; calf bone | Wiley prints it |
| Flexor digitorum longus | the long muscle that flexes (bends) the digits (fingers/toes) | the long muscle that flexes (bends) the toes | Taber's definition; course wording restored |
| Genu valgum | knock-knee (knees bend inward, lower legs angle outward) | bent outward knee | Wiley prints it |
| Glaucoma | condition of gray/bluish-green clouding (of the eye) | group of eye diseases with increased intraocular pressure (Gr. glaukos, gray-green) | Taber's definition; course wording restored |
| Gliocyte | glial cell; glue cell | glial cell (glia = glue) | Taber's definition; course wording restored |
| Glomerulus | little ball; tuft of capillaries | tuft of capillaries in the kidney nephron (little ball) | Taber's definition; course wording restored |
| Gynecology | study of the female (reproductive system) | medical specialty concerned with women's health and the female reproductive system | Taber's definition; course wording restored |
| Gynecomastia | benign enlargement of glandular tissue of the male breast | enlargement of breast tissue in males | Taber's definition; course wording restored |
| Hematochezia | passage of bright-red blood from the rectum | passage of bloody stool | Wiley prints it |
| Heparin | substance of/from the liver | anticoagulant drug (named for the liver, hepar + -in) | Taber's definition; course wording restored |
| Herpetic stomatitis | inflammation of the mouth pertaining to herpes | herpes simplex infection of the mouth with sores | Taber's definition; course wording restored |
| Hirsutism | condition of excessive hairiness | excessive body hair, especially male-pattern hair in women | Taber's definition; course wording restored |
| Holocrine | pertaining to complete secretion | secretion in which the whole cell disintegrates to become the secretion | Taber's definition; course wording restored |
| Hyperlordosis | abnormal condition of excessive inward spinal curvature | excessive inward curvature of the lumbar spine | Taber's definition; course wording restored |
| Hypersthenuria | condition of excessive concentration (strength) in the urine | excretion of abnormally concentrated urine (high specific gravity) | Taber's definition; course wording restored |
| Hypertension | condition of excessive pressure/tension | persistently elevated arterial blood pressure | Taber's definition; course wording restored |
| Hypogonadism | condition of diminished testicle/ovaries | inadequate function or hormone production of the gonads (testes or ovaries) | Taber's definition; course wording restored |
| Ilium | hip bone, upper part of the pelvis (L. ilium/ilia, flank) | flank; hip bone | Wiley prints it |
| Insanity | condition of unsound health/mind | legal term for a severe mental disorder (unsound mind) | Taber's definition; course wording restored |
| Insomnia | condition of not sleeping | impaired amount or quality of sleep; inability to sleep | Taber's definition; course wording restored |
| Insulin | hormone made by the pancreatic islets; island hormone | pancreatic hormone that regulates blood glucose (made in the islets) | Taber's definition; course wording restored |
| Ischemia | condition of holding back/deficient blood supply | deficient blood supply to a tissue (literally, holding back blood) | Taber's definition; course wording restored |
| Jejunum | empty (middle part of the small intestine) | middle part of the small intestine (literally, empty) | Taber's definition; course wording restored |
| Keratoderma | horny (keratinized) skin | abnormal thickening of the skin (horny skin) | Taber's definition; course wording restored |
| Ketoaciduria | condition of ketone acids in the urine | ketoacids in the urine (ketonuria) | Taber's definition; course wording restored |
| Lithogenesis | creation of a stone | formation of stones (calculi) | Taber's definition; course wording restored |
| Litholapaxy | crushing of a bladder stone and washing out of the fragments | surgical removal/washing out of a stone | Wiley prints it |
| Lithotripsy | crushing of a stone | crushing of stones, e.g. with shock waves | Taber's definition; course wording restored |
| Lithotripter | instrument that crushes/grinds a stone | device for breaking up kidney stones | Taber's definition; course wording restored |
| Lobotomy | incision into a lobe | surgical severing of nerve fibers in a brain lobe (literally, incision into a lobe) | Taber's definition; course wording restored |
| Lymphadenopathy | disease of the lymph glands | disease or enlargement of the lymph nodes | Taber's definition; course wording restored |
| Mammogram | image or record of a breast | radiographic image of the breast | Taber's definition; course wording restored |
| Mammography | process of recording the breast | radiographic imaging of the breast | Taber's definition; course wording restored |
| Megakaryocyte | a large-nucleus cell | large bone-marrow cell that produces platelets | Taber's definition; course wording restored |
| Meiosis | cell division that lessens (halves) the chromosome number | condition of becoming smaller | Wiley prints it |
| Melanoma | malignant tumor of melanocytes (literally, black tumor) | black tumor | Wiley prints it |
| Menopause | cessation of menstruation in older females | permanent cessation of menstruation | Taber's definition; course wording restored |
| Menorrhagia | excessive menstrual bleeding | monthly/menstrual hemorrhage | Wiley prints it |
| Myxedema | swelling due to mucus (mucinous swelling) | severe hypothyroidism with mucus-like (mucinous) swelling of the skin (myxa mucus + edema) | Taber's definition; course wording restored |
| Narcolepsy | seizure of sleep (sudden sleep attacks) | sleep disorder with sudden, uncontrollable sleep attacks | Taber's definition; course wording restored |
| Necrosis | condition of death | death of cells or tissue | Taber's definition; course wording restored |
| neologism | a new word not found in the parent language(s) from which it is derived | a newly coined word | Taber's definition; course wording restored |
| Neoplasia | condition of new formation/growth | new abnormal growth of tissue | Taber's definition; course wording restored |
| Nephrogram | record or image of a kidneys | radiographic image of the kidneys | Taber's definition; course wording restored |
| Obstruction | against process of, condition of | a blockage; literally the process of building against (ob- against + -ion process of, condition of) | Taber's definition; course wording restored |
| Odontoblast | immature tooth-forming cell | dentin-forming cell | Taber's definition; course wording restored |
| Osteoporosis | abnormal condition of porous bone | loss of bone mass leaving porous, fragile bone | Taber's definition; course wording restored |
| Pertussis | whooping cough (per- thoroughly + tussis cough) | thorough/intense cough | Wiley prints it |
| Pharmacopeia | a book or compilation of drugs | book of drug standards and formulas | Taber's definition; course wording restored |
| Phosphatase | enzyme that acts on phosphates | enzyme that hydrolyzes phosphoric acid esters | Taber's definition; course wording restored |
| Photophobia | condition of fear of light | abnormal fear of, or aversion to, light | Taber's definition; course wording restored |
| Polyhedral | pertaining to many sides | having many plane faces (many seats/bases) | Taber's definition; course wording restored |
| Priapism | persistent, often painful penile erection | condition of persistent erection | Wiley prints it |
| Prolactin | pituitary hormone that stimulates milk production (pro- for + lact milk) | substance that promotes (comes before) milk | Wiley prints it |
| Protanopia | red color blindness (absent red-sensitive cones) | condition of absent first (red) color vision | Wiley prints it |
| Psychiatry | medical treatment of the mind | medical specialty treating mental disorders | Taber's definition; course wording restored |
| Pterygium | structure resembling a wing | wing-shaped fibrovascular growth over the cornea | Taber's definition; course wording restored |
| Pulmonology | study of the lung | medical specialty of the lungs and respiratory system | Taber's definition; course wording restored |
| Pyromania | obsession with fire | compulsion to set fires | Taber's definition; course wording restored |
| Rachischisis | condition of a split (fissured) spine | fissure of the spinal column (spina bifida) | Taber's definition; course wording restored |
| Retina | net-like light-sensitive layer of the eye | light-sensitive neural layer at the back of the eye | Taber's definition; course wording restored |
| Schizophrenia | chronic psychotic disorder (literally split mind; not split personality) | condition of a split mind | Wiley prints it |
| Spermatocele | tumor of the epididymis containing spermatozoa | cyst of the epididymis containing sperm | Taber's definition; course wording restored |
| Spina bifida | split (two-part) spine | neural-tube birth defect with incomplete closure of the spine (literally, split spine) | Taber's definition; course wording restored |
| Spondylolisthesis | condition of a slipped vertebra | forward slipping of one vertebra over the one below | Taber's definition; course wording restored |
| Stasis | standing still; stoppage | stoppage or slowing of flow | Taber's definition; course wording restored |
| Steatorrhea | discharge (flow) of fat | excess fat in the stool (steat/o fat + -rrhea flow) | Taber's definition; course wording restored |
| Stethoscope | an instrument for examining the chest | instrument for listening to sounds within the body, esp. the chest | Taber's definition; course wording restored |
| Tabetic | pertaining to wasting | pertaining to tabes (wasting), especially tabes dorsalis | Taber's definition; course wording restored |
| Telangiectasia | dilated small superficial blood vessels | dilation of small superficial vessels and capillaries | Wiley prints it |
| Teras | severely deformed fetus (monster) | monster; malformation | Wiley prints it |
| Teratogenic | pertaining to the creation of a birth defect | capable of causing birth defects | Taber's definition; course wording restored |
| Teratoma | germ cell tumor that may contain several different types of tissue | germ-cell tumor containing several tissue types | Taber's definition; course wording restored |
| Urobilin | substance (bile pigment) of urine | urine pigment derived from bilirubin | Taber's definition; course wording restored |
| Vertebra | one bone of the spinal column (a turning joint) | vertebra; a turning joint | Wiley prints it |
| Virilism | development of male characteristics in a female | condition of masculine characteristics (in a female) | Wiley prints it |
| Vulvodynia | pain of the vulva | chronic vulvar pain | Taber's definition; course wording restored |

Removed as non-Wiley dictionary entries: `Ennead`, `Ferrokinetics`, `Heptachord`, `Hydrargyrophobia`, `Laparocentesis`, `Quinqueferous`, `Sexagonal`, `Thallitoxicosis`, `Uplift`, `Intrusive`.

