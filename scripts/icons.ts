/** Writes the icon SVGs from the shared dumbbell shape. Run: npm run icons (needs rsvg-convert). */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { DUMBBELL } from '../src/rank/emblem';

const art = (scale: number, radius: number) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs><linearGradient id="r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ea1f2d"/><stop offset="1" stop-color="#8f0610"/></linearGradient></defs>
<rect width="512" height="512" rx="${radius}" fill="url(#r)"/>
<g transform="translate(256 256) rotate(-35) scale(${scale})" fill="#fff">${DUMBBELL.map((p) => `<polygon points="${p.map((q) => q.join(',')).join(' ')}"/>`).join('')}</g>
</svg>
`;
writeFileSync('assets-src/mark.svg', art(3.7, 0));
writeFileSync('assets-src/mark-maskable.svg', art(2.9, 0));
writeFileSync('public/icons/favicon.svg', art(4.1, 112));
const png = (src: string, size: number, out: string) => execFileSync('rsvg-convert', ['-w', String(size), '-h', String(size), src, '-o', `public/icons/${out}`]);
png('assets-src/mark.svg', 180, 'apple-touch-icon.png');
png('assets-src/mark.svg', 192, 'icon-192.png');
png('assets-src/mark.svg', 512, 'icon-512.png');
png('assets-src/mark-maskable.svg', 512, 'icon-maskable-512.png');
