const $ = id => document.getElementById(id);
const number = n => n.toLocaleString('en-US');
const pad = n => String(n).padStart(2, '0');
document.querySelectorAll('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon));

let schedule, frames, cursor, result, timer, toastTimer;
let patched = false, speed = 1;
const searchCache = new Map();

function runSearch(size, fault) {
  const key = size + '-' + fault;
  if (!searchCache.has(key)) searchCache.set(key, check({size, fault}));
  return searchCache.get(key);
}

function notify(message) {
  clearTimeout(toastTimer);
  $('toast').textContent = message;
  $('toast').hidden = false;
  toastTimer = setTimeout(() => $('toast').hidden = true, 3000);
}

function modal(title, body) {
  stop();
  $('dialog-title').textContent = title;
  $('content').innerHTML = body;
  $('dialog').showModal();
}

function stop() {
  clearInterval(timer);
  timer = null;
  updatePlay();
}

function updatePlay() {
  const ending = cursor === frames.length - 1;
  const action = timer ? 'pause' : ending ? 'replay' : 'play';
  $('play').innerHTML = icon(action);
  $('play').title = action[0].toUpperCase() + action.slice(1) + ' (space)';
  $('play').setAttribute('aria-label', action);
  $('play').disabled = frames.length === 1;
}

function play() {
  if (timer || frames.length < 2) return stop();
  if (cursor === frames.length - 1) seek(0);
  timer = setInterval(() => {
    seek(cursor + 1);
    if (cursor === frames.length - 1) stop();
  }, 960 / speed);
  updatePlay();
}

function seek(to) {
  cursor = Math.max(0, Math.min(to, frames.length - 1));
  const frame = frames[cursor];
  $('scrub').value = cursor;
  $('scrub').style.setProperty('--played', (cursor / Math.max(1, frames.length - 1)) * 100 + '%');
  $('position').textContent = pad(cursor) + ' / ' + pad(frames.length - 1);
  $('prev').disabled = cursor === 0;
  $('next').disabled = cursor === frames.length - 1;
  $('threshold').textContent = frame.needed + '/' + schedule.size;
  updatePlay();
  drawGraph($('graph'), frame, schedule.size, speed);
  const box = $('trace');
  box.querySelectorAll('.row').forEach((row, i) => {
    row.setAttribute('aria-current', i === cursor ? 'true' : 'false');
    row.classList.toggle('future', i > cursor);
  });
  const active = box.children[cursor].getBoundingClientRect();
  const viewport = box.getBoundingClientRect();
  if (active.top < viewport.top + 5) box.scrollTop += active.top - viewport.top - 10;
  if (active.bottom > viewport.bottom - 5) box.scrollTop += active.bottom - viewport.bottom + 10;
  verdict(frame);
  $('fork').disabled = cursor >= 64;
}

function verdict(frame) {
  const last = cursor === frames.length - 1;
  const original = schedule.fault;
  const isFixed = patched || original === 'fixed';
  const dual = frame.state.findIndex(p => ['counted','retried'].includes(p.A) && ['counted','retried'].includes(p.B));
  const doubleVoter = voterId(dual);
  let title, reason;
  if (frame.unsafe) {
    title = 'Split brain detected';
    reason = original === 'volatile'
      ? doubleVoter + ' voted twice, once before the restart and once after. Both candidates reached quorum.'
      : original === 'duplicate'
        ? 'Repeated replies counted as new votes. Both candidates declared victory in term 1.'
        : 'A quorum of ' + frame.needed + ' lets two disjoint voter groups elect different leaders.';
  } else if (isFixed && last) {
    title = frame.leaders.length ? 'One leader elected' : 'No leader elected';
    const why = {
      volatile: 'A voter keeps its choice across restarts.',
      duplicate: 'Each voter counts only once.',
      minority: 'A strict majority is required.',
      fixed: 'Votes persist, retries are ignored and a strict majority is required.'
    };
    reason = why[original] + ' A has ' + frame.A + ' votes and B has ' + frame.B + '.';
  } else if (last && result?.status === 'exhausted') {
    title = 'No failure in this model';
    reason = 'Search exhausted all ' + number(result.states) + ' states. Change cluster size or branch to try your own schedule.';
  } else if (frame.action?.type === 'restart' && !frame.skipped) {
    title = 'Node ' + frame.action.voter + ' restarted';
    reason = isFixed || original !== 'volatile' ? 'Its vote survived the restart. A second request will be rejected.' :
      'Its first vote is still valid, but the local record is gone. It can vote again.';
  } else {
    title = frame.leaders.length ? 'Node ' + frame.leaders[0] + ' leads' : 'Election in progress';
    reason = 'A has ' + frame.A + ' and B has ' + frame.B + ' of ' + frame.needed + ' required votes. ' +
      (last ? 'Branch from this step to schedule another event.' : 'Step through the trace to see which votes arrive next.');
  }
  $('status').textContent = title;
  $('reason').textContent = reason;
  $('outcome').className = 'verdict panel ' + (frame.unsafe ? 'danger' : isFixed && last ? 'success' : '');
  $('status-icon').innerHTML = icon(frame.unsafe ? 'alert' : isFixed ? 'shield' : 'nodes');
  $('repair').innerHTML = original === 'fixed' ? icon('search') + 'Check model' :
    patched ? icon('replay') + 'Show fault' : icon('shield') + 'Apply fix';
}

function render(at) {
  const mode = patched ? 'fixed' : schedule.fault;
  frames = replay(schedule, mode);
  stop();
  $('fixed').setAttribute('aria-pressed', mode === 'fixed');
  $('faulty').setAttribute('aria-pressed', mode !== 'fixed');
  $('faulty').disabled = schedule.fault === 'fixed';
  $('size').value = schedule.size;
  $('fault').value = schedule.fault === 'fixed' ? 'volatile' : schedule.fault;
  $('graph').parentElement.classList.toggle('has7', schedule.size === 7);
  $('scrub').max = frames.length - 1;
  $('scrub').disabled = frames.length === 1;
  $('trace').style.setProperty('--rows', frames.length);
  $('count').textContent = frames.length - 1;
  $('trace').innerHTML = frames.map((f,i) => {
    const act = f.action;
    const tint = !act || f.skipped ? 'var(--sub)' : hues[act.candidate] ?? hues.both;
    const mark = f.skipped ? 'close' : act ? act.type : 'nodes';
    return `<button class="row" style="--tint:${tint}" data-step="${i}"><span class="idx">${pad(i)}</span>${icon(mark)}<span>${describe(f,mode)}</span></button>`;
  }).join('');
  showMetrics();
  seek(at ?? frames.length-1);
}

function showMetrics() {
  $('method').textContent = !result ? 'Custom schedule' :
    result.status === 'violation' ? 'Shortest failure' : 'Search complete';
  $('numbers').textContent = result ?
    number(result.states) + ' states · ' + number(result.transitions) + ' transitions' :
    schedule.actions.length + ' scheduled events';
  $('details').innerHTML = (result ? 'Search details' : 'Check model') + icon('info');
}

function compare(useFix) {
  if (schedule.fault === 'fixed') return details();
  patched = useFix;
  result = runSearch(schedule.size, patched ? 'fixed' : schedule.fault);
  if (!patched && JSON.stringify(result.actions) !== JSON.stringify(schedule.actions)) result = null;
  render(cursor);
}

function search(animate = false) {
  const size = Number($('size').value);
  const fault = $('fault').value;
  const found = runSearch(size, fault);
  result = found;
  patched = false;
  schedule = trace(found);
  render();
  if (animate && schedule.actions.length) play();
  else if (animate) notify(found.status === 'violation' ? 'Both self-votes already meet this threshold.' : 'Search complete. No violation found.');
}

function details() {
  const stats = result ?? runSearch(schedule.size, patched ? 'fixed' : schedule.fault);
  const fields = [
    ['Protocol', {volatile:'Lost vote on restart',duplicate:'Duplicate replies',minority:'Small quorum',fixed:'Patched'}[stats.fault]],
    ['Cluster size', stats.size],
    ['Distinct states', number(stats.states)],
    ['Transitions tested', number(stats.transitions)],
    ['Deepest level', stats.deepest],
    ['Shortest violation', stats.status === 'violation' ? stats.actions.length + ' steps' : 'None']
  ];
  modal('Model checker', `
    <p>${stats.status === 'violation' ? 'Breadth-first search found a failure. Every shorter schedule was ruled out.' : 'Every reachable state in this finite model was explored without finding two leaders.'}</p>
    ${fields.map(([label,v]) => '<div class="stat-line">'+label+'<strong>'+v+'</strong></div>').join('')}
    <p>Equivalent states under voter renaming count once. The model covers one term, two candidates, at most one restart and one duplicate per reply.</p>
    <p>These results describe the protocol search. Your current replay can follow a different schedule.</p>`);
}

function fork() {
  const actions = [...enabled(frames[cursor].state)];
  const label = ({type, voter, candidate}) => ({
    restart: 'Restart voter ' + voter,
    request: 'Deliver ' + candidate + '’s request to ' + voter,
    reply: 'Deliver ' + voter + '’s vote to ' + candidate,
    duplicate: 'Resend ' + voter + '’s vote to ' + candidate
  })[type];
  const canShrink = frames.at(-1).unsafe;
  modal('Branch from step ' + cursor, `
    <p>Choose the next event. This keeps steps 0–${cursor} and replaces any later events. Export first to keep a copy.</p>
    ${actions.length ? '<select aria-label="Next event" id="choice">'+actions.map((a,i) => '<option value="'+i+'">'+label(a)+'</option>').join('')+'</select><button class="bright" id="append">Run event</button>' : '<p>No more events are enabled. Select an earlier step to branch.</p>'}
    ${canShrink ? '<button id="shrink">Remove unnecessary events</button>' : ''}
    <button id="again">Start from self-votes</button>`);
  const change = actions => {
    schedule = trace({...schedule, actions});
    result = null;
    $('dialog').close();
    render();
  };
  if (actions.length) $('append').onclick = () => change(schedule.actions.slice(0,cursor).concat(actions[$('choice').value]));
  $('again').onclick = () => change([]);
  if (canShrink) $('shrink').onclick = () => {
    const old = schedule.actions.length;
    change(shrink(schedule).actions);
    const removed = old - schedule.actions.length;
    notify(removed === 1 ? '1 unnecessary event removed' : removed + ' unnecessary events removed');
  };
}

function help() {
  modal('How it works', `
    <p><strong>A and B both want to lead.</strong> Each starts with its own vote. In a five-node election, each needs two more votes to win.</p>
    <p><strong>Choose Find failure</strong> to run the shortest failing schedule. The search tries message deliveries, duplicate replies and a voter restart. Pause and use the arrow keys to step through it.</p>
    <p><strong>Try Patched</strong> to replay the same events with persistent votes, one count per voter and a strict majority. If a vote is denied, its scheduled reply becomes a no-op.</p>
    <p><strong>Branch from step</strong> lets you schedule events yourself. Export a JSON trace to replay it with the command line. The link button encodes the current schedule and position in the URL.</p>
    <p>Colored paths show grants. Dashed colored paths are pending replies. The moving lights mark counted votes. This is a finite election model with no heartbeats, log replication or real servers.</p>`);
}

function install(data, safe = false, at) {
  schedule = data;
  patched = safe || data.fault === 'fixed';
  result = null;
  render(at);
}

async function share() {
  const url = new URL(location.href);
  if (url.protocol === 'file:') {
    notify('Offline mode. Export the JSON trace to share it.');
    return;
  }
  url.hash = encodeLink(schedule, patched, cursor);
  try {
    await navigator.clipboard.writeText(url.href);
    notify('Replay link copied');
  } catch {
    modal('Share replay', '<p>Copy this link to open the same step.</p><input readonly aria-label="Replay link" id="url">');
    $('url').value = url.href;
    $('url').select();
  }
}

function openLink() {
  if (!location.hash) return search();
  try {
    const link = decodeLink(location.hash.slice(1));
    install(link.schedule, link.patched, link.cursor);
  } catch {
    search();
    notify('Invalid replay link. Showing the default search.');
  }
}

$('guide').onclick = help;
$('close').onclick = () => $('dialog').close();
$('details').onclick = details;
$('fork').onclick = fork;
$('faulty').onclick = () => compare(false);
$('fixed').onclick = () => compare(true);
$('repair').onclick = () => compare(!patched);
$('share').onclick = share;
$('search').onclick = () => search(true);
$('size').onchange = $('fault').onchange = () => search();
$('play').onclick = play;
$('prev').onclick = () => {stop(); seek(cursor-1);};
$('next').onclick = () => {stop(); seek(cursor+1);};
$('scrub').oninput = function() { stop(); seek(+this.value); };
$('speed').onclick = function() {
  const wasPlaying = !!timer;
  stop();
  speed = speed === 1 ? 2 : speed === 2 ? .5 : 1;
  this.textContent = speed + '×';
  if (wasPlaying) play();
  else seek(cursor);
};
$('trace').onclick = event => {
  const row = event.target.closest('[data-step]');
  if (row) { stop(); seek(+row.dataset.step); }
};
$('save').onclick = () => {
  const exported = patched ? {...schedule, fault:'fixed'} : schedule;
  const blob = new Blob([JSON.stringify(exported, null, 2)], {type:'application/json'});
  const anchor = document.createElement('a');
  anchor.href = URL.createObjectURL(blob);
  anchor.download = 'rift-' + exported.fault + '.json';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
};
$('load').onclick = () => { stop(); $('file').click(); };
$('file').onchange = async function() {
  const file = this.files[0];
  this.value = '';
  if (!file) return;
  try {
    if (file.size > 65536) throw Error('Trace too large');
    install(parseTrace(await file.text()));
    notify('Trace loaded');
  } catch { notify('Invalid trace. Choose a Rift JSON file up to 64 KB.'); }
};
document.addEventListener('keydown', e => {
  if ($('dialog').open || /INPUT|SELECT/.test(e.target.tagName) || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault(); stop(); seek(cursor + (e.key === 'ArrowLeft' ? -1 : 1));
  } else if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
    e.preventDefault(); play();
  }
});
window.addEventListener('hashchange', openLink);
openLink();
new ResizeObserver(() => drawGraph($('graph'), frames[cursor], schedule.size, speed)).observe($('graph'));
