import { DailyForecast, HourlyForecast, WeatherContextData, WeatherSummary } from "@/types";
import { fallbackWeather } from "@/lib/fallback-data";
import { log } from "@/lib/log";
import { request as httpsRequest } from "node:https";

/**
 * Checks whether WeatherAPI credentials are configured.
 */
export function isWeatherApiConfigured(): boolean {
  const key = process.env.WEATHER_API_KEY;
  if (!key) return false;
  if (key === "your-weatherapi-key-here" || key.includes("your-weather")) return false;
  return true;
}

// In-Memory cache for weather responses (15-minute TTL)
interface CacheEntry {
  data: WeatherContextData;
  timestamp: number;
}
const weatherCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

interface WeatherApiResponse {
  ok: boolean;
  status: number;
  // WeatherAPI payload is mapped field-by-field below.
  json: any;
}

const WEATHER_TIMEOUT_MS = 8_000;

/**
 * Single WeatherAPI request, forced over IPv4.
 *
 * Node's global fetch prefers IPv6 when a record exists. On networks with a
 * broken IPv6 route (common on shared VPS/container hosts), the connection
 * hangs until it times out even though IPv4 works, which silently degraded the
 * app to fallback weather. `family: 4` avoids that failure mode entirely.
 */
function requestWeatherOnce(url: string): Promise<WeatherApiResponse> {
  return new Promise((resolve, reject) => {
    const req = httpsRequest(
      url,
      { family: 4, timeout: WEATHER_TIMEOUT_MS },
      (res) => {
        let body = "";
        res.setEncoding("utf8");
        res.on("data", (chunk: string) => {
          body += chunk;
        });
        res.on("end", () => {
          const status = res.statusCode ?? 0;
          try {
            resolve({
              ok: status >= 200 && status < 300,
              status,
              json: JSON.parse(body),
            });
          } catch {
            reject(
              new Error(`WeatherAPI returned invalid JSON (HTTP ${status})`)
            );
          }
        });
      }
    );

    req.on("timeout", () =>
      req.destroy(new Error("WeatherAPI request timed out"))
    );
    req.on("error", reject);
    req.end();
  });
}

/**
 * Fetches weather with a small retry for transient network/5xx failures.
 * Client errors (4xx) are returned immediately because retrying will not help.
 */
async function fetchWeatherWithRetry(url: string): Promise<WeatherApiResponse> {
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await requestWeatherOnce(url);
      if (response.ok || response.status < 500) return response;
      lastError = new Error(`WeatherAPI responded with HTTP ${response.status}`);
    } catch (err: unknown) {
      lastError = err;
    }

    if (attempt === 0) {
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("WeatherAPI request failed");
}

/**
 * Neutral placeholder forecast for offline/fallback mode.
 *
 * It deliberately reports 0% rain and an "Unavailable" condition. Alert
 * generation skips non-live data, so this can never fabricate a rain warning.
 */
function generateFallbackForecast(
  location: string,
  reason = "Live weather is unavailable."
): WeatherContextData {
  const now = new Date();
  const hours: HourlyForecast[] = Array.from({ length: 24 }).map((_, i) => {
    const hourDate = new Date(now);
    hourDate.setHours(i, 0, 0, 0);
    return {
      time: hourDate.toISOString(),
      timeEpoch: Math.floor(hourDate.getTime() / 1000),
      tempC: 0,
      condition: "Unavailable",
      chanceOfRain: 0,
      precipMm: 0,
      humidity: 0,
      windSpeedKmh: 0,
      feelsLikeC: 0,
    };
  });

  const currentSummary: WeatherSummary = {
    location: location || fallbackWeather.location,
    region: "—",
    country: "—",
    condition: "Weather unavailable",
    temperatureC: 0,
    feelsLikeC: 0,
    precipitationProbability: 0,
    humidity: 0,
    windSpeedKmh: 0,
    updatedAt: "—",
    forecastNote:
      "Live weather is unavailable, so no alerts are generated. Check WEATHER_API_KEY and network access to api.weatherapi.com.",
  };

  return {
    location: currentSummary.location,
    region: "—",
    country: "—",
    current: currentSummary,
    forecast: [
      {
        date: now.toISOString().split("T")[0],
        maxTempC: 0,
        minTempC: 0,
        chanceOfRain: 0,
        condition: "Unavailable",
        hours,
      },
    ],
    isLive: false,
    fallbackReason: reason,
    cachedAt: new Date().toISOString(),
  };
}

/**
 * Fetches real weather and hourly forecasts from WeatherAPI,
 * with caching and automatic fallback.
 */
export async function getWeatherForecast(
  locationQuery: string = "Hyderabad"
): Promise<WeatherContextData> {
  const normalizedLoc = locationQuery.trim() || "Hyderabad";
  const cacheKey = normalizedLoc.toLowerCase();

  // Check cache
  const cached = weatherCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }

  const apiKey = process.env.WEATHER_API_KEY;

  if (!isWeatherApiConfigured() || !apiKey) {
    return generateFallbackForecast(
      normalizedLoc,
      "WEATHER_API_KEY is missing or still set to a placeholder."
    );
  }

  try {
    const url = `https://api.weatherapi.com/v1/forecast.json?key=${encodeURIComponent(
      apiKey
    )}&q=${encodeURIComponent(normalizedLoc)}&days=2&aqi=no&alerts=no`;

    const res = await fetchWeatherWithRetry(url);

    if (!res.ok) {
      log("warn", "weather", `WeatherAPI returned status ${res.status}; using fallback`);
      return generateFallbackForecast(
        normalizedLoc,
        `WeatherAPI returned HTTP ${res.status}.`
      );
    }

    const data = res.json;

    if (data.error) {
      log("warn", "weather", `WeatherAPI error: ${data.error.message}`);
      return generateFallbackForecast(
        normalizedLoc,
        `WeatherAPI error: ${data.error.message}`
      );
    }

    // Map WeatherAPI response to WeatherContextData
    const currentDayForecast = data.forecast?.forecastday?.[0];
    const dailyChanceOfRain =
      Number(currentDayForecast?.day?.daily_chance_of_rain) ||
      (Number(currentDayForecast?.day?.daily_will_it_rain) ? 100 : 0);

    const forecastHours: HourlyForecast[] = (currentDayForecast?.hour || []).map(
      (h: any) => ({
        time: h.time,
        timeEpoch: h.time_epoch,
        tempC: Math.round(h.temp_c * 10) / 10,
        condition: h.condition?.text || "Unknown",
        conditionIcon: h.condition?.icon?.startsWith("//")
          ? `https:${h.condition.icon}`
          : h.condition?.icon,
        chanceOfRain: Number(h.chance_of_rain || 0),
        precipMm: Number(h.precip_mm || 0),
        humidity: Number(h.humidity || 0),
        windSpeedKmh: Math.round(Number(h.wind_kph || 0)),
        feelsLikeC: Math.round(Number(h.feelslike_c || h.temp_c)),
      })
    );

    const dailyForecasts: DailyForecast[] = (data.forecast?.forecastday || []).map(
      (f: any) => ({
        date: f.date,
        maxTempC: Math.round(f.day?.maxtemp_c),
        minTempC: Math.round(f.day?.mintemp_c),
        chanceOfRain: Number(f.day?.daily_chance_of_rain || 0),
        condition: f.day?.condition?.text || "Clear",
        conditionIcon: f.day?.condition?.icon?.startsWith("//")
          ? `https:${f.day.condition.icon}`
          : f.day?.condition?.icon,
        hours: (f.hour || []).map((h: any) => ({
          time: h.time,
          timeEpoch: h.time_epoch,
          tempC: Math.round(h.temp_c * 10) / 10,
          condition: h.condition?.text || "Unknown",
          conditionIcon: h.condition?.icon?.startsWith("//")
            ? `https:${h.condition.icon}`
            : h.condition?.icon,
          chanceOfRain: Number(h.chance_of_rain || 0),
          precipMm: Number(h.precip_mm || 0),
          humidity: Number(h.humidity || 0),
          windSpeedKmh: Math.round(Number(h.wind_kph || 0)),
          feelsLikeC: Math.round(Number(h.feelslike_c || h.temp_c)),
        })),
      })
    );

    // Create forecast note based on highest chance of rain
    let forecastNote = "No significant rain expected today.";
    const rainyHours = forecastHours.filter((h) => h.chanceOfRain >= 40);
    if (rainyHours.length > 0) {
      const firstHour = rainyHours[0].time.split(" ")[1];
      const lastHour = rainyHours[rainyHours.length - 1].time.split(" ")[1];
      const maxChance = Math.max(...rainyHours.map((h) => h.chanceOfRain));
      forecastNote = `Rain showers expected (${maxChance}% chance) between ${firstHour} and ${lastHour}.`;
    }

    const currentSummary: WeatherSummary = {
      location: data.location.name,
      region: data.location.region,
      country: data.location.country,
      condition: data.current.condition.text,
      conditionIcon: data.current.condition.icon?.startsWith("//")
        ? `https:${data.current.condition.icon}`
        : data.current.condition.icon,
      temperatureC: Math.round(data.current.temp_c * 10) / 10,
      feelsLikeC: Math.round(data.current.feelslike_c * 10) / 10,
      precipitationProbability: dailyChanceOfRain,
      humidity: data.current.humidity,
      windSpeedKmh: Math.round(data.current.wind_kph),
      updatedAt: new Date().toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
      }),
      forecastNote,
    };

    const result: WeatherContextData = {
      location: data.location.name,
      region: data.location.region,
      country: data.location.country,
      current: currentSummary,
      forecast: dailyForecasts,
      isLive: true,
      cachedAt: new Date().toISOString(),
    };

    weatherCache.set(cacheKey, { data: result, timestamp: Date.now() });
    return result;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    log("error", "weather", "Exception fetching forecast; using fallback", {
      error: message,
    });
    return generateFallbackForecast(
      normalizedLoc,
      `Could not reach WeatherAPI from the server (${message}).`
    );
  }
}
