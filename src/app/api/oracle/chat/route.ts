import { apiError, ok, parseJsonError } from "@/lib/api/response";
import { askOracleService, getUserFacingOracleError } from "@/services/oracle/oracleService";
import {
  addCaseMessage,
  createCase,
  getOracleHistory,
  renameCase,
} from "@/lib/cases/repository";

function deriveCaseTitle(message: string) {
  const compact = message.replace(/\s+/g, " ").trim();
  if (!compact) return "Clinical Case";
  return compact.length > 54 ? `${compact.slice(0, 54)}…` : compact;
}

export async function POST(request: Request) {
  let body: { message?: unknown; caseId?: unknown };
  try {
    body = await request.json();
  } catch {
    return parseJsonError();
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) return apiError("Please enter a clinical question or case details.", 400);

  try {
    const caseIdStr = typeof body.caseId === "string" && body.caseId ? body.caseId : null;
    const history = caseIdStr ? await getOracleHistory(caseIdStr) : [];

    const reply = await askOracleService(message, history);

    const isNewCase = !caseIdStr;
    const finalCaseId = caseIdStr || (await createCase(deriveCaseTitle(message), "oracle")).id;

    const userMessage = await addCaseMessage(finalCaseId, "user", message);
    const assistantMessage = await addCaseMessage(finalCaseId, "assistant", reply);

    if (isNewCase) {
      await renameCase(finalCaseId, deriveCaseTitle(message));
    }

    return ok({
      reply,
      caseId: finalCaseId,
      model: "oracle-core",
      messages: {
        user: userMessage,
        assistant: assistantMessage,
      },
    });
  } catch (error) {
    return apiError(getUserFacingOracleError(error), 500);
  }
}
