import "server-only";

export const DEFAULT_GEMINI_MODEL = "gemini-3.6-flash";

/**
 * Returns the sanitized Gemini model identifier.
 * Ensures invalid tokens (such as 'AQ.Ab8RN6J...') or invalid format strings
 * are discarded in favor of the official supported model 'gemini-3.6-flash'.
 */
export function getGeminiModelName(): string {
  const envModel = process.env.GEMINI_MODEL?.trim();
  if (
    envModel &&
    !envModel.startsWith("AQ.") &&
    !envModel.includes("/") &&
    (envModel.includes("gemini") || envModel.includes("flash") || envModel.includes("pro"))
  ) {
    return envModel;
  }
  return DEFAULT_GEMINI_MODEL;
}

export const AI_TIMEOUT_MS = 45_000;
