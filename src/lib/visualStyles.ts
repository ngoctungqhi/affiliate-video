export type VisualStyleName =
  | 'Cinematic'
  | 'Minimalist'
  | 'Cyberpunk'
  | 'Warm & Cozy'
  | 'Studio Pro'
  | 'Noir'
  | 'Anime'
  | 'Vintage'
  | 'Premium Tech'
  | 'Synthwave'
  | 'Eco Natural';

export type VisualStyleFamily = 'Commercial' | 'Mood-Led' | 'Genre' | 'Brand-Led';

export type VisualStyleDefinition = {
  name: VisualStyleName;
  family: VisualStyleFamily;
  tagline: string;
  description: string;
  bestFor: string;
  previewClass: string;
  lightingLabel: string;
  paletteLabel: string;
  motionLabel: string;
};

export const visualStyleDefinitions: VisualStyleDefinition[] = [
  {
    name: 'Cinematic',
    family: 'Commercial',
    tagline: 'Premium hero frames with polished depth and contrast',
    description: 'Best for premium lifestyle ads, product reveals, and polished creator-led affiliate content.',
    bestFor: 'Hero product shots, premium UGC, luxury-feel storytelling',
    previewClass: 'from-slate-950 via-amber-700/40 to-slate-900',
    lightingLabel: 'Warm gold contrast',
    paletteLabel: 'Deep charcoal / amber',
    motionLabel: 'Slow push-ins and polished reveal cuts',
  },
  {
    name: 'Minimalist',
    family: 'Commercial',
    tagline: 'Clean, airy compositions that spotlight clarity',
    description: 'Best when the product needs breathing room, premium restraint, and a modern editorial feel.',
    bestFor: 'Clean beauty, DTC wellness, premium packaging',
    previewClass: 'from-zinc-50 via-stone-200 to-zinc-300',
    lightingLabel: 'Soft daylight high-key',
    paletteLabel: 'Ivory / stone / silver',
    motionLabel: 'Steady framing with tidy cuts',
  },
  {
    name: 'Cyberpunk',
    family: 'Genre',
    tagline: 'High-energy neon futurism and urban tech drama',
    description: 'Best for bold tech launches, gaming products, and high-contrast trend content.',
    bestFor: 'Gadgets, youth-tech, bold drops',
    previewClass: 'from-fuchsia-700 via-sky-500 to-slate-950',
    lightingLabel: 'Neon edge light',
    paletteLabel: 'Magenta / cyan / black',
    motionLabel: 'Fast cuts and punchy transitions',
  },
  {
    name: 'Warm & Cozy',
    family: 'Mood-Led',
    tagline: 'Inviting, soft, lived-in warmth with human comfort',
    description: 'Best for home, kitchen, lifestyle, and creator routines that should feel intimate and trustworthy.',
    bestFor: 'Home goods, routines, comforting problem-solution videos',
    previewClass: 'from-amber-200 via-orange-300 to-rose-300',
    lightingLabel: 'Golden hour softness',
    paletteLabel: 'Honey / terracotta / blush',
    motionLabel: 'Gentle handheld and natural pacing',
  },
  {
    name: 'Studio Pro',
    family: 'Commercial',
    tagline: 'Sharp studio precision with product-first clarity',
    description: 'Best when the product itself needs to read perfectly and the background should stay controlled.',
    bestFor: 'Packshots, product demos, clean expert explainers',
    previewClass: 'from-zinc-900 via-slate-700 to-zinc-950',
    lightingLabel: 'Hard key light',
    paletteLabel: 'Graphite / steel / white',
    motionLabel: 'Controlled turns and exact framing',
  },
  {
    name: 'Noir',
    family: 'Genre',
    tagline: 'Moody monochrome drama with stark shadow play',
    description: 'Best for dramatic storytelling, mystery-led hooks, and stylized contrast-heavy content.',
    bestFor: 'Dramatic reveals, moody fashion, mysterious hooks',
    previewClass: 'from-black via-zinc-700 to-black',
    lightingLabel: 'Hard shadows monochrome',
    paletteLabel: 'Black / silver / smoke',
    motionLabel: 'Measured suspense and deliberate reveals',
  },
  {
    name: 'Anime',
    family: 'Genre',
    tagline: 'Stylized graphic energy with expressive illustration',
    description: 'Best for highly stylized creative concepts where realism is not the goal.',
    bestFor: 'Youth-oriented promos, playful concept campaigns',
    previewClass: 'from-pink-400 via-orange-300 to-sky-300',
    lightingLabel: 'Graphic cel shading',
    paletteLabel: 'Candy brights / crisp outlines',
    motionLabel: 'Dynamic poses and exaggerated rhythm',
  },
  {
    name: 'Vintage',
    family: 'Mood-Led',
    tagline: 'Nostalgic camcorder texture and analog imperfection',
    description: 'Best for relatable throwback UGC, nostalgic lifestyle hooks, and memory-led storytelling.',
    bestFor: 'Retro fashion, sentimental routines, nostalgic creator edits',
    previewClass: 'from-amber-700 via-stone-500 to-lime-900',
    lightingLabel: 'Faded analog glow',
    paletteLabel: 'Sepia / olive / faded coral',
    motionLabel: 'Home-video movement and tape-like cuts',
  },
  {
    name: 'Premium Tech',
    family: 'Brand-Led',
    tagline: 'Ultra-clean product futurism with polished restraint',
    description: 'Best for premium devices, smart home, and sleek innovation-led positioning.',
    bestFor: 'Premium gadgets, smart devices, innovation launches',
    previewClass: 'from-white via-slate-200 to-cyan-100',
    lightingLabel: 'Clean white specular',
    paletteLabel: 'White / silver / ice blue',
    motionLabel: 'Smooth macro slides and precision reveals',
  },
  {
    name: 'Synthwave',
    family: 'Genre',
    tagline: 'Retro-future energy with glowing sunset gradients',
    description: 'Best for high-energy trend content that benefits from nostalgic digital flair.',
    bestFor: 'Youth campaigns, music-led edits, bold drops',
    previewClass: 'from-indigo-900 via-fuchsia-500 to-orange-300',
    lightingLabel: 'Retro neon sunset',
    paletteLabel: 'Purple / hot pink / sunset orange',
    motionLabel: 'Fast rhythm and nostalgic digital sweeps',
  },
  {
    name: 'Eco Natural',
    family: 'Brand-Led',
    tagline: 'Organic textures, daylight softness, and grounded calm',
    description: 'Best for sustainability, wellness, and nature-led positioning where trust matters.',
    bestFor: 'Wellness, sustainable goods, home and nature-led products',
    previewClass: 'from-emerald-900 via-lime-600/70 to-stone-200',
    lightingLabel: 'Diffuse daylight',
    paletteLabel: 'Moss / wood / linen',
    motionLabel: 'Natural movement and tactile close-ups',
  },
];

const visualStyleMap = new Map(visualStyleDefinitions.map((style) => [style.name, style]));

export function getVisualStyleDefinition(styleName?: string | null) {
  return visualStyleMap.get((styleName || 'Cinematic') as VisualStyleName) || visualStyleMap.get('Cinematic')!;
}
