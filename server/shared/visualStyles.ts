export type VisualStyleDefinition = {
  name: string;
  family: "commercial" | "mood" | "genre" | "brand";
  description: string;
  scriptGuidance: string;
  storyboardPrompt: string;
  videoPrompt: string;
  lightingLabel: string;
};

const visualStyleDefinitions: Record<string, VisualStyleDefinition> = {
  Cinematic: {
    name: "Cinematic",
    family: "commercial",
    description: "Premium commercial storytelling with dramatic depth, polished contrast, and high-end hero framing.",
    scriptGuidance: "Write scenes that feel premium, emotionally deliberate, and visually polished with strong hero moments.",
    storyboardPrompt: "Professional cinematography, cinematic lighting, shallow depth of field, high-end commercial look, premium hero composition, 8k realism.",
    videoPrompt: "Professional cinematography, cinematic lighting, premium hero framing, shallow depth of field, polished movement.",
    lightingLabel: "Warm gold contrast",
  },
  Minimalist: {
    name: "Minimalist",
    family: "commercial",
    description: "Clean modern restraint with spacious compositions, bright clarity, and premium simplicity.",
    scriptGuidance: "Keep the scenes uncluttered, elegant, and easy to scan, with clear product focus and visual breathing room.",
    storyboardPrompt: "Clean minimalist aesthetic, soft natural lighting, high-key composition, bright editorial styling, modern and elegant restraint.",
    videoPrompt: "Clean minimalist aesthetic, soft natural lighting, bright controlled framing, elegant restrained motion.",
    lightingLabel: "Soft daylight high-key",
  },
  Cyberpunk: {
    name: "Cyberpunk",
    family: "genre",
    description: "Futuristic neon atmosphere with urban intensity, vivid contrast, and a tech-forward edge.",
    scriptGuidance: "Emphasize bold reveals, futuristic framing, punchy hooks, and high-energy visual contrast.",
    storyboardPrompt: "Neon lights, futuristic atmosphere, high contrast, vibrant cyan and magenta palette, urban tech vibe, dramatic energy.",
    videoPrompt: "Neon lights, futuristic atmosphere, high contrast, bold motion, digital urban energy.",
    lightingLabel: "Neon edge light",
  },
  "Warm & Cozy": {
    name: "Warm & Cozy",
    family: "mood",
    description: "Comforting, inviting lifestyle warmth with lived-in environments and natural human softness.",
    scriptGuidance: "Write scenes that feel approachable, intimate, and comfortable, with relatable lived-in moments.",
    storyboardPrompt: "Soft golden hour lighting, warm color palette, inviting atmosphere, organic homey textures, comforting natural composition.",
    videoPrompt: "Soft golden hour lighting, warm color palette, inviting atmosphere, natural creator-led movement.",
    lightingLabel: "Golden hour softness",
  },
  "Studio Pro": {
    name: "Studio Pro",
    family: "commercial",
    description: "Controlled studio precision with sharp detail, clean backgrounds, and product-first clarity.",
    scriptGuidance: "Favor clear demos, product readability, exact compositions, and a confident expert-presented feel.",
    storyboardPrompt: "Hard studio lighting, clean background, crisp focus, sharp detail, product-first commercial photography.",
    videoPrompt: "Hard studio lighting, sharp product focus, clean controlled framing, exact reveal motion.",
    lightingLabel: "Hard key light",
  },
  Noir: {
    name: "Noir",
    family: "genre",
    description: "Moody monochrome drama with stark contrast, mystery, and deliberate shadow play.",
    scriptGuidance: "Lean into suspense, drama, and contrast-heavy visual storytelling while keeping product readability intact.",
    storyboardPrompt: "Black and white, high contrast, dramatic shadows, film noir mood, mysterious atmosphere, strong silhouette design.",
    videoPrompt: "Black and white, high contrast, dramatic shadows, moody cinematic motion.",
    lightingLabel: "Hard shadow monochrome",
  },
  Anime: {
    name: "Anime",
    family: "genre",
    description: "Stylized graphic storytelling with vibrant cel shading, expressive composition, and animated energy.",
    scriptGuidance: "Use bold, playful, highly visual scenes with expressive action and stylized transitions.",
    storyboardPrompt: "Modern anime style, vibrant cell shading, expressive composition, clean linework, dynamic stylized framing.",
    videoPrompt: "Anime style, vibrant cell shading, expressive movement, dynamic stylized pacing.",
    lightingLabel: "Graphic cel shading",
  },
  Vintage: {
    name: "Vintage",
    family: "mood",
    description: "Nostalgic analog warmth with film grain, camcorder texture, and memory-like imperfection.",
    scriptGuidance: "Write scenes that feel personal, nostalgic, and relatable, with throwback everyday authenticity.",
    storyboardPrompt: "90s camcorder aesthetic, film grain, nostalgic color correction, subtle VHS imperfection, home-video realism.",
    videoPrompt: "90s camcorder aesthetic, film grain, nostalgic movement, analog imperfection.",
    lightingLabel: "Faded analog glow",
  },
  "Premium Tech": {
    name: "Premium Tech",
    family: "brand",
    description: "Sleek innovation-led styling with ultra-clean surfaces, premium materials, and precise product focus.",
    scriptGuidance: "Translate features into premium utility with crisp, modern, innovation-forward visual direction.",
    storyboardPrompt: "Apple-inspired minimalist product photography, ultra-clean surfaces, soft specular highlights, premium materials, innovation-forward composition.",
    videoPrompt: "Ultra-clean premium tech aesthetic, precise highlights, sleek motion, innovation-led framing.",
    lightingLabel: "Clean white specular",
  },
  Synthwave: {
    name: "Synthwave",
    family: "genre",
    description: "Retro-future digital energy with glowing gradients, nostalgic neon, and trend-forward spectacle.",
    scriptGuidance: "Use bold visual rhythm, heightened energy, and nostalgic digital flair in the scene direction.",
    storyboardPrompt: "Retro-future 80s aesthetic, glowing grids, sunset gradients, vaporwave colors, high-energy digital mood.",
    videoPrompt: "Retro-future 80s aesthetic, neon gradients, energetic digital motion, vaporwave vibe.",
    lightingLabel: "Retro neon sunset",
  },
  "Eco Natural": {
    name: "Eco Natural",
    family: "brand",
    description: "Grounded organic calm with natural textures, daylight softness, and sustainability-coded warmth.",
    scriptGuidance: "Write scenes that feel tactile, trustworthy, nature-led, and grounded in everyday use.",
    storyboardPrompt: "Earth tones, natural textures, wood and linen materials, diffuse daylight, soft greenery, organic sustainable styling.",
    videoPrompt: "Natural textures, diffuse daylight, organic movement, grounded tactile realism.",
    lightingLabel: "Diffuse daylight",
  },
};

export function getVisualStyleDefinition(style?: string | null) {
  return visualStyleDefinitions[style || "Cinematic"] || visualStyleDefinitions.Cinematic;
}
