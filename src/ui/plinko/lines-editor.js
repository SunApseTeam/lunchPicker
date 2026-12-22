import { MAX_LINES, MAX_LINE_LENGTH } from '../../domain/team.js';
import { $, escapeHtml, toast } from '../shared/dom.js';

// Popup to edit what the members say in their bubbles, reached from the 💬 button in a member's
// menu picker. Each situation is a box with one line of talk per row. The faces along the top
// switch between members; what is typed is kept per member until 저장 stores it all at once.
// Closing with something unsaved asks first.
const HINT = `한 줄에 하나씩, ${MAX_LINE_LENGTH}자까지 ${MAX_LINES}개. 비우면 기본 멘트로 말해요`;
const LABELS = {
  wait: '기다릴 때',
  pick: '메뉴를 골랐을 때',
  drop: '떨어질 때',
  bounce: '튕겨 나갈 때',
  bump: '서로 부딪힐 때',
  swing: '덩굴을 탈 때 (계곡)',
  trigger: '혼란 버튼을 눌렀을 때',
  win: '당첨됐을 때',
};

// onSave(memberId, lines) stores { situation: [line, ...] } and throws, with a message to show,
// when it cannot.
export function createLinesEditor({ onSave, faceUrl }) {
  const dialog = $('#lines-editor');
  const fields = $('#lines-fields');
  let team = [];
  let member = null;
  // Unsaved text only: member id -> { situation: text }.
  let drafts = new Map();
  let saving = false;

  const stored = (m, when) => m.lines[when].join('\n');

  function note(text = HINT, { error = false, discard = false } = {}) {
    $('#lines-note').textContent = text;
    $('#lines-note').classList.toggle('error', error);
    $('#lines-discard').hidden = !discard;
  }

  function renderTeam() {
    $('#lines-team').innerHTML = team
      .map((m) => {
        const url = faceUrl(m);
        const face = url ? `<img src="${escapeHtml(url)}" alt="">` : `<i style="--c:${m.color}"></i>`;
        const unsaved = drafts.has(m.id);
        return `<button type="button" data-member="${escapeHtml(m.id)}" aria-pressed="${m === member}"${unsaved ? ' class="unsaved" title="저장 안 한 멘트가 있어요"' : ''}>${face}${escapeHtml(m.name)}</button>`;
      })
      .join('');
    $('#lines-save').disabled = saving || drafts.size === 0;
  }

  function show(m) {
    member = m;
    renderTeam();
    const draft = drafts.get(m.id);
    fields.innerHTML = Object.entries(LABELS)
      .map(([when, label]) => `<label>${label}<textarea data-when="${when}" rows="3" spellcheck="false"></textarea></label>`)
      .join('');
    for (const box of fields.querySelectorAll('textarea')) box.value = draft?.[box.dataset.when] ?? stored(m, box.dataset.when);
    fields.scrollTop = 0;
    $('#lines-team [aria-pressed="true"]').scrollIntoView({ block: 'nearest', inline: 'center' });
  }

  function open(members, target) {
    team = members;
    drafts = new Map();
    note();
    dialog.showModal();
    show(target);
  }

  function close() {
    if (saving) return;
    if (drafts.size > 0) note('저장 안 한 멘트가 있어요', { error: true, discard: true });
    else dialog.close();
  }

  async function save() {
    if (saving || drafts.size === 0) return;
    saving = true;
    fields.inert = true;
    note('저장하는 중…');
    renderTeam();
    let failed = null;
    for (const [id, draft] of [...drafts]) {
      try {
        await onSave(id, Object.fromEntries(Object.entries(draft).map(([when, text]) => [when, text.split('\n')])));
        drafts.delete(id);
      } catch (err) {
        failed = { id, message: err.message };
        break;
      }
    }
    saving = false;
    fields.inert = false;
    if (failed) {
      show(team.find((m) => m.id === failed.id));
      note(failed.message, { error: true });
      return;
    }
    dialog.close();
    toast('멘트를 저장했어요');
  }

  fields.addEventListener('input', (e) => {
    const { when } = e.target.dataset;
    const { [when]: _, ...draft } = drafts.get(member.id) ?? {};
    if (e.target.value !== stored(member, when)) draft[when] = e.target.value;
    if (Object.keys(draft).length > 0) drafts.set(member.id, draft);
    else drafts.delete(member.id);
    note();
    renderTeam();
  });
  $('#lines-team').addEventListener('click', (e) => {
    const button = e.target.closest('[data-member]');
    if (button && !saving) show(team.find((m) => m.id === button.dataset.member));
  });
  $('#lines-save').addEventListener('click', save);
  $('#lines-discard').addEventListener('click', () => dialog.close());
  $('#lines-dismiss').addEventListener('click', close);
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  // Only a press that starts on the backdrop closes it, not a text selection dragged out of a box.
  dialog.addEventListener('pointerdown', (e) => {
    if (e.target === dialog) close();
  });

  return { open, isOpen: () => dialog.open };
}
