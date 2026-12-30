// One line-art glyph per ability. The artwork stays upright as the ring turns.
const icons={
  fist:'M7 16V9h4v5-8h5v8-9h5v9-6h4v12l-4 5H11l-7-9 3-2 6 4h5M11 29h10',
  rock:'M4 23l4-12 10-6 9 7 1 11-9 5z M8 11l9 4 10-3M17 15l2 13M17 15l1-10',
  pull:'M6 5v13a10 10 0 0 0 20 0V5h-6v13a4 4 0 0 1-8 0V5z M6 11h6m8 0h6M16 3v9m-2-3 2 3 2-3',
  clap:'M4 10l7 6-7 6M28 10l-7 6 7 6M18 3l-7 14h5l-2 12 7-15h-5z',
  slam:'M10 4h12v9l-6 5-6-5z M4 16l5 5h14l5-5M2 25h9l-3 4m22-4h-9l3 4M16 23v5',
  well:'M16 10a6 6 0 1 0 .1 0 M4 18C-2 7 21-2 24 9M28 14c6 11-17 20-20 9M3 5l5 1-1 5M29 27l-5-1 1-5',
  shield:'M16 3 5 8v8q2 9 11 13 9-4 11-13V8z M11 17l4 4 7-10',
  dash:'M5 5l11 11L5 27l6-11z M16 5l11 11-11 11 6-11z',
  wave:'M26 3Q1 12 6 28q7-6 21-7Q3 22 26 3zM12 29l12-4',
  cross:'M4 4l6 2 16 21M28 4l-6 2L6 27M4 18l10 9M28 18l-10 9',
  spin:'M4 11c7-9 27-3 22 3S4 12 5 19s22 2 20 5l-10 5M7 4l-4 7 8 1',
  return:'M6 8c13-14 34 14 15 18M21 21v5h6M5 21l20-9-8 9-10 6z',
  rain:'M6 5v20l-3-5m10-18v25l-3-5M21 4v21l-3-5M29 7v16l-3-5',
  fan:'M15 27 3 12l9 5 4-14 4 14 9-5-12 15zM16 16v8',
  ward:'M4 15 16 3l12 12-12 14zM10 19l12-8-5 11-2-7z',
  pierce:'M2 24l19-19 8-2-3 9L7 29M5 15l9 10M18 15l9-10',
  rail:'M3 23 23 3M9 29 29 9M7 25 25 7M4 14l10-10M18 28l10-10',
  burst:'M3 19 18 4l5-1-1 5L7 23M11 23l14-14 4-1-1 5-14 14M4 28l4-4',
  rockets:'M9 20C10 8 21 4 28 4c0 9-6 17-16 19zM9 18H3l8-8h4m0 12v7l7-8v-5M9 24l-5 4M20 11a2 2 0 1 0 .1 0',
  grenade:'M12 9V5h9l6 7M20 9H12a10 10 0 1 0 8 0M7 16h18M7 22h18M13 10v17m6-17v17',
  emp:'M6 8q-7 8 0 16M26 8q7 8 0 16M10 12q-4 4 0 8M22 12q4 4 0 8M18 4l-6 13h5l-2 11 6-14h-5z',
  chain:'M18 2 6 18h10l-2 12 12-17H16z',
  scatter:'M16 28 3 11m13 17L10 6m6 22V4m0 24 6-22m-6 22 13-17',
  strike:'M16 6a10 10 0 1 0 .1 0M16 2v9m0 10v9M2 16h9m10 0h9M16 14v4'
};

export function makeSector(wheel,i){
  const t=i*Math.PI/4;
  const tile=document.createElement('div');
  tile.className='sector';
  tile.style.setProperty('--rot',i*45+'deg');
  tile.innerHTML='<svg viewBox="0 0 500 500"><path d="M161 27 A240 240 0 0 1 339 27 L300 123 A136 136 0 0 0 200 123 Z"/><path class="rim" d="M160 23 A244 244 0 0 1 340 23"/></svg>';
  const label=document.createElement('div');
  label.className='skill-label';
  label.style.left=50+37*Math.sin(t)+'%';
  label.style.top=50-37*Math.cos(t)+'%';
  label.innerHTML='<svg viewBox="0 0 32 32"><path/></svg><b></b>';
  tile.append(label);wheel.append(tile);
  return tile;
}
export function labelSector(el,[id,title]){
  el.querySelector('b').textContent=title;
  el.querySelector('.skill-label path').setAttribute('d',icons[id]);
}
