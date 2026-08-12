import { apiError, ok, parseJsonError } from "@/lib/api/response";
import { createCase, listCases, type WorkspaceType } from "@/lib/cases/repository";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const wsParam = searchParams.get("workspace") as WorkspaceType | null;
    const workspace = wsParam === "aegis" || wsParam === "oracle" ? wsParam : undefined;

    return ok({ cases: await listCases(workspace) });
  } catch {
    return apiError("Unable to load cases.", 500);
  }
}

export async function POST(request: Request) {
  let body: { title?: string; workspace?: WorkspaceType } = {};
  try {
    body = await request.json();
  } catch {
    return parseJsonError();
  }

  try {
    const workspace = body.workspace === "aegis" ? "aegis" : "oracle";
    return ok({ case: await createCase(body.title || "Untitled Session", workspace) }, { status: 201 });
  } catch {
    return apiError("Unable to create case.", 500);
  }
}
