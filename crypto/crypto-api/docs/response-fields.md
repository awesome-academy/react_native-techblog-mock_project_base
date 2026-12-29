# Trường dữ liệu trả về — crypto-api

Sinh tự động từ response thật của server giả lập (`node _shared/mock-api-kit/write-response-field-docs.mjs`). Mỗi dòng là một trường: đường dẫn JSON và kiểu. `[]` là phần tử của mảng; kiểu có `null` là trường có thể rỗng; trường chỉ có ở một số bản ghi vẫn được liệt kê.

## Danh sách coin

`GET /v2/coins`

| Trường | Kiểu |
|---|---|
| `$` | object |
| `$.status` | string |
| `$.data` | object |
| `$.data.stats` | object |
| `$.data.stats.total` | number |
| `$.data.stats.totalCoins` | number |
| `$.data.stats.totalMarkets` | number |
| `$.data.stats.totalExchanges` | number |
| `$.data.stats.totalMarketValue` | string |
| `$.data.stats.totalVolume24h` | string |
| `$.data.coins` | array |
| `$.data.coins[]` | object |
| `$.data.coins[].id` | string |
| `$.data.coins[].symbol` | string |
| `$.data.coins[].name` | string |
| `$.data.coins[].color` | null|string|string|string|string|string|string|string|string|string|string |
| `$.data.coins[].icon` | string |
| `$.data.coins[].marketValue` | string |
| `$.data.coins[].price` | string |
| `$.data.coins[].listedSince` | number |
| `$.data.coins[].tier` | number |
| `$.data.coins[].changePercent` | string |
| `$.data.coins[].rank` | number |
| `$.data.coins[].priceTrend` | array |
| `$.data.coins[].priceTrend[]` | string |
| `$.data.coins[].peak` | object |
| `$.data.coins[].peak.price` | string |
| `$.data.coins[].peak.timestamp` | number |
| `$.data.coins[].lowVolume` | boolean |
| `$.data.coins[].detailUrl` | string |
| `$.data.coins[].volume24h` | string |
| `$.data.coins[].priceInBtc` | string |
| `$.data.coins[].contractAddresses` | array |
| `$.data.coins[].isWrappedTrustless` | boolean |
| `$.data.coins[].wrappedTo` | null |
| `$.pagination` | object |
| `$.pagination.limit` | number |
| `$.pagination.hasNextPage` | boolean |
| `$.pagination.hasPreviousPage` | boolean |
| `$.pagination.nextCursor` | null |
| `$.pagination.previousCursor` | null |

## Chi tiết coin

`GET /v2/coin/{id}`

| Trường | Kiểu |
|---|---|
| `$` | object |
| `$.status` | string |
| `$.data` | object |
| `$.data.coin` | object |
| `$.data.coin.id` | string |
| `$.data.coin.symbol` | string |
| `$.data.coin.name` | string |
| `$.data.coin.color` | string |
| `$.data.coin.icon` | string |
| `$.data.coin.marketValue` | string |
| `$.data.coin.price` | string |
| `$.data.coin.listedSince` | number |
| `$.data.coin.tier` | number |
| `$.data.coin.changePercent` | string |
| `$.data.coin.rank` | number |
| `$.data.coin.priceTrend` | array |
| `$.data.coin.priceTrend[]` | string |
| `$.data.coin.peak` | object |
| `$.data.coin.peak.price` | string |
| `$.data.coin.peak.timestamp` | number |
| `$.data.coin.lowVolume` | boolean |
| `$.data.coin.detailUrl` | string |
| `$.data.coin.volume24h` | string |
| `$.data.coin.priceInBtc` | string |
| `$.data.coin.contractAddresses` | array |
| `$.data.coin.isWrappedTrustless` | boolean |
| `$.data.coin.wrappedTo` | null |
| `$.data.coin.description` | string |
| `$.data.coin.websiteUrl` | string |
| `$.data.coin.links` | array |
| `$.data.coin.links[]` | object |
| `$.data.coin.links[].name` | string |
| `$.data.coin.links[].url` | string |
| `$.data.coin.links[].type` | string |
| `$.data.coin.supply` | object |
| `$.data.coin.supply.confirmed` | boolean |
| `$.data.coin.supply.supplyAt` | number |
| `$.data.coin.supply.circulating` | string |
| `$.data.coin.supply.total` | string |
| `$.data.coin.supply.max` | string |
| `$.data.coin.dilutedMarketValue` | string |
| `$.data.coin.priceAt` | number |
| `$.data.coin.marketCount` | number |
| `$.data.coin.exchangeCount` | number |
| `$.data.coin.notices` | array |
| `$.data.coin.tags` | array |
| `$.data.coin.tags[]` | string |

## Lịch sử giá

`GET /v2/coin/{id}/price-history`

| Trường | Kiểu |
|---|---|
| `$` | object |
| `$.status` | string |
| `$.data` | object |
| `$.data.changePercent` | string |
| `$.data.history` | array |
| `$.data.history[]` | object |
| `$.data.history[].price` | string |
| `$.data.history[].timestamp` | number |

## Gợi ý tìm kiếm

`GET /v2/search-suggestions`

| Trường | Kiểu |
|---|---|
| `$` | object |
| `$.status` | string |
| `$.data` | object |
| `$.data.coins` | array |
| `$.data.coins[]` | object |
| `$.data.coins[].id` | string |
| `$.data.coins[].icon` | string |
| `$.data.coins[].name` | string |
| `$.data.coins[].symbol` | string |
| `$.data.coins[].price` | string |
| `$.data.exchanges` | array |
| `$.data.markets` | array |
| `$.data.fiat` | array |
| `$.data.fiat[]` | object |
| `$.data.fiat[].id` | string |
| `$.data.fiat[].icon` | string |
| `$.data.fiat[].name` | string |
| `$.data.fiat[].symbol` | string |
| `$.data.fiat[].price` | string |
| `$.data.categories` | array |
| `$.data.categories[]` | object |
| `$.data.categories[].slug` | string |
| `$.data.categories[].shortname` | string |
| `$.data.categories[].name` | string |
| `$.data.categories[].icon` | string |
| `$.data.categories[].numberOfCoins` | number |

## Đồng tham chiếu

`GET /v2/reference-currencies`

| Trường | Kiểu |
|---|---|
| `$` | object |
| `$.status` | string |
| `$.data` | object |
| `$.data.stats` | object |
| `$.data.stats.total` | number |
| `$.data.currencies` | array |
| `$.data.currencies[]` | object |
| `$.data.currencies[].id` | string |
| `$.data.currencies[].type` | string |
| `$.data.currencies[].symbol` | string |
| `$.data.currencies[].name` | string |
| `$.data.currencies[].icon` | string |
| `$.data.currencies[].sign` | string |
| `$.data.currencies[].unit` | null |
| `$.pagination` | object |
| `$.pagination.limit` | number |
| `$.pagination.hasNextPage` | boolean |
| `$.pagination.hasPreviousPage` | boolean |
| `$.pagination.nextCursor` | null |
| `$.pagination.previousCursor` | null |

## Tag

`GET /v2/tags`

| Trường | Kiểu |
|---|---|
| `$` | object |
| `$.status` | string |
| `$.data` | object |
| `$.data.stats` | object |
| `$.data.stats.total` | number |
| `$.data.tags` | array |
| `$.data.tags[]` | object |
| `$.data.tags[].slug` | string |
| `$.data.tags[].shortname` | string |
| `$.data.tags[].name` | string |
| `$.data.tags[].type` | string |
| `$.data.tags[].description` | string |
| `$.data.tags[].icon` | string |
| `$.data.tags[].hasContent` | boolean |
| `$.data.tags[].numberOfCoins` | number |
| `$.data.tags[].volume24h` | string |
| `$.data.tags[].volumeShare` | string |
| `$.data.tags[].marketValue` | string |
| `$.data.tags[].marketCapChange` | string |
| `$.data.tags[].marketCapShare` | string |
| `$.data.tags[].topCurrencySymbol` | string |
| `$.data.tags[].topCurrencyMarketCap` | string |
| `$.data.tags[].topCurrencyDominance` | string |
| `$.data.tags[].detailUrl` | string |
| `$.pagination` | object |
| `$.pagination.limit` | number |
| `$.pagination.hasNextPage` | boolean |
| `$.pagination.hasPreviousPage` | boolean |
| `$.pagination.nextCursor` | null |
| `$.pagination.previousCursor` | null |
