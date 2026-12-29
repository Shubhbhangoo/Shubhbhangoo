const shapes = {
  git: '<path fill="currentColor" stroke="none" d="M12 .8A11.5 11.5 0 0 0 8.4 23.2c.57.11.79-.24.79-.54v-2.1c-3.2.69-3.88-1.36-3.88-1.36-.52-1.34-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.02 1.77 2.7 1.25 3.36.96.1-.75.4-1.26.73-1.55-2.56-.29-5.25-1.28-5.25-5.7 0-1.26.45-2.29 1.2-3.1-.12-.3-.52-1.47.12-3.06 0 0 .98-.31 3.18 1.19a11.2 11.2 0 0 1 5.8 0c2.2-1.5 3.16-1.19 3.16-1.19.65 1.59.25 2.76.13 3.06a4.45 4.45 0 0 1 1.18 3.1c0 4.43-2.69 5.4-5.25 5.69.41.36.78 1.05.78 2.12v3.14c0 .3.21.65.79.54A11.5 11.5 0 0 0 12 .8Z"/>',
  link: 'M9 15l6-6m-5 9-1 1a5 5 0 0 1-7-7l4-4a5 5 0 0 1 7 0m1-2 1-1a5 5 0 1 1 7 7l-4 4a5 5 0 0 1-7 0',
  book: 'M12 6c-3-2-7-2-10-1v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14',
  bolt: 'M14 2 4 14h7l-1 8 10-13h-7z',
  scan: 'M3 9V5q0-2 2-2h4m6 0h4q2 0 2 2v4m0 6v4q0 2-2 2h-4m-6 0H5q-2 0-2-2v-4M2 12h20',
  nodes: '<rect x="9" y="2" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="16" y="16" width="6" height="6" rx="1"/><path d="M12 8v4H5v4m7-4h7v4"/>',
  shield: 'M12 2 3.5 5v6q0 7 8.5 11 8.5-4 8.5-11V5ZM8 12l3 3 5-6',
  list: 'M8 5h13M8 12h13M8 19h13M3 5h.4M3 12h.4M3 19h.4',
  upload: 'M3 15v4q0 2 2 2h14q2 0 2-2v-4M12 16V3m-5 5 5-5 5 5',
  download: 'M3 15v4q0 2 2 2h14q2 0 2-2v-4M12 3v13m-5-5 5 5 5-5',
  play: '<path fill="currentColor" d="M6 3v18l14-9z"/>',
  pause: '<path fill="currentColor" d="M6 4h4v16H6zM14 4h4v16h-4z"/>',
  replay: 'M3 4v6h6M3.7 9a9 9 0 1 1 0 7',
  prev: '<path d="M5 4v16"/><path fill="currentColor" d="M19 5v14L9 12z"/>',
  next: '<path d="M19 4v16"/><path fill="currentColor" d="M5 5v14l10-7z"/>',
  fork: '<circle cx="6" cy="5" r="2.5"/><circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M6 8v8m0-1q0-3 6-3t6-4"/>',
  alert: 'M12 3 1 21h22ZM12 9v5m0 3v.1',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/>',
  search: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
  close: 'M5 5l14 14M19 5 5 19',
  request: '<path d="M3 5h18v14H3zM3 6l9 7 9-7"/>',
  reply: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
  duplicate: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M4 16H3V3h13v1"/>',
  restart: 'M12 2v9M6 5a9 9 0 1 0 12 0',
  crown: 'M3 6l4 4 5-7 5 7 4-4-2 11H5ZM6 21h12'
};

function icon(name) {
  const path = shapes[name];
  return '<svg aria-hidden="true" class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
    (path.startsWith('<') ? path : '<path d="' + path + '"/>') + '</svg>';
}
