import type { ClaimStatus, EndorsementTier } from "@prisma/client";

/**
 * Privacy-safe search result returned to the seeker.
 * Strictly omits `phone`, `lineContact`, and `hiddenTrustScore`.
 */
export interface ProviderSearchResultDTO {
  providerId: string;
  name: string;
  categories: string[];
  serviceAreas: string[];
  claimStatus: ClaimStatus;
  hasPhone: boolean;
  hasLineContact: boolean;
  degree: 0 | 1 | 2;
  tier: EndorsementTier;
  comment: string;
  connectorIds: string[];
  connectorNames: string[];
  networkEndorsementCount: number;
  isSelfExpert: boolean;
  isMe: boolean;
  isUnlockedByMe: boolean;
  unlockedPassCode: string | null;
}

export interface FriendSummaryDTO {
  id: string;
  displayName: string;
  region: string | null;
  pocketCount: number;
  connectedAt: string;
}

export interface InvitePreviewDTO {
  inviter: {
    id: string;
    displayName: string;
    region: string | null;
    pocketCount: number;
  } | null;
  alreadyFriends: boolean;
  isSelf: boolean;
}
