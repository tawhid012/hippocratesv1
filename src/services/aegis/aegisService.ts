import "server-only";

import { getGeminiClient } from "@/lib/gemini/client";
import { getGeminiModelName, AI_TIMEOUT_MS } from "@/lib/gemini/config";
import { AEGIS_SYSTEM_PROMPT, AEGIS_REPORT_PROMPT } from "./aegisSystemPrompt";
import { evaluateSafety } from "@/lib/aegis/safety";
import type { ReportAnalysisResult, SafetyEvaluation } from "@/lib/types";

export interface AegisAttachmentInput {
  fileBase64: string;
  mimeType: string;
  fileName: string;
  fileSize?: number;
}

export interface AegisMessageInput {
  role: "user" | "assistant" | "system";
  content: string;
  attachment?: {
    name: string;
    type: string;
  };
  reportAnalysis?: ReportAnalysisResult;
}

export interface AegisServiceResponse {
  reply: string;
  safetyEvaluation: SafetyEvaluation;
  reportAnalysis?: ReportAnalysisResult;
}

export class AegisServiceError extends Error {
  constructor(public userFacingMessage: string, rawError?: unknown) {
    super(typeof rawError === "string" ? rawError : (rawError as Error)?.message || userFacingMessage);
    this.name = "AegisServiceError";
  }
}

function parseJsonSafely(raw: string): any {
  const jsonMatch = raw.match(/```json\s*([\s\S]*?)\s*```/) || raw.match(/([\{\[][\s\S]*[\}\]])/);
  const target = jsonMatch ? jsonMatch[1] : raw;
  try {
    return JSON.parse(target);
  } catch {
    return null;
  }
}

function formatReportResponse(fileName: string, analysis: ReportAnalysisResult): string {
  const parts: string[] = [];
  parts.push(`I have analyzed **${fileName}**. Here is a clear summary of your report:\n`);

  if (analysis.overall_summary) {
    parts.push(`### Summary\n${analysis.overall_summary}\n`);
  }

  if (analysis.tests && analysis.tests.length > 0) {
    parts.push(`### Laboratory Results`);
    for (const test of analysis.tests) {
      const statusBadge = test.status ? ` **[${test.status}]**` : "";
      const unitStr = test.unit ? ` ${test.unit}` : "";
      const refStr = test.reference_range ? ` (Ref Range: ${test.reference_range})` : "";
      parts.push(`- **${test.test_name}**: ${test.value}${unitStr}${refStr}${statusBadge}`);
      if (test.explanation) {
        parts.push(`  *${test.explanation}*`);
      }
    }
    parts.push("");
  }

  if (analysis.key_findings && analysis.key_findings.length > 0) {
    parts.push(`### Key Findings`);
    for (const finding of analysis.key_findings) {
      parts.push(`- ${finding}`);
    }
    parts.push("");
  }

  if (analysis.red_flags && analysis.red_flags.length > 0) {
    parts.push(`### Items Requiring Doctor Attention`);
    for (const flag of analysis.red_flags) {
      parts.push(`- ${flag}`);
    }
    parts.push("");
  }

  if (analysis.questions_for_doctor && analysis.questions_for_doctor.length > 0) {
    parts.push(`### Questions for Your Doctor`);
    for (const q of analysis.questions_for_doctor) {
      parts.push(`- ${q}`);
    }
    parts.push("");
  }

  parts.push(`---\n*Disclaimer: This analysis helps you understand your medical report in simple terms. It does not replace an official interpretation or medical diagnosis from your doctor.*`);

  return parts.join("\n");
}

/**
 * Handles patient health queries and report analysis using Gemini Interactions API.
 */
export async function askAegisService(
  userMessage: string,
  history: AegisMessageInput[] = [],
  attachment?: AegisAttachmentInput,
  apiKey?: string
): Promise<AegisServiceResponse> {
  const prompt = userMessage.trim();
  if (!prompt && !attachment?.fileBase64) {
    throw new AegisServiceError("Please enter a health question or attach a medical report.");
  }

  let ai;
  try {
    ai = getGeminiClient(apiKey);
  } catch (err) {
    throw new AegisServiceError("Aegis is temporarily unavailable. Missing API key.", err);
  }

  const model = getGeminiModelName();
  let safetyEval = evaluateSafety(prompt);
  let reportAnalysis: ReportAnalysisResult | undefined = undefined;

  // Case 1: Attachment uploaded - analyze document/image
  if (attachment?.fileBase64 && attachment?.mimeType) {
    const fileName = attachment.fileName || "Medical Report";
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

    try {
      const isPdf = attachment.mimeType.includes("pdf");
      const isImage = attachment.mimeType.includes("image");

      let inputContent: any[];
      if (isImage || isPdf) {
        inputContent = [
          {
            type: "image",
            data: attachment.fileBase64,
            mime_type: attachment.mimeType,
          },
          {
            type: "text",
            text: `${AEGIS_REPORT_PROMPT}\n\nPatient Note: ${prompt || "Analyze this report."}`,
          },
        ];
      } else {
        inputContent = [
          {
            type: "text",
            text: `${AEGIS_REPORT_PROMPT}\n\nPatient Note: ${prompt}`,
          },
        ];
      }

      const interaction = await ai.interactions.create({
        model,
        input: inputContent,
      });

      let rawOutput = interaction.output_text?.trim() || "";
      if (!rawOutput && interaction.steps) {
        for (const step of interaction.steps) {
          if (step.type === "model_output") {
            const textPart = step.content?.find((c) => c.type === "text");
            if (textPart?.text) rawOutput += textPart.text;
          }
        }
      }

      const parsed = parseJsonSafely(rawOutput);
      if (parsed) {
        reportAnalysis = {
          report_type: parsed.report_type || "Medical Report",
          patient_name_or_id: parsed.patient_name_or_id || "Anonymous",
          report_date: parsed.report_date || "Unknown",
          lab_name: parsed.lab_name || "Laboratory",
          overall_summary: parsed.overall_summary || "Report analyzed successfully.",
          key_findings: Array.isArray(parsed.key_findings) ? parsed.key_findings : [],
          red_flags: Array.isArray(parsed.potential_red_flags) ? parsed.potential_red_flags : [],
          questions_for_doctor: Array.isArray(parsed.questions_for_doctor) ? parsed.questions_for_doctor : [],
          tests: Array.isArray(parsed.results)
            ? parsed.results.map((r: any) => ({
                test_name: r.test_name || "Test",
                value: String(r.value || "N/A"),
                unit: r.unit || "",
                reference_range: r.reference_range || "N/A",
                status: r.status || "UNKNOWN",
                explanation: r.explanation || "",
                requires_medical_review: Boolean(r.requires_medical_review),
              }))
            : [],
        };
      } else {
        reportAnalysis = {
          overall_summary: rawOutput || "Report uploaded and reviewed.",
          key_findings: [rawOutput],
        };
      }

      const formattedReply = formatReportResponse(fileName, reportAnalysis);

      // Check red flags for safety evaluation
      if (reportAnalysis.red_flags && reportAnalysis.red_flags.length > 0) {
        const flagEval = evaluateSafety(reportAnalysis.red_flags.join(" "));
        if (flagEval.level === "POTENTIAL_EMERGENCY") {
          safetyEval = flagEval;
        }
      }

      return {
        reply: formattedReply,
        safetyEvaluation: safetyEval,
        reportAnalysis,
      };
    } catch (error: unknown) {
      throw new AegisServiceError("Aegis was unable to process the uploaded report. Please try again with a clear image or PDF.", error);
    } finally {
      clearTimeout(timeout);
    }
  }

  // Case 2: Standard Aegis chat turn (with full Aegis history & report context)
  const nonSystemHistory = history.filter((m) => m.role !== "system");
  let formattedInput = prompt;

  if (nonSystemHistory.length > 0) {
    const historyLines: string[] = [];
    for (const m of nonSystemHistory) {
      if (m.reportAnalysis?.overall_summary) {
        historyLines.push(`[Attached Report Context]: ${m.reportAnalysis.overall_summary}`);
        if (m.reportAnalysis.tests?.length) {
          const testSummary = m.reportAnalysis.tests
            .map((t) => `${t.test_name}: ${t.value} ${t.unit} (Ref: ${t.reference_range}, Status: ${t.status})`)
            .join("; ");
          historyLines.push(`[Lab Test Results]: ${testSummary}`);
        }
      }
      historyLines.push(`${m.role === "assistant" ? "Aegis" : "Patient"}: ${m.content}`);
    }
    formattedInput = `Previous Session History:\n${historyLines.join("\n\n")}\n\nPatient Query: ${prompt}`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  try {
    const interaction = await ai.interactions.create({
      model,
      input: formattedInput,
      system_instruction: AEGIS_SYSTEM_PROMPT,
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

    return {
      reply,
      safetyEvaluation: safetyEval,
    };
  } catch (error: unknown) {
    const errStr = String((error as Error)?.message || error);
    if (errStr.includes("API_KEY_INVALID") || errStr.includes("API key not valid")) {
      throw new AegisServiceError("Aegis is temporarily unable to connect. Please check configuration.", error);
    }
    throw new AegisServiceError("Aegis is temporarily unable to respond. Please try again.", error);
  } finally {
    clearTimeout(timeout);
  }
}
