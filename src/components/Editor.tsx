"use client";

import { Player } from "@remotion/player";
import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, Download, Play, Pause, RefreshCcw, Sparkles, Smartphone, Monitor, Maximize2 } from "lucide-react";
import { Button } from "./ui/Button";
import { ScrollaComposition, VideoBlueprint, calculateTotalFrames } from "@/remotion/Composition";

interface EditorProps {
  data: VideoBlueprint;
  audioUrl?: string | null;
  onBack: () => void;
}

export function Editor({ data, audioUrl, onBack }: EditorProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [viewMode, setViewMode] = useState<"phone" | "landscape">("phone");
  const playerRef = useRef<any>(null);

  // Inject the audio URL into the data for Remotion
  const remotionData = {
    ...data,
    audioUrl: audioUrl || undefined
  };

  const togglePlay = () => {
    if (isPlaying) playerRef.current?.pause();
    else playerRef.current?.play();
    setIsPlaying(!isPlaying);
  };

  const handleExport = (format: string) => {
    const link = document.createElement('a');
    link.href = '#';
    link.onclick = (e) => {
      e.preventDefault();
      alert(`Exporting as ${format}... In a real SaaS, this would trigger a cloud render. For this MVP, you can record your screen or preview here!`);
    };
    link.click();
  };

  const handleFullscreen = () => {
    if (playerRef.current) {
      playerRef.current.requestFullscreen();
    }
  };

  const totalFrames = calculateTotalFrames(data, 30);

  const getDimensions = () => {
    return viewMode === "phone" 
      ? { width: 1080, height: 1920, aspect: "aspect-[9/16]", containerHeight: "h-[75vh] md:h-[80vh]", frame: "border-8" }
      : { width: 1920, height: 1080, aspect: "aspect-[16/9]", containerHeight: "h-[45vh] md:h-[60vh]", frame: "border-[12px]" };
  };

  const currentDim = getDimensions();

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Navbar */}
      <nav className="h-20 bg-white border-b border-slate-100 flex items-center justify-between px-8 sticky top-0 z-20">
        <div className="flex items-center gap-6">
          <button
            onClick={onBack}
            className="p-2 hover:bg-slate-50 rounded-xl transition-colors text-slate-500 hover:text-slate-900"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-gradient-brand rounded-xl flex items-center justify-center shadow-lg rotate-6">
              <Sparkles className="w-4 h-4 text-white fill-white" />
            </div>
            <span className="text-xl font-black text-slate-900">Scrolla Studio</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden md:flex bg-slate-100 p-1 rounded-2xl mr-4">
            <button
              onClick={() => setViewMode("phone")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                viewMode === "phone" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
              }`}
            >
              <Smartphone className="w-4 h-4" />
              Phone View
            </button>
            <button
              onClick={() => setViewMode("landscape")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                viewMode === "landscape" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
              }`}
            >
              <Monitor className="w-4 h-4" />
              Landscape View
            </button>
          </div>

          <Button variant="outline" size="md" onClick={() => onBack()} className="hidden md:flex items-center gap-2">
            <RefreshCcw className="w-4 h-4" />
            Remix
          </Button>
          <Button onClick={() => handleExport("MP4")} className="flex items-center gap-3 bg-slate-900 shadow-xl shadow-slate-200">
            <Download className="w-4 h-4" />
            Download Ad
          </Button>
        </div>
      </nav>

      <main className="flex-1 flex flex-col md:flex-row items-center justify-center p-8 gap-12 overflow-hidden bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-white via-slate-50 to-slate-100">
        {/* Left Sidebar: AI Design Logic */}
        <motion.div 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="hidden lg:flex flex-col gap-6 w-80 p-6 glass-card rounded-3xl z-10 max-h-[80vh] overflow-y-auto"
        >
          <div className="space-y-1">
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest leading-none">AI Design Strategy</h3>
            <p className="text-slate-900 font-bold text-sm">{data.meta?.style || "Dynamic Kinetic Ad generated based on prompt."}</p>
          </div>
          
          <div className="space-y-4">
            <div className="p-4 bg-white/50 border border-white/50 rounded-2xl space-y-2">
              <p className="text-xs font-bold text-brand-purple flex items-center gap-2">
                <span className="w-1.5 h-1.5 bg-brand-purple rounded-full" /> TYPOGRAPHY
              </p>
              <p className="text-sm text-slate-600 font-medium italic">Selected <span className="font-bold">"{data.theme?.fontFamily || "Bebas Neue"}"</span> based on creative direction.</p>
            </div>
            
            <div className="p-4 bg-white/50 border border-white/50 rounded-2xl space-y-2">
              <p className="text-xs font-bold text-brand-blue flex items-center gap-2">
                <span className="w-1.5 h-1.5 bg-brand-blue rounded-full" /> TIMING & RHYTHM
              </p>
              <p className="text-sm text-slate-600 font-medium">BPM set to {data.meta?.bpm || 120} for sync. Expected total length: {data.meta?.totalDurationMs ? Math.round(data.meta.totalDurationMs / 1000) : 15}s.</p>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-tighter">
            Target Dimensions: {currentDim.width} x {currentDim.height}
          </div>
        </motion.div>

        <div className="relative group max-w-full w-full md:w-auto">
          {/* Mockup Frame */}
          <motion.div 
            layout
            transition={{ type: "spring", stiffness: 200, damping: 25 }}
            className={`relative overflow-hidden rounded-[2.5rem] shadow-[0_50px_100px_-20px_rgba(0,0,0,0.25)] bg-slate-900 ${currentDim.aspect} ${currentDim.containerHeight} ${currentDim.frame} border-slate-900 mx-auto transition-all`}
          >
            <Player
              ref={playerRef}
              component={ScrollaComposition as any}
              durationInFrames={totalFrames}
              compositionWidth={currentDim.width}
              compositionHeight={currentDim.height}
              fps={30}
              inputProps={{
                blueprint: data,
                audioUrl: remotionData.audioUrl
              }}
              style={{
                width: "100%",
                height: "100%",
              }}
              controls={false}
              autoPlay
              loop
            />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="absolute -bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-4 px-6 py-4 bg-slate-900 text-white rounded-2xl shadow-2xl z-20 min-w-[300px]"
          >
            <button onClick={togglePlay} className="p-2 hover:text-brand-pink transition-colors">
              {isPlaying ? <Pause className="w-6 h-6 fill-white" /> : <Play className="w-6 h-6 fill-white" />}
            </button>
            <div className="flex-1 h-1.5 bg-slate-700 rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-gradient-brand bg-size-200 animate-gradient"
                animate={{ width: isPlaying ? "100%" : "0%" }}
                transition={{ duration: totalFrames / 30, ease: "linear" }}
              />
            </div>
            <span className="text-[10px] font-black font-mono opacity-50 bg-white/10 px-2 py-1 rounded">
              {viewMode === "phone" ? "9:16" : "16:9"}
            </span>
            <button onClick={handleFullscreen} className="p-2 hover:text-brand-blue transition-colors ml-2">
              <Maximize2 className="w-5 h-5 text-slate-400 hover:text-white" />
            </button>
          </motion.div>
        </div>

        {/* Floating View Controls for Mobile */}
        <div className="md:hidden fixed bottom-24 left-1/2 -translate-x-1/2 flex bg-white p-1 rounded-2xl shadow-xl border border-slate-100">
           <button onClick={() => setViewMode("phone")} className={`p-3 rounded-xl transition-all ${viewMode === "phone" ? "bg-slate-900 text-white" : "text-slate-400"}`}>
             <Smartphone className="w-5 h-5" />
           </button>
           <button onClick={() => setViewMode("landscape")} className={`p-3 rounded-xl transition-all ${viewMode === "landscape" ? "bg-slate-900 text-white" : "text-slate-400"}`}>
             <Monitor className="w-5 h-5" />
           </button>
        </div>
      </main>
    </div>
  );
}
