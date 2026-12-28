import { ApiClient } from "../client/ApiClient";
import { API_ENDPOINTS } from "../client/config";
import { ApiResult } from "../../../app/types/client";

type DiscordCallbackResponse = string | { url: string };

export class DiscordEndpoints {
  constructor(private client: ApiClient) {}

  async getCallback(): Promise<ApiResult<DiscordCallbackResponse>> {
    return this.client.get<DiscordCallbackResponse>(API_ENDPOINTS.DISCORD_CALLBACK);
  }
}
