"use client";

import { useCallback, useEffect, useState } from "react";
import type { ChatMessage, AIModelId, UserPersona, SafetyEvaluation } from "@/lib/types";
import { api } from "@/lib/api-client";

interface UseChatOptions {
  onCasesChanged?: () => void;
  persona?: UserPersona;
}

interface AttachmentData {
  fileBase64: string;
  mimeType: string;
  fileName: string;
  fileSize?: number;
}

interface UseChatReturn {
  activeCaseId: string | null;
  messages: ChatMessage[];
  isLoading: boolean;
  isStreaming: boolean;
  safetyEvaluation: SafetyEvaluation | null;
  sendMessage: (content: string, attachment?: AttachmentData) => Promise<void>;
  regenerate: (messageId: string) => Promise<void>;
  clearMessages: () => void;
  loadCase: (caseId: string) => Promise<void>;
}

export function useChat(model: AIModelId, options: UseChatOptions = {}): UseChatReturn {
  const { onCasesChanged, persona } = options;
  const [activeCaseId, setActiveCaseId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [safetyEvaluation, setSafetyEvaluation] = useState<SafetyEvaluation | null>(null);

  // Reset chat state when persona switches to guarantee conversation isolation
  useEffect(() => {
    setActiveCaseId(null);
    setMessages([]);
    setSafetyEvaluation(null);
  }, [persona]);

  const sendMessage = useCallback(
    async (content: string, attachment?: AttachmentData) => {
      const trimmed = content.trim();
      if ((!trimmed && !attachment) || isLoading) return;

      const userMsgContent = trimmed || (attachment ? `Uploaded report: ${attachment.fileName}` : "");

      const optimisticUserMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        content: userMsgContent,
        timestamp: new Date(),
        attachment: attachment
          ? {
              name: attachment.fileName,
              type: attachment.mimeType,
              size: attachment.fileSize,
            }
          : undefined,
      };

      const assistantId = crypto.randomUUID();
      const optimisticAssistantMessage: ChatMessage = {
        id: assistantId,
        role: "assistant",
        content: "",
        timestamp: new Date(),
        isStreaming: true,
      };

      setMessages((prev) => [...prev, optimisticUserMessage, optimisticAssistantMessage]);
      setIsLoading(true);
      setIsStreaming(true);

      try {
        const response = await api.sendMessage({
          message: trimmed,
          model,
          persona,
          caseId: activeCaseId ?? undefined,
          attachment,
        });

        if (response.safetyEvaluation) {
          setSafetyEvaluation(response.safetyEvaluation);
        }

        setActiveCaseId(response.caseId);
        setMessages((prev) =>
          prev.map((message) =>
            message.id === assistantId
              ? {
                  ...(response.messages?.assistant ?? message),
                  content: response.reply,
                  isStreaming: false,
                  safetyEvaluation: response.safetyEvaluation,
                }
              : message.id === optimisticUserMessage.id && response.messages?.user
                ? response.messages.user
                : message
          )
        );
        onCasesChanged?.();
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Hippocrates could not complete the request. Please try again.";

        setMessages((prev) =>
          prev.map((item) =>
            item.id === assistantId
              ? {
                  ...item,
                  content: message,
                  isStreaming: false,
                }
              : item
          )
        );
      } finally {
        setIsLoading(false);
        setIsStreaming(false);
      }
    },
    [activeCaseId, isLoading, model, persona, onCasesChanged]
  );

  const regenerate = useCallback(
    async (messageId: string) => {
      const messageIndex = messages.findIndex((message) => message.id === messageId);
      if (messageIndex === -1) return;

      const userMessage = messages
        .slice(0, messageIndex)
        .reverse()
        .find((message) => message.role === "user");

      if (!userMessage) return;

      setMessages((prev) => prev.filter((message) => message.id !== messageId));
      await sendMessage(userMessage.content);
    },
    [messages, sendMessage]
  );

  const clearMessages = useCallback(() => {
    setActiveCaseId(null);
    setMessages([]);
    setSafetyEvaluation(null);
  }, []);

  const loadCase = useCallback(async (caseId: string) => {
    const caseRecord = await api.getCase(caseId);
    setActiveCaseId(caseRecord.id);
    setMessages(caseRecord.messages);
  }, []);

  return {
    activeCaseId,
    messages,
    isLoading,
    isStreaming,
    safetyEvaluation,
    sendMessage,
    regenerate,
    clearMessages,
    loadCase,
  };
}
