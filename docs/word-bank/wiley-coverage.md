# Every-term coverage of the Wiley book

The flashcard set (`src/data/flashcards.json`, 5225 cards) covers every term the Wiley course book defines or glosses:
the vocabulary tables (chapters 2-15), terms defined in running prose, key-term boxes, "Loan word:" and "Derivative:" entries,
glossed figure labels, review-exercise answers, the word-element glossary in chunk 44, and Appendix A (Greek and Latin Word
Elements, chunk 51). Each card added from the book carries its scan page (`book-pages/<chunk>_<page>.webp`).

## How it was checked

1. Every page of chapters 1-15 and chunk 44 was read slice by slice (PDF text layer; OCR of the scans for the image-only
   chunks 1-15; scans opened for tables, boxes and figures). Missing terms were written as cards in the book's own words.
2. Appendix A and the chunk-44 glossary were checked row by row against the deck.
3. Gate: every capitalised word element or abbreviation printed anywhere in the book (e.g. `CHOLECYST/O`, `ECG`) was matched
   against every card term and alternate form. What remains uncovered is listed below with the reason.

## Slices

| Slice | Pages read | Cards proposed | Terms with no meaning in the book |
|---|---|---|---|
| appendix | 46 | 50 | 5 |
| c44a | 28 | 54 | 6 |
| c44b | 28 | 22 | 0 |
| c44c | 28 | 9 | 1 |
| c44d | 28 | 20 | 0 |
| ch1 | 20 | 42 | 5 |
| ch10 | 63 | 226 | 16 |
| ch11 | 54 | 147 | 0 |
| ch12 | 39 | 135 | 7 |
| ch13 | 68 | 209 | 8 |
| ch14 | 38 | 80 | 7 |
| ch15 | 66 | 124 | 4 |
| ch2 | 45 | 110 | 7 |
| ch3 | 53 | 83 | 11 |
| ch4 | 61 | 154 | 13 |
| ch5 | 53 | 153 | 6 |
| ch6 | 56 | 124 | 9 |
| ch7a | 48 | 136 | 19 |
| ch7b | 47 | 141 | 3 |
| ch8a | 42 | 88 | 4 |
| ch8b | 42 | 125 | 6 |
| ch9 | 53 | 142 | 14 |

Merged into the deck: 2238 new cards; 46 already present verbatim and 91 near-duplicates of existing cards were skipped.

## Resume pass for cut-off slices

Eleven slices (ch3, ch4, ch5, ch6, ch7a, ch8b, ch10, ch11, ch12, ch13, ch15) were interrupted by a usage limit in the first
sweep and finished from partial work, so some pages may not have been read. Each was re-read in full, starting with the
pages the cut-off run had produced nothing from, and checkpointed per page. Every page of every slice is now confirmed read.

| Slice | Pages read | Cards added | Terms with no meaning in the book |
|---|---|---|---|
| ch3 | 53 | 10 | 11 |
| ch4 | 61 | 38 | 4 |
| ch5 | 49 | 5 | 0 |
| ch6 | 56 | 4 | 2 |
| ch7a | 48 | 9 | 1 |
| ch8b | 42 | 14 | 5 |
| ch10 | 63 | 20 | 9 |
| ch11 | 54 | 3 | 3 |
| ch12 | 39 | 10 | 2 |
| ch13 | 68 | 14 | 0 |
| ch15 | 66 | 21 | 4 |

Merged: 139 new cards; 4 already present verbatim and 5 near-duplicates of existing cards were skipped. Two proposals were
dropped as not course terms (Tango, a dance; the Piacenza Liver, an artifact). Every added meaning was checked against the
cited page's text.

## Terms the book uses without giving a meaning (no card)

A card needs a meaning, and none is invented. These terms appear in the book but are never defined, glossed or expanded:

- -alis (p. 7_5)
- -aris (p. 7_5)
- -ma (p. 6_4)
- -mata (p. 6_4)
- Actinic keratosis (p. 15_20)
- Aerobe (p. 25_12)
- Aerobic (p. 25_12)
- Afferent (p. 27_14)
- Alphabet (p. 3_3)
- Anatron (p. 2_18)
- Antebrachium (p. 18_1)
- Anteromedialis (p. 7_5)
- Antidepressants (p. 29_16)
- Anxiolytics (p. 29_16)
- Ascending colon (p. 36_2)
- Atmolysis (p. 25_12)
- Atmosphere (p. 25_12)
- Atmotherapy (p. 25_12)
- Atrial fibrillation (p. 21_12)
- Baryglossia (p. 12_9)
- Biceps (p. 18_4)
- Brachyphallopobia (p. 41_8)
- Bubonic plague (p. 23_7)
- Cacogeusia (p. 9_17)
- Canalis cervicis uteri (p. 44_2)
- Capitate (p. 17_15)
- Carbon monoxide (p. 11_4)
- Caseous necrosis (p. 26_11)
- Cavitas amniotica (p. 44_2)
- Cavitas thoracis (p. 6_2)
- Chancre (p. 14_9)
- Cholera (p. 1_2)
- Cholericus (choleric) (p. 15_2)
- Choreoathetosis (p. 27_18)
- Circle of Willis (p. 33_9)
- Closed reduction (p. 19_4)
- CNS (p. 51_75)
- Colostomy (p. 38_4)
- Commissure (p. 27_13)
- Corpus callosum (p. 27_13)
- Cubital fossa (p. 6_2)
- Cubitum (p. 5_19)
- Cuboid (p. 17_17)
- Cuneiform (p. 17_17)
- CVA (p. 51_43)
- Descending colon (p. 36_2)
- Dura mater (p. 10_3)
- Eczema (p. 1_2)
- Efferent (p. 27_14)
- Electroencephalogram (p. 26_19)
- EULA (p. 51_105)
- Fibrillation (p. 22_16)
- Frenetic (p. 24_22)
- Funiculus umbilicalis (p. 44_2)
- Funipuncture (p. 44_3)
- Gastrocnemius (p. 16_10)
- GI (p. 51_33)
- Gonorrhea (p. 1_2)
- Hamate (p. 17_15)
- Hematopoiesis (p. 16_18)
- Hemolysis (p. 23_19)
- Heterothallic (p. 12_9)
- Hippocratic Aphorisms (p. 2_1)
- Hippocratic medicine (p. 1_17)
- Hirnia (p. 37_19)
- Homomorph (p. 39_15)
- Humoralists (p. 8_9)
- Hydraulis (p. 13_12)
- Hypersecretion (p. 35_1)
- Hypnos (p. 9_19)
- Hyposecretion (p. 35_1)
- Iatros (p. 22_20)
- Kakidrosis (p. 9_17)
- Keratoma (p. 15_20)
- Left sacrum / right mentum / left occiput (p. 44_5)
- Livid (p. 14_18)
- Livid urine (p. 39_10)
- Lunate (p. 17_15)
- Materia medica (p. 14_9)
- Materia medica (p. 40_7)
- Melancholicus (melancholic) (p. 15_2)
- Melancholikoi (p. 29_17)
- Mochlion (p. 19_6)
- Monoplegia (p. 29_2)
- Mucopolysaccharides (p. 35_3)
- Natronium (p. 2_18)
- Navicular (p. 17_17)
- Nephremphraxis (p. 24_22)
- Neuroleptics (p. 29_16)
- Nitron (p. 2_18)
- Nitrum (p. 2_18)
- Octadecatrienoic acid (p. 11_4)
- Omalgia (p. 18_1)
- Open reduction (p. 19_4)
- Orofacial apraxia (p. 6_2)
- Oxylalia (p. 9_19)
- Oxytocic (p. 9_19)
- Panic (p. 44_76)
- PANIC (p. 51_66)
- Parasinoidal (p. 25_1)
- Parere (p. 44_4)
- Parietal peritoneum (p. 35_18)
- Peripleumonia (p. 26_2)
- Peyronie disease (p. 41_19)
- Pharmaka (p. 40_6)
- Pharyngemphraxis (p. 24_22)
- Phthisis bulbi (p. 9_1)
- Pia mater (p. 27_11)
- Pisiform (p. 17_15)
- Pistol shot pulse (p. 21_11)
- Plantaris (p. 16_10)
- Pleural cavity (p. 24_21)
- Pneumatists (p. 8_9)
- Pontocerebellaris (p. 7_6)
- Psychic pneuma (p. 33_8)
- Psychotropic drugs (p. 29_16)
- Purkinje fibers (p. 21_12)
- Quintessential (p. 25_7)
- Retroperitoneal space (p. 39_3)
- Rod of Asclepius (p. 2_1)
- Sanguineus (sanguine) (p. 15_2)
- Scaphoid (carpal) (p. 17_15)
- Seborrheic keratosis (p. 15_20)
- Sedatives (p. 29_16)
- Senility (p. 8_22)
- Serotonin (p. 34_15)
- Sinusoid (p. 25_1)
- Soleus (p. 16_10)
- Specific gravity (p. 39_14)
- Staphylococcus aureus (p. 1_5)
- Sterol (p. 34_17)
- Stethomyitis (p. 22_12)
- Sublingual (p. 35_17)
- Suicide (p. 10_10)
- Superfetation (p. 42_8)
- Syphilis (p. 41_6)
- Taurobolium (p. 22_17)
- Techne (p. 40_3)
- Tetraaquadichlorochromium (p. 11_4)
- Thanatos (p. 9_19)
- Transverse colon (p. 36_2)
- Trapezium (p. 17_15)
- Trapezoid (p. 17_15)
- Triplegia (p. 29_2)
- Triquetral (p. 17_15)
- Uniceps (p. 18_4)
- Uroscopy (p. 8_8)
- Varicosis (p. 22_3)
- Vasoparesis (p. 29_2)
- Venesection (p. 5_2)
- Visceral peritoneum (p. 35_18)
- ADHD (p. 26_19) — abbreviation used without an expansion
- AV (node) (p. 21_12) — abbreviation used without an expansion
- CNS (p. 27_8) — abbreviation used without an expansion
- CSF (p. 29_3) — abbreviation used without an expansion
- GI (p. 36_2) — abbreviation used without an expansion
- HIV (p. 40_15) — abbreviation used without an expansion
- MRI (p. 19_11) — abbreviation used without an expansion
- PNS (p. 27_1) — abbreviation used without an expansion

Not terms (left out): image credits and citations (BMC, CC0, DK, DP, IHM, NIV, Servier Medical Art), chapter headings,
and OCR noise from Latin book-title plates in chapter 1.

Already covered under another spelling, or a book typo for a covered form: AUTO (aut/o-), CAMPS (-campsis), LRTI (LRI),
FUCAT (furcat/o-), GOBUL (globul/o-), PYSI (physi/o-), HOMY/O (hom/o-), KOLP (colp/o-), CAUT (caus/o-), GRAN (granul/o-).
