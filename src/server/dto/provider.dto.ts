import type { ClaimStatus, EndorsementTier, ProviderStatus } from "@prisma/client";

/**
 * Pocket List item returned to the referrer (owner of the endorsement).
 * Never exposes `hiddenTrustScore` or private feedback flags.
 */
export interface PocketListItemDTO {
  endorsementId: string;
  tier: EndorsementTier;
  comment: string;
  endorsedAt: string;
  provider: {
    id: string;
    name: string;
    phone: string | null;
    lineContact: string | null;
    categories: string[];
    serviceAreas: string[];
    claimStatus: ClaimStatus;
    status: ProviderStatus;
    isCreatedByMe: boolean;
  };
}

/**
 * Public-safe provider summary shown on `/claim/[token]` before claiming.
 * Omits `hiddenTrustScore` and raw private metadata.
 */
export interface ClaimPreviewDTO {
  tokenStatus: "VALID" | "EXPIRED" | "USED" | "ALREADY_CLAIMED" | "NOT_FOUND";
  provider?: {
    id: string;
    name: string;
    categories: string[];
    serviceAreas: string[];
    claimStatus: ClaimStatus;
    endorsementCount: number;
    referrerNames: string[];
  };
}

export interface ClaimedProviderProfileDTO {
  id: string;
  name: string;
  phone: string | null;
  lineContact: string | null;
  categories: string[];
  serviceAreas: string[];
  claimStatus: ClaimStatus;
  status: ProviderStatus;
}
