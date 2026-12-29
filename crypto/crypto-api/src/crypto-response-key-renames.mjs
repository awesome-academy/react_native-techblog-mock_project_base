// Keys this mock names differently from Coinranking, so its format is its own (see docs/response-fields.md).
export const CRYPTO_KEY_RENAMES = {
  uuid: 'id', iconUrl: 'icon', '24hVolume': 'volume24h', marketCap: 'marketValue', sparkline: 'priceTrend',
  change: 'changePercent', coinrankingUrl: 'detailUrl', btcPrice: 'priceInBtc', listedAt: 'listedSince', allTimeHigh: 'peak',
  numberOfMarkets: 'marketCount', numberOfExchanges: 'exchangeCount', total24hVolume: 'totalVolume24h',
  totalMarketCap: 'totalMarketValue', fullyDilutedMarketCap: 'dilutedMarketValue', coinGeckoId: null, coinMarketCapId: null,
};
