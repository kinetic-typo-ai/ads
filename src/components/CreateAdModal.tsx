"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Wand2, Music, Type, Palette, Globe, Zap, Layout, ArrowRight, Sparkles as SparklesIcon, Command, ChevronLeft } from "lucide-react";
import { Button } from "./ui/Button";

interface CreateAdModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGenerate: (data: { 
    script?: string; 
    prompt?: string; 
    musicVibe?: string;
    url?: string;
    level: number;
    audioData?: string; 
    audioMimeType?: string;
    audioName?: string;
  }) => void;
}

const STYLES = [
  { id: "energy", name: "High Energy", icon: "⚡", prompt: "High energy stomp typography, fast motion, neon pulses" },
  { id: "minimal", name: "Minimal Lux", icon: "💎", prompt: "Minimalist ultra-premium typography, soft shadows, slow motion" },
  { id: "playful", name: "Playful Pop", icon: "🎨", prompt: "Bouncy playful typography, vibrant colors, split effects" },
  { id: "cinematic", name: "Modern Dark", icon: "🎬", prompt: "Dark cinematic typography, high contrast, elegant reveals" },
];

const TEMPLATES = [
  { id: "sale", name: "Flash Sale", icon: "🔥", script: "FLASH SALE! 50% OFF everything. Limited time only. Shop now!" },
  { id: "launch", name: "New Drop", icon: "🚀", script: "Something big is coming. The wait is over. Meet the new collection." },
  { id: "brand", name: "Story", icon: "✨", script: "Quality that matters. Craftsmanship that lasts. This is our story." },
];

export function CreateAdModal({ isOpen, onClose, onGenerate }: CreateAdModalProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [activeTab, setActiveTab] = useState<"url" | "brief" | "template" | "manual">("url");
  const [url, setUrl] = useState("");
  const [script, setScript] = useState("");
  const [prompt, setPrompt] = useState("");
  const [musicVibe, setMusicVibe] = useState("");
  const [selectedStyle, setSelectedStyle] = useState(STYLES[0]);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const handleAudioChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.size <= 4 * 1024 * 1024) setAudioFile(file);
    else if (file) alert("File too large (max 4MB)");
  };

  const handleNext = () => {
    if (activeTab === "url" && !url) return;
    if ((activeTab === "brief" || activeTab === "manual" || activeTab === "template") && !script) return;
    setStep(2);
  };

  const handleSubmit = async () => {
    setIsUploading(true);
    
    const sendData = (base64?: string) => {
      const level = activeTab === "url" ? 1 : activeTab === "brief" ? 2 : activeTab === "template" ? 3 : 5;
      onGenerate({ 
        script: activeTab === "url" ? undefined : script, 
        prompt: prompt || selectedStyle.prompt,
        musicVibe,
        url,
        level,
        audioData: base64,
        audioMimeType: audioFile?.type,
        audioName: audioFile?.name
      });
      setIsUploading(false);
    };

    if (audioFile) {
      const reader = new FileReader();
      reader.readAsDataURL(audioFile);
      reader.onload = () => {
        const base64Audio = (reader.result as string).split(",")[1];
        sendData(base64Audio);
      };
    } else {
      sendData();
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xl">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative w-full max-w-3xl bg-white rounded-[2rem] shadow-[0_40px_80px_-20px_rgba(0,0,0,0.2)] overflow-hidden flex flex-col max-h-[90vh]"
        >
          {/* Subtle Top Accent */}
          <div className="h-1.5 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500" />
          
          <div className="flex-1 overflow-y-auto custom-scrollbar p-8 md:p-12">
            <button onClick={onClose} className="absolute top-8 right-8 p-2 text-slate-300 hover:text-slate-900 transition-all hover:bg-slate-50 rounded-full">
              <X className="w-6 h-6" />
            </button>

            {step === 1 ? (
              <div className="space-y-10">
                <div className="space-y-2 text-center">
                  <h2 className="text-4xl font-black text-slate-900 tracking-tight">Create your story</h2>
                  <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px]">AI-powered kinetic typography ads</p>
                </div>

                {/* Modern Soft Tabs */}
                <div className="flex bg-slate-100/80 p-1 rounded-2xl gap-1 max-w-md mx-auto">
                  {(["url", "brief", "template", "manual"] as const).map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setActiveTab(tab)}
                      className={`flex-1 py-2.5 rounded-xl transition-all text-[11px] font-black uppercase tracking-widest ${
                        activeTab === tab ? "bg-white text-indigo-600 shadow-sm" : "text-slate-400 hover:text-slate-600"
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>

                {/* Main Input Area */}
                <div className="min-h-[140px] flex items-center">
                  <AnimatePresence mode="wait">
                    {activeTab === "url" && (
                      <motion.div key="url" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="w-full">
                        <div className="relative group">
                          <Globe className="absolute left-6 top-1/2 -translate-y-1/2 w-6 h-6 text-slate-300 group-focus-within:text-indigo-600 transition-colors" />
                          <input
                            type="url"
                            value={url}
                            onChange={(e) => setUrl(e.target.value)}
                            placeholder="Paste product link (Shopify, etc.)..."
                            className="w-full pl-16 pr-6 py-6 bg-slate-50/50 border border-slate-100 rounded-[1.5rem] focus:bg-white focus:border-indigo-200 outline-none text-xl font-bold text-slate-900 placeholder:text-slate-300 transition-all"
                          />
                        </div>
                      </motion.div>
                    )}

                    {activeTab === "brief" && (
                      <motion.div key="brief" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="w-full">
                        <textarea
                          value={script}
                          onChange={(e) => setScript(e.target.value)}
                          placeholder="What are you offering? (e.g. 50% off all shoes)"
                          className="w-full h-32 p-8 bg-slate-50/50 border border-slate-100 rounded-[1.5rem] focus:bg-white focus:border-indigo-200 outline-none text-xl font-bold text-slate-900 placeholder:text-slate-300 transition-all resize-none"
                        />
                      </motion.div>
                    )}

                    {activeTab === "template" && (
                      <motion.div key="template" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="grid grid-cols-1 md:grid-cols-2 gap-3 w-full">
                        {TEMPLATES.map(t => (
                          <button
                            key={t.id}
                            onClick={() => setScript(t.script)}
                            className={`p-5 rounded-2xl border transition-all text-left flex items-center gap-4 group ${
                              script === t.script ? "border-indigo-600 bg-indigo-50/10 shadow-sm" : "border-slate-100 bg-slate-50/50 hover:bg-white hover:border-indigo-100"
                            }`}
                          >
                            <span className="text-2xl">{t.icon}</span>
                            <div>
                              <h4 className="font-black text-slate-900 text-sm group-hover:text-indigo-600">{t.name}</h4>
                              <p className="text-[10px] font-bold text-slate-400 truncate max-w-[200px]">{t.script}</p>
                            </div>
                          </button>
                        ))}
                      </motion.div>
                    )}

                    {activeTab === "manual" && (
                      <motion.div key="manual" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="w-full">
                        <textarea
                          value={script}
                          onChange={(e) => setScript(e.target.value)}
                          placeholder="Enter your scene-by-scene script here..."
                          className="w-full h-40 p-8 bg-slate-50/50 border border-slate-100 rounded-[1.5rem] focus:bg-white focus:border-indigo-200 outline-none text-xl font-bold text-slate-900 placeholder:text-slate-300 transition-all resize-none"
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Optional Design & Music Magic Box */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-8 border-t border-slate-50">
                  <div className="space-y-4">
                    <label className="flex items-center gap-2 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">
                      <Palette className="w-3.5 h-3.5" /> Visual Vibe (Optional)
                    </label>
                    <div className="relative group">
                      <textarea
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        placeholder="e.g. Cinematic lighting, neon accents..."
                        className="w-full h-28 p-6 bg-slate-50/50 border border-slate-100 rounded-[1.25rem] focus:bg-white focus:border-indigo-200 outline-none font-bold text-slate-700 placeholder:text-slate-300 transition-all resize-none text-sm"
                      />
                    </div>
                  </div>

                  <div className="space-y-4">
                    <label className="flex items-center gap-2 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">
                      <Music className="w-3.5 h-3.5" /> Background Track (Optional)
                    </label>
                    <div className="relative">
                      <input type="file" accept="audio/*" onChange={handleAudioChange} className="hidden" id="audio-v2" />
                      <label 
                        htmlFor="audio-v2" 
                        className={`flex flex-col items-center justify-center gap-4 w-full h-28 rounded-[1.25rem] border border-dashed transition-all cursor-pointer text-center p-6 ${
                          audioFile ? "border-indigo-600 bg-indigo-50/30 text-indigo-700 shadow-sm" : "border-slate-200 bg-slate-50/30 text-slate-400 hover:border-indigo-200 hover:bg-white"
                        }`}
                      >
                        <div className={`p-3 rounded-xl ${audioFile ? "bg-indigo-600 text-white" : "bg-white text-slate-300 shadow-sm"}`}>
                          <Music className="w-5 h-5" />
                        </div>
                        <span className="text-[11px] font-black uppercase tracking-tight truncate max-w-full px-2">
                          {audioFile ? audioFile.name : "Click to upload audio track"}
                        </span>
                      </label>
                    </div>
                  </div>
                </div>

                <div className="flex justify-between items-center pt-8">
                  <div className="hidden sm:flex -space-x-2">
                    {[1, 2, 3].map(i => <div key={i} className="w-8 h-8 rounded-full border-2 border-white bg-slate-100" />)}
                    <span className="pl-4 text-[11px] font-bold text-slate-400">Join 10k+ creators</span>
                  </div>
                  <button
                    onClick={handleNext}
                    disabled={(activeTab === "url" && !url) || ((activeTab === "manual" || activeTab === "brief") && !script)}
                    className="w-full sm:w-auto flex items-center justify-center gap-3 px-12 py-5 bg-slate-900 text-white rounded-2xl font-black text-lg hover:bg-black transition-all disabled:opacity-20 shadow-xl shadow-slate-200 group"
                  >
                    Continue <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-10">
                <div className="flex items-center gap-4">
                  <button onClick={() => setStep(1)} className="p-3 bg-slate-50 rounded-2xl hover:bg-slate-100 transition-all text-slate-400">
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <div className="space-y-1">
                    <h2 className="text-3xl font-black text-slate-900 tracking-tight">Final Aesthetic</h2>
                    <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px]">Select a visual direction for the AI</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {STYLES.map(s => (
                    <button
                      key={s.id}
                      onClick={() => setSelectedStyle(s)}
                      className={`p-6 rounded-[1.5rem] border transition-all text-left space-y-3 ${
                        selectedStyle.id === s.id ? "border-indigo-600 bg-indigo-50/20 shadow-sm scale-[1.02]" : "border-slate-100 bg-slate-50/50 hover:bg-white hover:border-indigo-100"
                      }`}
                    >
                      <div className="w-10 h-10 bg-white rounded-xl shadow-sm flex items-center justify-center text-xl">{s.icon}</div>
                      <h4 className="font-black text-slate-900 uppercase tracking-widest text-[11px]">{s.name}</h4>
                    </button>
                  ))}
                </div>

                <div className="pt-10">
                  <Button
                    onClick={handleSubmit}
                    disabled={isUploading}
                    className="w-full py-6 rounded-2xl text-xl font-black bg-indigo-600 hover:bg-indigo-700 shadow-[0_20px_40px_-10px_rgba(79,70,229,0.3)] transition-all transform hover:scale-[1.01] active:scale-100 group border-none"
                  >
                    <div className="flex items-center justify-center gap-3">
                      <SparklesIcon className="w-6 h-6 group-hover:rotate-12 transition-transform" />
                      {isUploading ? "Directing AI Creator..." : "Generate Ad"}
                    </div>
                  </Button>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
