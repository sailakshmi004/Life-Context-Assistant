import { AppSettings, AppSettingsRow } from "@/types";
import { requireSupabase } from "./require-client";

const FALLBACK_LOCATION = "Hyderabad";

export function mapRowToSettings(row: AppSettingsRow): AppSettings {
  return {
    defaultLocation: row.default_location,
    notificationsEnabled: row.notifications_enabled,
    pushEnabled: row.push_enabled,
    lastSyncAt: row.last_sync_at ?? null,
    lastSyncStatus: row.last_sync_status ?? null,
    lastSyncError: row.last_sync_error ?? null,
  };
}

export const settingsRepository = {
  /** Returns the user's settings, creating the row on first access. */
  async get(userId: string): Promise<AppSettings> {
    const supabase = requireSupabase();
    const { data, error } = await supabase
      .from("user_settings")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    if (error) throw new Error(`Failed to load settings: ${error.message}`);
    if (data) return mapRowToSettings(data as AppSettingsRow);

    const { data: created, error: createError } = await supabase
      .from("user_settings")
      .insert({
        user_id: userId,
        default_location: FALLBACK_LOCATION,
        notifications_enabled: true,
        push_enabled: false,
      })
      .select()
      .single();

    if (createError)
      throw new Error(`Failed to initialise settings: ${createError.message}`);
    return mapRowToSettings(created as AppSettingsRow);
  },

  async update(
    userId: string,
    input: Partial<AppSettings>
  ): Promise<AppSettings> {
    const supabase = requireSupabase();
    const payload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (input.defaultLocation !== undefined)
      payload.default_location = input.defaultLocation;
    if (input.notificationsEnabled !== undefined)
      payload.notifications_enabled = input.notificationsEnabled;
    if (input.pushEnabled !== undefined)
      payload.push_enabled = input.pushEnabled;

    const { data, error } = await supabase
      .from("user_settings")
      .upsert({ user_id: userId, ...payload }, { onConflict: "user_id" })
      .select()
      .single();

    if (error) throw new Error(`Failed to update settings: ${error.message}`);
    if (!data) throw new Error("Settings row not found");
    return mapRowToSettings(data as AppSettingsRow);
  },

  /**
   * Records the outcome of the latest notification sync for one user.
   * Failures here are non-fatal.
   */
  async recordSync(
    userId: string,
    status: "ok" | "error",
    error: string | null
  ): Promise<void> {
    const supabase = requireSupabase();
    const { error: dbError } = await supabase
      .from("user_settings")
      .update({
        last_sync_at: new Date().toISOString(),
        last_sync_status: status,
        last_sync_error: error,
      })
      .eq("user_id", userId);

    if (dbError) {
      console.warn(
        `[settingsRepository.recordSync] Could not record sync state: ${dbError.message}`
      );
    }
  },
};
