"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Wand2, Music, Type, Palette } from "lucide-react";
import { Button } from "./ui/Button";

interface CreateAdModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGenerate: (data: { 
    script: string; 
    prompt: string; 
    audioData: string; 
    audioMimeType: string;
    audioName: string;
  }) => void;
}

export function CreateAdModal({ isOpen, onClose, onGenerate }: CreateAdModalProps) {
  const [script, setScript] = useState("");
  const [prompt, setPrompt] = useState("");
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const handleAudioChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 4 * 1024 * 1024) {
        alert("Audio file is too large! Please upload a file smaller than 4MB for faster AI analysis.");
        e.target.value = "";
        return;
      }
      setAudioFile(file);
    }
  };

  const handleSubmit = async () => {
    if (!audioFile) return;
    
    setIsUploading(true);
    try {
      // Convert audio to base64
      const reader = new FileReader();
      reader.readAsDataURL(audioFile);
      reader.onload = () => {
        const base64Audio = (reader.result as string).split(",")[1];
        onGenerate({ 
          script, 
          prompt, 
          audioData: base64Audio,
          audioMimeType: audioFile.type,
          audioName: audioFile.name
        });
        setIsUploading(false);
      };
    } catch (error) {
      console.error("Audio processing error:", error);
      setIsUploading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-slate-900/20 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          className="relative w-full max-w-xl glass-card rounded-3xl overflow-hidden"
        >
          {/* Close Button */}
          <button
            onClick={onClose}
            className="absolute top-6 right-6 p-2 text-slate-400 hover:text-slate-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          
          <div className="p-8 md:p-10">
            <div className="flex items-center gap-3 mb-8">
              <div className="w-10 h-10 bg-gradient-brand rounded-xl flex items-center justify-center shadow-lg">
                <Wand2 className="w-5 h-5 text-white" />
              </div>
              <h2 className="text-2xl font-black text-slate-900">Create Your Ad</h2>
            </div>

            <div className="space-y-6">
              {/* Script Input */}
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm font-bold text-slate-500 uppercase tracking-widest">
                  <Type className="w-4 h-4" /> Script
                </label>
                <textarea
                  value={script}
                  onChange={(e) => setScript(e.target.value)}
                  placeholder="Paste your ad script here... (e.g. Stop scrolling! We have something for you.)"
                  className="w-full h-32 px-4 py-3 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-brand-purple focus:ring-0 outline-none transition-all resize-none text-slate-700 font-medium placeholder:text-slate-300"
                />
              </div>

              {/* Prompt Input */}
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm font-bold text-slate-500 uppercase tracking-widest">
                  <Palette className="w-4 h-4" /> Visual Style
                </label>
                <input
                  type="text"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="e.g. Dark cinematic Apple-style"
                  className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-brand-purple focus:ring-0 outline-none transition-all text-slate-700 font-medium placeholder:text-slate-300"
                />
              </div>

              {/* Audio Selection */}
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm font-bold text-slate-500 uppercase tracking-widest">
                  <Music className="w-4 h-4" /> Background Music
                </label>
                <div className="relative group">
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={handleAudioChange}
                    className="hidden"
                    id="audio-upload"
                  />
                  <label
                    htmlFor="audio-upload"
                    className="flex items-center justify-center gap-3 w-full px-4 py-4 bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl cursor-pointer hover:border-brand-purple hover:bg-slate-100/50 transition-all group"
                  >
                    <Music className="w-5 h-5 text-slate-400 group-hover:text-brand-purple" />
                    <span className="text-slate-600 font-bold truncate max-w-[200px]">
                      {audioFile ? audioFile.name : "Upload music file..."}
                    </span>
                  </label>
                </div>
              </div>

              <div className="pt-4">
                <Button
                  onClick={handleSubmit}
                  disabled={!script || !prompt || !audioFile || isUploading}
                  className="w-full flex items-center justify-center gap-3 py-5 text-xl"
                >
                  <Sparkles className="w-6 h-6" />
                  {isUploading ? "Processing..." : "Generate with AI"}
                </Button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

const Sparkles = ({ className }: { className?: string }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
  >
    <path d="M12 1L9 9L1 12L9 15L12 23L15 15L23 12L15 9L12 1Z" />
  </svg>
);
