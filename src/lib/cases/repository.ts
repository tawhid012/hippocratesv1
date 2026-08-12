import "server-only";

import { createSupabaseServiceClient } from "@/lib/supabase/server";
import type { ChatMessage, ChatAttachment, ReportAnalysisResult } from "@/lib/types";

export type WorkspaceType = "oracle" | "aegis";

export interface CaseSummary {
  id: string;
  title: string;
  workspaceType: WorkspaceType;
  createdAt: string;
  updatedAt: string;
}

export interface CaseWithMessages extends CaseSummary {
  messages: ChatMessage[];
}

interface InMemoryCase {
  id: string;
  title: string;
  workspaceType: WorkspaceType;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}

const inMemoryCases = new Map<string, InMemoryCase>();

function toChatMessage(row: {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  created_at: string;
  attachment?: ChatAttachment;
  reportAnalysis?: ReportAnalysisResult;
}): ChatMessage {
  return {
    id: row.id,
    role: row.role === "system" ? "assistant" : row.role,
    content: row.content,
    timestamp: new Date(row.created_at),
    attachment: row.attachment,
    reportAnalysis: row.reportAnalysis,
  };
}

export async function listCases(workspace?: WorkspaceType): Promise<CaseSummary[]> {
  const supabase = createSupabaseServiceClient();
  if (supabase) {
    try {
      let query = supabase
        .from("chat_sessions")
        .select("id, title, workspace_type, created_at, updated_at")
        .order("updated_at", { ascending: false });

      if (workspace) {
        query = query.eq("workspace_type", workspace);
      }

      const { data, error } = await query;

      if (!error && data) {
        return data.map((item) => ({
          id: item.id,
          title: item.title,
          workspaceType: (item.workspace_type as WorkspaceType) || "oracle",
          createdAt: item.created_at,
          updatedAt: item.updated_at,
        }));
      }
    } catch {
      // Fallback to in-memory store
    }
  }

  return Array.from(inMemoryCases.values())
    .filter((c) => !workspace || c.workspaceType === workspace)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .map(({ id, title, workspaceType, createdAt, updatedAt }) => ({
      id,
      title,
      workspaceType,
      createdAt,
      updatedAt,
    }));
}

export async function createCase(
  title = "Untitled Session",
  workspace: WorkspaceType = "oracle"
): Promise<CaseSummary> {
  const supabase = createSupabaseServiceClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("chat_sessions")
        .insert({ title, workspace_type: workspace })
        .select("id, title, workspace_type, created_at, updated_at")
        .single();

      if (!error && data) {
        return {
          id: data.id,
          title: data.title,
          workspaceType: (data.workspace_type as WorkspaceType) || workspace,
          createdAt: data.created_at,
          updatedAt: data.updated_at,
        };
      }
    } catch {
      // Fallback to in-memory store
    }
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const newCase: InMemoryCase = {
    id,
    title,
    workspaceType: workspace,
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
  inMemoryCases.set(id, newCase);

  return {
    id: newCase.id,
    title: newCase.title,
    workspaceType: newCase.workspaceType,
    createdAt: newCase.createdAt,
    updatedAt: newCase.updatedAt,
  };
}

export async function getCase(caseId: string, workspace?: WorkspaceType): Promise<CaseWithMessages | null> {
  const supabase = createSupabaseServiceClient();
  if (supabase) {
    try {
      let query = supabase
        .from("chat_sessions")
        .select("id, title, workspace_type, created_at, updated_at")
        .eq("id", caseId);

      if (workspace) {
        query = query.eq("workspace_type", workspace);
      }

      const { data: session, error: sessionError } = await query.maybeSingle();

      if (!sessionError && session) {
        const { data: messages, error: messagesError } = await supabase
          .from("chat_messages")
          .select("id, role, content, created_at")
          .eq("session_id", caseId)
          .order("created_at", { ascending: true });

        if (!messagesError) {
          return {
            id: session.id,
            title: session.title,
            workspaceType: (session.workspace_type as WorkspaceType) || "oracle",
            createdAt: session.created_at,
            updatedAt: session.updated_at,
            messages: (messages ?? []).map(toChatMessage),
          };
        }
      }
    } catch {
      // Fallback to in-memory store
    }
  }

  const item = inMemoryCases.get(caseId);
  if (!item) return null;
  if (workspace && item.workspaceType !== workspace) return null;

  return {
    id: item.id,
    title: item.title,
    workspaceType: item.workspaceType,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    messages: item.messages,
  };
}

export async function renameCase(caseId: string, title: string) {
  const newTitle = title.trim() || "Untitled Session";
  const supabase = createSupabaseServiceClient();
  if (supabase) {
    try {
      const { error } = await supabase
        .from("chat_sessions")
        .update({ title: newTitle })
        .eq("id", caseId);

      if (!error) return;
    } catch {
      // Fallback
    }
  }

  const item = inMemoryCases.get(caseId);
  if (item) {
    item.title = newTitle;
    item.updatedAt = new Date().toISOString();
  }
}

export async function deleteCase(caseId: string) {
  const supabase = createSupabaseServiceClient();
  if (supabase) {
    try {
      const { error } = await supabase.from("chat_sessions").delete().eq("id", caseId);
      if (!error) return;
    } catch {
      // Fallback
    }
  }

  inMemoryCases.delete(caseId);
}

export async function addCaseMessage(
  caseId: string,
  role: "user" | "assistant" | "system",
  content: string,
  extra?: {
    attachment?: ChatAttachment;
    reportAnalysis?: ReportAnalysisResult;
  }
) {
  const supabase = createSupabaseServiceClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("chat_messages")
        .insert({ session_id: caseId, role, content })
        .select("id, role, content, created_at")
        .single();

      if (!error && data) {
        await supabase.from("chat_sessions").update({ updated_at: new Date().toISOString() }).eq("id", caseId);
        return toChatMessage({
          ...data,
          attachment: extra?.attachment,
          reportAnalysis: extra?.reportAnalysis,
        });
      }
    } catch {
      // Fallback
    }
  }

  let item = inMemoryCases.get(caseId);
  if (!item) {
    const now = new Date().toISOString();
    item = {
      id: caseId,
      title: "Untitled Session",
      workspaceType: "oracle",
      createdAt: now,
      updatedAt: now,
      messages: [],
    };
    inMemoryCases.set(caseId, item);
  }

  const msgId = crypto.randomUUID();
  const now = new Date();
  const chatMsg: ChatMessage = {
    id: msgId,
    role: role === "system" ? "assistant" : role,
    content,
    timestamp: now,
    attachment: extra?.attachment,
    reportAnalysis: extra?.reportAnalysis,
  };

  item.messages.push(chatMsg);
  item.updatedAt = now.toISOString();

  return chatMsg;
}

export async function getOracleHistory(caseId: string) {
  const session = await getCase(caseId, "oracle");
  if (!session) return [];
  return session.messages.slice(-20).map((msg) => ({
    role: msg.role,
    content: msg.content,
  }));
}

export async function getAegisHistory(caseId: string) {
  const session = await getCase(caseId, "aegis");
  if (!session) return [];
  return session.messages.slice(-20).map((msg) => ({
    role: msg.role,
    content: msg.content,
    attachment: msg.attachment,
    reportAnalysis: msg.reportAnalysis,
  }));
}
