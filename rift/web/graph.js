// SVG coordinates follow the actual panel, so labels stay readable as it resizes.
const hues = {A: '#50e5d6', B: '#b79aff', idle: '#9aadc2', both: '#ffad65'};
function chassis(id, color, leader) {
  const tone = hues[color];
  const layers = leader ? [14, 2, -10] : [9, -3];
  const top = layers.at(-1);
  const rhombus = 'M-42 -2 L-4 -22 Q0 -24 4 -22 L42 -2 Q46 0 42 2 L4 22 Q0 24 -4 22 L-42 2 Q-46 0 -42 -2Z';
  const trays = layers.map(y => `
    <g transform="translate(0 ${y})">
      <path d="M-44 0H44V9Q44 11 40 13L4 32Q0 34 -4 32L-40 13Q-44 11 -44 9Z" fill="#0d141e" stroke="${tone}" stroke-opacity=".68" stroke-width=".9"/>
      <path d="M-43 2L0 23V32L-41 11Q-43 10 -43 8Z" fill="${tone}" opacity=".20"/>
      <path d="M43 2L0 23V32L41 11Q43 10 43 8Z" fill="${tone}" opacity=".08"/>
      <path d="M-35 11L-24 16.6M-20 18.6l3 1.5M-14 21.6l2 1" stroke="${tone}" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M10 22l23-12" stroke="${tone}" opacity=".52" stroke-width="1.4" stroke-dasharray="1.7 2"/>
      <path d="${rhombus}" fill="#121c28" stroke="${tone}" stroke-width="1.15"/>
      <path d="${rhombus}" fill="${tone}" fill-opacity=".22"/>
    </g>`).join('');
  return `<g>
    <path d="${rhombus}" transform="translate(0 25) scale(1.34)" stroke="${tone}" opacity=".33" fill="none" stroke-dasharray="3 3"/>
    <path d="${rhombus}" transform="translate(0 25) scale(1.19)" stroke="${tone}" stroke-opacity=".53" fill="${tone}" fill-opacity=".09"/>
    ${trays}
    <g transform="translate(0 ${top})">
      <path d="${rhombus}" fill="url(#sheen)"/>
      <path d="${rhombus}" transform="scale(.86)" stroke="${tone}" stroke-opacity=".5" fill="none"/>
      <text y="10" transform="scale(1 .82)" fill="#f7fcff" font-size="28" text-anchor="middle" font-weight="750">${id}</text>
    </g>
  </g>`;
}

function drawGraph(host, frame, size, speed) {
  const w = host.clientWidth;
  const h = host.clientHeight;
  const small = w < 510;
  const scale = Math.min(1.08, w / 650, h / 390);
  const unit = Math.max(.65, scale) * (size === 7 ? .86 : 1);
  const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const points = {};
  const three = size === 3;
  const seven = size === 7;
  const side = small ? .19 : .205;
  const top = three ? .35 : seven ? .165 : .22;
  const center = three ? .66 : .47;
  const low = seven ? .76 : .69;
  const positions = [[side,top], [1-side,top], [.5,center], [side,low], [1-side,low], [side,.46], [1-side,.46]];
  positions.slice(0,size).forEach(([x,y],i) => {
    points[String.fromCharCode(65+i)] = {x:w*x, y:h*y};
  });
  let links = '', glows = '', nodes = '';
  // Keep both historical grants visible, even after a volatile voter restarts.
  for (const [i, peer] of frame.state.entries()) {
    const id = voterId(i);
    const from = points[id];
    for (const candidate of candidates) {
      const to = points[candidate];
      const phase = peer[candidate];
      const on = ['granted','counted','retried'].includes(phase);
      const focus = frame.action?.voter === id && frame.action.candidate === candidate;
      const tone = hues[candidate];
      const dx = to.x-from.x;
      const path = Math.abs(dx) < 1
        ? `M${from.x} ${from.y} C${from.x+(candidate==='A'?-1:1)*w*.16} ${from.y-h*.12} ${to.x+(candidate==='A'?-1:1)*w*.16} ${to.y+h*.13} ${to.x} ${to.y+12}`
        : `M${from.x} ${from.y+10} C${from.x+dx*.42} ${from.y+10} ${to.x-dx*.42} ${to.y+12} ${to.x} ${to.y+12}`;
      const line = `<path d="${path}" fill="none" stroke="${on?tone:'#576574'}" stroke-width="${on?1.9:1.1}" stroke-opacity="${on ? .91 : .36}" stroke-dasharray="${on && phase!=='granted'?'none':'4 6'}"/>`;
      const animate = !quiet && on && phase !== 'granted';
      const packet = animate ? `<g><circle r="7" fill="${tone}" opacity=".18"/><circle r="3" fill="#eefcff" stroke="${tone}" stroke-width="1.6"/><animateMotion dur="${(focus?1.7:2.7)/speed}s" begin="-0.92s" path="${path}" repeatCount="indefinite"/></g>` : '';
      if (on) links += `<path d="${path}" stroke="${tone}" stroke-width="8" fill="none" opacity=".075"/>` + line + packet;
      else links = line + links;
    }
  }
  for (const [id, {x,y}] of Object.entries(points)) {
    const candidate = candidates.includes(id);
    const leader = frame.leaders.includes(id);
    const peer = frame.state[id.charCodeAt(0)-67];
    const support = candidate ? [] : candidates.filter(c => ['granted','counted','retried'].includes(peer[c]));
    const dual = support.length > 1;
    const color = candidate ? id : dual || (peer.restarted && !peer.vote) ? 'both' : peer.vote || 'idle';
    const tone = hues[color];
    const s = unit * (candidate ? 1.13 : .92);
    const label = candidate ? (leader ? 'Leader' : 'Candidate') + ' · ' + frame[id] :
      dual ? 'Voted twice' : peer.vote ? 'Voted ' + peer.vote : peer.restarted ? 'Restarted' : 'Waiting';
    const fs = small ? 12 : 14;
    const bw = label.length * fs * .54 + (leader ? 28 : 18);
    const titleY = Math.round(54*s) + (small ? 4 : 9);
    const active = frame.action?.voter === id && frame.action.type === 'restart';
    glows += `<ellipse cx="${x}" cy="${y+18}" rx="${155*s}" ry="${125*s}" fill="url(#glow-${color})"/>`;
    nodes += `<g transform="translate(${x} ${y})" role="img" aria-label="Node ${id}, ${label}">
      ${active ? `<circle r="${51*s}" fill="none" stroke="#ffad65" stroke-width="1.2" stroke-dasharray="4 5"/>` : ''}
      <g transform="scale(${s})">${chassis(id,color,leader)}</g>
      <g transform="translate(0 ${titleY})">
        <rect x="${-bw/2}" y="-13" width="${bw}" height="26" rx="7" fill="#0c1219" stroke="${tone}" stroke-opacity="${candidate || dual ? .47 : .18}"/>
        ${leader ? `<path transform="translate(${-bw/2+8},-6)" d="M0 2l4 3 3-5 3 5 4-3-2 9H2Z" fill="${tone}"/>` : ''}
        <text x="${leader?8:0}" y="4.7" font-weight="550" font-size="${fs}" text-anchor="middle" fill="${tone}">${label}</text>
      </g>
    </g>`;
  }
  host.innerHTML = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="Leader election graph">
   <defs>
    <linearGradient id="sheen" x1="0" y1="0" x2=".75" y2=".8"><stop stop-color="white" stop-opacity=".27"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient>
    ${Object.entries(hues).map(([key,tone]) => `<radialGradient id="glow-${key}"><stop stop-color="${tone}" stop-opacity=".23"/><stop offset="1" stop-color="${tone}" stop-opacity="0"/></radialGradient>`).join('')}
   </defs>${glows}${links}${nodes}</svg>`;
}
