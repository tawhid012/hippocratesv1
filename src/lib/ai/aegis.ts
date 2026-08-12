import "server-only";

import {
  askAegisService,
  AegisServiceError,
  type AegisMessageInput,
  type AegisAttachmentInput,
  type AegisServiceResponse,
} from "@/services/aegis/aegisService";

export { AegisServiceError as AegisError };

export async function askAegis(
  userMessage: string,
  history: AegisMessageInput[] = [],
  attachment?: AegisAttachmentInput,
  apiKey?: string
): Promise<AegisServiceResponse> {
  return askAegisService(userMessage, history, attachment, apiKey);
}

export async function analyzeMedicalReportWithAI(
  fileBase64: string,
  mimeType: string,
  userNotes?: string
) {
  const res = await askAegisService(userNotes || "Analyze medical report", [], {
    fileBase64,
    mimeType,
    fileName: "Medical Report",
  });
  return res.reportAnalysis;
}
