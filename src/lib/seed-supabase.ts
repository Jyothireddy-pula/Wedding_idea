import { createSupabaseAdminClient } from "@/lib/db/supabase";
import { createSeedDataset } from "@/lib/seed";

/**
 * Seeds a live Supabase database with 1 active wedding ("Rohan & Ananya")
 * and 8 realistic Indian guest profiles.
 */
export async function seedLiveSupabase() {
  const admin = createSupabaseAdminClient();
  if (!admin) {
    throw new Error(
      "Supabase admin credentials are not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    );
  }

  const dataset = createSeedDataset();

  const { error: eventErr } = await admin
    .from("events")
    .upsert(dataset.events, { onConflict: "id" });
  if (eventErr) throw eventErr;

  const { error: guestsErr } = await admin
    .from("guests")
    .upsert(dataset.guests, { onConflict: "id" });
  if (guestsErr) throw guestsErr;

  const { error: swipesErr } = await admin
    .from("swipes")
    .upsert(dataset.swipes, { onConflict: "id" });
  if (swipesErr) throw swipesErr;

  const { error: matchesErr } = await admin
    .from("matches")
    .upsert(dataset.matches, { onConflict: "id" });
  if (matchesErr) throw matchesErr;

  const { error: msgErr } = await admin
    .from("messages")
    .upsert(dataset.messages, { onConflict: "id" });
  if (msgErr) throw msgErr;

  return {
    seededEvents: dataset.events.length,
    seededGuests: dataset.guests.length,
    seededMatches: dataset.matches.length,
  };
}
