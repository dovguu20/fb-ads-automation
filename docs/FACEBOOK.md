# Facebook: IDs, API та обмеження

Збережені public resource IDs: ad account 333990228720844, Page1306928659165439, Pixel3987509884878976, Instagram17841430166454214, застосунок Models2 / App ID1628656675484245 (історичний screenshot). Business Portfolio ID достовірно не збережений. Належність і права перевірити read-only до дій.

`automation/meta_ads.py`: health/readiness/snapshot/review/rules; `stats_bot.py`: звіти та confirmation pause; `meta_token_manager.py`: debug expiry+scope warnings. `create_paused_preview.py`: одна manifest row, paused campaign/adset/ad з перевіркою creative hash/URL. `create_round10.py`: кампанія+adset+image uploads, самі ads окремо. `integrations/byadsco-meta-ads-mcp/` має tools campaigns/adsets/ads/creatives/media з guardrails.

Доведено локально лише можливості коду, не чинні production permissions. Потребуються ads_read/ads_management і доступ до account/Page/Pixel; додаткові Page scopes залежать від операції. Історично працював user token; Models2 Live/business verification були блокером. Не діагностуйте всі помилки як Development mode без точного Graph error.

Renewal: debugger перевіряє user token; long-lived exchange залежить від app secret/авторизації; автоматичного Threads th_refresh_token тут немає. Без system-user/business setup потрібна повторна user authorization. Секрети — Keychain або runtime env, не SQLite state. Стан token freshness не перевірений у передачі.

R08 план:15×$3/day=$45, UA, sticky split п'яти B-воронок, кожен унікальний asset, all PAUSED. Це не поточний бюджет. Пізніший R10/R11 код: $2/adset/day, UA+PL, women18–30, Ukrainian/Russian, Facebook+Instagram, без Audience Network, advantage_audience0; створює PAUSED. Власник змінював налаштування вручну. Вибір Employment може обмежувати демографічний targeting; старі payload не є дозволом обходити правила.

Історичні труднощі: невідповідний/повторний creative, відсутні ads при створених shells, API creative writes, verification/2FA/passkeys, lead delivery без Meta attribution. Точних rejection IDs, ban reasons або enforcement rule export немає. Не стверджуйте, що акаунт забанений чи розблокований зараз.
