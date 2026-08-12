import "server-only";
import { GoogleGenAI } from "@google/genai";

let sharedClient: GoogleGenAI | null = null;

/**
 * Provides a shared GoogleGenAI client instance for Gemini API calls.
 */
export function getGeminiClient(customApiKey?: string): GoogleGenAI {
  const apiKey = customApiKey?.trim() || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("MISSING_GEMINI_API_KEY");
  }

  if (customApiKey?.trim()) {
    return new GoogleGenAI({ apiKey: customApiKey.trim() });
  }

  if (!sharedClient) {
    sharedClient = new GoogleGenAI({ apiKey });
  }

  return sharedClient;
}
