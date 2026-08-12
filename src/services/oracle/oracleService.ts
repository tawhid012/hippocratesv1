import "server-only";

import { getGeminiClient } from "@/lib/gemini/client";
import { getGeminiModelName, AI_TIMEOUT_MS } from "@/lib/gemini/config";
import { ORACLE_SYSTEM_PROMPT } from "./oracleSystemPrompt";

export interface OracleMessageInput {
  role: "user" | "assistant" | "system";
  content: string;
}

export class OracleServiceError extends Error {
  constructor(public userFacingMessage: string, rawError?: unknown) {
    super(typeof rawError === "string" ? rawError : (rawError as Error)?.message || userFacingMessage);
    this.name = "OracleServiceError";
  }
}

/**
 * Executes a clinical query against Oracle using Gemini Interactions API.
 */
export async function askOracleService(
  userMessage: string,
  history: OracleMessageInput[] = [],
  apiKey?: string
): Promise<string> {
  const prompt = userMessage.trim();
  if (!prompt) {
    throw new OracleServiceError("Please enter a clinical question or case details.");
  }

  let ai;
  try {
    ai = getGeminiClient(apiKey);
  } catch (err) {
    throw new OracleServiceError("Oracle is not configured. Missing API key.", err);
  }

  const model = getGeminiModelName();

  // Format conversation history for multi-turn context
  const nonSystemHistory = history.filter((m) => m.role !== "system");
  let formattedInput = prompt;
  if (nonSystemHistory.length > 0) {
    const historyStr = nonSystemHistory
      .map((m) => `${m.role === "assistant" ? "Oracle" : "Physician"}: ${m.content}`)
      .join("\n\n");
    formattedInput = `Previous Clinical Session History:\n${historyStr}\n\nPhysician Query: ${prompt}`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  try {
    const interaction = await ai.interactions.create({
      model,
      input: formattedInput,
      system_instruction: ORACLE_SYSTEM_PROMPT,
    });

    let reply = interaction.output_text?.trim();

    if (!reply && interaction.steps) {
      for (const step of interaction.steps) {
        if (step.type === "model_output") {
          const textPart = step.content?.find((c) => c.type === "text");
          if (textPart && textPart.text) {
            reply = (reply || "") + textPart.text;
          }
        }
      }
      reply = reply?.trim();
    }

    if (!reply) {
      throw new Error("EMPTY_GEMINI_RESPONSE");
    }

    return reply;
  } catch (error: unknown) {
    const errStr = String((error as Error)?.message || error);
    if (errStr.includes("API_KEY_INVALID") || errStr.includes("API key not valid")) {
      throw new OracleServiceError("Oracle API key configuration error. Please check admin settings.", error);
    }
    if (errStr.includes("RESOURCE_EXHAUSTED") || errStr.includes("quota")) {
      throw new OracleServiceError("Oracle is receiving high traffic right now. Please try again shortly.", error);
    }
    throw new OracleServiceError("Oracle is temporarily unavailable. Please try again.", error);
  } finally {
    clearTimeout(timeout);
  }
}
