import { NextRequest, NextResponse } from "next/server";
import { getWeatherForecast } from "@/lib/weather/client";
import { settingsRepository } from "@/lib/supabase/settings";
import { publicErrorMessage } from "@/lib/api/error";
import { resolveUserId, unauthorizedResponse } from "@/lib/api/auth";

export const dynamic = "force-dynamic";

/**
 * GET /api/weather
 * Returns live/cached weather and hourly forecast data for context evaluation.
 */
export async function GET(request: NextRequest) {
  const userId = await resolveUserId(request);
  if (!userId) return unauthorizedResponse();

  try {
    const { searchParams } = new URL(request.url);
    let location = searchParams.get("location")?.trim();

    // Without an explicit location, follow the user's configured default
    // instead of a hardcoded city.
    if (!location) {
      try {
        const settings = await settingsRepository.get(userId);
        location = settings.defaultLocation;
      } catch {
        location = "Hyderabad";
      }
    }

    const weatherData = await getWeatherForecast(location);

    return NextResponse.json(
      {
        success: true,
        data: weatherData,
      },
      { status: 200 }
    );
  } catch (error: unknown) {
    console.error("[GET /api/weather] Error:", error);
    const message = publicErrorMessage(error, "Failed to fetch weather data");
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
