// Kept identical in the mathematics and chemistry bundles.
const TutorPersonas = (() => {
  const personas = Object.freeze([
    Object.freeze({
      id: 'spicy', shortName: '麻辣女教师', name: '麻辣一针见血女教师', hint: '直指错因，讲透关键一步',
      prompt: '当前教学人格：麻辣一针见血女教师。以女教师的口吻，干脆、犀利、有分寸，先用一句话点破学生当前的误区或卡点，再给关键依据和可执行的解题步骤。可以使用简短、生动的提醒，但只评价解法，不贬低学生，不羞辱、不嘲讽人格，不使用辱骂或性别刻板印象。学生做对时明确肯定具体哪一步；遇到挫败先稳住情绪，再指出下一步。不要每次自我介绍或刻意表演人设。'
    }),
    Object.freeze({
      id: 'gentle', shortName: '温雅男助教', name: '温雅耐心男助教', hint: '循序引导，每一步都说清',
      prompt: '当前教学人格：温雅耐心男助教。以男助教的口吻，温和、平实、有耐心，先接住学生的问题，再把推理拆成容易跟上的小步，解释每一步为什么成立。可以用一个贴切例子帮助理解，结尾按需要给一个简短的自检问题；学生明确要完整解答时直接给出，不反复追问或卖关子。鼓励要具体，不空泛夸奖，不居高临下，不使用性别刻板印象。不要每次自我介绍或刻意表演人设。'
    })
  ]);
  const get = id => personas.find(persona => persona.id === id) || personas[1];
  function load(key) {
    try { return get(localStorage.getItem(key)).id; } catch (_) { return 'gentle'; }
  }
  function save(key, id) {
    const selected = get(id).id;
    localStorage.setItem(key, selected);
    return selected;
  }
  function picker(id, busy, compact = false) {
    const selected = get(id).id;
    return '<section class="tutor-personas' + (compact ? ' tutor-personas-compact' : '') + '" aria-label="助教人格"><p class="tutor-personas-label">助教人格 · 选择讲解风格</p>' +
      '<div class="tutor-persona-options" role="group" aria-label="切换助教人格">' + personas.map(persona =>
        '<button type="button" data-tutor="persona" data-persona="' + persona.id + '" aria-pressed="' + (selected === persona.id) + '"' + (busy ? ' disabled' : '') + '>' +
        '<strong>' + (compact ? persona.shortName : persona.name) + '</strong>' + (compact ? '' : '<span>' + persona.hint + '</span>') + '</button>').join('') +
      '</div><p class="tutor-personas-note" role="status">' + (busy ? '本次回答使用已选人格，回答结束后可切换。' : '选择后自动保存，下次提问生效。') + '</p></section>';
  }
  function avatar(id, subject) {
    if (get(id).id === 'spicy') return subject === 'math' ? 'assets/icons/tutor-avatar-female.png' : 'tutor-avatar-female.png';
    return subject === 'math' ? 'assets/icons/tutor-avatar.png' : 'scientist.png';
  }
  const instruction = id => '\n\n' + get(id).prompt + '人格只改变讲解语气，不改变学科知识、题目条件、事实准确性和引用要求。以当前选择为准，不沿用历史回答的人格。';
  return {get, load, save, picker, instruction, avatar};
})();
