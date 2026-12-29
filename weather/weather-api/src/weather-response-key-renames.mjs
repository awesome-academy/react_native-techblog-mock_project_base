// Keys this mock names differently from OpenWeather, so its format is its own (see docs/response-fields.md).
// "parent.key" renames a key only inside that parent: "main" is a block of readings at the top and in each forecast
// point, but a condition group inside "weather".
export const WEATHER_KEY_RENAMES = {
  cod: 'code', weather: 'conditions', 'weather.main': 'group', '$.main': 'readings', 'list.main': 'readings',
  feels_like: 'feels', temp_min: 'temp_low', temp_max: 'temp_high', grnd_level: 'ground_level', temp_kf: null,
  dt: 'time', dt_txt: 'time_text', 'clouds.all': 'percent', sys: 'info', pod: 'part_of_day', pop: 'rain_chance',
  local_names: 'names', coord: 'location', timezone: 'utc_offset', deg: 'direction', base: null, list: 'points', cnt: 'count',
};
