import { apiError, ok, parseJsonError } from "@/lib/api/response";
import { askAegisService, AegisServiceError } from "@/services/aegis/aegisService";
import {
  addCaseMessage,
  createCase,
  getAegisHistory,
  renameCase,
} from "@/lib/cases/repository";

function deriveCaseTitle(message: string, fileName?: string) {
  if (fileName) {
    return `Report: ${fileName}`;
  }
  const compact = message.replace(/\s+/g, " ").trim();
  if (!compact) return "Patient Health Query";
  return compact.length > 54 ? `${compact.slice(0, 54)}…` : compact;
}

export async function POST(request: Request) {
  let body: {
    message?: unknown;
    caseId?: unknown;
    attachment?: {
      fileBase64?: string;
      mimeType?: string;
      fileName?: string;
      fileSize?: number;
    };
  };

  try {
    body = await request.json();
  } catch {
    return parseJsonError();
  }

  const rawMessage = typeof body.message === "string" ? body.message.trim() : "";
  const attachment = body.attachment;

  if (!rawMessage && !attachment?.fileBase64) {
    return apiError("Please enter a health question or attach a medical report.", 400);
  }

  try {
    const caseIdStr = typeof body.caseId === "string" && body.caseId ? body.caseId : null;
    const isNewCase = !caseIdStr;

    const history = caseIdStr ? await getAegisHistory(caseIdStr) : [];

    const aegisRes = await askAegisService(rawMessage, history, attachment ? {
      fileBase64: attachment.fileBase64 || "",
      mimeType: attachment.mimeType || "",
      fileName: attachment.fileName || "Medical Report",
      fileSize: attachment.fileSize,
    } : undefined);

    const finalCaseId = caseIdStr || (await createCase(deriveCaseTitle(rawMessage, attachment?.fileName), "aegis")).id;

    const userMessageContent = rawMessage || `Uploaded medical report: ${attachment?.fileName || "Document"}`;
    const userMessage = await addCaseMessage(finalCaseId, "user", userMessageContent, {
      attachment: attachment
        ? {
            name: attachment.fileName || "Medical Report",
            type: attachment.mimeType || "application/pdf",
            size: attachment.fileSize,
          }
        : undefined,
    });

    const assistantMessage = await addCaseMessage(finalCaseId, "assistant", aegisRes.reply, {
      reportAnalysis: aegisRes.reportAnalysis,
    });

    if (isNewCase) {
      await renameCase(finalCaseId, deriveCaseTitle(rawMessage, attachment?.fileName));
    }

    return ok({
      reply: aegisRes.reply,
      caseId: finalCaseId,
      model: "aegis-core",
      safetyEvaluation: aegisRes.safetyEvaluation,
      reportAnalysis: aegisRes.reportAnalysis,
      messages: {
        user: userMessage,
        assistant: assistantMessage,
      },
    });
  } catch (error) {
    if (error instanceof AegisServiceError) {
      return apiError(error.userFacingMessage, 500);
    }
    const msg = error instanceof Error ? error.message : "Aegis is temporarily unable to respond. Please try again.";
    return apiError(msg, 500);
  }
}
