/**
 * Generates crisp, warm, festive editorial SVG avatar data URIs so every
 * seeded guest renders reliably offline with 2-3 carousel photos.
 */
export function createFestiveAvatarDataUrl(options: {
  initials: string;
  bgStart: string;
  bgEnd: string;
  accent: string;
  motif: "lotus" | "paisley" | "mandala" | "arch";
  tagline?: string;
}): string {
  const safeInitials = options.initials.slice(0, 2).toUpperCase();
  const label = (options.tagline ?? "VERIFIED GUEST").toUpperCase().slice(0, 22);
  const motifPath =
    options.motif === "lotus"
      ? `<path d="M160 66 C176 92 176 116 160 132 C144 116 144 92 160 66 Z M160 132 C135 124 122 104 128 84 C144 96 154 112 160 132 Z M160 132 C185 124 198 104 192 84 C176 96 166 112 160 132 Z" fill="${options.accent}" opacity="0.3"/>`
      : options.motif === "arch"
      ? `<path d="M84 360 V170 C84 102 120 70 160 56 C200 70 236 102 236 170 V360" fill="none" stroke="${options.accent}" stroke-width="2.5" opacity="0.38"/>`
      : options.motif === "mandala"
      ? `<circle cx="160" cy="180" r="108" fill="none" stroke="${options.accent}" stroke-width="1.5" stroke-dasharray="6 6" opacity="0.45"/><circle cx="160" cy="180" r="84" fill="none" stroke="${options.accent}" stroke-width="1" opacity="0.32"/>`
      : `<path d="M90 120 Q160 60 230 120 T230 260 Q160 320 90 260 Z" fill="none" stroke="${options.accent}" stroke-width="2" opacity="0.3"/>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 400" width="320" height="400">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${options.bgStart}"/>
      <stop offset="100%" stop-color="${options.bgEnd}"/>
    </linearGradient>
  </defs>
  <rect width="320" height="400" fill="url(#g)"/>
  ${motifPath}
  <circle cx="160" cy="176" r="56" fill="rgba(250,248,245,0.14)" stroke="${options.accent}" stroke-width="2"/>
  <text x="160" y="192" text-anchor="middle" font-family="Georgia, serif" font-size="42" font-weight="700" fill="#FAF8F5" letter-spacing="2">${safeInitials}</text>
  <text x="160" y="346" text-anchor="middle" font-family="Georgia, serif" font-size="11" fill="${options.accent}" letter-spacing="3" opacity="0.9">${label}</text>
</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
