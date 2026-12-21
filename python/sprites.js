// Pixel bosses. Each row is the left half; the right half is its mirror image.
// # body, s shade, o eye white, x dark, r accent, w teeth, . empty
const SPRITES = {
  apple: { b: '#e2402b', s: '#a82a1a', r: '#5d8a1f', px: ['........','......xx','.....rrx','....rrrx','..###..x','.######x','.#######','##o#####','##o#####','########','########','s#######','s#######','.s######','..ss####','...ss.ss'] },
  troll: { b: '#6f8f3a', s: '#4e6a26', r: '#d98a5b', px: ['..x.....','..##.xxx','..######','.s######','.s#xxx##','##s#oo##','##s#ox##','.s####rr','.s###rrr','.s#xxxxx','..#xwxxx','..s#####','.sss####','ss#s####','s##s####','.xx.xx..'] },
  gate: { b: '#8a8f98', s: '#5c616b', r: '#e2402b', px: ['...rrrrr','..rrrrrr','..ssssss','..######','.s######','.s#ooo##','.s#oxo##','.s######','.s##xxxx','.s#xwxwx','.ss#xxxx','rrrrrrrr','sr######','sr#rr###','sr######','.xxx....'] },
  hydra: { b: '#2f8f83', s: '#1d6159', r: '#e2402b', px: ['.###....','.#ox#..#','.####.##','rr.##.#o','...##.##','##.##.##','ox#.##rr','###.##.#','..##.###','...#####','..s#####','.s######','.s##s###','ss######','s#######','.xx..xx.'] },
  ghost: { b: '#ffffff', s: '#c9cfe0', r: '#e2402b', px: ['.....###','...#####','..######','.s######','.s#xx###','.s#xx###','.s######','.s#rr##x','.s####xx','.s####xx','.s######','ss######','s#######','s##s###s','.#..#.#.','........'] },
  golem: { b: '#b98a56', s: '#84592f', r: '#ffd84a', px: ['....ssss','...s####','...s#rr#','...s#rr#','...s####','.ss#s#xx','s###s###','s#######','s##s####','s##s##ss','s##s#srr','##.s##ss','##.s####','rr.ss###','...s##..','..xxxx..'] },
  kraken: { b: '#d2553d', s: '#96341f', r: '#ffd84a', px: ['.....###','....####','...s####','...s####','...s#oo#','...s#ox#','...s####','#..ss#xx','##..s###','.#.s####','.##s#s##','#.##s##s','##..s.#s','.####.#s','..s..##.','....##..'] },
  king: { b: '#c6d444', s: '#8c9a22', r: '#e2402b', px: ['..r..r..','..rr.rr.','..rrrrrr','...#####','..s#####','.s#oo###','.s#ox###','.s######','..s##x##','..ss####','....ss#r','.sssss#r','s######r','s##ssss#','s#######','.ssssss#'] },
};
function sprite(name) {
  const s = SPRITES[name], col = { '#': s.b, s: s.s, r: s.r, o: '#fff', x: '#14180c', w: '#fff' };
  let out = '';
  s.px.forEach((half, y) => [...half, ...[...half].reverse()].forEach((c, x) => { if (col[c]) out += `<rect x="${x}" y="${y}" width="1" height="1" fill="${col[c]}"/>`; }));
  return `<svg class="sprite" shape-rendering="crispEdges" viewBox="0 0 16 16" aria-hidden="true">${out}</svg>`;
}
