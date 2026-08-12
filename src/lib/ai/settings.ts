import "server-only";

import { DEFAULT_ACTIVE_PROVIDER } from "@/config/ai";
import { createSupabaseServiceClient } from "@/lib/supabase/server";
import type { AIProviderId, ProviderRuntimeSettings } from "./provider";

type AppSettingsRow = {
  id?: string;
  active_provider: string | null;
  openai_api_key: string | null;
  gemini_api_key: string | null;
};

export interface AdminSettings {
  activeProvider: AIProviderId;
  openaiApiKey: string;
  geminiApiKey: string;
}

let inMemoryAdminSettings: AdminSettings | null = null;

function determineDefaultProvider(geminiKey: string | null, openaiKey: string | null): AIProviderId {
  if (DEFAULT_ACTIVE_PROVIDER === "gemini" || (geminiKey && !openaiKey)) {
    return "gemini";
  }
  return "openai";
}

function normalizeProvider(
  provider: string | null | undefined,
  geminiKey: string | null,
  openaiKey: string | null
): AIProviderId {
  if (provider === "gemini") return "gemini";
  if (provider === "openai") return "openai";
  return determineDefaultProvider(geminiKey, openaiKey);
}

export async function getAISettings(): Promise<ProviderRuntimeSettings> {
  const geminiEnv = process.env.GEMINI_API_KEY ?? null;
  const openaiEnv = process.env.OPENAI_API_KEY ?? null;

  try {
    const supabase = createSupabaseServiceClient();
    if (supabase) {
      const { data, error } = await supabase
        .from("app_settings")
        .select("active_provider, openai_api_key, gemini_api_key")
        .limit(1)
        .maybeSingle<AppSettingsRow>();

      if (!error) {
        const geminiKey = data?.gemini_api_key ?? geminiEnv;
        const openaiKey = data?.openai_api_key ?? openaiEnv;
        return {
          activeProvider: normalizeProvider(data?.active_provider, geminiKey, openaiKey),
          openaiApiKey: openaiKey,
          geminiApiKey: geminiKey,
        };
      }
    }
  } catch {
    // Fallback
  }

  if (inMemoryAdminSettings) {
    return {
      activeProvider: inMemoryAdminSettings.activeProvider,
      openaiApiKey: inMemoryAdminSettings.openaiApiKey || openaiEnv,
      geminiApiKey: inMemoryAdminSettings.geminiApiKey || geminiEnv,
    };
  }

  return {
    activeProvider: determineDefaultProvider(geminiEnv, openaiEnv),
    openaiApiKey: openaiEnv,
    geminiApiKey: geminiEnv,
  };
}

export async function getAdminSettings(): Promise<AdminSettings> {
  const settings = await getAISettings();
  return {
    activeProvider: settings.activeProvider,
    openaiApiKey: settings.openaiApiKey ?? "",
    geminiApiKey: settings.geminiApiKey ?? "",
  };
}

export async function updateAdminSettings(settings: AdminSettings): Promise<AdminSettings> {
  inMemoryAdminSettings = settings;

  try {
    const supabase = createSupabaseServiceClient();
    if (supabase) {
      const payload = {
        active_provider: settings.activeProvider,
        openai_api_key: settings.openaiApiKey || null,
        gemini_api_key: settings.geminiApiKey || null,
      };

      const { data: existing, error: existingError } = await supabase
        .from("app_settings")
        .select("id")
        .limit(1)
        .maybeSingle<Pick<AppSettingsRow, "id">>();

      if (!existingError) {
        if (existing?.id) {
          await supabase.from("app_settings").update(payload).eq("id", existing.id);
        } else {
          await supabase.from("app_settings").insert(payload);
        }
      }
    }
  } catch {
    // Graceful fallback
  }

  return getAdminSettings();
}
