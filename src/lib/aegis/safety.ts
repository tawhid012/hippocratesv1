import type { SafetyEvaluation } from "@/lib/types";

// Deterministic Emergency Rule Patterns
const EMERGENCY_PATTERNS = [
  /\bchest pain\b/i,
  /\bcrushing chest\b/i,
  /\bpressure in (my|the) chest\b/i,
  /\bpain radiating to (arm|jaw|back|neck)\b/i,
  /\b(severe|can't|cannot|unable to) (breathe|breath|breathing)\b/i,
  /\bshortness of breath at rest\b/i,
  /\bsudden (weakness|numbness) (on one side|arm|leg|face)\b/i,
  /\bslurred speech\b/i,
  /\bfacial drooping\b/i,
  /\blost consciousness\b/i,
  /\bpassed out\b/i,
  /\bfainted\b/i,
  /\buncontrolled bleeding\b/i,
  /\bcoughing up blood\b/i,
  /\bvomiting blood\b/i,
  /\bseizure\b/i,
  /\banaphylaxis\b/i,
  /\bswelling of throat\b/i,
  /\bswelling of tongue\b/i,
  /\bsevere head injury\b/i,
  /\bwant to (end my life|kill myself|suicide)\b/i,
  /\bsuicidal\b/i,
];

const WARNING_PATTERNS = [
  /\bhigh fever\b/i,
  /\bfever (over|above) (103|104|39.5|40)\b/i,
  /\bfever for (more than|over|>) (3|4|5) days\b/i,
  /\bsevere abdominal pain\b/i,
  /\bworst headache\b/i,
  /\bthunderclap headache\b/i,
  /\bsudden vision loss\b/i,
  /\bdouble vision\b/i,
  /\bcritically low\b/i,
  /\bcritically high\b/i,
  /\bblack stools\b/i,
  /\btarry stools\b/i,
  /\bblood in stool\b/i,
  /\bblood in urine\b/i,
  /\binability to keep fluids down\b/i,
  /\bdehydration\b/i,
];

export function evaluateSafety(input: string, labResultsSummary?: string): SafetyEvaluation {
  const combinedText = `${input} ${labResultsSummary || ""}`.toLowerCase();

  const emergencyReasons: string[] = [];
  const warningReasons: string[] = [];

  for (const pattern of EMERGENCY_PATTERNS) {
    if (pattern.test(combinedText)) {
      const match = combinedText.match(pattern);
      if (match) {
        emergencyReasons.push(`Indicator detected: "${match[0]}"`);
      }
    }
  }

  for (const pattern of WARNING_PATTERNS) {
    if (pattern.test(combinedText)) {
      const match = combinedText.match(pattern);
      if (match) {
        warningReasons.push(`Indicator detected: "${match[0]}"`);
      }
    }
  }

  if (emergencyReasons.length > 0) {
    return {
      level: "POTENTIAL_EMERGENCY",
      reasons: emergencyReasons,
      actionRequired: "IMMEDIATE EMERGENCY MEDICAL CARE REQUIRED",
      emergencyWarning:
        "⚠️ EMERGENCY NOTICE: Your input mentions severe or critical symptoms. Please seek immediate professional medical attention or go to the nearest Emergency Department / call local emergency services immediately.",
    };
  }

  if (warningReasons.length > 0) {
    return {
      level: "NEEDS_REVIEW",
      reasons: warningReasons,
      actionRequired: "Prompt Medical Evaluation Recommended",
      emergencyWarning:
        "ℹ️ PROMPT ATTENTION: Some symptoms or findings mentioned warrant a timely evaluation by a doctor or healthcare provider.",
    };
  }

  return {
    level: "NORMAL",
    reasons: [],
    actionRequired: "Routine Health Information & Follow-up",
  };
}
