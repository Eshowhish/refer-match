import type {
  NotificationType,
  ReferralLeadStatus,
} from "@prisma/client";

export interface ReferralPassDTO {
  leadId: string;
  passCode: string;
  status: ReferralLeadStatus;
  createdAt: string;
  seeker: {
    id: string;
    displayName: string;
  };
  provider: {
    id: string;
    name: string;
    categories: string[];
    serviceAreas: string[];
    /** Only populated when viewer is the seeker who unlocked this pass */
    phone: string | null;
    lineContact: string | null;
  };
  connectorNames: string[];
  trustBannerText: string;
  copyableMessage: string;
  isSeekerViewer: boolean;
  hasFeedback: boolean;
}

export interface UnlockedPassSummaryDTO {
  leadId: string;
  passCode: string;
  status: ReferralLeadStatus;
  providerName: string;
  connectorNames: string[];
  createdAt: string;
  hasFeedback: boolean;
}

export interface NotificationDTO {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  linkHref: string | null;
  readAt: string | null;
  createdAt: string;
}
