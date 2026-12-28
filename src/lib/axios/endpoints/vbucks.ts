import { ApiClient } from "../client/ApiClient";
import { ApiResult } from "../../../app/types/client";

export type VbucksStatusResponse = {
  claimAmount: number;
  cooldownMs: number;
  remainingMs: number;
  canClaim: boolean;
  currentVbucks: number;
  ZevaClaimAt: string | null;
  lastClaimAt: string | null;
};

export type VbucksClaimResponse = {
  success: boolean;
  claimedAmount: number;
  currentVbucks: number;
  canClaim: boolean;
  remainingMs: number;
  ZevaClaimAt: string | null;
};

export class VbucksEndpoints {
  constructor(private client: ApiClient) {}

  async getStatus(token: string): Promise<ApiResult<VbucksStatusResponse>> {
    return this.client.get<VbucksStatusResponse>("/launcher/vbucks/status", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  }

  async claim(token: string): Promise<ApiResult<VbucksClaimResponse>> {
    return this.client.post<VbucksClaimResponse>("/launcher/vbucks/claim", {}, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  }
}
