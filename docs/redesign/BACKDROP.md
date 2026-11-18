# The backdrop: three concepts, one choice

The first v2 backdrop (dividing cells) read as biology, not as this app. It is archived at
`archive/ui-v1/src/backdrop-cells.ts`. The brief for its replacement: a stranger who sees only the
background should sense "this is for studying words"; discrete objects with behaviour; small events at
irregular intervals; never competes with reading; green; calm; feels designed. Banned: drifting letters,
blobs, particles, grids, circuits, constellations, waves, anything biological.

## Concept A: The review box

A spaced-repetition card box seen from the side: five open compartments along the bottom margin, index
cards standing in them. Every few seconds a card hops forward one compartment (remembered) or drops back
to the first (forgotten); a calendar leaf tears off as the exam nears. It is literally what the scheduler
does. Weakness: it is one fixed scene anchored to an edge, so most of the margin stays empty, and on a
phone the opaque dock covers exactly where it lives.

## Concept B: Word joinery (chosen)

The app teaches that medical words are built from parts. So the field is full of word-part tiles:
chunky pieces with a knob on one side and a socket on the other, each carrying a real part (`peri`,
`card`, `itis`). The parts of one word drift near each other, loose and slightly turned. At irregular
moments a set pulls together, the knobs seat into the sockets with a small overshoot, and a green tick
pops on the finished word. Sometimes the joined word then turns over like a flashcard to show its plain
meaning ("inflammation around the heart"), turns back, and later comes apart again; after a while the
set fades and a different word is dealt somewhere else. Three depths (size, dimness, speed) give
parallax. Tiles shy from the pointer.

## Concept C: The dealing table

A desk seen from above. Flashcards are dealt from a deck in one corner, slide to rest at loose angles,
flip, get a tick or a "see again" corner fold, and are swept back into the deck. Recognisably
"flashcards", with good physical motion. Weakness: says "cards" but nothing about words or building
them, and a pile of rectangles is close to stock imagery.

## Why B

It is the only one made from the subject itself: prefix, root and suffix snapping into a word is the
exact idea the course teaches, and the flip to a meaning is the flashcard. It is not the safest: it puts
real words in the background. That is handled by keeping them inside solid, shaped objects (not loose
glyphs), dim and behind an opaque foreground, and by using only whole, standard terms split at their
real joints, so nothing shown is ever a wrong fact. Events (join, tick, flip, split, deal) happen to one
word at a time at uneven intervals, so there is always something to glance at and never a field-wide
motion to pull the eye off a question. The tiles share the interface's own shape language (rounded slab,
thick bottom edge), so the backdrop and the foreground look like one design.

## Interface v3: the same idea, built again

For v3 the backdrop was first replaced by split-flap boards. The owner preferred word joinery and asked
for it back, made through the v3 workflow rather than by restoring the v2 file (which stays at
`archive/ui-v2/src/ui/backdrop.ts` as a record only).

- **Survey** (`ui-ux-pro-max`): the style options and reasons are in the table in `UI-V3.md`. For the
  backdrop the relevant guidance was motion that carries meaning, one event at a time, a reduced-motion
  still, and shapes drawn from the interface's own vocabulary rather than a separate illustration style.
- **Figma + frontend-design**: mocked in the Figma file "FREV backdrop: word joinery"
  (https://www.figma.com/design/bWmuYm1dEy6YlZafzwHD7P), light and dark, showing the four states: loose,
  joining, joined (lamp lit), joined with meaning tag. The v2 puzzle knob and socket became sign slats
  whose pointed end seats in the next slat's notch, in the v3 sign colours and Barlow Condensed, so the
  backdrop speaks the same language as the top bar and the flap digits. The flashcard flip became a
  meaning tag sliding out from under the word, which keeps the word readable while its meaning shows.
- **Code**: `src/ui/backdrop.ts`, written from the mock. Each slat and tag is painted once to its own
  small canvas; a frame is a few image draws. Measured 0.13 ms a frame in light and 0.23 ms in dark at
  1440x900, 2x pixel ratio, 30 frames a second (`output/redesign-evidence/harness/backdrop-cost.mjs`).
- Not carried over: tiles shying from the pointer. The canvas takes no input and nothing was lost by it.

Not built: reactions to study events. A background that celebrates or goes quiet with your answers is a
second feedback channel competing with the real one; revisit only if the owner asks.
