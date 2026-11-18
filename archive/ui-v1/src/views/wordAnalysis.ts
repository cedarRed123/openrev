/** Assemble element and meaning tiles in order, then use the ordinary answer grader. */
export function wireWordAnalysis(
  root: HTMLElement,
  onGroupDraft?: (drafts: Array<{ workspace: HTMLElement; values: string[] }>, graded: boolean) => void,
  /** `asked` is false on page load: show a saved reply, never start a request. */
  onGroupChecked?: (group: HTMLElement, asked: boolean) => void,
): void {
  const grouped = new Set<HTMLElement>();
  root.querySelectorAll<HTMLElement>('.word-analysis-group').forEach((group) => {
    const chips = [...group.querySelectorAll<HTMLButtonElement>('.word-analysis-chip')];
    const workspaces = [...group.querySelectorAll<HTMLElement>('.word-analysis-workspace')];
    workspaces.forEach((workspace) => grouped.add(workspace));
    const rows = workspaces.map((workspace) => {
      const card = workspace.closest<HTMLElement>('.question-card');
      return {
        workspace,
        card,
        input: workspace.querySelector<HTMLInputElement>('.answer-input'),
        check: card?.querySelector<HTMLButtonElement>('.check-btn'),
        definition: workspace.dataset.definition ?? '',
        slots: [...workspace.querySelectorAll<HTMLButtonElement>('.word-analysis-slot')].map((slot) => ({ slot, value: slot.dataset.value ?? '', chip: null as number | null })),
      };
    });
    const used = new Set<number>();
    // A legacy saved wrong answer can contain old distractors. Preserve it without
    // consuming a tile that is not in this group's bank. Match correct rows first.
    const matchingRows = [...rows].sort((a, b) => Number(Boolean(b.card?.classList.contains('is-correct'))) - Number(Boolean(a.card?.classList.contains('is-correct'))));
    for (const row of matchingRows) for (const item of row.slots) {
      if (!item.value) continue;
      const index = chips.findIndex((chip, candidate) => !used.has(candidate) && chip.dataset.value === item.value);
      if (index >= 0) { item.chip = index; used.add(index); }
    }
    type Location = { row: number; slot: number };
    let dragging: { kind: 'chip'; index: number } | { kind: 'slot'; location: Location } | null = null;
    const isComplete = (): boolean => rows.every((row) => row.slots.every((item) => Boolean(item.value) && item.chip !== null));
    let wasComplete = isComplete();
    // Once the whole bank has been graded, each slot shows whether its tile is right, so a
    // fix shows which part was wrong. Before that nothing is revealed.
    let graded = wasComplete || group.dataset.graded === 'true';
    const refresh = (): void => {
      const occupied = new Set(rows.flatMap((row) => row.slots.flatMap((item) => item.chip === null ? [] : [item.chip])));
      chips.forEach((chip, index) => { chip.hidden = occupied.has(index); });
      const empty = group.querySelector<HTMLElement>('.word-analysis-bank-empty');
      if (empty) empty.hidden = occupied.size !== chips.length;
      const legacy = group.querySelector<HTMLElement>('.word-analysis-bank-legacy');
      if (legacy) legacy.hidden = !rows.some((row) => row.slots.some((item) => item.value && item.chip === null));
      const complete = isComplete();
      group.classList.toggle('is-incomplete', !complete);
      for (const row of rows) {
        row.slots.forEach((item) => {
          item.slot.dataset.value = item.value;
          item.slot.textContent = item.value || 'Drop a tile';
          item.slot.draggable = Boolean(item.value);
          const expected = item.slot.dataset.expected;
          item.slot.classList.toggle('is-slot-correct', graded && expected !== undefined && item.value === expected);
          item.slot.classList.toggle('is-slot-wrong', graded && expected !== undefined && item.value !== expected);
        });
        if (row.input) row.input.value = row.slots.every((item) => item.value)
          ? row.slots.map((item) => item.value).join(' + ') + ' = ' + row.definition : '';
        if (row.check) row.check.disabled = !complete;
        const chat = row.card?.querySelector<HTMLButtonElement>('.question-chat-btn');
        if (chat) chat.disabled = !complete;
        if (!complete) { row.card?.classList.remove('is-correct', 'is-incorrect'); }
      }
    };
    const changed = (affected: number[]): void => {
      const complete = isComplete();
      if (complete) graded = true;
      refresh();
      if (!complete) {
        onGroupDraft?.(rows.map((row) => ({ workspace: row.workspace, values: row.slots.map((item) => item.value) })), graded);
      } else {
        // A newly complete group is graded as a whole. Rearranging a full group
        // checks just the changed rows, keeping other feedback and AI jobs intact.
        const toCheck = wasComplete ? [...new Set(affected)] : rows.map((_, index) => index);
        toCheck.forEach((index) => rows[index]?.check?.click());
        onGroupChecked?.(group, true);
      }
      wasComplete = complete;
    };
    const putChip = (location: Location, index: number): void => {
      const item = rows[location.row]?.slots[location.slot];
      const value = chips[index]?.dataset.value ?? '';
      if (!item || !value || rows.some((row) => row.slots.some((slot) => slot.chip === index))) return;
      item.value = value;
      item.chip = index;
      changed([location.row]);
    };
    chips.forEach((chip, index) => {
      chip.addEventListener('click', () => {
        for (let row = 0; row < rows.length; row++) {
          const slot = rows[row]!.slots.findIndex((item) => !item.value);
          if (slot >= 0) { putChip({ row, slot }, index); return; }
        }
      });
      chip.addEventListener('dragstart', (event) => { dragging = { kind: 'chip', index }; event.dataTransfer?.setData('text/plain', chip.dataset.value ?? ''); });
      chip.addEventListener('dragend', () => { dragging = null; });
    });
    rows.forEach((row, rowIndex) => row.slots.forEach((item, slotIndex) => {
      item.slot.addEventListener('click', () => {
        if (!item.value) return;
        item.value = '';
        item.chip = null;
        changed([rowIndex]);
      });
      item.slot.addEventListener('dragstart', (event) => {
        if (!item.value) { event.preventDefault(); return; }
        dragging = { kind: 'slot', location: { row: rowIndex, slot: slotIndex } };
        event.dataTransfer?.setData('text/plain', item.value);
      });
      item.slot.addEventListener('dragend', () => { dragging = null; });
      item.slot.addEventListener('dragover', (event) => { event.preventDefault(); item.slot.classList.add('is-over'); });
      item.slot.addEventListener('dragleave', () => item.slot.classList.remove('is-over'));
      item.slot.addEventListener('drop', (event) => {
        event.preventDefault();
        item.slot.classList.remove('is-over');
        if (!dragging) return;
        if (dragging.kind === 'chip') putChip({ row: rowIndex, slot: slotIndex }, dragging.index);
        else {
          const source = rows[dragging.location.row]?.slots[dragging.location.slot];
          if (source && source !== item) {
            [item.value, source.value] = [source.value, item.value];
            [item.chip, source.chip] = [source.chip, item.chip];
            changed([rowIndex, dragging.location.row]);
          }
        }
        dragging = null;
      });
    }));
    refresh();
    if (wasComplete && rows.some((row) => row.workspace.dataset.draft === 'true')) {
      rows.forEach((row) => row.check?.click());
    }
    if (wasComplete) onGroupChecked?.(group, false);
  });
  root.querySelectorAll<HTMLElement>('.word-analysis-workspace').forEach((workspace) => {
    if (grouped.has(workspace)) return;
    const chips = [...workspace.querySelectorAll<HTMLButtonElement>('.word-analysis-chip')];
    const slots = [...workspace.querySelectorAll<HTMLButtonElement>('.word-analysis-slot')];
    const card = workspace.closest<HTMLElement>('.question-card');
    const input = workspace.querySelector<HTMLInputElement>('.answer-input');
    const check = card?.querySelector<HTMLButtonElement>('.check-btn');
    const definition = workspace.dataset.definition ?? '';
    const values = slots.map((slot) => slot.dataset.value ?? '');
    let dragging: { kind: 'chip' | 'slot'; index: number } | null = null;
    const refresh = (): void => {
      const used = new Set(values.filter(Boolean));
      for (const chip of chips) {
        chip.classList.toggle('is-used', used.has(chip.dataset.value ?? ''));
      }
      slots.forEach((slot, index) => {
        slot.dataset.value = values[index] ?? '';
        slot.textContent = values[index] || 'Drop a tile';
        slot.draggable = Boolean(values[index]);
      });
    };
    const updateAnswer = (): void => {
      if (!input || !check) return;
      input.value = values.every(Boolean) ? values.join(' + ') + ' = ' + definition : '';
      refresh();
      if (values.every(Boolean)) {
        check.click();
      }
    };
    const place = (index: number, chip: HTMLButtonElement | undefined): void => {
      const value = chip?.dataset.value ?? '';
      if (!value || !input || !check || check.disabled || values.includes(value) || index < 0) return;
      values[index] = value;
      updateAnswer();
    };
    chips.forEach((chip, index) => {
      chip.addEventListener('click', () => {
        place(values.findIndex((value) => !value), chip);
      });
      chip.addEventListener('dragstart', (event) => {
        dragging = { kind: 'chip', index };
        event.dataTransfer?.setData('text/plain', chip.dataset.value ?? '');
      });
      chip.addEventListener('dragend', () => { dragging = null; });
    });
    slots.forEach((slot, index) => {
      slot.addEventListener('click', () => {
        if (values[index] && check && !check.disabled) {
          values[index] = '';
          updateAnswer();
        }
      });
      slot.addEventListener('dragstart', (event) => {
        if (!values[index] || check?.disabled) { event.preventDefault(); return; }
        dragging = { kind: 'slot', index };
        event.dataTransfer?.setData('text/plain', values[index] ?? '');
      });
      slot.addEventListener('dragend', () => { dragging = null; });
      slot.addEventListener('dragover', (event) => { event.preventDefault(); slot.classList.add('is-over'); });
      slot.addEventListener('dragleave', () => slot.classList.remove('is-over'));
      slot.addEventListener('drop', (event) => {
        event.preventDefault();
        slot.classList.remove('is-over');
        if (!dragging || !check || check.disabled) return;
        if (dragging.kind === 'chip') {
          place(index, chips[dragging.index]);
        } else if (dragging.index !== index) {
          [values[index], values[dragging.index]] = [values[dragging.index] ?? '', values[index] ?? ''];
          updateAnswer();
        }
        dragging = null;
      });
    });
    refresh();
  });
}

