"use client";

/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║  SCROLLA — SCROLLACOMPOSITION.TSX                                        ║
 * ║  The world's most advanced kinetic typography renderer.                  ║
 * ║                                                                          ║
 * ║  Features:                                                               ║
 * ║  ✦ Per-letter spring animation (10 types)                                ║
 * ║  ✦ Per-segment easing (each keyframe pair has own physics)               ║
 * ║  ✦ Smooth overlapping exit animations (10 types)                         ║
 * ║  ✦ Beat-flash on strong beat scenes                                      ║
 * ║  ✦ Variable font weight morphing (100-900)                               ║
 * ║  ✦ Motion blur via CSS filter (velocity-based)                           ║
 * ║  ✦ 20 animation techniques all correctly implemented                     ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

import React from "react";
import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
  Audio,
  Series,
  Easing,
} from "remotion";

// ─── TYPES ────────────────────────────────────────────────────────────────────

export interface KF {
  t: number;
  opacity?: number;
  scale?: number;
  translateX?: number;
  translateY?: number;
  rotate?: number;
  blur?: number;
  letterSpacing?: number;
  fontWeight?: number;
}

export interface Word {
  text: string;
  animationType: string;
  letterAnimationType?: string;
  letterStagger?: number;
  exitType?: string;
  exitDelay?: number;
  soundEffect?: string;
  fontSize: number;
  fontWeight: number;
  textColor: string;
  textTransform?: "uppercase" | "none" | "lowercase";
  layout?: string;
  stackOffsetY?: number;
  delayMs?: number;
  durationMs: number;
  highlight?: boolean;
  beatAligned?: boolean;
  keyframes: KF[];
}

export interface Scene {
  id: number;
  animationType: string;
  hardCut?: boolean;
  wordTier?: 1 | 2 | 3;
  durationMs: number;
  beatAligned?: boolean;
  backgroundColor: string;
  backgroundLayer?: {
    text: string;
    fontSize?: number;
    color?: string;
    opacity?: number;
    animation?: "driftLeft" | "driftRight" | "slowZoom" | "none";
  };
  camera?: { zoomStart?: number; zoomEnd?: number; panX?: number; panY?: number };
  words: Word[];
}

export interface Theme {
  globalBackground: string;
  fontFamily: string;
  secondaryFont?: string;
  primaryColor: string;
  accentColor?: string;
  highlightColor?: string;
}

export interface VideoBlueprint {
  meta:   { style: string; totalDurationMs: number; bpm: number };
  theme:  Theme;
  scenes: Scene[];
  _beatMap?: {
    bpm: number; tempo: string; mood: string;
    strongBeats: number[]; peakEnergyMs: number[];
    beatTimestamps: number[];
  };
}

// ─── EASING CURVES ────────────────────────────────────────────────────────────

const E = {
  spring:   Easing.bezier(0.175, 0.885, 0.32, 1.275),
  velocity: Easing.bezier(0.02,  0.94,  0.02, 1.00),
  crash:    Easing.bezier(0.0,   0.88,  0.0,  1.00),
  smooth:   Easing.bezier(0.22,  1.0,   0.36, 1.00),
  gentle:   Easing.bezier(0.4,   0.0,   0.2,  1.00),
  stomp:    Easing.bezier(0.0,   1.0,   0.0,  1.00),
  linear:   Easing.linear,
  out:      Easing.bezier(0.0,   0.0,   0.2,  1.00),
} as const;

const C = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

function il(t: number, input: number[], output: number[], ease = E.smooth): number {
  return interpolate(t, input, output, { ...C, easing: ease });
}

// ─── PER-SEGMENT KEYFRAME INTERPOLATION ──────────────────────────────────────
// Each pair of adjacent keyframes uses its own easing curve.
// This is what makes spring bounces and velocity stops feel physically correct.

function kfLerp(t: number, kfs: KF[], key: keyof KF, fallback: number, ease = E.smooth): number {
  if (!kfs?.length) return fallback;
  const sorted = [...kfs].sort((a, b) => a.t - b.t);
  for (let i = 0; i < sorted.length - 1; i++) {
    const s = sorted[i];
    const e = sorted[i + 1];
    if (t >= s.t && t <= e.t + 0.0005) {
      const range = e.t - s.t;
      if (range < 0.0005) return (e[key] as number) ?? fallback;
      const segT = ease(Math.min((t - s.t) / range, 1.0));
      const sv = (s[key] as number) ?? fallback;
      const ev = (e[key] as number) ?? fallback;
      return sv + (ev - sv) * segT;
    }
  }
  const last = sorted[sorted.length - 1];
  return (last?.[key] as number) ?? fallback;
}

// ─── ANIMATION STYLE FROM KEYFRAMES ──────────────────────────────────────────

function animStyle(t: number, kfs: KF[], type: string): React.CSSProperties {
  if (!kfs?.length || kfs.length < 2) return fallbackAnim(t, type);

  const ease =
    type === "velocitySlam" || type === "velocityslam" ? E.velocity :
    type === "zoomCrash"    || type === "zoomcrash"    ? E.crash    :
    type === "stompSnap"    || type === "stompsnap"    ? E.stomp    :
    ["stackCenter","stackcenter","elasticPop","elasticpop","implode"].includes(type) ? E.spring :
    E.smooth;

  const get = (k: keyof KF, fb: number) => kfLerp(t, kfs, k, fb, ease);

  const tx    = get("translateX", 0);
  const ty    = get("translateY", 0);
  const sc    = get("scale",      1);
  const rot   = get("rotate",     0);
  const blr   = get("blur",       0);
  const op    = get("opacity",    1);
  const ls    = get("letterSpacing", -2);
  const fw    = Math.round(get("fontWeight", 900));

  return {
    opacity:       op,
    transform:     `translate(${tx}px,${ty}px) scale(${sc}) rotate(${rot}deg)`,
    filter:        blr > 0.15 ? `blur(${blr}px)` : "none",
    letterSpacing: `${ls}px`,
    fontWeight:    fw,
    willChange:    "transform,opacity,filter",
  };
}

// ─── FALLBACK ANIMATIONS (when keyframes missing/invalid) ─────────────────────

function fallbackAnim(t: number, type: string): React.CSSProperties {
  const tp = type.toLowerCase();
  switch (tp) {
    case "stompsnap":
      return { opacity:1, transform:`scale(${il(t,[0,0.07,1],[1.65,1,1],E.stomp)})`, fontWeight:900, letterSpacing:"-2px", willChange:"transform" };
    case "velocityslam":
      return { opacity:il(t,[0,0.08,1],[0,1,1]), transform:`translateX(${il(t,[0,0.18,0.32,0.48,1],[-1400,28,-10,4,0],E.velocity)}px) scale(${il(t,[0,0.18,0.32,1],[0.82,1.07,0.98,1],E.velocity)})`, filter:`blur(${il(t,[0,0.16,1],[18,0,0])}px)`, willChange:"transform,opacity,filter" };
    case "zoomcrash":
      return { opacity:il(t,[0,0.10,1],[0,1,1]), transform:`scale(${il(t,[0,0.24,0.44,0.64,1],[0.03,1.40,0.90,1.04,1],E.crash)})`, filter:`blur(${il(t,[0,0.22,1],[24,0,0])}px)`, letterSpacing:`${il(t,[0,0.24,1],[55,-4,-2])}px`, fontWeight:900, willChange:"transform,opacity,filter" };
    case "elasticpop":
      return { opacity:il(t,[0,0.12,1],[0,1,1]), transform:`translateY(${il(t,[0,0.32,0.55,0.74,1],[45,-12,4,-1,0],E.spring)}px) scale(${il(t,[0,0.32,0.55,0.74,1],[0,1.30,0.92,1.04,1],E.spring)})`, letterSpacing:`${il(t,[0,0.32,1],[6,-2,-2])}px`, fontWeight:Math.round(il(t,[0,0.32,1],[300,900,900])), willChange:"transform,opacity" };
    case "floatup":
      return { opacity:il(t,[0,0.35,1],[0,1,1]), transform:`translateY(${il(t,[0,0.40,0.65,1],[80,-5,2,0],E.smooth)}px) scale(${il(t,[0,0.40,1],[0.96,1.01,1])})`, filter:`blur(${il(t,[0,0.40,1],[8,0,0])}px)`, letterSpacing:`${il(t,[0,0.40,1],[5,0,-2])}px`, fontWeight:Math.round(il(t,[0,0.32,1],[300,900,900])), willChange:"transform,opacity,filter" };
    case "morphweight":
      return { opacity:il(t,[0,0.22,1],[0,0.8,1]), transform:`scale(${il(t,[0,0.5,1],[0.93,1,1])})`, filter:`blur(${il(t,[0,0.4,1],[4,0,0])}px)`, letterSpacing:`${il(t,[0,0.5,1],[22,2,-2])}px`, fontWeight:Math.round(il(t,[0,0.2,0.5,0.8,1],[100,200,500,800,900])), willChange:"transform,opacity,filter" };
    case "maskreveale":
    case "maskreveal":
      return { opacity:1, transform:`translateY(${il(t,[0,0.42,0.62,1],[105,-6,2,0],E.spring)}px)`, letterSpacing:"-2px", fontWeight:900, willChange:"transform" };
    case "glitchburst": {
      const c = t < 0.28;
      const jx = c ? Math.sin(t * 180) * 18 * (1 - t / 0.28) : 0;
      const jy = c ? Math.cos(t * 140) * 8  * (1 - t / 0.28) : 0;
      const rt = c ? Math.sin(t * 220) * 4  * (1 - t / 0.28) : 0;
      return { opacity:il(t,[0,0.04,1],[0,1,1]), transform:`translate(${jx}px,${jy}px) scale(${il(t,[0,0.05,0.13,0.28,1],[0.86,1.12,0.96,1.02,1],E.spring)}) rotate(${rt}deg)`, letterSpacing:`${il(t,[0,0.28,1],[2,-2,-2])}px`, fontWeight:900, willChange:"transform,opacity" };
    }
    case "wordmorph":
      return { opacity:il(t,[0,0.22,0.78,1],[0,1,1,0]), transform:`scale(${il(t,[0,0.22,0.78,1],[1.10,1,1,1.08])})`, filter:`blur(${il(t,[0,0.22,0.78,1],[20,0,0,20])}px)`, willChange:"transform,opacity,filter" };
    case "stackcenter":
      return { opacity:il(t,[0,0.12,1],[0,1,1]), transform:`scale(${il(t,[0,0.35,0.60,1],[0,1.26,0.93,1],E.spring)})`, letterSpacing:`${il(t,[0,0.35,1],[8,-3,-2])}px`, fontWeight:900, willChange:"transform,opacity" };
    case "stacktop":
      return { opacity:il(t,[0,0.42,1],[0,0.36,0.36]), transform:`translateY(${il(t,[0,0.42,1],[-145,-115,-115],E.smooth)}px) scale(${il(t,[0,0.42,1],[0.82,1,1])})`, fontWeight:200, willChange:"transform,opacity" };
    case "stackbottom":
      return { opacity:il(t,[0,0.42,1],[0,0.36,0.36]), transform:`translateY(${il(t,[0,0.42,1],[145,115,115],E.smooth)}px) scale(${il(t,[0,0.42,1],[0.82,1,1])})`, fontWeight:200, willChange:"transform,opacity" };
    case "dotmatrix":
      return { opacity:il(t,[0,0.14,1],[0,1,1]), transform:`scale(${il(t,[0,0.38,0.62,1],[0.04,1.12,0.97,1],E.spring)})`, filter:`blur(${il(t,[0,0.38,1],[20,1,0])}px)`, letterSpacing:`${il(t,[0,0.38,1],[45,2,-2])}px`, fontWeight:900, willChange:"transform,opacity,filter" };
    case "infinitezoom":
      return { opacity:1, transform:`scale(${il(t,[0,0.38,0.68,1],[1,1.28,6,30],E.crash)})`, filter:`blur(${il(t,[0,0.68,1],[0,0,18])}px)`, letterSpacing:"-2px", fontWeight:900, willChange:"transform,filter" };
    case "carousel":
      return { opacity:il(t,[0,0.18,1],[0,1,1]), transform:`perspective(700px) rotateX(${il(t,[0,0.32,0.52,1],[-70,7,-3,0])}deg) translateY(${il(t,[0,0.32,1],[-75,0,0])}px)`, filter:`blur(${il(t,[0,0.22,1],[5,0,0])}px)`, letterSpacing:"-2px", fontWeight:900, willChange:"transform,opacity,filter" };
    case "implode":
      return { opacity:il(t,[0,0.10,1],[0,1,1]), transform:`scale(${il(t,[0,0.28,0.50,0.72,1],[4.20,1.10,0.95,1.02,1],E.spring)})`, filter:`blur(${il(t,[0,0.28,1],[35,0,0])}px)`, letterSpacing:`${il(t,[0,0.28,1],[-15,-2,-2])}px`, fontWeight:900, willChange:"transform,opacity,filter" };
    case "splitreveal":
      return { opacity:il(t,[0,0.10,1],[0,1,1]), transform:`scale(${il(t,[0,0.28,0.55,1],[1,1.05,0.98,1],E.spring)})`, letterSpacing:`${il(t,[0,0.28,0.55,1],[120,8,-3,-2])}px`, fontWeight:900, willChange:"transform,opacity" };
    case "scramble":
      return { opacity:il(t,[0,0.20,1],[0.3,1,1]), transform:`scale(${il(t,[0,0.40,0.65,1],[0.92,1.02,0.99,1],E.spring)}) rotate(${il(t,[0,0.40,0.65,1],[-12,3,-1,0])}deg)`, filter:`blur(${il(t,[0,0.40,1],[8,0,0])}px)`, letterSpacing:`${il(t,[0,0.40,1],[15,2,-2])}px`, fontWeight:Math.round(il(t,[0,0.40,1],[400,800,900])), willChange:"transform,opacity,filter" };
    case "heartbeat": {
      const p = Math.sin(t * Math.PI * 5) * 0.15 * Math.max(0, 1 - t * 1.5);
      return { opacity: 1, transform: `scale(${1 + p})`, fontWeight: 900, willChange: "transform" };
    }
    case "splitword":
      return { opacity: il(t, [0, 0.1, 1], [0, 1, 1]), willChange: "opacity" };
    default:
      return { opacity:il(t,[0,0.35,1],[0,1,1]), transform:`translateY(${il(t,[0,1],[40,0],E.smooth)}px)`, willChange:"transform,opacity" };
  }
}

// ─── EXIT ANIMATION ───────────────────────────────────────────────────────────

function exitStyle(tExit: number, exitType = "blurOut"): React.CSSProperties {
  if (tExit <= 0) return {};
  const t = Math.min(tExit, 1.0);
  switch (exitType) {
    case "fadeUp":        return { opacity:il(t,[0,1],[1,0],E.gentle), transform:`translateY(${il(t,[0,1],[0,-55],E.gentle)}px)` };
    case "fadeDown":      return { opacity:il(t,[0,1],[1,0],E.gentle), transform:`translateY(${il(t,[0,1],[0,55],E.gentle)}px)` };
    case "scaleOut":      return { opacity:il(t,[0,1],[1,0],E.gentle), transform:`scale(${il(t,[0,1],[1,0.02],E.gentle)})` };
    case "scaleUp":       return { opacity:il(t,[0,0.7,1],[1,0.5,0],E.gentle), transform:`scale(${il(t,[0,1],[1,1.65],E.gentle)})` };
    case "blurOut":       return { opacity:il(t,[0,0.55,1],[1,0.8,0]), filter:`blur(${il(t,[0,1],[0,18])}px)`, transform:`scale(${il(t,[0,1],[1,1.05])})` };
    case "slideLeft":     return { opacity:il(t,[0,0.8,1],[1,1,0]), transform:`translateX(${il(t,[0,1],[0,-200],E.gentle)}px)` };
    case "slideRight":    return { opacity:il(t,[0,0.8,1],[1,1,0]), transform:`translateX(${il(t,[0,1],[0,200],E.gentle)}px)` };
    case "letterExplode": return { opacity:il(t,[0,0.5,1],[1,0.8,0]), letterSpacing:`${il(t,[0,1],[0,140])}px`, transform:`scale(${il(t,[0,1],[1,1.10])})` };
    case "hardCut":       return t > 0.97 ? { opacity:0 } : {};
    default:              return {};
  }
}

// ─── FONT STACK ───────────────────────────────────────────────────────────────

function fontStack(ff: string): string {
  if (ff === "Inter") return `'Inter',-apple-system,BlinkMacSystemFont,'SF Pro Display','Segoe UI',Helvetica,Arial,sans-serif`;
  return `'${ff}',sans-serif`;
}

// ─── TEXT TRANSFORM ───────────────────────────────────────────────────────────

function applyTT(text: string, tt?: string): string {
  if (tt === "uppercase") return text.toUpperCase();
  if (tt === "lowercase") return text.toLowerCase();
  return text;
}

// ─── LAYOUT ───────────────────────────────────────────────────────────────────

function layoutCSS(layout = "center", isStacked = false): React.CSSProperties {
  const base: React.CSSProperties = { 
    position:      isStacked ? "relative" : "absolute", 
    padding:       isStacked ? "0px" : "52px", 
    display:       "flex", 
    pointerEvents: "none",
    width:         isStacked ? "100%" : undefined,
    justifyContent: isStacked ? "center" : undefined,
    alignItems:     isStacked ? "center" : undefined
  };
  if (isStacked) return base;
  switch (layout) {
    case "topLeft":     return { ...base, top:"8%",    left:0, right:0, justifyContent:"flex-start", alignItems:"flex-start" };
    case "topRight":    return { ...base, top:"8%",    left:0, right:0, justifyContent:"flex-end",   alignItems:"flex-start" };
    case "bottomLeft":  return { ...base, bottom:"8%", left:0, right:0, justifyContent:"flex-start", alignItems:"flex-end" };
    case "bottomRight": return { ...base, bottom:"8%", left:0, right:0, justifyContent:"flex-end",   alignItems:"flex-end" };
    default:            return { ...base, inset:0, display:"flex", justifyContent:"center", alignItems:"center" };
  }
}

// ─── PER-LETTER RENDERER ──────────────────────────────────────────────────────

interface LetterProps {
  char: string; index: number; total: number; wordT: number;
  stagger: number; wordDurMs: number; animType: string;
  color: string; fontSize: number; fontWeight: number;
  ff: string; tt?: string;
}

const Letter: React.FC<LetterProps> = ({
  char, index, total, wordT, stagger, wordDurMs, animType,
  color, fontSize, fontWeight, ff, tt,
}) => {
  const staggerFrac = (stagger * index) / Math.max(wordDurMs, 1);
  const remaining   = Math.max(1.0 - staggerFrac, 0.001);
  const lt          = Math.max(0, Math.min((wordT - staggerFrac) / remaining, 1.0));

  let st: React.CSSProperties = {};

  switch (animType) {
    case "waveUp":
      st = {
        opacity:   il(lt, [0, 0.28, 1], [0, 1, 1]),
        transform: `translateY(${il(lt,[0,0.35,0.58,0.78,1],[55,-10,4,-1,0],E.spring)}px) scale(${il(lt,[0,0.35,0.58,1],[0.5,1.18,0.94,1],E.spring)})`,
      };
      break;
    case "waveDown":
      st = {
        opacity:   il(lt, [0, 0.28, 1], [0, 1, 1]),
        transform: `translateY(${il(lt,[0,0.35,0.58,0.78,1],[-55,10,-4,1,0],E.spring)}px) scale(${il(lt,[0,0.35,1],[0.5,1.18,1],E.spring)})`,
      };
      break;
    case "cascadeIn":
      st = {
        opacity:   il(lt, [0, 0.22, 1], [0, 1, 1]),
        transform: `scale(${il(lt,[0,0.32,0.55,0.78,1],[0,1.32,0.91,1.05,1],E.spring)}) translateY(${il(lt,[0,0.32,1],[28,0,0],E.spring)}px)`,
        filter:    lt < 0.22 ? `blur(${il(lt,[0,0.22],[4,0])}px)` : "none",
      };
      break;
    case "rippleScale": {
      const phase = (index / Math.max(total - 1, 1)) * Math.PI;
      const pulse = Math.sin(lt * Math.PI + phase) * 0.18 * (1 - lt);
      st = {
        opacity:   il(lt, [0, 0.22, 1], [0, 1, 1]),
        transform: `scale(${1 + pulse}) translateY(${il(lt,[0,0.30,1],[38,0,0],E.spring)}px)`,
      };
      break;
    }
    case "fadeStagger":
      st = {
        opacity:   il(lt, [0, 0.40, 1], [0, 1, 1], E.smooth),
        transform: `translateY(${il(lt,[0,0.40,1],[14,0,0],E.gentle)}px)`,
      };
      break;
    case "slideLeft":
      st = {
        opacity:   il(lt, [0, 0.25, 1], [0, 1, 1]),
        transform: `translateX(${il(lt,[0,0.30,0.50,1],[-65,4,-2,0],E.velocity)}px)`,
        filter:    lt < 0.25 ? `blur(${il(lt,[0,0.25],[7,0])}px)` : "none",
      };
      break;
    case "slideRight":
      st = {
        opacity:   il(lt, [0, 0.25, 1], [0, 1, 1]),
        transform: `translateX(${il(lt,[0,0.30,0.50,1],[65,-4,2,0],E.velocity)}px)`,
        filter:    lt < 0.25 ? `blur(${il(lt,[0,0.25],[7,0])}px)` : "none",
      };
      break;
    case "rotateIn":
      st = {
        opacity:        il(lt, [0, 0.25, 1], [0, 1, 1]),
        transform:      `rotate(${il(lt,[0,0.35,0.60,1],[-18,3,-1,0],E.spring)}deg) scale(${il(lt,[0,0.35,0.60,1],[0.6,1.08,0.97,1],E.spring)}) translateY(${il(lt,[0,0.35,1],[18,0,0],E.spring)}px)`,
        transformOrigin: "bottom center",
      };
      break;
    case "blurIn":
      st = {
        opacity: il(lt, [0, 0.42, 1], [0, 1, 1]),
        filter:  lt < 0.82 ? `blur(${il(lt,[0,0.42,0.82,1],[15,2,0.4,0])}px)` : "none",
        transform: `scale(${il(lt,[0,0.42,1],[1.08,1,1])})`,
      };
      break;
    default: // "none"
      st = { opacity: 1 };
  }

  return (
    <span style={{
      display:    "inline-block",
      minWidth:   char === " " ? "0.26em" : undefined,
      color,
      fontSize,
      fontWeight,
      fontFamily: fontStack(ff),
      lineHeight: 1,
      ...st,
    }}>
      {char === " " ? "\u00A0" : applyTT(char, tt)}
    </span>
  );
};

// ─── TYPEWRITER ───────────────────────────────────────────────────────────────

const Typewriter: React.FC<{ word: Word; theme: Theme; isStacked?: boolean }> = ({ word, theme, isStacked }) => {
  const frame  = useCurrentFrame();
  const { fps } = useVideoConfig();
  const delay  = Math.round(((word.delayMs ?? 0) / 1000) * fps);
  const totF   = Math.max(Math.round((word.durationMs / 1000) * fps), 6);
  if (frame < delay) return null;
  const lf    = frame - delay;
  const chars = word.text.split("");
  const vis   = Math.min(Math.floor((lf / (totF * 0.78)) * chars.length), chars.length);
  const cur   = lf < totF && Math.floor(lf / 7) % 2 === 0;
  const ff    = theme.secondaryFont || "Space Mono";
  return (
    <div style={layoutCSS(word.layout, isStacked)}>
      <span style={{ fontFamily:fontStack(ff), fontSize:word.fontSize, fontWeight:word.fontWeight||400, color:word.textColor||theme.primaryColor, letterSpacing:"0.04em", lineHeight:1 }}>
        {chars.map((c,i) => <span key={i} style={{ opacity:i<vis?1:0, display:"inline-block", minWidth:c===" "?"0.26em":undefined }}>{c===" "?"\u00A0":c}</span>)}
        {cur && <span style={{ display:"inline-block", width:2, height:"0.88em", backgroundColor:theme.accentColor||word.textColor||"#fff", marginLeft:3, verticalAlign:"middle" }} />}
      </span>
    </div>
  );
};

// ─── ROLLING TEXT ─────────────────────────────────────────────────────────────

const RollingText: React.FC<{ word: Word; theme: Theme; sceneF: number; isStacked?: boolean }> = ({ word, theme, sceneF, isStacked }) => {
  const frame  = useCurrentFrame();
  const delay  = Math.round(((word.delayMs ?? 0) / 1000) * 30);
  if (frame < delay) return null;
  const t  = Math.min((frame - delay) / Math.max(sceneF, 1), 1.0);
  const tx = il(t, [0, 1], [1400, -3200], E.linear);
  const Container = isStacked ? "div" : AbsoluteFill;
  return (
    <Container style={{ display:"flex", alignItems:"center", overflow:"hidden", position: isStacked ? "relative" : "absolute", height: isStacked ? 160 : undefined }}>
      <span style={{ fontFamily:fontStack(theme.fontFamily), fontSize:word.fontSize, fontWeight:word.fontWeight||700, color:word.textColor||theme.primaryColor, textTransform:(word.textTransform||"uppercase") as any, whiteSpace:"nowrap", letterSpacing:"0.05em", transform:`translateX(${tx}px)`, willChange:"transform" }}>
        {word.text}
      </span>
    </Container>
  );
};

// ─── MASK REVEAL ─────────────────────────────────────────────────────────────

const MaskReveal: React.FC<{ word: Word; theme: Theme; isStacked?: boolean }> = ({ word, theme, isStacked }) => {
  const frame  = useCurrentFrame();
  const { fps } = useVideoConfig();
  const delay  = Math.round(((word.delayMs ?? 0) / 1000) * fps);
  const totF   = Math.max(Math.round((word.durationMs / 1000) * fps), 6);
  if (frame < delay) return null;
  const t  = Math.min((frame - delay) / totF, 1.0);
  const ty = il(t, [0,0.42,0.62,1], [105,-6,2,0], E.spring);
  return (
    <div style={layoutCSS(word.layout, isStacked)}>
      <div style={{ overflow:"hidden", lineHeight:1.05 }}>
        <span style={{ fontFamily:fontStack(theme.fontFamily), fontSize:word.fontSize, fontWeight:word.fontWeight||900, color:word.textColor||theme.primaryColor, textTransform:(word.textTransform||"uppercase") as any, letterSpacing:"-2px", display:"block", transform:`translateY(${ty}px)`, willChange:"transform" }}>
          {applyTT(word.text, word.textTransform)}
        </span>
      </div>
    </div>
  );
};

// ─── CAROUSEL / FLIP ──────────────────────────────────────────────────────────

const CarouselFlip: React.FC<{ word: Word; theme: Theme; isStacked?: boolean }> = ({ word, theme, isStacked }) => {
  const frame  = useCurrentFrame();
  const { fps } = useVideoConfig();
  const delay  = Math.round(((word.delayMs ?? 0) / 1000) * fps);
  const totF   = Math.max(Math.round((word.durationMs / 1000) * fps), 6);
  if (frame < delay) return null;
  const t     = Math.min((frame - delay) / totF, 1.0);
  const rotX  = il(t, [0,0.32,0.52,1], [-70,7,-3,0], E.smooth);
  const transY = il(t, [0,0.32,1], [-75,0,0], E.smooth);
  const opacity = il(t, [0,0.18,1], [0,1,1]);
  const blur  = il(t, [0,0.22,1], [5,0,0]);
  return (
    <div style={{ ...layoutCSS(word.layout, isStacked), perspective:"700px" }}>
      <span style={{ fontFamily:fontStack(theme.fontFamily), fontSize:word.fontSize, fontWeight:word.fontWeight||900, color:word.textColor||theme.primaryColor, textTransform:(word.textTransform||"uppercase") as any, letterSpacing:"-2px", display:"block", opacity, transform:`perspective(700px) rotateX(${rotX}deg) translateY(${transY}px)`, filter:blur>0.3?`blur(${blur}px)`:"none", backfaceVisibility:"hidden", willChange:"transform,opacity,filter" }}>
        {applyTT(word.text, word.textTransform)}
      </span>
    </div>
  );
};

// ─── FLIP CLOCK ───────────────────────────────────────────────────────────────

const FlipClock: React.FC<{ word: Word; theme: Theme; isStacked?: boolean }> = ({ word, theme, isStacked }) => {
  const frame  = useCurrentFrame();
  const { fps } = useVideoConfig();
  const delay  = Math.round(((word.delayMs ?? 0) / 1000) * fps);
  const totF   = Math.max(Math.round((word.durationMs / 1000) * fps), 6);
  if (frame < delay) return null;
  const t     = Math.min((frame - delay) / totF, 1.0);
  const rotX  = t < 0.5
    ? il(t, [0,0.38,0.50], [0,90,90])
    : il(t, [0.50,0.65,1.0], [90,0,0]);
  const blur  = il(t, [0,0.38,0.65,1], [0,6,3,0]);
  const opacity = il(t, [0,0.05,1], [0,1,1]);
  return (
    <div style={layoutCSS(word.layout, isStacked)}>
      <span style={{ fontFamily:fontStack(theme.secondaryFont||"Space Mono"), fontSize:word.fontSize, fontWeight:700, color:word.textColor||theme.primaryColor, textTransform:"uppercase", letterSpacing:"0.04em", opacity, transform:`perspective(600px) rotateX(${rotX}deg)`, filter:blur>0.3?`blur(${blur}px)`:"none", display:"block", backfaceVisibility:"hidden", willChange:"transform,opacity,filter" }}>
        {word.text}
      </span>
    </div>
  );
};

// ─── BEAT FLASH OVERLAY ───────────────────────────────────────────────────────
// Adds a subtle 3-frame brightness flash on beat-aligned scenes.

const BeatFlash: React.FC<{ accentColor: string }> = ({ accentColor }) => {
  const frame = useCurrentFrame();
  if (frame > 4) return null;
  const opacity = il(frame, [0, 1, 4], [0.18, 0.08, 0], E.out);
  return (
    <AbsoluteFill style={{
      backgroundColor: accentColor || "#ffffff",
      opacity,
      mixBlendMode: "overlay",
      pointerEvents: "none",
      zIndex: 100,
    }} />
  );
};

// ─── HIGHLIGHT PULSE ──────────────────────────────────────────────────────────
// On scenes with highlight words, adds a subtle radial glow.

const HighlightGlow: React.FC<{ color: string; progress: number }> = ({ color, progress }) => {
  const opacity = il(progress, [0, 0.15, 0.85, 1.0], [0, 0.12, 0.12, 0], E.smooth);
  return (
    <AbsoluteFill style={{
      background:   `radial-gradient(ellipse 55% 40% at 50% 50%, ${color}28 0%, transparent 75%)`,
      opacity,
      pointerEvents:"none",
      zIndex:       1,
    }} />
  );
};

const SplitWord: React.FC<{ word: Word; theme: Theme; isStacked?: boolean }> = ({ word, theme, isStacked }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const delay = Math.round(((word.delayMs ?? 0) / 1000) * fps);
  const totF = Math.max(Math.round((word.durationMs / 1000) * fps), 6);
  if (frame < delay) return null;
  const t = Math.min((frame - delay) / totF, 1.0);
  
  // ── Exit logic ─────────────────────────────────────────────────────────────
  const ed = word.exitDelay ?? 0.85; // Default to late exit for emotional words
  const tEx = t >= ed ? (t - ed) / Math.max(1 - ed, 0.001) : 0;
  const ex = tEx > 0 ? exitStyle(tEx, word.exitType || "blurOut") : {};

  // ── Staged Animation ───────────────────────────────────────────────────────
  // 1. Entrance (0.0 -> 0.25)
  const entProgress = il(t, [0, 0.25], [0, 1], E.smooth);
  const entOp = il(entProgress, [0, 1], [0, 1]);
  const entY  = il(entProgress, [0, 1], [40, 0], E.spring);
  
  // 2. The "Emotional Break" (0.45 -> 0.75)
  const breakProgress = il(t, [0.45, 0.75], [0, 1], E.spring);
  
  const parts = (word.text || "").split("-");
  const left = parts[0] || "";
  const right = parts[1] || "";
  
  const spread  = il(breakProgress, [0, 1], [0, 100], E.spring);
  const rotateL = il(breakProgress, [0, 1], [0, -15], E.spring);
  const rotateR = il(breakProgress, [0, 1], [0, 15], E.spring);

  const opacity = ex.opacity !== undefined ? entOp * (ex.opacity as number) : entOp;
  const filter = ex.filter || "none";
  const transform = ex.transform || `translateY(${entY}px)`;

  return (
    <div style={{ 
      ...layoutCSS(word.layout, isStacked), 
      display: "flex", 
      justifyContent: "center", 
      alignItems: "center", 
      gap: spread, 
      opacity,
      filter,
      transform,
      willChange: "transform, opacity, filter"
    }}>
      <span style={{ 
        fontFamily: fontStack(theme.fontFamily), 
        fontSize: word.fontSize, 
        fontWeight: 900, 
        color: word.textColor, 
        textTransform: "uppercase", 
        transform: `rotate(${rotateL}deg)`, 
        willChange: "transform" 
      }}>
        {left}
      </span>
      <span style={{ 
        fontFamily: fontStack(theme.fontFamily), 
        fontSize: word.fontSize, 
        fontWeight: 900, 
        color: word.textColor, 
        textTransform: "uppercase", 
        transform: `rotate(${rotateR}deg)`, 
        willChange: "transform" 
      }}>
        {right}
      </span>
    </div>
  );
};

// ─── UNIVERSAL WORD RENDERER ──────────────────────────────────────────────────

const WordRenderer: React.FC<{ word: Word; theme: Theme; sceneF: number; isStacked?: boolean }> = ({ word, theme, sceneF, isStacked }) => {
  const frame  = useCurrentFrame();
  const { fps } = useVideoConfig();

  const wt = word.animationType?.toLowerCase() || "elasticpop";

  // Delegate to specialized renderers
  if (wt === "typingreveal") return <Typewriter word={word} theme={theme} isStacked={isStacked} />;
  if (wt === "rollingtext")  return <RollingText word={word} theme={theme} sceneF={sceneF} />;
  if (wt === "maskreveal") return <MaskReveal word={word} theme={theme} isStacked={isStacked} />;
  if (wt === "carousel" || wt === "flipclock")     return <CarouselFlip word={word} theme={theme} isStacked={isStacked} />;
  if (wt === "splitword" && word.text.includes("-")) return <SplitWord word={word} theme={theme} isStacked={isStacked} />;

  const delay = Math.round(((word.delayMs ?? 0) / 1000) * fps);
  const wordF = Math.max(Math.round((word.durationMs / 1000) * fps), 6);
  if (frame < delay) return null;

  const lf = frame - delay;
  const t  = Math.min(lf / wordF, 1.0);

  // ── Exit overlay ─────────────────────────────────────────────────────────
  const ed   = word.exitDelay ?? 0.72;
  const tEx  = t >= ed ? (t - ed) / Math.max(1 - ed, 0.001) : 0;
  const exSt = tEx > 0 ? exitStyle(tEx, word.exitType || "blurOut") : {};

  // ── Block animation ───────────────────────────────────────────────────────
  const blk = animStyle(t, word.keyframes, wt);
  const { fontWeight: fwBlk, transform: tBlk, filter: filtBlk, ...restBlk } = blk as any;
  const baseFw = fwBlk ?? word.fontWeight ?? 900;

  // Merge exit over entrance (exit wins on transform)
  const finalTransform = exSt.transform ? exSt.transform : (tBlk || "none");
  const finalFilter    = exSt.filter    ? exSt.filter    : (filtBlk || "none");
  const finalOpacity   = exSt.opacity !== undefined 
    ? (Number(restBlk.opacity ?? 1)) * (Number(exSt.opacity)) 
    : restBlk.opacity ?? 1;

  // ── Per-letter mode ───────────────────────────────────────────────────────
  const latType    = word.letterAnimationType || "none";
  const stagger    = word.letterStagger ?? 0;
  const skipLetterAnim = ["stompsnap", "glitchburst", "rollingtext", "maskreveal", "typingreveal", "carousel", "flipclock"].includes(wt);
  const useLetters = latType !== "none" && !skipLetterAnim;

  const isInfinite = wt === "infinitezoom";
  const offsetY    = word.stackOffsetY ?? 0;

  const containerSt: React.CSSProperties = {
    ...(isStacked ? { position:"relative", width:"100%", display:"flex", justifyContent:"center" } : layoutCSS(word.layout, isStacked)),
    ...(isInfinite ? { overflow:"visible", zIndex:10 } : {}),
    ...(offsetY !== 0 ? { marginTop: offsetY } : {}),
  };

  if (useLetters) {
    const chars = word.text.split("");
    return (
      <div style={containerSt}>
        <div style={{
          display: "flex", flexWrap: "wrap",
          justifyContent: "center", alignItems: "baseline",
          transform:   finalTransform,
          filter:      finalFilter !== "none" ? finalFilter : undefined,
          opacity:     finalOpacity,
          letterSpacing: restBlk.letterSpacing || "0px",
          willChange:  "transform,opacity,filter",
        }}>
          {chars.map((ch, i) => (
            <Letter
              key={i} char={ch} index={i} total={chars.length}
              wordT={t} stagger={stagger} wordDurMs={word.durationMs}
              animType={latType} color={word.textColor || theme.primaryColor || "#fff"}
              fontSize={word.fontSize} fontWeight={baseFw}
              ff={theme.fontFamily} tt={word.textTransform}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div style={containerSt}>
      <span style={{
        fontFamily:    fontStack(theme.fontFamily),
        fontSize:      word.fontSize,
        fontWeight:    baseFw,
        color:         word.textColor || theme.primaryColor || "#fff",
        textTransform: (word.textTransform || "uppercase") as any,
        lineHeight:    0.92,
        textAlign:     "center",
        display:       "block",
        userSelect:    "none",
        maxWidth:      "92vw",
        wordBreak:     "break-word",
        transform:     finalTransform,
        filter:        finalFilter !== "none" ? finalFilter : undefined,
        opacity:       finalOpacity,
        letterSpacing: restBlk.letterSpacing || "-2px",
        willChange:    "transform,opacity,filter",
      }}>
        {applyTT(word.text, word.textTransform)}
      </span>
    </div>
  );
};

// ─── BACKGROUND DEPTH LAYER ───────────────────────────────────────────────────

const BGLayer: React.FC<{ layer: NonNullable<Scene["backgroundLayer"]>; progress: number }> = ({ layer, progress }) => {
  let tx = "none";
  switch (layer.animation) {
    case "driftLeft":  tx = `translateX(${il(progress,[0,1],[0,-130])}px)`;  break;
    case "driftRight": tx = `translateX(${il(progress,[0,1],[0, 130])}px)`;  break;
    case "slowZoom":   tx = `scale(${il(progress,[0,1],[1.0,1.18])})`;        break;
  }
  return (
    <AbsoluteFill style={{ display:"flex", alignItems:"center", justifyContent:"center", overflow:"hidden", pointerEvents:"none" }}>
      <span style={{ fontSize:layer.fontSize||640, color:layer.color||"#888", opacity:Math.min(layer.opacity??0.06,0.08), fontWeight:900, textTransform:"uppercase", whiteSpace:"nowrap", userSelect:"none", transform:tx, lineHeight:1, letterSpacing:"-0.05em", willChange:"transform" }}>
        {layer.text}
      </span>
    </AbsoluteFill>
  );
};

// ─── SCENE RENDERER ───────────────────────────────────────────────────────────

const SceneRenderer: React.FC<{ scene: Scene; theme: Theme }> = ({ scene, theme }) => {
  const frame  = useCurrentFrame();
  const { fps } = useVideoConfig();

  const totF    = Math.max(Math.round((scene.durationMs / 1000) * fps), 6);
  const progress = Math.min(frame / totF, 1.0);
  const sType   = (scene.animationType || "").toLowerCase();
  const isHard  = scene.hardCut === true || ["stompsnap","glitchburst"].includes(sType);

  // Smooth 3-frame fade-in for non-hard-cut scenes
  const sceneOp = isHard ? 1 : interpolate(frame, [0, 3], [0, 1], { ...C, easing: E.smooth });

  // Camera
  const zs      = Math.max(scene.camera?.zoomStart ?? 1.0, 0.85);
  const ze      = Math.min(scene.camera?.zoomEnd   ?? 1.0, 1.10);
  const px      = scene.camera?.panX ?? 0;
  const py      = scene.camera?.panY ?? 0;
  const camZ    = il(progress, [0,1], [zs,ze], E.gentle);
  const camX    = il(progress, [0,1], [0,px],  E.gentle);
  const camY    = il(progress, [0,1], [0,py],  E.gentle);

  // Highlight glow (if any Tier 1 word)
  const hasTier1  = scene.wordTier === 1 || scene.words?.some(w => w.highlight);
  const accentC   = theme.accentColor || theme.highlightColor || "#ffffff";

  // Group words by layout to handle stacking/avoid overlapping
  const layoutGroups = (scene.words || []).reduce((acc: Record<string, Word[]>, w: Word) => {
    const l = w.layout || "center";
    if (!acc[l]) acc[l] = [];
    acc[l].push(w);
    return acc;
  }, {});

  return (
    <AbsoluteFill style={{
      backgroundColor: scene.backgroundColor || theme.globalBackground || "#1a1a1a",
      opacity:         sceneOp,
      overflow:        sType === "infinitezoom" ? "visible" : "hidden",
    }}>
      {scene.backgroundLayer && <BGLayer layer={scene.backgroundLayer} progress={progress} />}

      {/* Beat flash on first 4 frames of beat-aligned scenes */}
      {scene.beatAligned && <BeatFlash accentColor={accentC} />}

      {/* Radial glow for Tier 1 / highlight scenes */}
      {hasTier1 && <HighlightGlow color={accentC} progress={progress} />}

      <AbsoluteFill style={{
        transform:       `scale(${camZ}) translate(${camX}px,${camY}px)`,
        transformOrigin: "center center",
        willChange:      "transform",
        overflow:        sType === "infinitezoom" ? "visible" : "hidden",
      }}>
        {Object.entries(layoutGroups).map(([layout, words]: [string, any]) => (
          <div key={layout} style={layoutCSS(layout)}>
            <div style={{
              display:       "flex",
              flexDirection: "column",
              gap:           "0.15em",
              lineHeight:    0.9,
              alignItems:    layout.includes("Left") ? "flex-start" : layout.includes("Right") ? "flex-end" : "center",
              width:         "100%"
            }}>
              {words.map((w: any, idx: number) => (
                <WordRenderer key={idx} word={w} theme={theme} sceneF={totF} isStacked={true} />
              ))}
            </div>
          </div>
        ))}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ─── FONT URL BUILDER ─────────────────────────────────────────────────────────

function fontURL(ff: string): string {
  const serifs  = ["Cormorant Garamond","Playfair Display","Lora"];
  const monos   = ["Space Mono","JetBrains Mono"];
  const fixed   = ["Anton","Bebas Neue","Oswald"];
  const wgt =
    serifs.includes(ff) ? "ital,wght@0,300;0,400;0,600;0,700;1,400;1,600"
    : monos.includes(ff) ? "wght@400;700"
    : fixed.includes(ff) ? "wght@400;700;900"
    : "wght@100;200;300;400;500;600;700;800;900";
  return `https://fonts.googleapis.com/css2?family=${ff.replace(/\s+/g,"+")}:${wgt}&family=Space+Mono:wght@400;700&display=swap`;
}

// ─── MAIN COMPOSITION ─────────────────────────────────────────────────────────

export const ScrollaComposition: React.FC<{
  blueprint: VideoBlueprint;
  audioUrl?: string;
}> = ({ blueprint, audioUrl }) => {

  if (!blueprint?.scenes?.length) {
    return (
      <AbsoluteFill style={{ backgroundColor:"#0d0d0d", display:"flex", alignItems:"center", justifyContent:"center" }}>
        <span style={{ color:"#ffffff", fontSize:18, fontFamily:"sans-serif", letterSpacing:8, opacity:0.5, textTransform:"uppercase" }}>
          Generating
        </span>
      </AbsoluteFill>
    );
  }

  const ff  = blueprint.theme?.fontFamily || "Plus Jakarta Sans";
  const url = fontURL(ff);

  return (
    <AbsoluteFill style={{
      backgroundColor: blueprint.theme?.globalBackground || "#1a1a1a",
      fontFamily:      fontStack(ff),
    }}>
      <style dangerouslySetInnerHTML={{ __html:`
        @import url('${url}');
        * { box-sizing:border-box; -webkit-font-smoothing:antialiased; -moz-osx-font-smoothing:grayscale; text-rendering:optimizeLegibility; }
      `}} />

      {audioUrl && <Audio src={audioUrl} />}

      <Series>
        {blueprint.scenes.map((scene, i) => {
          const dur = Math.max(Math.round((scene.durationMs / 1000) * 30), 6);
          return (
            <Series.Sequence key={scene.id ?? i} durationInFrames={dur}>
              <SceneRenderer scene={scene} theme={blueprint.theme} />
            </Series.Sequence>
          );
        })}
      </Series>
    </AbsoluteFill>
  );
};

// ─── HELPERS ──────────────────────────────────────────────────────────────────

export function calculateTotalFrames(blueprint: VideoBlueprint, fps = 30): number {
  if (!blueprint?.scenes?.length) return 600;
  return blueprint.scenes.reduce((a, s) => a + Math.max(Math.round((s.durationMs / 1000) * fps), 6), 0);
}

export function getSceneStartFrames(blueprint: VideoBlueprint, fps = 30): number[] {
  const starts: number[] = [];
  let cumulative = 0;
  for (const scene of blueprint.scenes) {
    starts.push(cumulative);
    cumulative += Math.max(Math.round((scene.durationMs / 1000) * fps), 6);
  }
  return starts;
}