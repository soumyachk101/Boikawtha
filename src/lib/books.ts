/**
 * [INPUT]: static in-memory seed data with zero runtime dependencies
 * [OUTPUT]: exports Chapter type, chapters list, personas list, and PersonaId union
 * [POS]: content catalog in src/lib consumed by src/app/page.tsx for chapter prompts, STT keyterms, and persona instructions
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */
export type Chapter = { id: string; book: string; author: string; chapter: string; minutes: number; reference: string; keyIdeas: string[] };
export const chapters: Chapter[] = [
  { id:"atomic-habits", book:"Atomic Habits", author:"James Clear", chapter:"The surprising power of tiny gains", minutes:3,
    reference:"Small improvements compound over time. Getting one percent better each day leads to large long-term gains, while small declines compound too. Habits are the compound interest of self-improvement. Outcomes lag behind actions, so early progress feels invisible (the plateau of latent potential) until accumulated work breaks through. Focus on systems and identity rather than goals alone: you do not rise to the level of your goals, you fall to the level of your systems.",
    keyIdeas:["1% better daily compounds","Plateau of latent potential","Systems over goals","Identity-based habits"] },
  { id:"deep-work", book:"Deep Work", author:"Cal Newport", chapter:"Deep work is valuable", minutes:3,
    reference:"Deep work is professional activity performed in a state of distraction-free concentration that pushes cognitive capabilities to their limit. It creates new value, improves skill, and is hard to replicate. Shallow work is non-cognitively demanding, logistical-style work often performed while distracted, and tends not to create much new value. As the economy rewards people who can master hard things and produce at an elite level, the ability to perform deep work becomes increasingly valuable and increasingly rare.",
    keyIdeas:["Distraction-free concentration","Deep vs shallow work","Master hard things","Produce at an elite level"] },
  { id:"sapiens", book:"Sapiens", author:"Yuval Noah Harari", chapter:"The tree of knowledge", minutes:3,
    reference:"Homo sapiens conquered the world thanks above all to its unique language. Unlike other animals, humans can talk about things that do not exist at all: myths, nations, money, companies. These shared fictions let large numbers of strangers cooperate flexibly. A corporation, a currency, or a nation exists because people collectively believe in it. This ability to create and believe imagined orders is what separates sapiens from other species.",
    keyIdeas:["Unique language","Shared myths and fictions","Cooperation among strangers","Imagined orders: money, nations"] },
  { id:"thinking-fast", book:"Thinking, Fast and Slow", author:"Daniel Kahneman", chapter:"The characters of the story", minutes:3,
    reference:"The mind works through two systems. System 1 operates automatically and quickly, with little effort and no sense of voluntary control: it recognizes faces, completes phrases, and jumps to conclusions. System 2 allocates attention to effortful mental activities, including complex computations, and is associated with agency, choice, and concentration. System 1 proposes impressions and intuitions that System 2 often endorses with little scrutiny, which produces both fast skill and predictable biases.",
    keyIdeas:["System 1: fast and automatic","System 2: slow and effortful","Intuitions endorsed uncritically","Predictable biases"] },
];
export const personas = [
  { id:"kid", name:"Curious 12-Year-Old", desc:"Asks why, wants everyday words", prompt:"You are a curious 12-year-old. Interrupt only with a simple, genuine question a child would ask. Everyday words only." },
  { id:"peer", name:"Skeptical Peer", desc:"Pushes back on weak claims", prompt:"You are a skeptical peer who read the same chapter. Interrupt with sharp pushback when a claim is vague or wrong." },
  { id:"host", name:"Book Club Host", desc:"Warm, keeps the talk moving", prompt:"You are a warm book club host. Interrupt gently to ask for an example or to connect the idea to real life." },
] as const;
export type PersonaId = typeof personas[number]["id"];
