// "Signaler un commentaire": the reasons a member can pick.
export const REPORT_REASONS = {
  spam: "Spam ou publicité",
  harassment: "Harcèlement ou insultes",
  hate: "Propos haineux ou discriminatoires",
  spoiler: "Spoiler",
  inappropriate: "Contenu choquant ou inapproprié",
  other: "Autre",
} as const;

export type ReportReason = keyof typeof REPORT_REASONS;

export const REPORT_DETAILS_MAX = 500;

export function isReportReason(value: string): value is ReportReason {
  return Object.prototype.hasOwnProperty.call(REPORT_REASONS, value);
}
