'use strict';

// The English prefixes take priority over broad categories, except Outings,
// which intentionally contains every playable row explicitly assigned to it.
const prefixGames = [
  ['where', 'Where...', /^where\b/i],
  ['who', 'Who...', /^who/i], // Includes "Whose..." as a literal Who-prefix.
  ['what', 'What...', /^what\b/i],
  ['when', 'When...', /^when\b/i],
  ['how', 'How...', /^how\b/i],
  ['like', 'I like...', /^i like\b/i],
  ['are-you', 'Are you...', /^are you\b/i],
  ['lets', "Let's...", /^let['’]s\b/i],
  ['x-is', 'X is ...', /^(?!.*\?\s*$).+\s+is\s+.+/i]
];

function makeGroups(rows) {
  const games = prefixGames.map(([id, name, pattern]) => ({
    id, name, items: rows.filter(item => pattern.test(item.en))
  }));
  // New prefix games sit at the end of the menu (in place of Other), but
  // take priority when deciding which rows remain in Tasks and Feelings.
  const additionalGames = [
    ['im', "I'm...", /^i['’]m\b/i],
    ['want', 'I want...', /^i want\b/i]
  ].map(([id, name, pattern]) => ({
    id, name, items: rows.filter(item => pattern.test(item.en))
  }));
  const prefixIds = new Set([...games, ...additionalGames].flatMap(game => game.items.map(item => item.id)));
  const outings = rows.filter(item => item.category.startsWith('Outings and shopping'));
  games.push({ id: 'outings', name: 'Outings', items: outings });
  const already = new Set([...prefixIds, ...outings.map(item => item.id)]);
  for (const [id, name, category] of [
    ['tasks', 'Everyday tasks', 'Work and everyday tasks'],
    ['feelings', 'Feelings', 'Feelings and health']
  ]) {
    const items = rows.filter(item => !already.has(item.id) && item.category.startsWith(category));
    games.push({ id, name, items });
    items.forEach(item => already.add(item.id));
  }
  games.push(...additionalGames);
  return games;
}

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Normalize only for duplicate checks; display strings are kept verbatim.
function answerKey(str) {
  return str.normalize('NFC').toLowerCase().replace(/[\s.!?,:;…]+/gu, '');
}

function englishWords(str) {
  return str.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) || [];
}
function similarMeaning(a, b) {
  // Avoid choices whose English prompts differ only by small grammatical
  // changes or by likely synonyms. This is intentionally conservative.
  const stop = new Set(['a','an','the','to','for','of','do','does','did','is','are','was','were','will','would','can','could','should','i','we','you','your','my','it','this','that','be','some']);
  const canon = {go:'go',going:'go',leave:'go',leaving:'go',walk:'walk',walking:'walk',went:'go',nice:'good',great:'good',awesome:'good',amazing:'good',beautiful:'good',fine:'good',right:'true',correct:'true',close:'near',nearby:'near',near:'near',sleeping:'sleep',sleepy:'sleep',sleep:'sleep',tired:'sleep',resting:'rest',rest:'rest',thanks:'thank',thank:'thank',sorry:'apology',excuse:'apology'};
  const words = s => englishWords(s).filter(w => !stop.has(w)).map(w => canon[w] || w);
  const x = words(a), y = words(b);
  // Identical content words or highly overlapping content are risky as distractors.
  if (x.length && y.length) {
    const ax = new Set(x), ay = new Set(y);
    const common = [...ax].filter(w => ay.has(w)).length;
    if (common === ax.size && common === ay.size) return true;
    if (common >= 2 && common / Math.max(ax.size, ay.size) >= .8) return true;
  }
  return false;
}
function choicesFor(correct, pool) {
  // Every displayed answer belongs to this game's Data viewer. Select a
  // compatible pair rather than falling back to another game's phrase bank.
  function compatible(a, b) {
    return a.id !== b.id &&
      answerKey(a.mn) !== answerKey(b.mn) &&
      answerKey(a.phon) !== answerKey(b.phon) &&
      !similarMeaning(a.en, b.en);
  }
  const candidates = shuffle(pool.filter(item => compatible(item, correct)));
  for (let i = 0; i < candidates.length; i++) {
    for (let j = i + 1; j < candidates.length; j++) {
      if (compatible(candidates[i], candidates[j])) {
        return shuffle([correct, candidates[i], candidates[j]]);
      }
    }
  }
  throw new Error('Not enough distinct choices in this game.');
}

const groups = makeGroups(DATA);
const $ = id => document.getElementById(id);
const menu = $('menu'), quiz = $('quiz'), result = $('result');
const gameGrid = $('games'), answers = $('answers'), prompt = $('prompt'), feedback = $('feedback');
const dataDialog = $('data-view'), dataFrame = $('data-frame'), dataButton = $('data-button');
let game = null, questions = [], position = 0, score = 0, locked = false, timer = null;
let advanceDue = 0, pausedDelay = null;

function show(screen) {
  for (const element of [menu, quiz, result]) element.hidden = element !== screen;
}

function cancelAdvance() {
  if (timer !== null) clearTimeout(timer);
  timer = null;
  advanceDue = 0;
}
function goHome() {
  cancelAdvance();
  pausedDelay = null;
  locked = false;
  game = null;
  questions = [];
  show(menu);
}
function startGame(group) {
  cancelAdvance();
  pausedDelay = null;
  game = group;
  questions = shuffle(group.items);
  position = 0;
  score = 0;
  locked = false;
  $('game-title').textContent = group.name;
  show(quiz);
  renderQuestion(true);
}

function renderQuestion(focus = false) {
  locked = false;
  feedback.textContent = '';
  feedback.className = 'feedback';
  const correct = questions[position];
  prompt.textContent = correct.en;
  answers.replaceChildren();

  for (const [index, item] of choicesFor(correct, game.items).entries()) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'answer';
    button.dataset.phraseId = item.id;
    const number = document.createElement('span');
    number.className = 'answer-number';
    number.textContent = index + 1;
    number.setAttribute('aria-hidden', 'true');
    const phrase = document.createElement('span');
    phrase.className = 'answer-text';
    const mn = document.createElement('span');
    mn.lang = 'mn';
    mn.className = 'answer-mn';
    mn.textContent = item.mn;
    const phon = document.createElement('span');
    phon.className = 'answer-phon';
    phon.textContent = item.phon;
    phrase.append(mn, phon);
    button.append(number, phrase);
    button.addEventListener('click', () => selectAnswer(button, item, correct));
    answers.append(button);
  }
  if (focus) prompt.focus({ preventScroll: true });
}

function selectAnswer(button, item, correct) {
  if (locked || quiz.hidden || dataDialog.open) return;
  locked = true;
  const success = item.id === correct.id;
  if (success) score++;
  for (const option of answers.children) {
    option.disabled = true;
    if (option.dataset.phraseId === correct.id) {
      option.classList.add('correct');
      option.querySelector('.answer-number').textContent = '✓';
    } else if (option === button) {
      option.classList.add('wrong');
      option.querySelector('.answer-number').textContent = '×';
    }
  }
  feedback.textContent = success ? 'Correct!' : 'Incorrect — correct answer in green';
  feedback.className = 'feedback ' + (success ? 'good' : 'bad');

  scheduleAdvance(success ? 1000 : 1500);
}

function scheduleAdvance(delay) {
  cancelAdvance();
  advanceDue = Date.now() + delay;
  timer = setTimeout(() => {
    timer = null;
    advanceDue = 0;
    position++;
    if (position === questions.length) finishGame();
    else renderQuestion();
  }, delay);
}

// Escape all source fields before embedding them in the sandboxed iframe.
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[ch]);
}

function dataDocument(group) {
  const rows = group.items.map(item => `
    <article class="phrase">
      <p class="source">${escapeHTML(item.id)} · ${escapeHTML(item.category)}</p>
      <p class="english">${escapeHTML(item.en)}</p>
      <p class="mongolian" lang="mn">${escapeHTML(item.mn)}</p>
      <p class="phonetic">${escapeHTML(item.phon)}</p>
    </article>`).join('');
  return `<!doctype html><html lang="en"><head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHTML(group.name)} phrase data</title>
    <style>
      *{box-sizing:border-box}
      html{background:#f7fbfb;overflow-x:hidden;overscroll-behavior:contain;-webkit-text-size-adjust:100%}
      body{margin:0;padding:10px 12px;font:16px/1.38 -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;color:#132b3b;overflow-wrap:anywhere}
      p{margin:0}
      .phrase{padding:12px 10px;border:1px solid #c9dde0;background:#fff;border-radius:12px;margin-bottom:8px}
      .source{font-size:11px;color:#546c77;margin-bottom:4px}
      .english{font-weight:750;font-size:16px}
      .mongolian{font-weight:700;font-size:18px;margin-top:5px;color:#07545b}
      .phonetic{font-size:15px;margin-top:3px;color:#546c77}
    </style></head><body>${rows}</body></html>`;
}

function openData() {
  if (!game || quiz.hidden || dataDialog.open) return;
  $('data-title').textContent = game.name + ' data';
  $('data-count').textContent = game.items.length + ' phrases';
  dataFrame.title = game.name + ' phrase data';
  dataFrame.srcdoc = dataDocument(game);
  dataDialog.showModal();
  // Reading the data should never silently advance the current question.
  if (timer !== null) {
    pausedDelay = Math.max(0, advanceDue - Date.now());
    cancelAdvance();
  }
  $('data-close').focus({ preventScroll: true });
}

function afterDataClose() {
  if (dataDialog.open) return;
  dataFrame.srcdoc = '';
  if (game && !quiz.hidden) {
    dataButton.focus({ preventScroll: true });
    if (pausedDelay !== null) {
      const delay = pausedDelay;
      pausedDelay = null;
      scheduleAdvance(delay);
    }
  } else {
    pausedDelay = null;
  }
}

function finishGame() {
  $('result-title').textContent = game.name;
  $('score').textContent = score + ' / ' + questions.length;
  show(result);
  $('result-heading').focus({ preventScroll: true });
}

for (const group of groups) {
  const button = document.createElement('button');
  button.className = 'game-button';
  button.type = 'button';
  button.dataset.game = group.id;
  button.disabled = group.items.length === 0;
  const name = document.createElement('span');
  name.className = 'game-name';
  name.textContent = group.name;
  const count = document.createElement('span');
  count.className = 'game-count';
  count.textContent = group.items.length + (group.items.length === 1 ? ' phrase' : ' phrases');
  button.append(name, count);
  button.addEventListener('click', () => startGame(group));
  gameGrid.append(button);
}

$('back').addEventListener('click', () => {
  if (position > 0 || locked) {
    if (!window.confirm('Return to games? Your current game will end.')) return;
  }
  goHome();
});
dataButton.addEventListener('click', openData);
$('data-close').addEventListener('click', () => dataDialog.close());
dataDialog.addEventListener('close', afterDataClose);
$('replay').addEventListener('click', () => { if (game) startGame(game); });
$('home').addEventListener('click', goHome);
document.addEventListener('keydown', event => {
  if (quiz.hidden || locked || dataDialog.open || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
  if (/^[1-3]$/.test(event.key)) {
    event.preventDefault();
    answers.children[Number(event.key) - 1]?.click();
  }
});
