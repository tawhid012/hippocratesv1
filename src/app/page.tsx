"use client";

import { useCallback, useEffect, useState } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppProvider, useApp } from "@/hooks/useAppContext";
import { useChat } from "@/hooks/useChat";
import { api } from "@/lib/api-client";
import type { CaseSummary } from "@/lib/types";
import { Sidebar } from "@/components/sidebar/Sidebar";
import { Header } from "@/components/layout/Header";
import { ChatArea } from "@/components/chat/ChatArea";
import { ModelSelector } from "@/components/model-selector/ModelSelector";
import { SettingsDialog } from "@/components/settings/SettingsDialog";
import { PersonaSelection } from "@/components/landing/PersonaSelection";
import { AegisWorkspace } from "@/components/aegis/AegisWorkspace";

function HomeContent() {
  const { persona, selectedModel, settingsOpen, setSettingsOpen } = useApp();
  const [cases, setCases] = useState<CaseSummary[]>([]);
  const [casesLoading, setCasesLoading] = useState(true);

  const loadCases = useCallback(async () => {
    setCasesLoading(true);
    try {
      setCases(await api.listCases());
    } catch {
      setCases([]);
    } finally {
      setCasesLoading(false);
    }
  }, []);

  const {
    activeCaseId,
    messages,
    isLoading,
    safetyEvaluation,
    sendMessage,
    regenerate,
    clearMessages,
    loadCase,
  } = useChat(selectedModel, {
    onCasesChanged: loadCases,
    persona: persona || "doctor",
  });

  useEffect(() => {
    if (persona) {
      void loadCases();
    }
  }, [persona, loadCases]);

  const handleNewCase = () => {
    clearMessages();
  };

  const handleSelectCase = async (caseId: string) => {
    await loadCase(caseId);
  };

  const handleDeleteCase = useCallback(
    async (caseId: string) => {
      try {
        await api.deleteCase(caseId);
        if (caseId === activeCaseId) {
          clearMessages();
        }
        await loadCases();
      } catch {
        // Silently fail
      }
    },
    [activeCaseId, clearMessages, loadCases]
  );

  const handleRenameCase = useCallback(
    async (caseId: string, newTitle: string) => {
      await api.renameCase(caseId, newTitle);
      await loadCases();
    },
    [loadCases]
  );

  const handleRegenerate = useCallback(() => {
    if (messages.length > 0) {
      const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
      if (lastAssistant) {
        void regenerate(lastAssistant.id);
      }
    }
  }, [messages, regenerate]);

  // If no persona has been selected yet, show the "How will you use Hippocrates?" landing page
  if (!persona) {
    return <PersonaSelection />;
  }

  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex h-screen flex-col overflow-hidden bg-background">
        <Header />

        <div className="flex min-h-0 flex-1 overflow-hidden">
          <Sidebar
            onNewCase={handleNewCase}
            onSelectCase={handleSelectCase}
            onDeleteCase={handleDeleteCase}
            onRenameCase={handleRenameCase}
            onOpenSettings={() => setSettingsOpen(true)}
            cases={cases}
            casesLoading={casesLoading}
            activeCaseId={activeCaseId}
          />

          <main className="flex flex-1 flex-col min-w-0">
            <div className="flex shrink-0 justify-center px-4 pb-1 pt-3">
              <ModelSelector />
            </div>

            {persona === "doctor" ? (
              <ChatArea
                messages={messages}
                isLoading={isLoading}
                onSend={sendMessage}
                onRegenerate={handleRegenerate}
              />
            ) : (
              <AegisWorkspace
                messages={messages}
                isLoading={isLoading}
                onSend={sendMessage}
                onRegenerate={handleRegenerate}
                safetyEvaluation={safetyEvaluation}
              />
            )}
          </main>
        </div>

        <SettingsDialog
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
        />
      </div>
    </TooltipProvider>
  );
}

export default function HomePage() {
  return (
    <AppProvider>
      <HomeContent />
    </AppProvider>
  );
}
