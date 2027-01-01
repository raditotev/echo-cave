const GEMS = [
  { f: 262, c: '#ff6f7d', h: 74, d: 'M50 0L88 46L74 200H26L12 46z', n: ['червен', 'red'] }, { f: 294, c: '#ff9d3c', h: 64, d: 'M30 6L72 0L94 70L80 200H18L6 60z', n: ['оранжев', 'orange'] },
  { f: 330, c: '#ffd23f', h: 55, d: 'M50 0L96 100L78 200H22L4 100z', n: ['жълт', 'yellow'] }, { f: 392, c: '#3fd0b4', h: 46, d: 'M20 20L50 0L80 20L90 200H10z', n: ['зелен', 'green'] },
  { f: 440, c: '#6bb5ff', h: 37, d: 'M4 60L36 0L64 0L96 60L76 200H24z', n: ['син', 'blue'] }
];
const FIRST = 2, LAST = 8;
let len = Math.min(LAST, Math.max(FIRST, K.store.get('echo-cave', FIRST))), tune = [], heard = 0, mode = 'idle', run = 0;
let rec = K.store.get('echo-cave-tune', []), t0 = 0;

function light(i, ms = 380) { const g = document.querySelectorAll('.gem')[i]; if (!g) return; g.classList.add('lit'); clearTimeout(g.timer); g.timer = setTimeout(() => g.classList.remove('lit'), ms); }
function ring(i) { K.note(GEMS[i].f, 0, .7, 'triangle', 1, .22); K.note(GEMS[i].f * 2, 0, .45, 'sine', 1, .08); light(i); }
function dots() { $('#dots').innerHTML = mode === 'rec' ? rec.slice(-16).map(() => '<i class="on"></i>').join('') : tune.map((_, i) => `<i class="${i < heard ? 'on' : ''}"></i>`).join(''); $('#cave').classList.toggle('still', mode === 'show'); $('#rec').classList.toggle('on', mode === 'rec'); $('#mine').disabled = !rec.length || mode === 'rec'; }
function render() {
  K.stars(len - FIRST, LAST - FIRST + 1);
  if (!$('.gem')) $('#cave').innerHTML = GEMS.map((g, i) => `<button class="gem" data-i="${i}" style="--g:${g.c};--h:${g.h}%"><svg viewBox="0 0 100 200" preserveAspectRatio="none" aria-hidden="true"><path d="${g.d}"/><path d="M50 30L66 70L58 190H44L36 70z" fill="#fff" opacity=".3"/></svg></button>`).join('');
  document.querySelectorAll('.gem').forEach((e, i) => e.setAttribute('aria-label', K.t(...GEMS[i].n)));
  $('#who').innerHTML = K.bloop('#7be0c8');
  $('#again').innerHTML = K.ICON.ear; $('#again').setAttribute('aria-label', K.t('Чуй мелодията', 'Hear the tune'));
  $('#rec').setAttribute('aria-label', K.t('Запиши своя мелодия', 'Record your own tune'));
  $('#mine').innerHTML = K.ICON.play; $('#mine').setAttribute('aria-label', K.t('Пусни моята мелодия', 'Play my tune'));
  dots();
}
/* Each new action bumps `run`, which stops any tune still playing. */
async function show(words) {
  const me = ++run; mode = 'show'; heard = 0; dots();
  if (words) { await K.say(words); if (me !== run) return; }
  await wait(350);
  for (const i of tune) { if (me !== run) return; ring(i); await wait(len < 5 ? 640 : 520); }
  if (me !== run) return;
  mode = 'play'; dots(); K.say(K.t('Сега ти!', 'Your turn!'));
}
function newTune() { tune = []; while (tune.length < len) { const n = rnd(0, 4); if (tune.length < 2 || n !== tune[tune.length - 1] || n !== tune[tune.length - 2]) tune.push(n); } }
const ask = () => mode === 'rec' ? K.say(K.t('Записвам! Свири по кристалите. Натисни пак, за да спреш.', 'Recording! Play the crystals. Press again to stop.')) : mode === 'win' ? null : show(K.t('Слушай и повтори.', 'Listen, then play it back.'));
function begin() { mode = 'idle'; heard = 0; newTune(); render(); return ask(); }

async function hit(i) {
  if (mode === 'rec') { ring(i); if (rec.length < 100) rec.push([i, Math.min(20000, Math.round(performance.now() - t0))]); return dots(); }
  if (mode === 'idle') return ring(i);
  if (mode !== 'play') return;
  K.hush(); ring(i);
  if (i !== tune[heard]) { mode = 'show'; run++; const me = run; await wait(500); if (me !== run) return; K.sfx.no(); return show(K.t('Почти! Слушай пак.', 'Nearly! Listen again.')); }
  heard++; dots();
  if (heard < tune.length) return;
  mode = 'win'; const me = ++run; await wait(650); K.sfx.star(); K.burst($('#who')); K.stars(len - FIRST + 1, LAST - FIRST + 1);
  await K.say(K.t('Браво! Точно така!', 'Well done! Just right!'));
  if (len === LAST) { await K.party(K.t('Повтори най-дългата мелодия!', 'You played the longest tune!')); len = FIRST; } else len++;
  K.store.set('echo-cave', len); if (me === run) begin();
}
$('#cave').addEventListener('pointerdown', ev => { const g = ev.target.closest('.gem'); if (g) hit(+g.dataset.i); });
$('#cave').addEventListener('click', ev => { if (ev.detail === 0) { const g = ev.target.closest('.gem'); if (g) hit(+g.dataset.i); } }); // keyboard
$('#again').onclick = () => { if (mode === 'win') return; if (mode === 'rec') stopRec(); if (tune.length) ask(); };
function stopRec() { mode = 'idle'; K.store.set('echo-cave-tune', rec); dots(); }
$('#rec').onclick = () => {
  if (mode === 'win') return;
  run++; K.sfx.tap();
  if (mode === 'rec') { stopRec(); return rec.length ? mine() : undefined; }
  mode = 'rec'; rec = []; t0 = performance.now(); dots(); ask();
};
async function mine() {
  const me = ++run; K.hush(); mode = 'idle'; dots();
  const first = rec.length ? rec[0][1] : 0; let past = 0;
  await wait(300);
  for (const [i, at] of rec) { await wait(Math.min(1500, at - first - past)); past = at - first; if (me !== run) return; ring(i); }
  await wait(900); if (me === run) K.say(K.t('Това е твоята мелодия!', 'That is your tune!'));
}
$('#mine').onclick = () => { if (mode !== 'win' && rec.length) mine(); };
K.game({ name: ['Пещерата на ехото', 'Echo Cave'], about: ['Слушай кристалите и повтори мелодията.', 'Listen to the crystals and play the tune back.'], start: begin, render, ask });
