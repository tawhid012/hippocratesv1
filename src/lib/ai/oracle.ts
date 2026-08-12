import "server-only";

import { askOracleService, OracleServiceError, type OracleMessageInput } from "@/services/oracle/oracleService";

export { OracleServiceError as OracleError };

export function getUserFacingOracleError(error: unknown): string {
  if (error instanceof OracleServiceError) {
    return error.userFacingMessage;
  }
  return error instanceof Error ? error.message : "Oracle is temporarily unavailable. Please try again.";
}

export async function askOracle(userMessage: string, history: OracleMessageInput[] = [], apiKey?: string) {
  try {
    return await askOracleService(userMessage, history, apiKey);
  } catch (error) {
    throw error;
  }
}
