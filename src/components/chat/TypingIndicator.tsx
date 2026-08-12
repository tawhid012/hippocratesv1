"use client";

import { motion } from "framer-motion";

export function TypingIndicator() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      className="flex items-start gap-3 px-4 py-2"
    >
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent/10 ring-1 ring-accent/20">
        <span className="text-xs font-bold text-accent">O</span>
      </div>
      <div className="glass rounded-2xl rounded-tl-md px-5 py-4">
        <div className="flex items-center gap-1.5">
          <div className="typing-dot h-2 w-2 rounded-full bg-accent/60" />
          <div className="typing-dot h-2 w-2 rounded-full bg-accent/60" />
          <div className="typing-dot h-2 w-2 rounded-full bg-accent/60" />
        </div>
      </div>
    </motion.div>
  );
}
