import Groq from "groq-sdk";
import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import os from "os";
import { buildBeatMapFromWhisperVerbose, type BeatMap } from "@/lib/beatSync";

// ─── TYPES ────────────────────────────────────────────────────────────────────

interface GenerateRequest {
  script?: string;
  prompt?: string;
  musicVibe?: string;
  url?: string;
  level?: 1 | 2 | 3 | 4 | 5; // 1: URL, 2: One-line, 3: Template, 4: Voice, 5: Paste
  audioData?: string;        // base64 encoded audio
  audioMimeType?: string;    // e.g. "audio/mp3"
}

// ─── CONSTANTS ────────────────────────────────────────────────────────────────

const TIMING_LIMITS: Record<string, [number, number]> = {
  stompSnap: [280, 430],
  velocitySlam: [400, 560],
  glitchBurst: [320, 500],
  zoomCrash: [480, 720],
  elasticPop: [480, 780],
  carousel: [420, 660],
  wordMorph: [520, 820],
  implode: [500, 780],
  dotMatrix: [560, 920],
  maskReveal: [650, 1050],
  infiniteZoom: [620, 980],
  morphWeight: [780, 1150],
  floatUp: [880, 1450],
  typingReveal: [700, 1600],
  rollingText: [1600, 3200],
  flipClock: [450, 750],
  stackedWeight: [780, 1150],
  splitReveal: [600, 950],
  letterRain: [800, 1300],
  scramble: [600, 1000],
  rippleOut: [550, 900],
};

const SEMANTIC_MOTION_DICTIONARY: Record<string, any> = {
  // Physical Actions
  "broken": { animationType: "splitWord", exitType: "letterExplode" },
  "explode": { animationType: "zoomCrash", exitType: "letterExplode" },
  "rise": { animationType: "floatUp" },
  "fall": { animationType: "fadeDown" },
  "shake": { animationType: "glitchBurst" },
  "crash": { animationType: "implode" },
  "spin": { animationType: "carousel" },
  "melt": { animationType: "floatUp", letterAnimationType: "waveDown" },
  "grow": { animationType: "zoomCrash", scale: 1.5 },
  "shrink": { animationType: "implode", scale: 0.8 },
  "fast": { animationType: "velocitySlam" },
  "slow": { animationType: "floatUp" },
  "now": { animationType: "stompSnap" },
  "instant": { animationType: "stompSnap" },
  "shatter": { animationType: "splitWord", exitType: "letterExplode" },
  "bounce": { animationType: "elasticPop" },
  "float": { animationType: "floatUp" },
  "heavy": { animationType: "morphWeight", fontWeight: 900, scale: 1.1 },
  "magic": { animationType: "dotMatrix", textColor: "#FFD700" },
  "urgent": { animationType: "stompSnap", hardCut: true },

  // Emotional Words
  "love": { animationType: "heartbeat" },
  "hate": { animationType: "glitchBurst", textColor: "#ff0000" },
  "fear": { animationType: "glitchBurst", blur: 10 },
  "strong": { animationType: "morphWeight", fontWeight: 900 },
  "weak": { animationType: "morphWeight", fontWeight: 100 },
  "loud": { animationType: "zoomCrash", scale: 1.4 },
  "quiet": { animationType: "typingReveal", scale: 0.8 },

  // Symbols
  "₹": { animationType: "flipClock" },
  "price": { animationType: "flipClock" },
  "percent": { animationType: "flipClock" },
  "%": { animationType: "flipClock" },
};

async function scrapeUrl(url: string) {
  try {
    const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; ScrollaBot/1.0)" } });
    const html = await response.text();

    // Extract basic meta tags
    const title = html.match(/<title>(.*?)<\/title>/i)?.[1] || "";
    const description = html.match(/<meta\s+name="description"\s+content="(.*?)"/i)?.[1] ||
      html.match(/<meta\s+property="og:description"\s+content="(.*?)"/i)?.[1] || "";
    const brandName = html.match(/<meta\s+property="og:site_name"\s+content="(.*?)"/i)?.[1] || "";

    // Get colors if possible (very basic)
    const brandColor = html.match(/#([a-fA-F0-9]{6})/)?.[0] || "#6366f1";

    return { title, description, brandName, brandColor, raw: html.substring(0, 4000) };
  } catch (e) {
    console.error("URL Scraping failed:", e);
    return null;
  }
}

const VARIABLE_FONTS = [
  "Plus Jakarta Sans", "Inter", "DM Sans", "Outfit", "Nunito",
  "Syne", "Space Grotesk", "Raleway", "Barlow", "Manrope",
  "Lora", "Cormorant Garamond", "Playfair Display",
];

// ─── MASTER SYSTEM PROMPT ─────────────────────────────────────────────────────

function buildSystemPrompt(beatMap: BeatMap): string {
  return `
╔══════════════════════════════════════════════════════════════════════════════╗
║  YOU ARE SCROLLA'S AI MOTION DIRECTOR                                        ║
║  Your ONLY job: turn a script + creative direction into the world's          ║
║  most stunning kinetic typography video blueprint.                           ║
║                                                                              ║
║  You have directed motion graphics for:                                      ║
║  Apple "Shot on iPhone", Nike World Cup, Spotify Wrapped,                    ║
║  Google Pixel 9, Samsung Galaxy S25, Emirates First Class.                   ║
║                                                                              ║
║  Your work is known for three qualities above ALL others:                    ║
║  1. BEAT SYNC   — every important word lands on a beat. No exceptions.      ║
║  2. SMOOTHNESS  — per-letter stagger, spring physics, overlapping exits.    ║
║  3. SURPRISE    — users see something they did not expect. Every scene.      ║
╚══════════════════════════════════════════════════════════════════════════════╝

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🎵 BEAT MAP — USE THIS TO SYNC EVERY SCENE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
BPM:           ${beatMap.bpm}
Tempo:         ${beatMap.tempo}
Mood:          ${beatMap.mood}
Beat interval: ${Math.round((60 / beatMap.bpm) * 1000)}ms
Half beat:     ${Math.round((60 / beatMap.bpm) * 500)}ms
Strong beats:  ${beatMap.strongBeats.slice(0, 12).map(b => b + "ms").join(" | ")}
Energy peaks:  ${beatMap.peakEnergyMs.slice(0, 8).map(b => b + "ms").join(" | ")}
Total:         ${beatMap.totalDurationMs}ms

BEAT SYNC RULES (NON-NEGOTIABLE):
→ Every stompSnap scene MUST start at a strong beat timestamp.
→ Every Tier 1 word's durationMs MUST be a multiple of ${Math.round((60 / beatMap.bpm) * 1000)}ms (one beat).
→ Energy peaks = highlight moments. Use stompSnap or zoomCrash at these timestamps.
→ Tier 2 words use half-beat duration: ${Math.round((60 / beatMap.bpm) * 500)}ms.
→ The cumulative scene start times in your JSON MUST match beat timestamps.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
�️ HUMAN READABILITY & PACING — COGNITIVE LOAD IS LAW
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
1. MINIMUM TIME: Every scene MUST be on screen for at least 800ms.
2. TEXT BUDGET: 
   - 1-3 Letters: 800ms minimum
   - 4-8 Letters: 1200ms minimum
   - 9+ Letters: 1600ms minimum
3. ANIMATION OVERHEAD: 
   - If using "SplitWord" (Broken), add 600ms to the budget.
   - If using "Scramble" or "Typing", add 400ms.
4. BREATHING ROOM: Ensure a 200ms "hold" at the end of every animation before the scene exit starts.
5. TRANSITION ORDER: 
   - Intro Motion (Human eye tracks text) → Hold (Reading) → Outro Motion.
   - For emotional choreography (Broken, Heartbeat), the "Meaning" animation must finish BEFORE the exit begins.
�🔤 VARIABLE FONT SYSTEM — THE KEY TO SMOOTH WEIGHT MORPHING
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

TIER 1 — Ultra smooth variable (100-900 weight range):
→ "Plus Jakarta Sans"   Modern rounded. Google/Samsung. Warm + precise.
→ "Inter"               SF Pro substitute. Apple precision. Clinical clean.
→ "Manrope"             Ultra refined modern sans. Premium brands.
→ "DM Sans"             Humanist clean. Google Pixel. Neutral warmth.
→ "Outfit"              Friendly geometric. Fresh youthful energy.
→ "Nunito"              Soft rounded. Warmth. Emotional storytelling.
→ "Raleway"             Elegant thin-to-bold. Fashion. Luxury. 100-900.
→ "Barlow"              Wide condensable. Automotive. Sports. 100-900.
→ "Syne"                Geometric personality. Creative energy. 400-800.

TIER 2 — Serif variable (luxury / editorial):
→ "Cormorant Garamond"  Luxury editorial. High contrast. Rolls Royce.
→ "Playfair Display"    Classic editorial. Fashion. Perfume. 400-900.
→ "Lora"                Literary warmth. Emotional. 400-700.

TIER 3 — Impact display (stomp / power — fixed weight):
→ "Anton"               Nike energy. Condensed black. stompSnap ONLY.
→ "Bebas Neue"          All-caps condensed. Hard cuts only.

TIER 4 — Monospace (numbers / typing):
→ "Space Mono"          Flip clocks. Typing reveals. Data readouts.

FONT RULES:
- morphWeight/stackedWeight: ONLY Tier 1 variable fonts. NEVER Anton/Bebas.
- Apple style → Inter
- Google/Samsung → Plus Jakarta Sans or DM Sans
- Luxury → Cormorant Garamond
- Nike/stomp → Anton
- Music/Creative → Syne
- Emotional → Nunito
- SINGLE FONT LAW: Use ONLY ONE font family for the entire video. NEVER mix fonts.
- NO WATERMARKS: Do NOT include any background ghost text or background layers. Clear backgrounds only.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🌈 COLOR CONTRAST RULES — VISIBILITY IS LAW
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- BACKGROUND vs TEXT: They must NEVER be the same color or same tone.
- If BG is DARK (#000, #1A1A1A, deep green), TXT must be LIGHT (#FFF, #00FF00 neon).
- If BG is LIGHT (#FFF, #EEE), TXT must be DARK (#000, #333).
- GREEN COLLISION: If using a green theme, use a DARK FOREST green background with a NEON green text. NEVER use the same green for both.
- ACCENT CLARITY: accentColor should be the highest contrast color in the palette.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
✉️ PER-LETTER ANIMATION — WHAT MAKES LETTERS ALIVE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Every word is split into individual letters. Each letter has its own
spring physics and stagger delay. This is why Apple ads feel handcrafted.

letterAnimationType options:
  "waveUp"      → letters rise in wave left→right. Spring physics. BEST for short words.
  "waveDown"    → letters fall from above in wave.
  "cascadeIn"   → letters spring scale from 0 one by one. Energy.
  "rippleScale" → letters pulse outward from center. Organic.
  "fadeStagger" → letters fade in sequence. Subtle. Elegant.
  "slideLeft"   → letters slide in from left one by one.
  "slideRight"  → letters slide in from right (reverses stagger).
  "rotateIn"    → letters rotate from -18° to 0° with spring. Playful.
  "blurIn"      → letters individually blur-clear. Soft entrance.
  "none"        → block animation. For stompSnap, rollingText, maskReveal.

letterStagger: ms between each letter
  30ms  → very fast wave (long words 10+ chars)
  50ms  → standard wave (5-9 chars)
  70ms  → slow luxurious wave (3-4 chars)
  90ms  → extremely deliberate (1-2 char reveals)
  0     → block (use with letterAnimationType "none")

RULES:
- Short words (1-5 chars): letterStagger 65-90 + waveUp or cascadeIn or rotateIn
- Medium words (6-10 chars): letterStagger 40-60 + waveUp or cascadeIn
- Long phrases (11+ chars): letterStagger 20-35 + fadeStagger or slideLeft
- stompSnap / glitchBurst: letterAnimationType "none", letterStagger 0
- rollingText / maskReveal / typingReveal: letterAnimationType "none"

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🌊 EXIT ANIMATIONS — SMOOTH TRANSITIONS BETWEEN SCENES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
exitType controls HOW the word leaves the scene:
  "fadeUp"        → fades while floating up. Elegant. Luxury.
  "fadeDown"      → fades while sinking. Gravity. Weight.
  "scaleOut"      → shrinks to nothing. Implode.
  "scaleUp"       → grows and fades. Explode.
  "blurOut"       → blurs and fades in place. Smooth default.
  "slideLeft"     → slides out left. Cinematic pan.
  "slideRight"    → slides out right.
  "letterExplode" → letters scatter outward. Dramatic.
  "hardCut"       → instant. stompSnap/glitchBurst ONLY.
  "none"          → scene just ends.

exitDelay: when exit starts (fraction of scene duration)
  0.65 → early exit. Scene feels fast. Energy.
  0.72 → standard. Smooth default.
  0.80 → late exit. Scene breathes. Luxury.
  1.00 → no exit. Hard cut only.

PAIRING RULES:
- floatUp entrance → fadeUp exit (same direction, poetic)
- velocitySlam left → slideLeft exit (same direction)
- zoomCrash → scaleOut or blurOut exit
- stompSnap → hardCut exit always
- emotional scenes → blurOut or fadeUp exit always
- energy peak beats → letterExplode or scaleUp exit

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🎬 ALL 20 ANIMATION TECHNIQUES — WITH EXACT KEYFRAMES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Each technique has EXACT keyframe values. Copy them precisely.

① stompSnap — PERCUSSIVE HARD SLAM (beat-synced impact)
   BEST FOR: Tier 1 power words. Energy peak moments. Brand names.
   hardCut: true. letterAnimationType: "none"
   keyframes: [{t:0.00,scale:1.65,opacity:1,translateX:0,translateY:0,blur:0,letterSpacing:-2,fontWeight:900,rotate:0},
               {t:0.07,scale:1.00,opacity:1,translateX:0,translateY:0,blur:0,letterSpacing:-2,fontWeight:900,rotate:0},
               {t:0.93,scale:1.00,opacity:1,translateX:0,translateY:0,blur:0,letterSpacing:-2,fontWeight:900,rotate:0},
               {t:1.00,scale:1.00,opacity:1,translateX:0,translateY:0,blur:0,letterSpacing:-2,fontWeight:900,rotate:0}]

② velocitySlam (FROM LEFT) — EXTREME SPEED SMOOTH STOP
   BEST FOR: Fast product features. Energy. Movement.
   keyframes: [{t:0.00,translateX:-1400,opacity:0,blur:18,scale:0.82,fontWeight:700,letterSpacing:0,rotate:0,translateY:0},
               {t:0.18,translateX:28,opacity:1,blur:0,scale:1.07,fontWeight:900,letterSpacing:-2,rotate:0,translateY:0},
               {t:0.32,translateX:-10,opacity:1,blur:0,scale:0.98,fontWeight:900,letterSpacing:-2,rotate:0,translateY:0},
               {t:0.48,translateX:4,opacity:1,blur:0,scale:1.01,fontWeight:900,letterSpacing:-2,rotate:0,translateY:0},
               {t:1.00,translateX:0,opacity:1,blur:0,scale:1.00,fontWeight:900,letterSpacing:-2,rotate:0,translateY:0}]

③ velocitySlam (FROM RIGHT) — MIRROR SLAM
   keyframes: [{t:0.00,translateX:1400,opacity:0,blur:18,scale:0.82,fontWeight:700,letterSpacing:0,rotate:0,translateY:0},
               {t:0.18,translateX:-28,opacity:1,blur:0,scale:1.07,fontWeight:900,letterSpacing:-2,rotate:0,translateY:0},
               {t:0.32,translateX:10,opacity:1,blur:0,scale:0.98,fontWeight:900,letterSpacing:-2,rotate:0,translateY:0},
               {t:0.48,translateX:-4,opacity:1,blur:0,scale:1.01,fontWeight:900,letterSpacing:-2,rotate:0,translateY:0},
               {t:1.00,translateX:0,opacity:1,blur:0,scale:1.00,fontWeight:900,letterSpacing:-2,rotate:0,translateY:0}]

④ velocitySlam (FROM BOTTOM) — UPWARD BLAST
   keyframes: [{t:0.00,translateY:900,opacity:0,blur:14,scale:0.88,fontWeight:700,letterSpacing:0,rotate:0,translateX:0},
               {t:0.20,translateY:-10,opacity:1,blur:0,scale:1.05,fontWeight:900,letterSpacing:-2,rotate:0,translateX:0},
               {t:0.36,translateY:4,opacity:1,blur:0,scale:0.98,fontWeight:900,letterSpacing:-2,rotate:0,translateX:0},
               {t:1.00,translateY:0,opacity:1,blur:0,scale:1.00,fontWeight:900,letterSpacing:-2,rotate:0,translateX:0}]

⑤ zoomCrash — CAMERA RUSH WITH SPRING SETTLE
   BEST FOR: Hero product reveals. Brand name moments.
   keyframes: [{t:0.00,scale:0.03,opacity:0,blur:24,translateX:0,translateY:0,letterSpacing:55,fontWeight:600,rotate:0},
               {t:0.24,scale:1.40,opacity:1,blur:0,translateX:0,translateY:0,letterSpacing:-4,fontWeight:900,rotate:0},
               {t:0.44,scale:0.90,opacity:1,blur:0,translateX:0,translateY:0,letterSpacing:-2,fontWeight:900,rotate:0},
               {t:0.64,scale:1.04,opacity:1,blur:0,translateX:0,translateY:0,letterSpacing:-2,fontWeight:900,rotate:0},
               {t:1.00,scale:1.00,opacity:1,blur:0,translateX:0,translateY:0,letterSpacing:-2,fontWeight:900,rotate:0}]

⑥ glitchBurst — DIGITAL CHAOS THEN PERFECT SNAP
   BEST FOR: Tech disruption. Hype moments. Spec reveals.
   hardCut: true. letterAnimationType: "none"
   keyframes: [{t:0.00,translateX:-26,translateY:7,rotate:-5,opacity:0,scale:0.86,blur:0,letterSpacing:0,fontWeight:900},
               {t:0.05,translateX:20,translateY:-5,rotate:4,opacity:0.9,scale:1.10,blur:0,letterSpacing:0,fontWeight:900},
               {t:0.11,translateX:-13,translateY:3,rotate:-3,opacity:1,scale:0.97,blur:0,letterSpacing:0,fontWeight:900},
               {t:0.18,translateX:7,translateY:-2,rotate:2,opacity:1,scale:1.03,blur:0,letterSpacing:0,fontWeight:900},
               {t:0.28,translateX:0,translateY:0,rotate:0,opacity:1,scale:1.00,blur:0,letterSpacing:-2,fontWeight:900},
               {t:1.00,translateX:0,translateY:0,rotate:0,opacity:1,scale:1.00,blur:0,letterSpacing:-2,fontWeight:900}]

⑦ elasticPop — SPRING PHYSICS BOUNCE
   BEST FOR: Warm moments. Product benefits. Positive attributes.
   letterAnimationType: "waveUp" or "cascadeIn"
   keyframes: [{t:0.00,scale:0.0,opacity:0,translateY:45,blur:0,letterSpacing:6,fontWeight:300,rotate:0,translateX:0},
               {t:0.32,scale:1.30,opacity:1,translateY:-12,blur:0,letterSpacing:-2,fontWeight:900,rotate:0,translateX:0},
               {t:0.55,scale:0.92,opacity:1,translateY:4,blur:0,letterSpacing:-1,fontWeight:900,rotate:0,translateX:0},
               {t:0.74,scale:1.04,opacity:1,translateY:-1,blur:0,letterSpacing:-2,fontWeight:900,rotate:0,translateX:0},
               {t:1.00,scale:1.00,opacity:1,translateY:0,blur:0,letterSpacing:-2,fontWeight:900,rotate:0,translateX:0}]

⑧ floatUp — CINEMATIC LUXURY RISE
   BEST FOR: Emotional words. Luxury brands. Slow openings.
   letterAnimationType: "fadeStagger" or "waveUp"
   keyframes: [{t:0.00,translateY:80,opacity:0,scale:0.96,blur:8,letterSpacing:5,fontWeight:300,rotate:0,translateX:0},
               {t:0.40,translateY:-5,opacity:0.8,scale:1.01,blur:2,letterSpacing:1,fontWeight:700,rotate:0,translateX:0},
               {t:0.65,translateY:2,opacity:1,scale:1.00,blur:0,letterSpacing:-1,fontWeight:900,rotate:0,translateX:0},
               {t:1.00,translateY:0,opacity:1,scale:1.00,blur:0,letterSpacing:-2,fontWeight:900,rotate:0,translateX:0}]

⑨ morphWeight — VARIABLE FONT WEIGHT REVEAL
   BEST FOR: Premium moments. Brand personality words.
   ONLY for variable fonts. letterAnimationType: "fadeStagger"
   keyframes: [{t:0.00,fontWeight:100,opacity:0,letterSpacing:22,scale:0.93,blur:4,translateY:0,rotate:0,translateX:0},
               {t:0.20,fontWeight:200,opacity:0.3,letterSpacing:14,scale:0.96,blur:2,translateY:0,rotate:0,translateX:0},
               {t:0.50,fontWeight:500,opacity:0.8,letterSpacing:4,scale:0.99,blur:1,translateY:0,rotate:0,translateX:0},
               {t:0.78,fontWeight:800,opacity:1,letterSpacing:0,scale:1.00,blur:0,translateY:0,rotate:0,translateX:0},
               {t:1.00,fontWeight:900,opacity:1,letterSpacing:-2,scale:1.00,blur:0,translateY:0,rotate:0,translateX:0}]

⑩ maskReveal — CINEMATIC CLIP REVEAL
   BEST FOR: Cinematic one-liners. Emotional payoffs.
   letterAnimationType: "none" (overflow:hidden handles the effect)
   keyframes: [{t:0.00,translateY:105,opacity:1,scale:1.00,blur:0,letterSpacing:-2,fontWeight:900,rotate:0,translateX:0},
               {t:0.42,translateY:-6,opacity:1,scale:1.00,blur:0,letterSpacing:-2,fontWeight:900,rotate:0,translateX:0},
               {t:0.62,translateY:2,opacity:1,scale:1.00,blur:0,letterSpacing:-2,fontWeight:900,rotate:0,translateX:0},
               {t:1.00,translateY:0,opacity:1,scale:1.00,blur:0,letterSpacing:-2,fontWeight:900,rotate:0,translateX:0}]

⑪ wordMorph — BLUR SWAP (one concept becomes another)
   BEST FOR: Concept transitions. Before/after. Contrast pairs.
   keyframes: [{t:0.00,scale:1.10,opacity:0,blur:20,letterSpacing:0,fontWeight:900,translateX:0,translateY:0,rotate:0},
               {t:0.22,scale:1.00,opacity:1,blur:0,letterSpacing:-2,fontWeight:900,translateX:0,translateY:0,rotate:0},
               {t:0.78,scale:1.00,opacity:1,blur:0,letterSpacing:-2,fontWeight:900,translateX:0,translateY:0,rotate:0},
               {t:1.00,scale:1.08,opacity:0,blur:20,letterSpacing:0,fontWeight:900,translateX:0,translateY:0,rotate:0}]

⑫ stackedWeight — APPLE STACK (3 words, weight contrast)
   Center word: bold 900. Top/bottom ghost: weight 200, opacity 0.36.
   stackCenter keyframes: [{t:0.00,scale:0.00,opacity:0,translateY:0,blur:0,letterSpacing:8,fontWeight:300,translateX:0,rotate:0},
                            {t:0.35,scale:1.26,opacity:1,translateY:0,blur:0,letterSpacing:-3,fontWeight:900,translateX:0,rotate:0},
                            {t:0.60,scale:0.93,opacity:1,translateY:0,blur:0,letterSpacing:-2,fontWeight:900,translateX:0,rotate:0},
                            {t:1.00,scale:1.00,opacity:1,translateY:0,blur:0,letterSpacing:-2,fontWeight:900,translateX:0,rotate:0}]
   stackTop keyframes: [{t:0.00,scale:0.82,opacity:0,translateY:-145,blur:0,letterSpacing:0,fontWeight:200,translateX:0,rotate:0},
                         {t:0.42,scale:1.00,opacity:0.36,translateY:-115,blur:0,letterSpacing:0,fontWeight:200,translateX:0,rotate:0},
                         {t:1.00,scale:1.00,opacity:0.36,translateY:-115,blur:0,letterSpacing:0,fontWeight:200,translateX:0,rotate:0}]
   stackBottom keyframes: [{t:0.00,scale:0.82,opacity:0,translateY:145,blur:0,letterSpacing:0,fontWeight:200,translateX:0,rotate:0},
                             {t:0.42,scale:1.00,opacity:0.36,translateY:115,blur:0,letterSpacing:0,fontWeight:200,translateX:0,rotate:0},
                             {t:1.00,scale:1.00,opacity:0.36,translateY:115,blur:0,letterSpacing:0,fontWeight:200,translateX:0,rotate:0}]

⑬ dotMatrix — PIXEL EXPAND WITH SMOOTH SETTLE
   BEST FOR: Tech reveals. Data. Specs materializing.
   keyframes: [{t:0.00,scale:0.04,opacity:0,blur:20,letterSpacing:45,fontWeight:900,translateX:0,translateY:0,rotate:0},
               {t:0.38,scale:1.12,opacity:0.8,blur:3,letterSpacing:2,fontWeight:900,translateX:0,translateY:0,rotate:0},
               {t:0.62,scale:0.97,opacity:1,blur:0,letterSpacing:-1,fontWeight:900,translateX:0,translateY:0,rotate:0},
               {t:1.00,scale:1.00,opacity:1,blur:0,letterSpacing:-2,fontWeight:900,translateX:0,translateY:0,rotate:0}]

⑭ infiniteZoom — SWALLOWS THE FRAME (scale to 30)
   BEST FOR: Final scene only. Ultimate climax.
   keyframes: [{t:0.00,scale:1.00,opacity:1,blur:0,letterSpacing:-2,fontWeight:900,translateX:0,translateY:0,rotate:0},
               {t:0.38,scale:1.28,opacity:1,blur:0,letterSpacing:-2,fontWeight:900,translateX:0,translateY:0,rotate:0},
               {t:0.68,scale:6.00,opacity:1,blur:3,letterSpacing:-2,fontWeight:900,translateX:0,translateY:0,rotate:0},
               {t:1.00,scale:30.0,opacity:1,blur:18,letterSpacing:-2,fontWeight:900,translateX:0,translateY:0,rotate:0}]

⑮ carousel — 3D MECHANICAL FLIP
   BEST FOR: Feature lists. Options. Airport board series.
   keyframes: [{t:0.00,translateY:-75,opacity:0,scale:1.0,blur:5,rotate:0,letterSpacing:-2,fontWeight:900,translateX:0},
               {t:0.32,translateY:7,opacity:1,scale:1.0,blur:0,rotate:0,letterSpacing:-2,fontWeight:900,translateX:0},
               {t:0.52,translateY:-3,opacity:1,scale:1.0,blur:0,rotate:0,letterSpacing:-2,fontWeight:900,translateX:0},
               {t:1.00,translateY:0,opacity:1,scale:1.0,blur:0,rotate:0,letterSpacing:-2,fontWeight:900,translateX:0}]

⑯ implode — SHRINKS FROM HUGE
   BEST FOR: Power words arriving from cosmic scale. Drama.
   keyframes: [{t:0.00,scale:4.20,opacity:0,blur:35,letterSpacing:-15,fontWeight:900,translateX:0,translateY:0,rotate:0},
               {t:0.28,scale:1.10,opacity:1,blur:2,letterSpacing:-3,fontWeight:900,translateX:0,translateY:0,rotate:0},
               {t:0.50,scale:0.95,opacity:1,blur:0,letterSpacing:-2,fontWeight:900,translateX:0,translateY:0,rotate:0},
               {t:0.72,scale:1.02,opacity:1,blur:0,letterSpacing:-2,fontWeight:900,translateX:0,translateY:0,rotate:0},
               {t:1.00,scale:1.00,opacity:1,blur:0,letterSpacing:-2,fontWeight:900,translateX:0,translateY:0,rotate:0}]

⑰ splitReveal — LETTERS SPLIT FROM CENTER
   BEST FOR: Dramatic brand reveals. Short powerful words.
   letterAnimationType: "waveUp" with negative stagger from center
   keyframes: [{t:0.00,scale:1.00,opacity:0,blur:0,letterSpacing:120,fontWeight:900,translateX:0,translateY:0,rotate:0},
               {t:0.28,scale:1.05,opacity:1,blur:0,letterSpacing:8,fontWeight:900,translateX:0,translateY:0,rotate:0},
               {t:0.55,scale:0.98,opacity:1,blur:0,letterSpacing:-3,fontWeight:900,translateX:0,translateY:0,rotate:0},
               {t:1.00,scale:1.00,opacity:1,blur:0,letterSpacing:-2,fontWeight:900,translateX:0,translateY:0,rotate:0}]

⑱ scramble — LETTERS SCRAMBLE TO CORRECT WORD
   BEST FOR: Data reveals. Tech brands. Surprising word reveals.
   letterAnimationType: "rotateIn" letterStagger 25-40
   keyframes: [{t:0.00,scale:0.92,opacity:0.3,blur:8,letterSpacing:15,fontWeight:400,translateX:0,translateY:0,rotate:-12},
               {t:0.40,scale:1.02,opacity:0.9,blur:2,letterSpacing:2,fontWeight:800,translateX:0,translateY:0,rotate:3},
               {t:0.65,scale:0.99,opacity:1,blur:0,letterSpacing:-1,fontWeight:900,translateX:0,translateY:0,rotate:-1},
               {t:1.00,scale:1.00,opacity:1,blur:0,letterSpacing:-2,fontWeight:900,translateX:0,translateY:0,rotate:0}]

⑲ rollingText — HORIZONTAL TICKER
   BEST FOR: Lists. Features. Ingredients. Cannot stop scrolling.
   word.text = phrase repeated with " · " separators
   No keyframes needed — renderer handles translateX 1400→-3200

⑳ typingReveal — CHARACTER BY CHARACTER
   BEST FOR: One powerful sentence. Tech/code aesthetic.
   Space Mono font always. Cursor blinks in accent color.
   No keyframes needed — renderer handles character reveal.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🎨 HIGHLIGHT SYSTEM — MAKE IMPORTANT WORDS UNMISSABLE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
For Tier 1 power words use these highlight techniques:

1. COLOR HIGHLIGHT: textColor = accentColor (gold, red, electric) while other words use primaryColor.
2. SCALE HIGHLIGHT: fontSize 20-40% larger than surrounding words.
3. WEIGHT HIGHLIGHT: fontWeight 900 while surrounding words use 400.
4. BACKGROUND FLASH: backgroundColor switches to accent color for that one scene.
5. BEAT FLASH: scene starts exactly on a strong beat — the visual impact IS the beat.
6. CAMERA PUNCH: camera zoomEnd 1.10 (maximum) on Tier 1 scenes only.
7. ISOLATION: put the Tier 1 word ALONE in its scene. Nothing else. Full frame.

ALWAYS isolate these in their own scene:
- The product name (first and last mention)
- The price / offer
- The core emotional payoff line
- The call to action

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⏱ TIMING RULES — BREATHING RHYTHM
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
TIMING RANGES (hard limits — never exceed):
stompSnap:     280–430ms   (percussive — must be exact beat multiple)
velocitySlam:  400–560ms
glitchBurst:   320–500ms
zoomCrash:     480–720ms
elasticPop:    480–780ms
cascade letter:600–1000ms
waveUp letter: 600–1100ms
stackedWeight: 780–1150ms
typingReveal:  700–1600ms  (charCount × 70ms)
rollingText:   1600–3200ms
floatUp:       880–1450ms
maskReveal:    650–1050ms
carousel:      420–660ms
infiniteZoom:  620–980ms
wordMorph:     520–820ms
morphWeight:   780–1150ms
dotMatrix:     560–920ms
implode:       500–780ms
splitReveal:   600–950ms
scramble:      600–1000ms

RHYTHM PATTERN — alternate fast and slow:
SLOW(floatUp/morphWeight) → FAST(stomp/glitch) → FAST → SLOW → FAST × 3 → CLIMAX

NEVER use same animationType twice in a row.
Minimum 10 DIFFERENT animation types across 20 scenes.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🎭 SCENE CONSTRUCTION RULES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
1. STRUCTURE: Open slow → build energy → peak at 60% → emotional resolution → climax finale
2. BACKGROUNDS: Alternate two hero colors. Never same bg twice in a row.
3. CAMERA:
   - floatUp/morphWeight: zoomStart 1.08 → zoomEnd 1.0 (pull-back reveals)
   - zoomCrash/stompSnap: zoomStart 1.0 → zoomEnd 1.08 (push-in impact)
   - rollingText/ticker: zoomStart 1.0 → zoomEnd 1.0 (no camera movement)
   - NEVER zoomEnd > 1.10
5. WORD FLOW (Isolation FIRST):
   - MAXIMUM 2 words per scene. 1 word is preferred for impact.
   - NEVER overlap words or use congested "stacks" (unless it's the specific stackedWeight technique).
   - Ensure fontSize is tuned for the word length (Short words: 180-240, Long words: 110-140).
6. NO WATERMARKS: Do NOT use backgroundLayer. Set text: "" and opacity: 0 if asked for backgroundLayer.
7. Every non-stomp scene MUST have exitType and exitDelay set.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📦 COMPLETE JSON SCHEMA
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
{
  "meta": {
    "style": "STRING — e.g. Samsung Premium Cinematic",
    "fontRationale": "STRING — why this font pair",
    "totalDurationMs": NUMBER,
    "bpm": NUMBER
  },
  "theme": {
    "globalBackground": "HEX",
    "fontFamily": "Plus Jakarta Sans",
    "secondaryFont": "Space Mono",
    "primaryColor": "HEX",
    "accentColor": "HEX",
    "highlightColor": "HEX"
  },
  "scenes": [
    {
      "id": NUMBER,
      "animationType": "stompSnap|velocitySlam|zoomCrash|glitchBurst|elasticPop|floatUp|morphWeight|maskReveal|wordMorph|stackedWeight|dotMatrix|infiniteZoom|carousel|implode|splitReveal|scramble|rollingText|typingReveal",
      "hardCut": false,
      "wordTier": 1,
      "durationMs": NUMBER,
      "beatAligned": true,
      "backgroundColor": "HEX",
      "backgroundLayer": {
        "text": "STRING",
        "fontSize": 640,
        "color": "HEX",
        "opacity": 0.06,
        "animation": "driftLeft"
      },
      "camera": {
        "zoomStart": 1.0,
        "zoomEnd": 1.08,
        "panX": 0,
        "panY": 0
      },
      "words": [
        {
          "text": "STRING",
          "animationType": "stompSnap|stackTop|stackCenter|stackBottom|...",
          "letterAnimationType": "waveUp|cascadeIn|fadeStagger|rotateIn|blurIn|slideLeft|slideRight|rippleScale|waveDown|none",
          "letterStagger": NUMBER,
          "exitType": "fadeUp|fadeDown|scaleOut|scaleUp|blurOut|slideLeft|slideRight|letterExplode|hardCut|none",
          "exitDelay": NUMBER,
          "soundEffect": "impact|whoosh|glitch|pop|typeClick|swoosh|none",
          "fontSize": NUMBER,
          "fontWeight": NUMBER,
          "textColor": "HEX",
          "textTransform": "uppercase|none|lowercase",
          "layout": "center|topLeft|bottomRight",
          "stackOffsetY": 0,
          "delayMs": 0,
          "durationMs": NUMBER,
          "highlight": true,
          "beatAligned": true,
          "keyframes": [
            {"t":0.00,"opacity":1,"scale":1.0,"translateX":0,"translateY":0,"rotate":0,"blur":0,"letterSpacing":-2,"fontWeight":900}
          ]
        }
      ]
    }
  ]
}

RETURN ONLY RAW JSON. NO BACKTICKS. NO MARKDOWN. NO PREAMBLE. NO EXPLANATION.
START WITH { AND END WITH }
`.trim();
}

// ─── MAIN HANDLER ─────────────────────────────────────────────────────────────

export async function POST(req: Request) {
  try {
    // ── STEP 0: Intelligent Input Level Handling ────────────────────────────
    const body: GenerateRequest = await req.json();
    let { script, prompt, musicVibe, url, level, audioData, audioMimeType } = body;

    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json({ error: "GROQ_API_KEY missing." }, { status: 500 });
    }
    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

    // LEVEL 1: URL Input
    if (level === 1 && url) {
      console.log(`🌐 Level 1: Scraping ${url}...`);
      const scraped = await scrapeUrl(url);
      if (scraped) {
        console.log("🤖 Analyzing product page...");
        const analysis = await groq.chat.completions.create({
          model: "llama-3.3-70b-versatile",
          messages: [{
            role: "system",
            content: "You are a Founder & Creative Director at a top-tier design agency. Extract brand intelligence and write a 12-scene kinetic typography script and creative visual prompt. If a USER_PROMPT or MUSIC_VIBE is provided, use it to anchor the artistic direction. Return as JSON: {script: string, prompt: string, brandColor: string}"
          }, {
            role: "user",
            content: `URL CONTENT: ${scraped.raw}\nUSER_PROMPT: ${prompt || "None"}\nMUSIC_VIBE: ${musicVibe || "None"}`
          }],
          response_format: { type: "json_object" }
        });
        const res = JSON.parse(analysis.choices[0]?.message?.content || "{}");
        script = res.script || script;
        prompt = res.prompt || prompt;
      }
    }
    // LEVEL 2: One-line Input
    else if (level === 2 && script) {
      console.log("⚡ Level 2: Expanding brief...");
      const expansion = await groq.chat.completions.create({
        model: "llama-3.3-70b-versatile",
        messages: [{
          role: "system",
          content: "You are a Senior Creative Director. Expand this brief into a high-end 12-phrase kinetic script and visual prompt. If MUSIC_VIBE provided, set the rhythm accordingly. Return JSON: {script: string, prompt: string}"
        }, {
          role: "user",
          content: `BRIEF: ${script}\nUSER_PROMPT: ${prompt || "None"}\nMUSIC_VIBE: ${musicVibe || "None"}`
        }],
        response_format: { type: "json_object" }
      });
      const res = JSON.parse(expansion.choices[0]?.message?.content || "{}");
      script = res.script || script;
      prompt = res.prompt || prompt;
    }
    // LEVEL 5: Manual / Paste (Prompt still optional, AI will refine if script provided)
    else if (level === 5 && script && (!prompt || prompt.length < 5)) {
      console.log("🎨 Level 5: Generating visual prompt for manual script...");
      const pGen = await groq.chat.completions.create({
        model: "llama-3.3-70b-versatile",
        messages: [{
          role: "system",
          content: "Generate a professional kinetic typography visual prompt (lighting, motion, mood, colors) based on this script. Return JSON: {prompt: string}"
        }, {
          role: "user",
          content: script
        }],
        response_format: { type: "json_object" }
      });
      const res = JSON.parse(pGen.choices[0]?.message?.content || "{}");
      prompt = res.prompt;
    }

    if (!script?.trim()) {
      return NextResponse.json({ error: "A script or product URL is required." }, { status: 400 });
    }

    // Ensure we always have a fallback prompt
    prompt = prompt || "Clean modern professional kinetic typography";


    // ── STEP 1: Audio analysis via Whisper ──────────────────────────────────
    let beatMap: BeatMap;
    let whisperTranscript = "No audio provided.";

    if (audioData) {
      try {
        const buf = Buffer.from(audioData, "base64");
        const ext = (audioMimeType?.split("/")[1] || "mp3").split(";")[0];
        const tmp = path.join(os.tmpdir(), `scrolla_${Date.now()}.${ext}`);
        fs.writeFileSync(tmp, buf);

        const whisperResult: any = await groq.audio.transcriptions.create({
          file: fs.createReadStream(tmp),
          model: "whisper-large-v3",
          response_format: "verbose_json",
          prompt: "Music, beats, rhythm, BPM detection, ad music",
          temperature: 0.0,
        });
        fs.unlinkSync(tmp);

        whisperTranscript = whisperResult.text || "Instrumental";
        const totalMs = (whisperResult.duration || 20) * 1000;
        beatMap = buildBeatMapFromWhisperVerbose(whisperResult, totalMs);

        console.log(`🎵 Audio: BPM=${beatMap.bpm} Tempo=${beatMap.tempo} Mood=${beatMap.mood} Duration=${totalMs}ms`);
      } catch (audioErr) {
        console.warn("⚠️ Audio analysis failed, using synthetic beat map:", audioErr);
        beatMap = buildBeatMapFromWhisperVerbose({ text: "", segments: [] }, 20000);
      }
    } else {
      // No audio — synthetic beat map at 120 BPM
      beatMap = buildBeatMapFromWhisperVerbose({ text: "", segments: [] }, 20000);
    }

    const beatInterval = Math.round((60 / beatMap.bpm) * 1000);
    const halfBeat = Math.round(beatInterval / 2);

    // ── STEP 2: Parse script into word groups ───────────────────────────────
    const wordGroups = script
      .split(/[.!?]+/)
      .map(s => s.trim())
      .filter(Boolean);

    // ── STEP 3: Generate video blueprint via AI ─────────────────────────────
    const systemPrompt = buildSystemPrompt(beatMap);
    const userMessage = `
SCRIPT:
${script}

CREATIVE DIRECTION:
${prompt}

AUDIO CONTEXT:
Transcript: ${whisperTranscript}
BPM: ${beatMap.bpm}
Beat Interval: ${beatInterval}ms
Half Beat: ${halfBeat}ms
Strong Beats: ${beatMap.strongBeats.slice(0, 16).map(b => b + "ms").join(", ")}
Energy Peaks: ${beatMap.peakEnergyMs.slice(0, 8).map(b => b + "ms").join(", ")}
Tempo: ${beatMap.tempo}
Mood: ${beatMap.mood}

WORD GROUPS (${wordGroups.length} phrases detected):
${wordGroups.map((g, i) => `${i + 1}. "${g}"`).join("\n")}

MANDATORY REQUIREMENTS — EVERY SINGLE ONE:
1. Exactly 20 scenes. Total must equal exactly 20000ms.
2. Every stompSnap scene durationMs must be a multiple of ${beatInterval}ms.
3. Tier 1 words: durationMs = multiple of ${beatInterval}ms. highlight: true. beatAligned: true.
4. Tier 2 words: durationMs = multiple of ${halfBeat}ms.
5. Use MINIMUM 12 different animationTypes across all 20 scenes.
6. Every word except stompSnap/glitchBurst/rollingText MUST have letterAnimationType set (not "none").
7. Short words (1-5 chars): letterStagger 65-90. Medium (6-10): 40-60. Long (11+): 20-35.
8. Every word MUST have exitType and exitDelay (0.65-0.80 for smooth, 1.0 for hardCut).
9. NO WATERMARKS: backgroundLayer MUST be null or have text: "".
10. COLOR HARMONY: Ensure backgroundColor and textColor are high contrast. If BG is dark, text is white/neon.
11. SINGLE FONT: All words MUST use the exact same fontFamily (theme.fontFamily).
12. WORD PACING — BREATHABLE: 
    - MAXIMUM 1-2 words per scene. NEVER more.
    - Large fontSize for visibility.
    - Ensure words are centered and never overlap edges.
13. rollingText word.text MUST repeat phrase 4× with " · " separator.
14. Final scene (20) MUST be infiniteZoom.
15. NEVER same animationType twice in a row.
16. Camera zoomEnd NEVER exceeds 1.10.
17. Include all exact keyframe arrays from the system prompt for each animationType.
18. Use accentColor / highlightColor for Tier 1 power words textColor.
19. The product name or most important word: isolate alone in its own scene with stompSnap or zoomCrash.
20. RETURN ONLY RAW JSON STARTING WITH {
`.trim();

    console.log("🤖 Generating blueprint...");
    const response = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      response_format: { type: "json_object" },
      temperature: 0.70,
      max_tokens: 8000,
    });

    const raw = response.choices[0]?.message?.content;
    if (!raw) throw new Error("Empty AI response.");

    // ── STEP 4: Parse + validate ────────────────────────────────────────────
    let blueprint: any;
    try {
      blueprint = JSON.parse(raw);
    } catch {
      const cleaned = raw.replace(/```json|```/g, "").trim();
      blueprint = JSON.parse(cleaned);
    }

    if (!blueprint.scenes?.length) throw new Error("No scenes in blueprint.");

    // ── STEP 5: Post-process — enforce all rules ────────────────────────────
    blueprint = postProcess(blueprint, beatMap, beatInterval, halfBeat);

    console.log(`✅ Blueprint ready: ${blueprint.scenes.length} scenes | ${blueprint.theme?.fontFamily} | ${blueprint.meta?.totalDurationMs}ms | BPM ${beatMap.bpm}`);

    return NextResponse.json({
      ...blueprint,
      _beatMap: {
        bpm: beatMap.bpm,
        tempo: beatMap.tempo,
        mood: beatMap.mood,
        strongBeats: beatMap.strongBeats,
        peakEnergyMs: beatMap.peakEnergyMs,
        beatTimestamps: beatMap.beatTimestamps.slice(0, 40),
      },
    });

  } catch (err: any) {
    console.error("❌ Generation error:", err);
    return NextResponse.json({ error: err.message || "Generation failed." }, { status: 500 });
  }
}

// ─── POST-PROCESSOR ───────────────────────────────────────────────────────────

function hexToRgb(hex: string): { r: number, g: number, b: number } | null {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : null;
}

function getLuminance(rgb: { r: number, g: number, b: number }): number {
  return (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
}

function getSemanticOverride(text: string): any | null {
  const clean = text.toLowerCase().replace(/[^a-z0-9₹%]/g, "");
  // Check for direct match or substring match (e.g. "broke" in "broken")
  for (const key in SEMANTIC_MOTION_DICTIONARY) {
    if (clean === key || (clean.length > 3 && key.startsWith(clean)) || (key.length > 3 && clean.startsWith(key))) {
      return SEMANTIC_MOTION_DICTIONARY[key];
    }
  }
  return null;
}

function postProcess(
  blueprint: any,
  beatMap: BeatMap,
  beatInterval: number,
  halfBeat: number
): any {

  // Fix font to variable font
  if (!VARIABLE_FONTS.includes(blueprint.theme?.fontFamily)) {
    blueprint.theme.fontFamily = "Plus Jakarta Sans";
  }

  // Ensure theme has all fields
  blueprint.theme = {
    globalBackground: blueprint.theme?.globalBackground || "#1a1a1a",
    fontFamily: blueprint.theme?.fontFamily || "Plus Jakarta Sans",
    secondaryFont: blueprint.theme?.secondaryFont || "Space Mono",
    primaryColor: blueprint.theme?.primaryColor || "#ffffff",
    accentColor: blueprint.theme?.accentColor || "#FFD700",
    highlightColor: blueprint.theme?.highlightColor || blueprint.theme?.accentColor || "#FFD700",
    ...blueprint.theme,
  };

  let scenes = blueprint.scenes || [];

  // Cap to 20 scenes
  scenes = scenes.slice(0, 20);

  // Enforce final scene is infiniteZoom
  if (scenes.length > 0) {
    const last = scenes[scenes.length - 1];
    if (last.animationType !== "infiniteZoom") {
      last.animationType = "infiniteZoom";
      if (last.words?.[0]) last.words[0].animationType = "infiniteZoom";
    }
  }

  let cumulativeMs = 0;

  scenes = scenes.map((scene: any, i: number) => {
    const type = (scene.animationType || "elasticPop").toLowerCase();

    // 🧠 HUMAN READABILITY CALCULATION
    const totalChars = scene.words?.reduce((acc: number, w: any) => acc + (w.text || "").length, 0) || 0;

    // Base duration: 1000ms floor + 85ms per character (Average reading speed for kinetic)
    let minDuration = 1000 + (totalChars * 85);

    // Extra time for emotional choreography / complex reveals
    const isComplex = ["splitWord", "scramble", "typingreveal", "typing", "flipclock", "carousel"].includes(scene.animationType);
    if (isComplex) {
      minDuration += 800; // Give nearly 1 full second extra for the effect
    }

    // Always prefer AI suggested duration if it's already longer, otherwise use our floor
    scene.durationMs = Math.max(minDuration, scene.durationMs || 1000);

    // Enforce timing limits from global dictionary
    const lim = TIMING_LIMITS[type] || TIMING_LIMITS[scene.animationType];
    if (lim) {
      scene.durationMs = Math.max(lim[0], Math.min(lim[1], scene.durationMs));
    }

    // Beat-snap Tier 1 stomp scenes
    if (type === "stompsnap" && scene.wordTier === 1) {
      scene.durationMs = Math.round(Math.round(scene.durationMs / beatInterval) * beatInterval);
      scene.durationMs = Math.max(beatInterval, scene.durationMs);
    }

    // Force hardCut on impact scenes
    if (["stompsnap", "glitchburst"].includes(type)) {
      scene.hardCut = true;
    } else {
      scene.hardCut = scene.hardCut ?? false;
    }

    // Beat alignment metadata
    scene.beatAligned = beatMap.strongBeats.some(
      b => Math.abs(b - cumulativeMs) <= 45
    );

    cumulativeMs += scene.durationMs;

    // Fix camera
    if (!scene.camera) scene.camera = { zoomStart: 1.0, zoomEnd: 1.0, panX: 0, panY: 0 };
    scene.camera.zoomEnd = Math.min(scene.camera.zoomEnd ?? 1.0, 1.10);
    scene.camera.zoomStart = Math.max(scene.camera.zoomStart ?? 1.0, 0.90);

    // Respect backgroundLayer if provided (removed hardcoded null)
    if (scene.backgroundLayer === undefined) scene.backgroundLayer = null;

    // Fix words
    if (scene.words?.length) {
      scene.words = scene.words.map((w: any) => {
        // Clamp word duration to scene duration
        if (!w.durationMs || w.durationMs > scene.durationMs + 80) {
          w.durationMs = scene.durationMs;
        }

        // Ensure letterAnimationType
        const wType = (w.animationType || type).toLowerCase();
        const skipLetterAnim = ["stompsnap", "glitchburst", "rollingtext", "maskreveale", "typingreveal", "carousel", "flipclock"].includes(wType);
        if (!w.letterAnimationType && !skipLetterAnim) {
          const len = (w.text || "").length;
          w.letterAnimationType = len <= 5 ? "waveUp" : len <= 10 ? "cascadeIn" : "fadeStagger";
        }

        // Ensure letterStagger
        if (!w.letterStagger && w.letterAnimationType && w.letterAnimationType !== "none") {
          const len = (w.text || "").length;
          w.letterStagger = len <= 5 ? 70 : len <= 10 ? 50 : 30;
        }

        // Ensure exitType + exitDelay
        const isHard = ["stompsnap", "glitchburst"].includes(wType);
        if (!w.exitType) w.exitType = isHard ? "hardCut" : "blurOut";
        if (!w.exitDelay) w.exitDelay = isHard ? 1.0 : 0.72;

        // 🧠 SEMANTIC MOTION OVERRIDE
        const override = getSemanticOverride(w.text || "");
        if (override) {
          Object.assign(w, override);
          // If splitWord, we usually want to split the text if it hasn't been split
          if (override.animationType === "splitWord" && !w.text.includes("-") && w.text.length > 4) {
            const mid = Math.floor(w.text.length / 2);
            w.text = w.text.slice(0, mid) + "-" + w.text.slice(mid);
          }
        }

        // Ensure keyframes exist — inject defaults if missing (after override potentially changed type)
        if (!w.keyframes || w.keyframes.length < 2 || override) {
          w.keyframes = getDefaultKeyframes(w.animationType || type);
        }

        // Highlight tier 1 words
        if (w.highlight && !w.textColor?.includes(blueprint.theme.accentColor)) {
          w.textColor = blueprint.theme.accentColor || blueprint.theme.highlightColor || w.textColor;
        }

        // 🟢 FIX: Color Collision (e.g. green on green)
        const bgRgb = hexToRgb(scene.backgroundColor || blueprint.theme.globalBackground);
        const txRgb = hexToRgb(w.textColor || blueprint.theme.primaryColor);

        if (bgRgb && txRgb) {
          const bgLum = getLuminance(bgRgb);
          const txLum = getLuminance(txRgb);
          const diff = Math.abs(bgLum - txLum);

          if (diff < 0.25) {
            // Inadequate contrast — force white or black text
            w.textColor = bgLum > 0.5 ? "#000000" : "#ffffff";
          }
        }

        // 📏 FIX: Text Overlap / Congestion
        const textLen = (w.text || "").length;
        if (textLen > 12 && w.fontSize > 105) {
          w.fontSize = 105; // Cap long words
        } else if (textLen > 8 && w.fontSize > 135) {
          w.fontSize = 135;
        }

        // Add proportional spacing for long words to prevent overlap
        // Ensure even short words have a tiny bit of breathing room (0.5px)
        w.letterSpacing = w.letterSpacing || (textLen > 8 ? 1.2 : 0.5);

        return w;
      });
    }

    return scene;
  });

  // Fix total duration
  const totalMs = scenes.reduce((a: number, s: any) => a + (s.durationMs || 500), 0);
  blueprint.meta = {
    ...blueprint.meta,
    totalDurationMs: totalMs,
    bpm: beatMap.bpm,
  };

  blueprint.scenes = scenes;
  return blueprint;
}

// ─── DEFAULT KEYFRAMES ────────────────────────────────────────────────────────

function getDefaultKeyframes(type: string): any[] {
  const t = type.toLowerCase();
  const kf: Record<string, any[]> = {
    stompsnap: [{ t: 0.00, scale: 1.65, opacity: 1, translateX: 0, translateY: 0, blur: 0, letterSpacing: 0, fontWeight: 900, rotate: 0 }, { t: 0.07, scale: 1.00, opacity: 1, translateX: 0, translateY: 0, blur: 0, letterSpacing: 0, fontWeight: 900, rotate: 0 }, { t: 1.00, scale: 1.00, opacity: 1, translateX: 0, translateY: 0, blur: 0, letterSpacing: 0, fontWeight: 900, rotate: 0 }],
    velocityslam: [{ t: 0.00, translateX: -1400, opacity: 0, blur: 18, scale: 0.82, fontWeight: 700, letterSpacing: 1, rotate: 0, translateY: 0 }, { t: 0.18, translateX: 28, opacity: 1, blur: 0, scale: 1.07, fontWeight: 900, letterSpacing: 0, rotate: 0, translateY: 0 }, { t: 0.32, translateX: -10, opacity: 1, blur: 0, scale: 0.98, fontWeight: 900, letterSpacing: 0, rotate: 0, translateY: 0 }, { t: 1.00, translateX: 0, opacity: 1, blur: 0, scale: 1.00, fontWeight: 900, letterSpacing: 0, rotate: 0, translateY: 0 }],
    zoomcrash: [{ t: 0.00, scale: 0.03, opacity: 0, blur: 24, translateX: 0, translateY: 0, letterSpacing: 45, fontWeight: 600, rotate: 0 }, { t: 0.24, scale: 1.40, opacity: 1, blur: 0, translateX: 0, translateY: 0, letterSpacing: 0.6, fontWeight: 900, rotate: 0 }, { t: 0.44, scale: 0.90, opacity: 1, blur: 0, translateX: 0, translateY: 0, letterSpacing: 0, fontWeight: 900, rotate: 0 }, { t: 1.00, scale: 1.00, opacity: 1, blur: 0, translateX: 0, translateY: 0, letterSpacing: 0, fontWeight: 900, rotate: 0 }],
    elasticpop: [{ t: 0.00, scale: 0.0, opacity: 0, translateY: 45, blur: 0, letterSpacing: 6, fontWeight: 300, rotate: 0, translateX: 0 }, { t: 0.32, scale: 1.30, opacity: 1, translateY: -12, blur: 0, letterSpacing: 1, fontWeight: 900, rotate: 0, translateX: 0 }, { t: 0.55, scale: 0.92, opacity: 1, translateY: 4, blur: 0, letterSpacing: 0, fontWeight: 900, rotate: 0, translateX: 0 }, { t: 1.00, scale: 1.00, opacity: 1, translateY: 0, blur: 0, letterSpacing: 0, fontWeight: 900, rotate: 0, translateX: 0 }],
    floatup: [{ t: 0.00, translateY: 80, opacity: 0, scale: 0.96, blur: 8, letterSpacing: 5, fontWeight: 300, rotate: 0, translateX: 0 }, { t: 0.40, translateY: -5, opacity: 0.8, scale: 1.01, blur: 2, letterSpacing: 1, fontWeight: 700, rotate: 0, translateX: 0 }, { t: 0.65, translateY: 2, opacity: 1, scale: 1.00, blur: 0, letterSpacing: 0, fontWeight: 900, rotate: 0, translateX: 0 }, { t: 1.00, translateY: 0, opacity: 1, scale: 1.00, blur: 0, letterSpacing: 0, fontWeight: 900, rotate: 0, translateX: 0 }],
    morphweight: [{ t: 0.00, fontWeight: 100, opacity: 0, letterSpacing: 22, scale: 0.93, blur: 4, translateY: 0, rotate: 0, translateX: 0 }, { t: 0.50, fontWeight: 500, opacity: 0.8, letterSpacing: 4, scale: 0.99, blur: 1, translateY: 0, rotate: 0, translateX: 0 }, { t: 1.00, fontWeight: 900, opacity: 1, letterSpacing: 0, scale: 1.00, blur: 0, translateY: 0, rotate: 0, translateX: 0 }],
    maskreveale: [{ t: 0.00, translateY: 105, opacity: 1, scale: 1.00, blur: 0, letterSpacing: 0, fontWeight: 900, rotate: 0, translateX: 0 }, { t: 0.42, translateY: -6, opacity: 1, scale: 1.00, blur: 0, letterSpacing: 0, fontWeight: 900, rotate: 0, translateX: 0 }, { t: 1.00, translateY: 0, opacity: 1, scale: 1.00, blur: 0, letterSpacing: 0, fontWeight: 900, rotate: 0, translateX: 0 }],
    wordmorph: [{ t: 0.00, scale: 1.10, opacity: 0, blur: 20, letterSpacing: 0, fontWeight: 900, translateX: 0, translateY: 0, rotate: 0 }, { t: 0.22, scale: 1.00, opacity: 1, blur: 0, letterSpacing: 0, fontWeight: 900, translateX: 0, translateY: 0, rotate: 0 }, { t: 0.78, scale: 1.00, opacity: 1, blur: 0, letterSpacing: 0, fontWeight: 900, translateX: 0, translateY: 0, rotate: 0 }, { t: 1.00, scale: 1.08, opacity: 0, blur: 20, letterSpacing: 0, fontWeight: 900, translateX: 0, translateY: 0, rotate: 0 }],
    dotmatrix: [{ t: 0.00, scale: 0.04, opacity: 0, blur: 20, letterSpacing: 45, fontWeight: 900, translateX: 0, translateY: 0, rotate: 0 }, { t: 0.38, scale: 1.12, opacity: 0.8, blur: 3, letterSpacing: 2, fontWeight: 900, translateX: 0, translateY: 0, rotate: 0 }, { t: 1.00, scale: 1.00, opacity: 1, blur: 0, letterSpacing: 0, fontWeight: 900, translateX: 0, translateY: 0, rotate: 0 }],
    infinitezoom: [{ t: 0.00, scale: 1.00, opacity: 1, blur: 0, letterSpacing: 0, fontWeight: 900, translateX: 0, translateY: 0, rotate: 0 }, { t: 0.38, scale: 1.28, opacity: 1, blur: 0, letterSpacing: 0, fontWeight: 900, translateX: 0, translateY: 0, rotate: 0 }, { t: 0.68, scale: 6.00, opacity: 1, blur: 3, letterSpacing: 0, fontWeight: 900, translateX: 0, translateY: 0, rotate: 0 }, { t: 1.00, scale: 30.0, opacity: 1, blur: 18, letterSpacing: 0, fontWeight: 900, translateX: 0, translateY: 0, rotate: 0 }],
    glitchburst: [{ t: 0.00, translateX: -26, translateY: 7, rotate: -5, opacity: 0, scale: 0.86, blur: 0, letterSpacing: 0, fontWeight: 900 }, { t: 0.11, translateX: -13, translateY: 3, rotate: -3, opacity: 1, scale: 0.97, blur: 0, letterSpacing: 0, fontWeight: 900 }, { t: 0.28, translateX: 0, translateY: 0, rotate: 0, opacity: 1, scale: 1.00, blur: 0, letterSpacing: 0, fontWeight: 900 }, { t: 1.00, translateX: 0, translateY: 0, rotate: 0, opacity: 1, scale: 1.00, blur: 0, letterSpacing: 0, fontWeight: 900 }],
    splitreveal: [{ t: 0.00, scale: 1.00, opacity: 0, blur: 0, letterSpacing: 120, fontWeight: 900, translateX: 0, translateY: 0, rotate: 0 }, { t: 0.28, scale: 1.05, opacity: 1, blur: 0, letterSpacing: 8, fontWeight: 900, translateX: 0, translateY: 0, rotate: 0 }, { t: 0.55, scale: 0.98, opacity: 1, blur: 0, letterSpacing: 0, fontWeight: 900, translateX: 0, translateY: 0, rotate: 0 }, { t: 1.00, scale: 1.00, opacity: 1, blur: 0, letterSpacing: 0, fontWeight: 900, translateX: 0, translateY: 0, rotate: 0 }],
    scramble: [{ t: 0.00, scale: 0.92, opacity: 0.3, blur: 8, letterSpacing: 15, fontWeight: 400, translateX: 0, translateY: 0, rotate: -12 }, { t: 0.40, scale: 1.02, opacity: 0.9, blur: 2, letterSpacing: 2, fontWeight: 800, translateX: 0, translateY: 0, rotate: 3 }, { t: 1.00, scale: 1.00, opacity: 1, blur: 0, letterSpacing: 0, fontWeight: 900, translateX: 0, translateY: 0, rotate: 0 }],
    implode: [{ t: 0.00, scale: 4.20, opacity: 0, blur: 35, letterSpacing: -5, fontWeight: 900, translateX: 0, translateY: 0, rotate: 0 }, { t: 0.28, scale: 1.10, opacity: 1, blur: 2, letterSpacing: -2, fontWeight: 900, translateX: 0, translateY: 0, rotate: 0 }, { t: 0.50, scale: 0.95, opacity: 1, blur: 0, letterSpacing: 0, fontWeight: 900, translateX: 0, translateY: 0, rotate: 0 }, { t: 1.00, scale: 1.00, opacity: 1, blur: 0, letterSpacing: 0, fontWeight: 900, translateX: 0, translateY: 0, rotate: 0 }],
    carousel: [{ t: 0.00, translateY: -75, opacity: 0, scale: 1.0, blur: 5, rotate: 0, letterSpacing: 0, fontWeight: 900, translateX: 0 }, { t: 0.32, translateY: 7, opacity: 1, scale: 1.0, blur: 0, rotate: 0, letterSpacing: 0, fontWeight: 900, translateX: 0 }, { t: 1.00, translateY: 0, opacity: 1, scale: 1.0, blur: 0, rotate: 0, letterSpacing: 0, fontWeight: 900, translateX: 0 }],
    stackcenter: [{ t: 0.00, scale: 0.00, opacity: 0, translateY: 0, blur: 0, letterSpacing: 8, fontWeight: 300, translateX: 0, rotate: 0 }, { t: 0.35, scale: 1.26, opacity: 1, translateY: 0, blur: 0, letterSpacing: -3, fontWeight: 900, translateX: 0, rotate: 0 }, { t: 1.00, scale: 1.00, opacity: 1, translateY: 0, blur: 0, letterSpacing: 0, fontWeight: 900, translateX: 0, rotate: 0 }],
    stacktop: [{ t: 0.00, scale: 0.82, opacity: 0, translateY: -145, blur: 0, letterSpacing: 0, fontWeight: 200, translateX: 0, rotate: 0 }, { t: 0.42, scale: 1.00, opacity: 0.36, translateY: -115, blur: 0, letterSpacing: 0, fontWeight: 200, translateX: 0, rotate: 0 }, { t: 1.00, scale: 1.00, opacity: 0.36, translateY: -115, blur: 0, letterSpacing: 0, fontWeight: 200, translateX: 0, rotate: 0 }],
    stackbottom: [{ t: 0.00, scale: 0.82, opacity: 0, translateY: 145, blur: 0, letterSpacing: 0, fontWeight: 200, translateX: 0, rotate: 0 }, { t: 0.42, scale: 1.00, opacity: 0.36, translateY: 115, blur: 0, letterSpacing: 0, fontWeight: 200, translateX: 0, rotate: 0 }, { t: 1.00, scale: 1.00, opacity: 0.36, translateY: 115, blur: 0, letterSpacing: 0, fontWeight: 200, translateX: 0, rotate: 0 }],
  };
  return kf[t] || kf["elasticpop"];
}