export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg viewBox="120 80 272 356" width={size} height={(size * 356) / 272} aria-hidden>
      <path d="M256 92 L380 136 L380 262 C380 338 326 392 256 424 C186 392 132 338 132 262 L132 136 Z" fill="none" stroke="#3a3a3a" strokeWidth="18" strokeLinejoin="round" />
      <path d="M256 92 L380 136 L380 262 C380 338 326 392 256 424" fill="none" stroke="#c8ff2e" strokeWidth="18" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M188 300 L256 238 L324 300" fill="none" stroke="#c8ff2e" strokeWidth="34" />
      <path d="M188 222 L256 160 L324 222" fill="none" stroke="#f2f2f2" strokeWidth="34" />
    </svg>
  );
}
