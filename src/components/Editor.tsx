"use client";

import { Player } from "@remotion/player";
import { useState, useRef } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, Download, RefreshCcw, Sparkles, Smartphone, Monitor, Wand2 } from "lucide-react";
import { Button } from "./ui/Button";
import { ScrollaComposition, VideoBlueprint, calculateTotalFrames } from "@/remotion/Composition";

interface EditorProps {
  data: VideoBlueprint;
  audioUrl?: string | null;
  onBack: () => void;
}

// Composition resolution and visible display-box dimensions
const MODES = {
  phone:     { compW: 1080, compH: 1920, boxW: 320, boxH: 568 },
  landscape: { compW: 1920, compH: 1080, boxW: 720, boxH: 405 },
} as const;

export function Editor({ data, audioUrl, onBack }: EditorProps) {
  const [viewMode, setViewMode] = useState<"phone" | "landscape">("phone");
  const playerRef = useRef<any>(null);

  const totalFrames = Math.max(calculateTotalFrames(data, 30), 1);
  const audioUrlSafe = audioUrl || undefined;

  const { compW, compH, boxW, boxH } = MODES[viewMode];

  // Scale the player's native resolution down to fit the visible box
  const scale = Math.min(boxW / compW, boxH / compH);

  const handleExport = () => {
    alert("Export triggered. In production this launches a cloud render job.");
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">

      {/* ── Navbar ── */}
      <nav className="h-20 bg-white border-b border-slate-100 flex items-center justify-between px-8 sticky top-0 z-20">
        <div className="flex items-center gap-6">
          <button
            onClick={onBack}
            className="p-2 hover:bg-slate-50 rounded-xl transition-colors text-slate-500 hover:text-slate-900"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg transform rotate-3">
              <Sparkles className="w-4 h-4 text-white fill-white" />
            </div>
            <span className="text-xl font-black text-slate-900">Scrolla Studio</span>
          </div>
        </div>

        <Button
          onClick={handleExport}
          className="flex items-center gap-2 bg-indigo-600 shadow-xl shadow-indigo-100"
        >
          <Download className="w-4 h-4" />
          Download Ad
        </Button>
      </nav>

      {/* ── Main ── */}
      <main className="flex-1 flex flex-col p-8 gap-8 overflow-y-auto">
        <div className="flex flex-col lg:flex-row gap-10 items-start justify-center">

          {/* ── LEFT: Video Preview ── */}
          <div className="flex flex-col items-center gap-5 flex-shrink-0">

            {/* Mode Toggle */}
            <div className="flex items-center gap-1 bg-white p-1.5 rounded-2xl border border-slate-100 shadow-sm">
              {(["phone", "landscape"] as const).map(mode => (
                <button
                  key={mode}
                  onClick={() => setViewMode(mode)}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all ${
                    viewMode === mode
                      ? "bg-indigo-600 text-white shadow-lg shadow-indigo-100"
                      : "text-slate-400 hover:text-slate-600"
                  }`}
                >
                  {mode === "phone" ? <Smartphone className="w-3.5 h-3.5" /> : <Monitor className="w-3.5 h-3.5" />}
                  {mode === "phone" ? "Phone" : "Landscape"}
                </button>
              ))}
            </div>

            {/* Device Frame — fixed pixel size, player scaled inside. */}
            {/* key=viewMode forces a full remount when switching modes, */}
            {/* otherwise Remotion keeps the old internal canvas dimensions. */}
            <div
              key={viewMode}
              style={{ width: boxW, height: boxH }}
              className="relative rounded-[2rem] border-8 border-slate-900 bg-slate-900 shadow-2xl overflow-hidden"
            >
              <div
                style={{
                  width:           compW,
                  height:          compH,
                  transform:       `scale(${scale})`,
                  transformOrigin: "top left",
                  position:        "absolute",
                  top:             0,
                  left:            0,
                }}
              >
                <Player
                  key={viewMode}
                  ref={playerRef}
                  component={ScrollaComposition as any}
                  durationInFrames={totalFrames}
                  compositionWidth={compW}
                  compositionHeight={compH}
                  fps={30}
                  inputProps={{ blueprint: data, audioUrl: audioUrlSafe }}
                  style={{ width: compW, height: compH, display: "block" }}
                  controls={false}
                  autoPlay
                  loop
                />
              </div>
            </div>

            <p className="text-[10px] font-black uppercase tracking-[0.25em] text-slate-300">
              {viewMode === "phone" ? "9:16 · Mobile / Story / Reels" : "16:9 · Desktop / Presentation"}
            </p>
          </div>

          {/* ── RIGHT: AI Director ── */}
          <div className="flex-1 max-w-lg space-y-8 w-full">
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="p-10 bg-white border border-slate-100 rounded-[2.5rem] shadow-sm space-y-8"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-indigo-600 text-white rounded-xl shadow-lg shadow-indigo-100">
                    <Wand2 className="w-5 h-5" />
                  </div>
                  <h3 className="text-2xl font-black text-slate-900 tracking-tight">AI Director</h3>
                </div>
                <p className="text-sm text-slate-400 font-medium pl-1">
                  Fine-tune your ad using natural language.
                </p>
              </div>

              <div className="space-y-4">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="e.g. 'Faster cuts' or 'Dark neon theme'"
                    className="w-full px-7 py-5 bg-slate-50 border-2 border-transparent rounded-2xl focus:border-indigo-400 focus:bg-white outline-none transition-all font-semibold text-slate-700 placeholder:text-slate-300"
                  />
                  <button className="absolute right-3 top-3 bottom-3 px-6 bg-indigo-600 text-white rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-indigo-700 transition-all shadow shadow-indigo-200">
                    Apply
                  </button>
                </div>
                <div className="flex flex-wrap gap-4 pl-1">
                  {["Faster", "Vibrant", "Minimal", "Cinematic"].map(tag => (
                    <button
                      key={tag}
                      className="text-[10px] font-black uppercase tracking-wider text-slate-400 hover:text-indigo-600 transition-colors"
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-8 border-t border-slate-50 grid grid-cols-2 gap-8">
                <div className="space-y-1.5">
                  <h4 className="text-[9px] font-black text-slate-300 uppercase tracking-[0.25em]">Typography</h4>
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-indigo-500" />
                    <p className="font-black text-slate-800 text-sm">{data.theme?.fontFamily || "—"}</p>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <h4 className="text-[9px] font-black text-slate-300 uppercase tracking-[0.25em]">Rhythm</h4>
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-emerald-500" />
                    <p className="font-black text-slate-800 text-sm">{data.meta?.bpm ?? "—"} BPM</p>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Stats footer */}
            <div className="flex items-center justify-between px-8 py-5 bg-white/80 rounded-3xl border border-slate-100 shadow-sm">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center border border-slate-100">
                  <RefreshCcw className="w-4 h-4 text-slate-400" />
                </div>
                <div>
                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Scenes</p>
                  <p className="font-black text-slate-900">{data.scenes?.length ?? 0} Generated</p>
                </div>
              </div>
              <Button
                onClick={handleExport}
                variant="outline"
                className="border-slate-200 text-slate-500 hover:bg-slate-50 font-black text-[10px] uppercase"
              >
                Save Project
              </Button>
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}
