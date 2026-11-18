import type { GrammarSection } from './grammar';

/** Standard vertebral numbering; a teaching guide, not an imaging diagnosis. */
export const SPINE_SECTION: GrammarSection = {
  id: 'spine-sacrum',
  title: 'Spine & sacrum',
  summary:
    'Read vertebral levels from the head down: C1–C7 in the neck, T1–T12 in the thorax, L1–L5 in the lower back, then S1–S5 in the sacrum. Each region restarts at 1. The sacrum normally forms one bone from five fused vertebrae; its numbered levels are not five separate lumbar bones.',
  figures: [
    {
      src: '/figures/ch71-vertebral-column.webp',
      alt: 'Lateral vertebral column diagram labeled C1 through C7, T1 through T12, and L1 through L5; brackets A through E mark its five regions.',
      caption:
        'Whole-column map: A = cervical, B = thoracic, C = lumbar, D = sacrum, E = coccyx. L5 is immediately above the sacrum. The sacral levels are shown separately in the schematic below.',
    },
    {
      src: '/figures/ch71-lumbar-lateral.webp',
      alt: 'Lateral lumbar diagram showing separate vertebral bodies L3, L4 and L5, with discs between them.',
      caption:
        'Separate lumbar vertebrae: from top to bottom, L3 → L4 → L5. The discs shown are L3/L4 and L4/L5. The sacrum is outside this crop. Use this illustration for vertebral and disc labels; it is not a map of the adult spinal cord endpoint.',
    },
  ],
  sacrumDiagram: true,
  tables: [
    {
      id: 'spine-region-map',
      title: 'Letter + number = region + position',
      columns: ['Region', 'Levels, top → bottom', 'Standard count', 'Landmark'],
      rows: [
        ['Cervical (neck)', 'C1, C2, C3, C4, C5, C6, C7', '7 separate vertebrae', 'C1 = atlas; C2 = axis'],
        ['Thoracic (chest)', 'T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12', '12 separate vertebrae', 'Thoracic vertebrae articulate with the ribs'],
        ['Lumbar (lower back)', 'L1, L2, L3, L4, L5', '5 separate vertebrae', 'L5 is the lowest lumbar vertebra'],
        ['Sacral (sacrum)', 'S1, S2, S3, S4, S5', '5 fused vertebrae in the adult sacrum', 'S1 at the broad base; S5 near the narrow apex'],
        ['Coccygeal (coccyx)', 'Below S5', 'Usually 4 vertebrae; the number varies', 'Tailbone, distinct from the sacrum'],
      ],
      footnote:
        'These are the standard teaching counts. Transitional vertebrae, including sacralization and lumbarization, can change apparent numbering. Vertebral labels also differ from spinal cord segment and nerve-root labels.',
    },
    {
      id: 'spine-counting',
      title: 'Count from a known landmark',
      columns: ['Starting point', 'Direction', 'Sequence'],
      rows: [
        ['Below the skull', 'Downward through the neck', 'C1 → C2 → … → C7 → T1'],
        ['Last thoracic vertebra', 'Downward into the lower back', 'T12 → L1 → L2 → L3 → L4 → L5 → S1'],
        ['First sacral level (S1), standard anatomy', 'Upward into the lower back', 'S1 → L5 → L4 → L3 → L2 → L1'],
        ['Broad top of the sacrum', 'Downward within the sacrum', 'S1 → S2 → S3 → S4 → S5 → coccyx'],
      ],
      footnote:
        'Do not count upward from the bottom of an arbitrary image crop: a crop can omit levels. In clinical images, confirm the numbering with suitable landmarks and sufficient coverage, especially when anatomy varies.',
    },
    {
      id: 'spine-junctions',
      title: 'A slash names the level between two vertebrae',
      columns: ['Label', 'Meaning'],
      rows: [
        ['C7/T1', 'Cervicothoracic junction: last cervical → first thoracic'],
        ['T12/L1', 'Thoracolumbar junction: last thoracic → first lumbar'],
        ['L4/L5', 'Disc level between the fourth and fifth lumbar vertebrae'],
        ['L5/S1', 'Lumbosacral disc level: lowest lumbar vertebra → top of sacrum'],
      ],
      footnote:
        'L5 names one vertebra; L5/S1 names an intervertebral level. Adult sacral fusion lines are not the separate lumbar-type disc spaces shown in the lumbar diagram.',
    },
    {
      id: 'spine-self-test',
      title: 'Quiz: name the level or region',
      blurb: 'Turn on “Hide answers (self-test)”, answer each prompt, then click its hidden answer to check. Use the labeled images above when you need a hint.',
      columns: ['Prompt (standard anatomy)', 'Answer'],
      testColumn: 1,
      rows: [
        ['Which region contains C1–C7?', 'Cervical'],
        ['Name the vertebra called the atlas.', 'C1'],
        ['Name the vertebra called the axis.', 'C2'],
        ['Which region has twelve vertebrae?', 'Thoracic: T1–T12'],
        ['Which lumbar vertebra lies immediately above the sacrum?', 'L5'],
        ['Which level is at the broad top of the sacrum?', 'S1'],
        ['Which sacral level is nearest the coccyx?', 'S5'],
        ['How many vertebrae normally fuse to form the adult sacrum?', 'Five: S1–S5'],
        ['Name the disc level between the lowest lumbar vertebra and the sacrum.', 'L5/S1'],
        ['Starting at S1 and moving upward, name the first three lumbar vertebrae encountered.', 'L5 → L4 → L3'],
        ['Starting at L1 and moving downward, name the next two vertebrae.', 'L2 → L3'],
        ['In the whole-column image, what does bracket D identify?', 'Sacrum'],
        ['In the whole-column image, what does bracket E identify?', 'Coccyx'],
        ['In the lumbar image, name the disc level immediately above L5.', 'L4/L5'],
      ],
    },
  ],
};
