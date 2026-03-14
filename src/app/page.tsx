"use client";

import { useState } from "react";
import { LandingPage } from "@/components/LandingPage";
import { CreateAdModal } from "@/components/CreateAdModal";
import { Editor } from "@/components/Editor";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, RefreshCcw } from "lucide-react";

type View = "landing" | "editor";

export default function Home() {
  const [view, setView] = useState<View>("landing");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [videoData, setVideoData] = useState<any>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async (data: { 
    script: string; 
    prompt: string; 
    url?: string;
    level: number;
    audioData: string;
    audioMimeType: string;
    audioName: string;
  }) => {
    setIsGenerating(true);
    setIsModalOpen(false);
    setError(null);
    setVideoData(null); // Clear previous data to prevent showing "stale" or default video

    try {
      // Create a local preview URL for the audio file to use in Remotion
      const byteCharacters = atob(data.audioData);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: data.audioMimeType });
      const url = URL.createObjectURL(blob);
      setAudioUrl(url);

      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Generation failed");
      }

      const result = await response.json();
      setVideoData(result);
      setView("editor");
    } catch (error: any) {
      console.error(error);
      const errorMsg = error.message || "Failed to generate video. Please check your API keys or try again.";
      setError(errorMsg);
      // alert(errorMsg); // Optional: keep or remove alert based on preference, banner is better
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <main className="min-h-screen relative overflow-hidden font-sans">
      <AnimatePresence mode="wait">
        {view === "landing" && (
          <motion.div
            key="landing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.4 }}
          >
            <LandingPage onStart={() => setIsModalOpen(true)} />
          </motion.div>
        )}

        {view === "editor" && videoData && (
          <motion.div
            key="editor"
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 40 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          >
            <Editor
              data={videoData}
              audioUrl={audioUrl}
              onBack={() => {
                setView("landing");
                setIsModalOpen(true);
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <CreateAdModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onGenerate={handleGenerate}
      />

       {isGenerating && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-white/80 backdrop-blur-md"
        >
          <div className="relative">
            <Loader2 className="w-16 h-16 text-brand-purple animate-spin" />
            <motion.div
              animate={{
                scale: [1, 1.2, 1],
                opacity: [0.3, 0.6, 0.3],
              }}
              transition={{ duration: 2, repeat: Infinity }}
              className="absolute inset-0 bg-brand-pink/20 blur-2xl rounded-full"
            />
          </div>
          <motion.h2
            animate={{ y: [0, -5, 0] }}
            transition={{ duration: 2, repeat: Infinity }}
            className="mt-8 text-2xl font-black text-slate-900 tracking-tight"
          >
            Groq is analyzing your audio & script...
          </motion.h2>
          <p className="mt-2 text-slate-400 font-bold uppercase tracking-widest text-sm text-center max-w-md">
            Running Whisper v3 for rhythmic sync and Llama 3.3 for premium typography design
          </p>
        </motion.div>
      )}

      {error && !isGenerating && (
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[100] px-6 py-4 bg-red-500 text-white rounded-2xl shadow-2xl flex items-center gap-4 border-2 border-red-600"
        >
          <div className="bg-white/20 p-2 rounded-xl">
            <RefreshCcw className="w-5 h-5 animate-spin-reverse" />
          </div>
          <div className="flex flex-col">
            <span className="font-black text-xs uppercase tracking-widest opacity-80">Generation Failed</span>
            <span className="font-bold">{error}</span>
          </div>
          <button 
            onClick={() => { setError(null); setIsModalOpen(true); }}
            className="ml-4 px-4 py-2 bg-white text-red-500 rounded-xl font-black text-sm hover:bg-slate-100 transition-colors"
          >
            Retry
          </button>
        </motion.div>
      )}
    </main>
  );
}
