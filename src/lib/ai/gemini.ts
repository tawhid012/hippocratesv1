import { GoogleGenAI } from "@google/genai";
import { AI_TIMEOUT_MS, DEFAULT_GEMINI_MODEL } from "@/config/ai";
import type { AIProvider, OracleMessage } from "./provider";

export const geminiProvider: AIProvider = {
  id: "gemini",

  async generateReply(messages: OracleMessage[], apiKey: string) {
    const ai = new GoogleGenAI({ apiKey });
    const model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;

    const systemPrompt = messages.find((message) => message.role === "system")?.content;
    const nonSystemMessages = messages.filter((message) => message.role !== "system");

    // Format conversation history into input prompt
    const lastUserMessage = nonSystemMessages[nonSystemMessages.length - 1]?.content || "";
    const conversationHistory = nonSystemMessages.slice(0, -1);

    let formattedInput = lastUserMessage;
    if (conversationHistory.length > 0) {
      const historyStr = conversationHistory
        .map((m) => `${m.role === "assistant" ? "Assistant" : "User"}: ${m.content}`)
        .join("\n\n");
      formattedInput = `Previous conversation history:\n${historyStr}\n\nUser: ${lastUserMessage}`;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

    try {
      const interaction = await ai.interactions.create({
        model,
        input: formattedInput,
        system_instruction: systemPrompt,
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
        throw new Error("EMPTY_PROVIDER_RESPONSE");
      }

      return reply;
    } catch (error: unknown) {
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new Error("TIMEOUT");
      }
      const errMessage = error instanceof Error ? error.message : String(error);
      if (errMessage.includes("API_KEY_INVALID") || errMessage.includes("API key not valid") || errMessage.includes("INVALID_ARGUMENT") && errMessage.includes("API key")) {
        throw new Error("INVALID_API_KEY");
      }
      if (errMessage.includes("RESOURCE_EXHAUSTED") || errMessage.includes("quota")) {
        throw new Error("RATE_LIMIT");
      }
      throw new Error(errMessage || "Gemini provider error.");
    } finally {
      clearTimeout(timeout);
    }
  },

  async testConnection(apiKey) {
    const ai = new GoogleGenAI({ apiKey });
    const model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

    try {
      await ai.interactions.create({
        model,
        input: "Reply with ok.",
        system_instruction: "You are Oracle.",
      });
    } catch (error: unknown) {
      const errMessage = error instanceof Error ? error.message : String(error);
      if (errMessage.includes("API_KEY_INVALID") || errMessage.includes("API key not valid")) {
        throw new Error("INVALID_API_KEY");
      }
      throw new Error(errMessage);
    } finally {
      clearTimeout(timeout);
    }
  },
};
