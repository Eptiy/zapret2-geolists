# Списки для zapret2

GitHub Actions обновляет списки ежедневно в 01:23 UTC. Ручной запуск доступен в **Actions → Generate zapret2 lists → Run workflow**. При ошибке скачивания или проверки в репозитории остаётся предыдущая версия списков.

| Файл | Назначение |
| --- | --- |
| [geosite-cloudflare.list](lists/geosite-cloudflare.list) | Домены Cloudflare для общего профиля |
| [geosite-github.list](lists/geosite-github.list) | Домены GitHub для общего профиля |
| [geosite-youtube.list](lists/geosite-youtube.list) | Домены для профиля YouTube |
| [geosite-kakao.list](lists/geosite-kakao.list) | Домены категории `kakao` |
| [geosite-akamai.list](lists/geosite-akamai.list) | Домены категории `akamai` |
| [geosite-steam.list](lists/geosite-steam.list) | Категория `steam` с доменами сервисов Valve и выделенными хостами Steam на Akamai |
| [geoip-valve.list](lists/geoip-valve.list) | IPv4 и IPv6 подсети [AS32590 Valve](https://stat.ripe.net/AS32590) по данным RIPEstat |
| [geosite-ru-available-only-inside.list](lists/geosite-ru-available-only-inside.list) | Домены для `--hostlist-exclude` общего профиля |
| [geoip-cloudflare.list](lists/geoip-cloudflare.list) | Подсети Cloudflare для отдельного IP-списка |
| [geoip-ru.list](lists/geoip-ru.list) | Подсети категории `ru` из [GeoIP RunetFreedom](https://github.com/runetfreedom/russia-blocked-geoip/blob/release/text/ru.txt) |
| [geosite-aws.list](lists/geosite-aws.list) | Домены AWS, включая категорию `aws-cn` |
| [geosite-amazon.list](lists/geosite-amazon.list) | Домены категории `amazon`, включая магазин Amazon и Prime Video |
| [geosite-amazontrust.list](lists/geosite-amazontrust.list) | Домены категории `amazontrust` |
| [geoip-amazon.list](lists/geoip-amazon.list) | Подсети IPv4 и IPv6 с кодом `AMAZON` из [официального списка AWS](https://ip-ranges.amazonaws.com/ip-ranges.json) |
| [geoip-cloudfront.list](lists/geoip-cloudfront.list) | Подсети CloudFront из [GeoIP RunetFreedom](https://github.com/runetfreedom/russia-blocked-geoip/blob/release/text/cloudfront.txt) |

Для подписки открой файл и скопируй адрес кнопки **Raw**. В существующих подписках замени URL на ссылку с новым именем файла.

Доменные списки собираются из [GeoSite RunetFreedom](https://github.com/runetfreedom/russia-v2ray-rules-dat). Префикс `^` сохраняет точное совпадение. Правила по ключевым словам и регулярным выражениям журналируются и пропускаются. Если такие правила появятся в списке исключений, сборка завершится ошибкой, чтобы сохранить предыдущую версию исключений. Подсети берутся из [GeoIP RunetFreedom](https://github.com/runetfreedom/russia-blocked-geoip/blob/release/text/cloudflare.txt).
