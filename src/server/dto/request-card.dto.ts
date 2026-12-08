import type { ReferralRequestStatus } from "@prisma/client";

export interface RequestCardDTO {
  id: string;
  category: string;
  serviceArea: string;
  description: string;
  shareToken: string;
  status: ReferralRequestStatus;
  createdAt: string;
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
