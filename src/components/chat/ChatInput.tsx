"use client";

import { useRef, useEffect, useState, FormEvent, KeyboardEvent, ChangeEvent } from "react";
import { motion } from "framer-motion";
import { Paperclip, Send, ArrowUp, FileText, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useApp } from "@/hooks/useAppContext";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export interface AttachmentFile {
  fileBase64: string;
  mimeType: string;
  fileName: string;
  fileSize?: number;
}

interface ChatInputProps {
  onSend: (message: string, attachment?: AttachmentFile) => void;
  disabled?: boolean;
  centered?: boolean;
  placeholder?: string;
}

export function ChatInput({
  onSend,
  disabled = false,
  centered = false,
  placeholder,
}: ChatInputProps) {
  const { persona } = useApp();
  const [value, setValue] = useState("");
  const [focused, setFocused] = useState(false);
  const [selectedFile, setSelectedFile] = useState<AttachmentFile | null>(null);
  const [fileLoading, setFileLoading] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isPatient = persona === "patient";

  const defaultPlaceholder = isPatient
    ? "Ask Aegis about your health or medical report..."
    : "Describe your clinical case or ask Oracle a question...";

  const activePlaceholder = placeholder || defaultPlaceholder;

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`;
  }, [value]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileLoading(true);
    const reader = new FileReader();

    reader.onload = () => {
      const resultStr = reader.result as string;
      const base64Index = resultStr.indexOf(",");
      const fileBase64 = base64Index !== -1 ? resultStr.substring(base64Index + 1) : resultStr;

      setSelectedFile({
        fileBase64,
        mimeType: file.type || "application/pdf",
        fileName: file.name,
        fileSize: file.size,
      });
      setFileLoading(false);
    };

    reader.onerror = () => {
      setFileLoading(false);
    };

    reader.readAsDataURL(file);
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = (e?: FormEvent) => {
    e?.preventDefault();
    if ((!value.trim() && !selectedFile) || disabled || fileLoading) return;

    onSend(value, selectedFile || undefined);

    setValue("");
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const canSubmit = Boolean(value.trim() || selectedFile) && !disabled && !fileLoading;

  return (
    <motion.form
      initial={centered ? { opacity: 0, y: 16 } : false}
      animate={centered ? { opacity: 1, y: 0 } : false}
      transition={{ duration: 0.55, delay: 0.15, ease: [0.32, 0.72, 0, 1] }}
      onSubmit={handleSubmit}
      className={cn(
        "w-full",
        centered ? "max-w-2xl mx-auto px-2" : "max-w-3xl mx-auto px-3 sm:px-6 pb-4 sm:pb-6 pt-2"
      )}
    >
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="application/pdf,image/png,image/jpeg,image/jpg"
        className="hidden"
      />

      <div
        className={cn(
          "glass-input rounded-[1.65rem] flex flex-col",
          centered && !focused && "shadow-[0_22px_70px_rgba(26,39,68,0.08)]",
          focused && "scale-[1.005]"
        )}
        style={{ transition: "transform 0.25s ease, box-shadow 0.3s ease" }}
      >
        {/* Attachment preview banner */}
        {selectedFile && (
          <div className="mx-3.5 mt-3 flex items-center justify-between rounded-2xl bg-primary/5 px-3.5 py-2.5 text-xs border border-primary/10">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary font-medium">
                <FileText className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="font-medium text-foreground truncate">{selectedFile.fileName}</p>
                <p className="text-[11px] text-muted-foreground">
                  Ready for Aegis to analyze • {selectedFile.fileSize ? `${Math.round(selectedFile.fileSize / 1024)} KB` : "Document"}
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={handleRemoveFile}
              className="h-7 w-7 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        )}

        <div className="flex items-end gap-2 p-3.5 sm:p-4 min-h-[68px]">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  "shrink-0 h-10 w-10 text-muted-foreground/55 hover:text-foreground hover:bg-white/55 rounded-[14px]",
                  selectedFile && "text-primary bg-primary/10"
                )}
                disabled={disabled || fileLoading}
              >
                <Paperclip className="h-[18px] w-[18px]" strokeWidth={1.75} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {isPatient ? "Attach medical report (PDF, JPG, PNG)" : "Attach clinical file"}
            </TooltipContent>
          </Tooltip>

          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder={activePlaceholder}
            disabled={disabled}
            rows={1}
            className={cn(
              "flex-1 resize-none bg-transparent text-[15px] sm:text-[15.5px] leading-relaxed tracking-[-0.005em]",
              "placeholder:text-muted-foreground/43 placeholder:font-light",
              "focus:outline-none",
              "max-h-[200px] py-3 px-1"
            )}
          />

          <Button
            type="submit"
            size="icon"
            disabled={!canSubmit}
            className={cn(
              "shrink-0 h-10 w-10 rounded-[14px] transition-all duration-250",
              canSubmit
                ? "bg-hippo-navy hover:bg-hippo-navy/92 shadow-[0_12px_28px_rgba(26,39,68,0.18)] hover:shadow-[0_16px_34px_rgba(26,39,68,0.22)] hover:scale-[1.03]"
                : "bg-hippo-navy/[0.06] text-muted-foreground/40 shadow-none"
            )}
          >
            {centered ? (
              <ArrowUp className="h-4 w-4" strokeWidth={2} />
            ) : (
              <Send className="h-4 w-4" strokeWidth={2} />
            )}
          </Button>
        </div>
      </div>

      {!centered && (
        <p className="text-center text-[11px] text-muted-foreground/45 mt-3 font-light tracking-wide">
          {isPatient
            ? "Aegis provides health intelligence for education and guidance only. Always consult a medical professional."
            : "Oracle provides clinical decision support only. Always verify with your clinical judgment."}
        </p>
      )}
    </motion.form>
  );
}
