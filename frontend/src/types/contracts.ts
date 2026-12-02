export interface EventSummary {
  address: string;
  name: string;
  description: string;
  eventDate: string;
  workloadHours: number;
  organizer: string;
  isActive: boolean;
  totalIssued: number;
}

export interface CertificateValidation {
  eventAddress: string;
  participantAddress: string;
  isValid: boolean;
  exists: boolean;
  recipientName: string;
  issuedAt: number;
  revokedAt: number;
  revocationReason: string;
  eventName: string;
  eventDescription: string;
  eventDate: string;
  workloadHours: number;
  organizer: string;
  eventIsActive: boolean;
  totalIssued: number;
}

export interface IssuedCertificateItem {
  recipient: string;
  recipientName: string;
  isValid: boolean;
  exists: boolean;
  issuedAt: number;
  revokedAt: number;
  revocationReason: string;
}

export type ActivityType =
  | "EventCreated"
  | "CertificateIssued"
  | "CertificateRevoked"
  | "EventClosed";

export interface ActivityItem {
  id: string;
  type: ActivityType;
  title: string;
  description: string;
  eventAddress: string;
  txHash?: string;
  timestamp: number;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: "success" | "info" | "warning" | "error";
}
