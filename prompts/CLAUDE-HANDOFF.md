# Вхідне повідомлення для Claude Code

Ти продовжуєш Europe Agency Facebook Ads Automation у цьому приватному checkout. Спочатку README → docs/СТАН.md → docs/FACEBOOK.md → docs/КРЕАТИВИ.md → docs/ЛЕНДИНГИ.md. Старі STATUS і memory є датованими snapshots, live code новіший. Працюй українською, коротко та доказово.

Спочатку виконай безпечні локальні перевірки README. Під час орієнтації не змінюй live рекламу, бюджети, Pages, Pixel, hosted env, D1, VPS чи домен. Токени отримуй приватним каналом через env; не друкуй значення. Ніколи не вважай manifest або local PASS доказом active campaign/ad.

Для аудиту реклами зістав campaign/ad IDs, image hashes, destination URL/UTM, Meta Insights і lead count/quality. Результати позначай: локально доведено / live readback / історична примітка / неперевірено. Власник має окремо дозволяти spend/публікацію; не дублюй один creative на15campaigns. Перевіряй applicable special category.

Для креативів бери prompts/ і existing layouts; base generation потребує окремої image capability. Built-in Codex ImageGen не переноситься як папка. Standalone API є в skills/imagegen/scripts/image_gen.py, historical model/cost невідомі. Для render без AI використовуй Sharp; assets віднови за media inventory. Тексти й офери підтверджуй з власником, не вигадуй earnings proof.

Для майбутніх змін лендингів працюй у site/; GitHub archive refs — історія, Sites remote — окремий production source. Після дозволених змін перевіряй build і відображення на реальному домені; acceptance CAPI не обіцяє Ads attribution.
