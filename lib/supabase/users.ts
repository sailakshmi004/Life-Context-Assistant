import { User, UserRow } from "@/types";
import { requireSupabase } from "./require-client";

export interface UserWithPassword extends User {
  passwordHash: string;
}

export function mapRowToUser(row: UserRow): User {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    createdAt: row.created_at,
  };
}

export const userRepository = {
  async findByEmail(email: string): Promise<UserWithPassword | null> {
    const supabase = requireSupabase();
    const { data, error } = await supabase
      .from("users")
      .select("*")
      .eq("email", email.trim().toLowerCase())
      .maybeSingle();

    if (error) throw new Error(`Failed to load user: ${error.message}`);
    if (!data) return null;

    const row = data as UserRow;
    return { ...mapRowToUser(row), passwordHash: row.password_hash };
  },

  async getById(id: string): Promise<User | null> {
    const supabase = requireSupabase();
    const { data, error } = await supabase
      .from("users")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) throw new Error(`Failed to load user: ${error.message}`);
    return data ? mapRowToUser(data as UserRow) : null;
  },

  async getByIdWithPassword(id: string): Promise<UserWithPassword | null> {
    const supabase = requireSupabase();
    const { data, error } = await supabase
      .from("users")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) throw new Error(`Failed to load user: ${error.message}`);
    if (!data) return null;

    const row = data as UserRow;
    return { ...mapRowToUser(row), passwordHash: row.password_hash };
  },

  async create(input: {
    email: string;
    name?: string | null;
    passwordHash: string;
  }): Promise<User> {
    const supabase = requireSupabase();
    const { data, error } = await supabase
      .from("users")
      .insert({
        email: input.email.trim().toLowerCase(),
        name: input.name?.trim() || null,
        password_hash: input.passwordHash,
      })
      .select()
      .single();

    if (error) {
      if (error.code === "23505") {
        throw new Error("An account with this email already exists.");
      }
      throw new Error(`Failed to create user: ${error.message}`);
    }

    return mapRowToUser(data as UserRow);
  },

  async updatePassword(id: string, passwordHash: string): Promise<boolean> {
    const supabase = requireSupabase();
    const { data, error } = await supabase
      .from("users")
      .update({ password_hash: passwordHash })
      .eq("id", id)
      .select("id");

    if (error) throw new Error(`Failed to update password: ${error.message}`);
    return Boolean(data && data.length > 0);
  },

  /** Every user, used by the scheduler to evaluate each account. */
  async listAll(): Promise<User[]> {
    const supabase = requireSupabase();
    const { data, error } = await supabase
      .from("users")
      .select("id,email,name,created_at")
      .order("created_at", { ascending: true });

    if (error) throw new Error(`Failed to list users: ${error.message}`);
    return ((data ?? []) as UserRow[]).map(mapRowToUser);
  },

  async count(): Promise<number> {
    const supabase = requireSupabase();
    const { count, error } = await supabase
      .from("users")
      .select("id", { count: "exact" })
      .limit(1);

    if (error) throw new Error(`Failed to count users: ${error.message}`);
    return count ?? 0;
  },
};
