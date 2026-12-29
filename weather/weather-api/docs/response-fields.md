# Trường dữ liệu trả về — weather-api

Sinh tự động từ response thật của server giả lập (`node _shared/mock-api-kit/write-response-field-docs.mjs`). Mỗi dòng là một trường: đường dẫn JSON và kiểu. `[]` là phần tử của mảng; kiểu có `null` là trường có thể rỗng; trường chỉ có ở một số bản ghi vẫn được liệt kê.

## Thời tiết hiện tại

`GET /data/2.5/weather`

| Trường | Kiểu |
|---|---|
| `$` | object |
| `$.location` | object |
| `$.location.lon` | number |
| `$.location.lat` | number |
| `$.conditions` | array |
| `$.conditions[]` | object |
| `$.conditions[].id` | number |
| `$.conditions[].group` | string |
| `$.conditions[].description` | string |
| `$.conditions[].icon` | string |
| `$.readings` | object |
| `$.readings.temp` | number |
| `$.readings.feels` | number |
| `$.readings.temp_low` | number |
| `$.readings.temp_high` | number |
| `$.readings.pressure` | number |
| `$.readings.humidity` | number |
| `$.readings.sea_level` | number |
| `$.readings.ground_level` | number |
| `$.visibility` | number |
| `$.wind` | object |
| `$.wind.speed` | number |
| `$.wind.direction` | number |
| `$.wind.gust` | number |
| `$.clouds` | object |
| `$.clouds.percent` | number |
| `$.time` | number |
| `$.info` | object |
| `$.info.type` | number |
| `$.info.id` | number |
| `$.info.country` | string |
| `$.info.sunrise` | number |
| `$.info.sunset` | number |
| `$.utc_offset` | number |
| `$.id` | number |
| `$.name` | string |
| `$.code` | number |

## Dự báo 5 ngày, mỗi 3 giờ

`GET /data/2.5/forecast`

| Trường | Kiểu |
|---|---|
| `$` | object |
| `$.code` | string |
| `$.message` | number |
| `$.count` | number |
| `$.points` | array |
| `$.points[]` | object |
| `$.points[].time` | number |
| `$.points[].readings` | object |
| `$.points[].readings.temp` | number |
| `$.points[].readings.feels` | number |
| `$.points[].readings.temp_low` | number |
| `$.points[].readings.temp_high` | number |
| `$.points[].readings.pressure` | number |
| `$.points[].readings.humidity` | number |
| `$.points[].readings.sea_level` | number |
| `$.points[].readings.ground_level` | number |
| `$.points[].conditions` | array |
| `$.points[].conditions[]` | object |
| `$.points[].conditions[].id` | number |
| `$.points[].conditions[].group` | string |
| `$.points[].conditions[].description` | string |
| `$.points[].conditions[].icon` | string |
| `$.points[].clouds` | object |
| `$.points[].clouds.percent` | number |
| `$.points[].wind` | object |
| `$.points[].wind.speed` | number |
| `$.points[].wind.direction` | number |
| `$.points[].wind.gust` | number |
| `$.points[].visibility` | number |
| `$.points[].rain_chance` | number |
| `$.points[].info` | object |
| `$.points[].info.part_of_day` | string |
| `$.points[].time_text` | string |
| `$.points[].rain` | object |
| `$.points[].rain.3h` | number |
| `$.city` | object |
| `$.city.id` | number |
| `$.city.name` | string |
| `$.city.location` | object |
| `$.city.location.lat` | number |
| `$.city.location.lon` | number |
| `$.city.country` | string |
| `$.city.population` | number |
| `$.city.utc_offset` | number |
| `$.city.sunrise` | number |
| `$.city.sunset` | number |
| `$.points[].snow` | object |
| `$.points[].snow.3h` | number |

## Tìm địa điểm theo tên

`GET /geo/1.0/direct`

| Trường | Kiểu |
|---|---|
| `$` | array |
| `$[]` | object |
| `$[].name` | string |
| `$[].names` | object |
| `$[].names.en` | string |
| `$[].names.vi` | string |
| `$[].lat` | number |
| `$[].lon` | number |
| `$[].country` | string |
| `$[].state` | string |

## Tìm địa điểm theo tọa độ

`GET /geo/1.0/reverse`

| Trường | Kiểu |
|---|---|
| `$` | array |
| `$[]` | object |
| `$[].name` | string |
| `$[].names` | object |
| `$[].names.en` | string |
| `$[].names.vi` | string |
| `$[].lat` | number |
| `$[].lon` | number |
| `$[].country` | string |
| `$[].state` | string |
