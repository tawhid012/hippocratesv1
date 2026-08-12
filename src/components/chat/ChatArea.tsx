"use client";

import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { getGreeting } from "@/lib/utils";
import type { ChatMessage } from "@/lib/types";
import { Message } from "./Message";
import { TypingIndicator } from "./TypingIndicator";
import { ChatInput, type AttachmentFile } from "./ChatInput";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useApp } from "@/hooks/useAppContext";

interface ChatAreaProps {
  messages: ChatMessage[];
  isLoading: boolean;
  onSend: (message: string, attachment?: AttachmentFile) => void;
  onRegenerate: (messageId: string) => void;
}

export function ChatArea({
  messages,
  isLoading,
  onSend,
  onRegenerate,
}: ChatAreaProps) {
  const { persona } = useApp();
  const bottomRef = useRef<HTMLDivElement>(null);
  const hasMessages = messages.length > 0;
  const greeting = getGreeting();

  const isPatient = persona === "patient";

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  // Show the typing indicator only while a response is loading AND we don't
  // yet have an optimistic assistant message (i.e. the last visible message
  // is still from the user).  Once the optimistic assistant bubble appears
  // (isStreaming: true) the typing indicator is replaced by that bubble.
  const lastMsg = messages[messages.length - 1];
  const showTypingIndicator =
    isLoading && lastMsg?.role === "user" && !lastMsg?.isStreaming;

  if (!hasMessages) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-4 sm:px-8 pb-14 sm:pb-20">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.32, 0.72, 0, 1] }}
          className="text-center mb-12 sm:mb-20 max-w-2xl w-full px-2"
        >
          <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/55">
            {isPatient ? "AEGIS PATIENT HEALTH INTELLIGENCE" : "Oracle Clinical Workspace"}
          </p>
          <h2 className="font-serif text-3xl sm:text-5xl lg:text-[3.45rem] font-medium tracking-[-0.025em] text-foreground/95 mb-4 sm:mb-6 leading-[1.08]">
            {isPatient ? `${greeting}.` : `${greeting}, Doctor.`}
          </h2>
          <p className="text-base sm:text-xl text-muted-foreground/70 font-light tracking-[-0.012em] leading-relaxed">
            How can{" "}
            <span className="text-gradient font-normal">{isPatient ? "Aegis" : "Oracle"}</span>{" "}
            {isPatient ? "help you understand your health today?" : "assist you today?"}
          </p>
        </motion.div>

        <div className="w-full max-w-2xl px-2">
          <ChatInput onSend={onSend} disabled={isLoading} centered />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col min-h-0">
      <ScrollArea className="flex-1">
        <div className="max-w-3xl mx-auto py-6 sm:py-10 space-y-1 px-2 sm:px-4">
          <AnimatePresence mode="popLayout">
            {messages.map((message) => (
              <Message
                key={message.id}
                message={message}
                onRegenerate={onRegenerate}
              />
            ))}
          </AnimatePresence>

          {showTypingIndicator && <TypingIndicator />}

          <div ref={bottomRef} className="h-4" />
        </div>
      </ScrollArea>

      <ChatInput onSend={onSend} disabled={isLoading} />
    </div>
  );
}
