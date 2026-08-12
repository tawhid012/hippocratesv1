"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { motion } from "framer-motion";
import { Copy, Check, RotateCcw, User, Shield, FileText, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ChatMessage } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { useApp } from "@/hooks/useAppContext";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface MessageProps {
  message: ChatMessage;
  onRegenerate?: (id: string) => void;
}

export function Message({ message, onRegenerate }: MessageProps) {
  const { persona } = useApp();
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";
  const isPatient = persona === "patient";

  const handleCopy = async () => {
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
      className={cn(
        "group flex gap-3 px-4 py-3.5",
        isUser ? "flex-row-reverse" : "flex-row"
      )}
    >
      {/* Avatar */}
      <div
        className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold transition-transform duration-200 group-hover:scale-[1.03]",
          isUser
            ? "bg-primary text-primary-foreground shadow-[0_10px_26px_rgba(26,39,68,0.16)]"
            : isPatient
              ? "bg-emerald-600 text-white shadow-[0_10px_26px_rgba(16,185,129,0.2)]"
              : "glass-control text-accent ring-1 ring-accent/15"
        )}
      >
        {isUser ? (
          <User className="h-4 w-4" />
        ) : isPatient ? (
          <Shield className="h-4 w-4 text-white" />
        ) : (
          "O"
        )}
      </div>

      {/* Content */}
      <div
        className={cn(
          "relative max-w-[85%] sm:max-w-[75%] lg:max-w-[65%]",
          isUser ? "items-end flex flex-col" : "items-start"
        )}
      >
        {/* Attachment Badge */}
        {message.attachment && (
          <div className="mb-2 flex items-center gap-2 rounded-xl bg-slate-100/90 dark:bg-slate-800/90 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 font-medium border border-slate-200/80 dark:border-slate-700 shadow-sm">
            <FileText className="h-4 w-4 text-hippo-blue shrink-0" />
            <span className="truncate">{message.attachment.name}</span>
          </div>
        )}

        {/* Report Analysis Badge */}
        {message.reportAnalysis && (
          <div className="mb-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-2 text-xs text-emerald-800 dark:text-emerald-300 font-medium flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>
              Analyzed report: <strong>{message.reportAnalysis.report_type || "Medical Report"}</strong>
              {message.reportAnalysis.tests?.length ? ` (${message.reportAnalysis.tests.length} tests evaluated)` : ""}
            </span>
          </div>
        )}

        <div
          className={cn(
            "rounded-[1.35rem] px-5 py-3.5 transition-shadow duration-200",
            isUser
              ? "bg-primary text-primary-foreground rounded-tr-md shadow-[0_16px_42px_rgba(26,39,68,0.13)]"
              : "glass-panel rounded-tl-md shadow-[0_18px_50px_rgba(26,39,68,0.06)]"
          )}
        >
          {isUser ? (
            <p className="text-sm leading-relaxed whitespace-pre-wrap">
              {message.content}
            </p>
          ) : (
            <div className="prose-hippo text-sm">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {message.content}
              </ReactMarkdown>
              {message.isStreaming && <span className="streaming-cursor" />}
            </div>
          )}
        </div>

        {/* Actions */}
        {!isUser && !message.isStreaming && message.content && (
          <div className="flex items-center gap-1 mt-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={handleCopy}
                  className="h-7 w-7"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-green-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>{copied ? "Copied!" : "Copy"}</TooltipContent>
            </Tooltip>

            {onRegenerate && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => onRegenerate(message.id)}
                    className="h-7 w-7"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Regenerate</TooltipContent>
              </Tooltip>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
