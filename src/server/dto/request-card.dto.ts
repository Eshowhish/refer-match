import type { ReferralRequestStatus } from "@prisma/client";

export interface RequestRecommendationSummaryDTO {
  providerId: string;
  providerName: string;
  recommenderName: string;
  recommendedAt: string;
}

export interface RequestCardDTO {
  id: string;
  category: string;
  serviceArea: string;
  description: string;
  shareToken: string;
  status: ReferralRequestStatus;
  createdAt: string;
  recommendations: RequestRecommendationSummaryDTO[];
}

export interface PublicRequestCardDTO {
  id: string;
  shareToken: string;
  category: string;
  serviceArea: string;
  description: string;
  status: ReferralRequestStatus;
  createdAt: string;
  seeker: {
    id: string;
    displayName: string;
  };
  viaUser: {
    id: string;
    displayName: string;
  } | null;
  isOwner: boolean;
}

export interface NetworkJobDTO {
  id: string;
  shareToken: string;
  category: string;
  serviceArea: string;
  description: string;
  status: ReferralRequestStatus;
  createdAt: string;
  seekerId: string;
  seekerName: string;
  degree: 1 | 2;
  viaFriendName: string | null;
}
