// Build the README diagram from the same trace used by the model tests.
import {readFileSync, writeFileSync} from 'node:fs';
import {parseTrace, replay} from '../src/trace.js';
import {voterId} from '../src/model.js';

const demo = parseTrace(readFileSync(new URL('../examples/restart.json',import.meta.url),'utf8'));
const colors = {A:'#58e6d7', B:'#bc9cff'};

function half(protocol, x) {
  const end = replay(demo, protocol).at(-1);
  const accent = end.unsafe ? '#ff8978' : '#b8f765';
  const title = end.unsafe ? 'Volatile vote' : 'Durable vote';
  const verdict = end.unsafe ? 'Two leaders' : 'One leader';
  const rows = ['A','B'].map((id, i) => {
    const y = 99 + 66*i;
    const color = colors[id];
    const voters = [id];
    for (const [index,peer] of end.state.entries()) {
      if (peer[id] === 'counted') voters.push(voterId(index));
    }
    // Put the restarting voter in the last column on both sides.
    voters.sort((a,b) => Number(a === 'C') - Number(b === 'C'));
    const chips = Array.from({length:end.needed}, (_,slot) => {
      const who = voters[slot];
      const ink = who === 'C' ? '#ffb465' : who ? color : '#526074';
      const cx = 116 + slot*51;
      return `<circle cx="${cx}" r="18" fill="#111820" stroke="${ink}" stroke-width="1.5" ${who?'':'stroke-dasharray="4 4"'}/>
        <text x="${cx}" y="6" text-anchor="middle" font-size="17" font-weight="bold" fill="${ink}">${who ?? '–'}</text>`;
    }).join('');
    const won = end.leaders.includes(id);
    return `<g transform="translate(0 ${y})">
      <text x="27" y="6" font-size="17" fill="${color}">Node ${id}</text>
      ${chips}
      <path d="M249 0h54" stroke="${color}" stroke-width="1.6" stroke-dasharray="5 5"/>
      ${won ? `<circle cx="249" r="3" fill="${color}"><animate attributeName="cx" values="249;303" dur="1.8s" repeatCount="indefinite"/></circle>` : ''}
      <text x="316" y="6" font-weight="bold" font-size="17" fill="${won?color:'#93a3b5'}">${end[id]}/${end.needed} · ${won?'Leader':'Waiting'}</text>
    </g>`;
  }).join('');
  return `<g transform="translate(${x} 0)">
    <text x="27" y="43" font-weight="bold" font-size="24" fill="#f0f4fa">${title}</text>
    <text x="450" y="42" text-anchor="end" font-size="17" font-weight="bold" fill="${accent}">${verdict}</text>
    <path d="M27 62H450" stroke="#293341"/>
    ${rows}
    <text x="27" y="231" fill="#c4cedb" font-size="17">${end.unsafe?'C forgets its first vote and grants another.':'C remembers voting for A and rejects B.'}</text>
  </g>`;
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 964 262" width="964" height="262" font-family="Arial, sans-serif" role="img" aria-label="Five nodes, same schedule. Saving the vote changes B from three votes to two.">
  <rect width="964" height="262" rx="16" fill="#0e131a"/>
  <path d="M482 24V238" stroke="#293341"/>
  ${half('volatile',0)}${half('fixed',482)}
</svg>\n`;
writeFileSync(new URL('../docs/election.svg', import.meta.url),svg);
