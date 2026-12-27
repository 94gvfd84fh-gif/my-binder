import { supabase } from "../lib/supabaseClient";

export async function getProfile(userId) {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();

  if (error && error.code !== "PGRST116") {
    throw error;
  }

  return data;
}

export async function saveProfile(profile) {
  const { data, error } = await supabase
    .from("profiles")
    .upsert({
      ...profile,
      account_type: profile.account_type || profile.accountType || "Collector",
    })
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function getPublicProfiles() {
  const { data, error } = await supabase
    .from("community_profiles")
    .select(
      "id, username, account_type, favorite_tcg, favorite_set, location, collector_since, bio, avatar, profile_theme, profile_accent_color, profile_banner, profile_layout, profile_tagline, updated_at"
    )
    .order("updated_at", { ascending: false })
    .limit(80);

  if (error) {
    throw error;
  }

  return data || [];
}


export async function getPublicProfile(profileId) {
  const { data, error } = await supabase
    .from("community_profiles")
    .select(
      "id, username, account_type, favorite_tcg, favorite_set, location, collector_since, bio, avatar, profile_theme, profile_accent_color, profile_banner, profile_layout, profile_tagline, updated_at"
    )
    .eq("id", profileId)
    .single();

  if (error && error.code !== "PGRST116") {
    throw error;
  }

  return data;
}


export async function getProfileByUsername(username) {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, username")
    .ilike("username", username)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

export async function isUsernameAvailable(username, excludeUserId) {
  const { data, error } = await supabase.rpc("is_username_available", {
    candidate: username,
    exclude_user: excludeUserId || null,
  });

  if (!error && typeof data === "boolean") {
    return data;
  }

  // Fallback until migration 202612270006_unique_usernames.sql is applied.
  const existing = await getProfileByUsername(username);
  return !existing || existing.id === excludeUserId;
}

export async function publishProfile(userId, visible, names) {
  const { error } = await supabase.from("profiles")
    .update({ community_visible: visible, shared_binders: visible ? names : [] })
    .eq("id", userId).select("id").single();
  if (error) throw error;
}

export async function sharedCards(profileId) {
  const rows = [];
  let total;
  do {
    const { data, count, error } = await supabase.from("community_binder_cards")
      .select("*", { count: "exact" }).eq("profile_id", profileId)
      .order("binder_name").order("card_id").range(rows.length, rows.length + 49);
    if (error) throw error;
    if (!data.length && rows.length < count) throw new Error("Reload to see all cards.");
    rows.push(...data);
    total = count;
  } while (rows.length < total);
  return rows;
}
