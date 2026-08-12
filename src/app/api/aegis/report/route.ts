import { apiError, ok } from "@/lib/api/response";
import { analyzeMedicalReportWithAI, AegisError } from "@/lib/ai/aegis";
import { evaluateSafety } from "@/lib/aegis/safety";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const textContext = (formData.get("textContext") as string) || "";

    if (!file && !textContext) {
      return apiError("Please upload a medical report file (PDF, JPG, PNG) or provide report text.", 400);
    }

    let fileBase64: string | undefined;
    let mimeType: string | undefined;

    if (file) {
      const allowedTypes = [
        "application/pdf",
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/webp",
      ];

      mimeType = file.type;
      if (!allowedTypes.includes(mimeType) && !file.name.match(/\.(pdf|jpg|jpeg|png)$/i)) {
        return apiError("Unsupported file format. Please upload PDF, JPG, JPEG, or PNG files.", 400);
      }

      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);
      fileBase64 = buffer.toString("base64");
    }

    const reportResult = await analyzeMedicalReportWithAI(fileBase64, mimeType, textContext);

    // Evaluate safety on findings & red flags
    const summaryText = `${reportResult.overall_summary} ${(reportResult.potential_red_flags || []).join(" ")}`;
    const safetyEval = evaluateSafety(summaryText);

    return ok({
      reportResult,
      safetyEvaluation: safetyEval,
    });
  } catch (error) {
    if (error instanceof AegisError) {
      return apiError(error.message, 500);
    }
    const msg = error instanceof Error ? error.message : "Failed to analyze medical report.";
    return apiError(msg, 500);
  }
}
