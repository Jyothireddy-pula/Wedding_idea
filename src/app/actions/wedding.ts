"use server";

import { revalidatePath } from "next/cache";
import {
  createEventInStore,
  findEventById,
  findEventBySlug,
  getDiscoveryFeedForUser,
  getEventAnalyticsFromStore,
  getMatchesForUser,
  getMessagesForMatch,
  getModerationQueueFromStore,
  getStore,
  joinOrUpsertGuestInStore,
  reportOrBlockUserInStore,
  sendMessageInStore,
  submitSwipeInStore,
  toggleInstagramShareInStore,
  updateLiveOutfitInStore,
  updatePrivacyShieldInStore,
} from "@/lib/db/store";
import {
  DEMO_CREDENTIALS,
  DEMO_EVENT_ID,
  DEMO_GUEST_USER_ID,
  DEMO_ORG_ID,
} from "@/lib/seed";
import {
  clearCurrentSession,
  getCurrentSession,
  setCurrentSession,
} from "@/lib/session";
import type {
  ChatMessage,
  DiscoveryCandidate,
  EventAnalytics,
  EventParticipant,
  GuestUser,
  MatchWithProfile,
  Organization,
  ParticipantStatus,
  PendingParticipantCard,
  WeddingEvent,
} from "@/lib/types/domain";
import {
  createEventSchema,
  joinEventWithPinSchema,
  phoneSchema,
  reportOrBlockUserSchema,
  sendMessageSchema,
  submitSwipeSchema,
  updateLiveOutfitSchema,
  updatePrivacyShieldSchema,
} from "@/lib/validation/schemas";

export async function lookupEventBySlugAction(qrSlug: string) {
  const clean = qrSlug.trim().toLowerCase();
  const ev = findEventBySlug(clean);
  if (!ev) {
    return { ok: false as const, error: "Event not found or closed." };
  }
  return { ok: true as const, event: ev };
}

export async function sendOtpAction(rawPhone: string) {
  const parsed = phoneSchema.safeParse(rawPhone);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid phone number",
    };
  }
  return {
    ok: true as const,
    phone: parsed.data,
    demoHint: `Prototype OTP: ${DEMO_CREDENTIALS.demoOtpCode}`,
  };
}

export async function enterDemoGuestAction() {
  await setCurrentSession({
    userId: DEMO_GUEST_USER_ID,
    eventId: DEMO_EVENT_ID,
    orgId: null,
    role: "guest",
  });
  revalidatePath("/discover");
  return { ok: true as const, redirectTo: "/discover" };
}

export async function enterDemoPlannerAction() {
  await setCurrentSession({
    userId: "planner-demo-owner",
    eventId: DEMO_EVENT_ID,
    orgId: DEMO_ORG_ID,
    role: "planner",
  });
  revalidatePath("/planner");
  return { ok: true as const, redirectTo: "/planner" };
}

export async function switchDemoRoleAction(targetRole: "guest" | "planner") {
  if (targetRole === "guest") {
    return enterDemoGuestAction();
  }
  return enterDemoPlannerAction();
}

export async function joinEventWithPinAction(input: unknown) {
  const parsed = joinEventWithPinSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid onboarding details",
    };
  }

  if (parsed.data.otpCode !== DEMO_CREDENTIALS.demoOtpCode) {
    return {
      ok: false as const,
      error: `Invalid OTP. Use ${DEMO_CREDENTIALS.demoOtpCode} in prototype mode.`,
    };
  }

  try {
    const result = joinOrUpsertGuestInStore(parsed.data);
    await setCurrentSession({
      userId: result.user.id,
      eventId: result.event.id,
      orgId: null,
      role: "guest",
    });
    revalidatePath("/discover");
    revalidatePath("/planner");
    return {
      ok: true as const,
      status: result.participant.status,
      eventId: result.event.id,
      redirectTo: "/discover",
    };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Could not join event",
    };
  }
}

export interface GuestWorkspacePayload {
  authenticated: boolean;
  event: WeddingEvent | null;
  user: GuestUser | null;
  participant: EventParticipant | null;
  candidates: DiscoveryCandidate[];
  matches: MatchWithProfile[];
}

export async function getGuestWorkspaceAction(): Promise<GuestWorkspacePayload> {
  const session = await getCurrentSession();
  if (!session || session.role !== "guest" || !session.eventId) {
    return {
      authenticated: false,
      event: null,
      user: null,
      participant: null,
      candidates: [],
      matches: [],
    };
  }

  const store = getStore();
  const event = findEventById(session.eventId);
  const user = store.users.find((u) => u.id === session.userId) ?? null;
  const participant =
    store.participants.find(
      (p) => p.event_id === session.eventId && p.user_id === session.userId
    ) ?? null;

  if (!event || !user || !participant) {
    return {
      authenticated: false,
      event: null,
      user: null,
      participant: null,
      candidates: [],
      matches: [],
    };
  }

  const candidates = getDiscoveryFeedForUser(event.id, user.id);
  const matches = getMatchesForUser(event.id, user.id);

  return {
    authenticated: true,
    event,
    user,
    participant,
    candidates,
    matches,
  };
}

export async function updateLiveOutfitStatusAction(input: unknown) {
  const session = await getCurrentSession();
  if (!session || session.role !== "guest") {
    return { ok: false as const, error: "Please sign in as a guest" };
  }

  const parsed = updateLiveOutfitSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid outfit status",
    };
  }

  try {
    const participant = updateLiveOutfitInStore({
      eventId: parsed.data.eventId,
      userId: session.userId,
      liveOutfitStatus: parsed.data.liveOutfitStatus,
      attendingFunctions: parsed.data.attendingFunctions,
    });
    revalidatePath("/discover");
    return { ok: true as const, participant };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Could not update status",
    };
  }
}

export async function submitSwipeAction(input: unknown) {
  const session = await getCurrentSession();
  if (!session || session.role !== "guest") {
    return { ok: false as const, error: "Please sign in to swipe" };
  }

  const parsed = submitSwipeSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid swipe",
    };
  }

  try {
    const res = submitSwipeInStore({
      eventId: parsed.data.eventId,
      swiperUserId: session.userId,
      swipedUserId: parsed.data.swipedUserId,
      direction: parsed.data.direction,
      complimentText: parsed.data.complimentText,
    });
    revalidatePath("/discover");
    return { ok: true as const, ...res };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Swipe failed",
    };
  }
}

export async function getMatchMessagesAction(matchId: string): Promise<{
  ok: boolean;
  messages: ChatMessage[];
  error?: string;
}> {
  const session = await getCurrentSession();
  if (!session || session.role !== "guest") {
    return { ok: false, messages: [], error: "Unauthorized" };
  }
  try {
    const messages = getMessagesForMatch(matchId, session.userId);
    return { ok: true, messages };
  } catch (err) {
    return {
      ok: false,
      messages: [],
      error: err instanceof Error ? err.message : "Failed to load messages",
    };
  }
}

export async function sendMessageAction(input: unknown) {
  const session = await getCurrentSession();
  if (!session || session.role !== "guest") {
    return { ok: false as const, error: "Unauthorized" };
  }

  const parsed = sendMessageSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid message",
    };
  }

  try {
    const message = sendMessageInStore(
      parsed.data.matchId,
      session.userId,
      parsed.data.content
    );
    return { ok: true as const, message };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Send failed",
    };
  }
}

export async function toggleInstagramShareAction(
  matchId: string,
  share: boolean
) {
  const session = await getCurrentSession();
  if (!session || session.role !== "guest") {
    return { ok: false as const, error: "Unauthorized" };
  }
  try {
    const match = toggleInstagramShareInStore(matchId, session.userId, share);
    return { ok: true as const, match };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Could not update share state",
    };
  }
}

export async function updatePrivacyShieldAction(input: unknown) {
  const session = await getCurrentSession();
  if (!session || session.role !== "guest") {
    return { ok: false as const, error: "Unauthorized" };
  }
  const parsed = updatePrivacyShieldSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid privacy settings",
    };
  }
  try {
    const res = updatePrivacyShieldInStore({
      eventId: parsed.data.eventId,
      userId: session.userId,
      hideFromRelatives: parsed.data.hideFromRelatives,
      isIncognito: parsed.data.isIncognito,
      blockedPhones: parsed.data.blockedPhones,
    });
    revalidatePath("/discover");
    return { ok: true as const, ...res };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to update privacy shield",
    };
  }
}

export async function reportOrBlockUserAction(input: unknown) {
  const session = await getCurrentSession();
  if (!session || session.role !== "guest") {
    return { ok: false as const, error: "Unauthorized" };
  }
  const parsed = reportOrBlockUserSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid report payload",
    };
  }
  try {
    const res = reportOrBlockUserInStore({
      eventId: parsed.data.eventId,
      reporterUserId: session.userId,
      targetUserId: parsed.data.targetUserId,
      actionType: parsed.data.actionType,
      reason: parsed.data.reason,
    });
    revalidatePath("/discover");
    return { ok: true as const, ...res };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Could not process safety action",
    };
  }
}

// ============================================================================
// PLANNER / HOST ACTIONS
// ============================================================================

export async function getPlannerDashboardAction(): Promise<{
  authenticated: boolean;
  organization: Organization | null;
  events: WeddingEvent[];
  analyticsByEvent: Record<string, EventAnalytics>;
  queueByEvent: Record<string, PendingParticipantCard[]>;
}> {
  const session = await getCurrentSession();
  if (!session || session.role !== "planner") {
    return {
      authenticated: false,
      organization: null,
      events: [],
      analyticsByEvent: {},
      queueByEvent: {},
    };
  }

  const store = getStore();
  const org =
    store.organizations.find((o) => o.id === (session.orgId ?? DEMO_ORG_ID)) ??
    null;
  const events = store.events.filter((e) => e.org_id === (org?.id ?? DEMO_ORG_ID));
  const analyticsByEvent: Record<string, EventAnalytics> = {};
  const queueByEvent: Record<string, PendingParticipantCard[]> = {};

  for (const ev of events) {
    analyticsByEvent[ev.id] = getEventAnalyticsFromStore(ev.id);
    queueByEvent[ev.id] = getModerationQueueFromStore(ev.id);
  }

  return {
    authenticated: true,
    organization: org,
    events,
    analyticsByEvent,
    queueByEvent,
  };
}

export async function createEventAction(input: unknown) {
  const session = await getCurrentSession();
  if (!session || session.role !== "planner") {
    return { ok: false as const, error: "Planner authentication required" };
  }

  const parsed = createEventSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid event payload",
    };
  }

  try {
    const event = createEventInStore({
      orgId: session.orgId ?? DEMO_ORG_ID,
      ...parsed.data,
    });
    revalidatePath("/planner");
    return { ok: true as const, event };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to create event",
    };
  }
}

export async function toggleEventApprovalModeAction(
  eventId: string,
  requireApproval: boolean
) {
  const session = await getCurrentSession();
  if (!session || session.role !== "planner") {
    return { ok: false as const, error: "Unauthorized" };
  }
  const event = findEventById(eventId);
  if (!event) return { ok: false as const, error: "Event not found" };
  event.require_approval = requireApproval;
  revalidatePath("/planner");
  return { ok: true as const, event };
}

export async function moderateParticipantAction(
  eventId: string,
  participantId: string,
  status: ParticipantStatus
) {
  const session = await getCurrentSession();
  if (!session || session.role !== "planner") {
    return { ok: false as const, error: "Unauthorized" };
  }
  const store = getStore();
  const participant = store.participants.find(
    (p) => p.id === participantId && p.event_id === eventId
  );
  if (!participant) {
    return { ok: false as const, error: "Participant not found" };
  }
  participant.status = status;
  revalidatePath("/planner");
  revalidatePath("/discover");
  return { ok: true as const, participant };
}

export async function logoutSessionAction() {
  await clearCurrentSession();
  return { ok: true as const };
}
