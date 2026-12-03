import { createSupabaseAdminClient } from "@/lib/db/supabase";
import { createSeedDataset } from "@/lib/seed";

/**
 * Seeds a live Supabase database with the demo Udaipur wedding and 10 Indian guest profiles.
 * Usage: set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, then run via tsx/ts-node.
 */
export async function seedLiveSupabase() {
  const admin = createSupabaseAdminClient();
  if (!admin) {
    throw new Error(
      "Supabase admin credentials are not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    );
  }

  const dataset = createSeedDataset();

  const { error: orgErr } = await admin
    .from("organizations")
    .upsert(dataset.organizations, { onConflict: "id" });
  if (orgErr) throw orgErr;

  const { error: eventErr } = await admin
    .from("events")
    .upsert(dataset.events, { onConflict: "id" });
  if (eventErr) throw eventErr;

  const { error: usersErr } = await admin
    .from("users")
    .upsert(dataset.users, { onConflict: "id" });
  if (usersErr) throw usersErr;

  const { error: partErr } = await admin
    .from("event_participants")
    .upsert(dataset.participants, { onConflict: "id" });
  if (partErr) throw partErr;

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
    seededGuests: dataset.users.length,
    seededMatches: dataset.matches.length,
  };
}
