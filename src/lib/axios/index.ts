import { ApiClient } from "./client/ApiClient";
import { AuthEndpoints } from "./endpoints/auth";
import { DiscordEndpoints } from "./endpoints/discord";
import { VbucksEndpoints } from "./endpoints/vbucks";

export * from "./client/config";

export { ApiClient } from "./client/ApiClient";
export { AuthEndpoints } from "./endpoints/auth";
export { DiscordEndpoints } from "./endpoints/discord";
export { VbucksEndpoints } from "./endpoints/vbucks";

class ZevaApiClient extends ApiClient {
  public readonly auth: AuthEndpoints;
  public readonly discord: DiscordEndpoints;
  public readonly vbucks: VbucksEndpoints;

  constructor(config = {}) {
    super(config);
    this.auth = new AuthEndpoints(this);
    this.discord = new DiscordEndpoints(this);
    this.vbucks = new VbucksEndpoints(this);
  }
}

const api = new ZevaApiClient();
export default api;

export { ZevaApiClient };
