export const PAPER_COLORS = {paper: '#FFFDF8', ink: '#25352E', muted: '#45534A', accent: '#BC623D', highlight: '#F3D99B'} as const;
// Reference canvas: 1080 x 1920. Scale all content from this reference.
export const PAPER_SAFE_AREA = {top: 250, bottom: 440, horizontal: 72} as const;
// Main & section titles use Times New Roman (no handwritten/script font on headings); body stays Segoe UI.
export const PAPER_FONTS = {title: '"Times New Roman", Georgia, serif', hand: '"Times New Roman", Georgia, serif', body: '"Segoe UI", Arial, sans-serif'} as const;
export const PAPER_TYPE_SCALE = {hook: [80, 120], headline: [60, 80], label: [36, 52], table: [32, 44], caption: [40, 48]} as const;
