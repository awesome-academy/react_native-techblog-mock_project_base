# CryptoCurrency API giả lập

Server chạy trên máy học viên, là nguồn dữ liệu của đề CryptoCurrency. Đường dẫn và tham số theo kiểu Coinranking API v2, nhưng **cấu trúc JSON là của riêng server này**: nhiều trường đã đổi tên hoặc bỏ bớt, nên đọc tài liệu của Coinranking sẽ không khớp. Danh sách trường của từng endpoint nằm ở [docs/response-fields.md](docs/response-fields.md).

Dữ liệu là **hư cấu**: 40 coin, 5 tag (DeFi, Stablecoin, Layer 1, Meme, Staking). Giá được **mô phỏng** bằng một đường cong cố định theo thời gian, nên giá hiện tại, `priceTrend` (sparkline), lịch sử giá và `changePercent` luôn khớp nhau, và giá thay đổi khi kéo để làm mới. Tiền pháp định (USD, EUR, VND, JPY) dùng tên thật; mã (`id`) của USD là `yhjMzLPhuIDl`, EUR là `5k-_VTxqtCEI`.

## Chạy

```bash
cd crypto/crypto-api
npm start        # http://localhost:4202
npm test
```

Cách app gọi tới server và các biến môi trường: xem [README chung](../../README.md#app-gọi-tới-server-bằng-địa-chỉ-nào).

## Khóa API

Gửi header `x-access-token: <chuỗi bất kỳ>`. Thiếu header thì trả 401 (`code: "UNAUTHORIZED"`).

## Endpoint hỗ trợ

| Đường dẫn | Tham số |
|---|---|
| `GET /v2/coins` | `orderBy` (`marketCap`, `price`, `24hVolume`, `change`, `listedAt`), `orderDirection`, `timePeriod`, `tags[]`, `uuids[]`, `symbols[]`, `search`, `referenceCurrencyUuid`, `limit` (≤ 100, mặc định 50), `offset` hoặc `cursor` |
| `GET /v2/coin/{id}` | `referenceCurrencyUuid`, `timePeriod` |
| `GET /v2/coin/{id}/price-history` | `timePeriod` (`1h` … `5y`, `all`), `referenceCurrencyUuid` |
| `GET /v2/search-suggestions` | `query`, `types[]`, `referenceCurrencyUuid` |
| `GET /v2/reference-currencies` | `types[]`, `search`, `limit`, `offset` |
| `GET /v2/tags` | |
| `GET /icons/{symbol}.png` (hoặc `.svg`) | icon coin, không cần khóa |

`timePeriod` nhận `1h, 3h, 12h, 24h, 7d, 30d, 3m, 1y, 3y, 5y`. Lịch sử giá trả điểm mới nhất trước. Tham số `orderBy` vẫn dùng tên `marketCap`, `24hVolume`, `change` dù trường trả về là `marketValue`, `volume24h`, `changePercent`.

## Dữ liệu để thử giao diện

- Khoảng 1/4 coin có icon SVG (app phải hiển thị được SVG), một coin không có màu (`color: null`), vài coin không có mô tả.
- Mô tả coin là HTML (`<p>`, `<h3>`, `<ul>`), cần render hoặc lọc thẻ.
- Coin mới niêm yết có `null` ở đầu `priceTrend` và lịch sử ngắn hơn khung thời gian.
- Stablecoin giá quanh 1 USD (JEUR quanh 1,08).

## Lỗi

| Trường hợp | Mã | Thân lỗi |
|---|---|---|
| Thiếu khóa | 401 | `code: "UNAUTHORIZED"` |
| Coin không tồn tại | 404 | `type: "COIN_NOT_FOUND"` |
| Tham số sai, tag lạ, đồng tham chiếu lạ | 422 | `VALIDATION_ERROR`, `TAG_UNAVAILABLE`, `REFERENCE_UNAVAILABLE` |
| Dùng cả `cursor` và `offset`, cursor của cách sắp xếp khác | 422 | `PAGINATION_CONFLICT`, `CURSOR_MISMATCH` |
| Ép lỗi `X-Mock-Fail: 429` | 429 | `code: "RATE_LIMIT_EXCEEDED"` |

## Giới hạn

Không có sàn giao dịch, thị trường, dữ liệu OHLC. `exchanges` và `markets` trong gợi ý tìm kiếm luôn rỗng.
