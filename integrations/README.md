# Meta Ads integration

The primary campaign-management engine is a pinned, self-hosted checkout of
`byadsco/meta-ads-mcp` v3.5.0 at commit
`f5bc9661b0c2d9c7a23deb9d38dc3d154eccf5c4`.

Local verification completed before use:

- production dependency audit: 0 known vulnerabilities after lockfile updates;
- TypeScript typecheck: passed;
- full Vitest suite: passed;
- production build: passed.

The Meta token is not stored in this folder. Use
`automation/store_meta_access_token.sh` to save it in macOS Keychain. Codex
starts the MCP through `automation/run_meta_ads_mcp.sh`.

Operational policy for Europe Agency:

- only ad account `333990228720844` is in scope;
- ads are prepared for Marketing API Page ID `1306928659165439` (`TechnoBlog574`; Facebook profile URL ID `61593243134082`) and Pixel `3987509884878976`; the ad-account and Pixel association must be revalidated after Meta reauthorization;
- new campaigns, ad sets, and ads are prepared as `PAUSED`;
- initial budget is USD 3 per campaign and USD 45 total per day;
- automatic budget increases and destructive deletes are not allowed;
- activation requires the owner's explicit launch approval;
- the existing `automation/meta_ads.py` remains the independent reporting and
  stop-loss layer.
