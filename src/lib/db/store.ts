import { randomUUID } from "node:crypto";
import { createFestiveAvatarDataUrl } from "@/lib/avatars";
import { getPhoneLast4, normalizePhoneE164 } from "@/lib/security/phone";
import { createSeedDataset, DEMO_ORG_ID, type SeedDataset } from "@/lib/seed";
import type {
  ChatMessage,
  DiscoveryCandidate,
  EventAnalytics,
  EventParticipant,
  GuestUser,
  MatchRecord,
  MatchWithProfile,
  PendingParticipantCard,
  PlanTier,
  SwipeDirection,
  WeddingEvent,
} from "@/lib/types/domain";

declare global {
  // eslint-disable-next-line no-var
  var __shaadisparkStore: SeedDataset | undefined;
}

export function getStore(): SeedDataset {
  if (!globalThis.__shaadisparkStore) {
    globalThis.__shaadisparkStore = createSeedDataset();
  }
  return globalThis.__shaadisparkStore;
}

export function resetStoreForTests(): SeedDataset {
  globalThis.__shaadisparkStore = createSeedDataset();
  return globalThis.__shaadisparkStore;
}

export function calculateAge(dobIso: string, now = new Date()): number {
  const [y, m, d] = dobIso.split("-").map(Number);
  if (!y || !m || !d) return 25;
  let age = now.getUTCFullYear() - y;
  const mDiff = now.getUTCMonth() + 1 - m;
  if (mDiff < 0 || (mDiff === 0 && now.getUTCDate() < d)) {
    age -= 1;
  }
  return age;
}

export function findEventBySlug(qrSlug: string): WeddingEvent | null {
  const store = getStore();
  return store.events.find((e) => e.qr_slug === qrSlug && e.is_active) ?? null;
}

export function findEventById(eventId: string): WeddingEvent | null {
  const store = getStore();
  return store.events.find((e) => e.id === eventId) ?? null;
}

export function isPhoneBlockedBetween(userA: GuestUser, userB: GuestUser): boolean {
  return (
    userA.blocked_phones.includes(userB.phone) ||
    userB.blocked_phones.includes(userA.phone)
  );
}

export function isRelativeHidden(
  viewerParticipant: EventParticipant,
  viewerUser: GuestUser,
  targetParticipant: EventParticipant,
  targetUser: GuestUser
): boolean {
  if (isPhoneBlockedBetween(viewerUser, targetUser)) {
    return true;
  }

  const isSameSideRelative = (rel: string) =>
    /cousin|family|brother|sister|uncle|aunt/i.test(rel);

  if (
    targetParticipant.hide_from_relatives &&
    targetParticipant.side === viewerParticipant.side &&
    isSameSideRelative(viewerParticipant.relation_tag)
  ) {
    return true;
  }

  if (
    viewerParticipant.hide_from_relatives &&
    viewerParticipant.side === targetParticipant.side &&
    isSameSideRelative(targetParticipant.relation_tag)
  ) {
    return true;
  }

  return false;
}

export function joinOrUpsertGuestInStore(input: {
  qrSlug: string;
  eventPin: string;
  phone: string;
  fullName: string;
  gender: GuestUser["gender"];
  dob: string;
  city: string;
  profession: string;
  side: "BRIDE" | "GROOM";
  relationTag: string;
  attendingFunctions: string[];
  liveOutfitStatus: string;
  isIncognito: boolean;
  icebreakerPrompt: string;
  icebreakerAnswer: string;
  instagramHandle?: string;
  linkedinUrl?: string;
  avatarDataUrl?: string;
}): { event: WeddingEvent; user: GuestUser; participant: EventParticipant } {
  const store = getStore();
  const event = store.events.find(
    (e) => e.qr_slug === input.qrSlug && e.is_active
  );
  if (!event) {
    throw new Error("Wedding event not found or inactive");
  }
  if (new Date(event.expires_at).getTime() <= Date.now()) {
    throw new Error("This wedding room has closed");
  }
  if (event.event_pin !== input.eventPin) {
    throw new Error("Incorrect 6-digit event PIN");
  }

  const normalizedPhone = normalizePhoneE164(input.phone);
  let user = store.users.find((u) => u.phone === normalizedPhone);
  const initials = input.fullName
    .split(/\s+/)
    .map((p) => p[0] ?? "")
    .join("")
    .slice(0, 2);

  const avatarUrl =
    input.avatarDataUrl && input.avatarDataUrl.startsWith("data:image/")
      ? input.avatarDataUrl
      : user?.avatar_url ??
        createFestiveAvatarDataUrl({
          initials: initials || "GS",
          bgStart: "#7A1C24",
          bgEnd: "#4A0F14",
          accent: "#D4AF37",
          motif: "lotus",
        });

  if (!user) {
    user = {
      id: randomUUID(),
      phone: normalizedPhone,
      full_name: input.fullName,
      gender: input.gender,
      dob: input.dob,
      city: input.city,
      profession: input.profession,
      instagram_handle: input.instagramHandle || null,
      linkedin_url: input.linkedinUrl || null,
      avatar_url: avatarUrl,
      is_verified: true,
      blocked_phones: [],
      created_at: new Date().toISOString(),
    };
    store.users.push(user);
  } else {
    user.full_name = input.fullName;
    user.gender = input.gender;
    user.dob = input.dob;
    user.city = input.city;
    user.profession = input.profession;
    user.instagram_handle = input.instagramHandle || null;
    user.linkedin_url = input.linkedinUrl || null;
    user.avatar_url = avatarUrl;
    user.is_verified = true;
  }

  let participant = store.participants.find(
    (p) => p.event_id === event.id && p.user_id === user.id
  );
  const targetStatus = event.require_approval ? "PENDING" : "APPROVED";

  if (!participant) {
    participant = {
      id: randomUUID(),
      event_id: event.id,
      user_id: user.id,
      side: input.side,
      relation_tag: input.relationTag,
      attending_functions: input.attendingFunctions,
      live_outfit_status: input.liveOutfitStatus,
      icebreaker_prompt: input.icebreakerPrompt,
      icebreaker_answer: input.icebreakerAnswer,
      is_incognito: input.isIncognito,
      status: targetStatus,
      hide_from_relatives: false,
      joined_at: new Date().toISOString(),
    };
    store.participants.push(participant);
  } else {
    participant.side = input.side;
    participant.relation_tag = input.relationTag;
    participant.attending_functions = input.attendingFunctions;
    participant.live_outfit_status = input.liveOutfitStatus;
    participant.icebreaker_prompt = input.icebreakerPrompt;
    participant.icebreaker_answer = input.icebreakerAnswer;
    participant.is_incognito = input.isIncognito;
    if (participant.status !== "HIDDEN") {
      participant.status = event.require_approval ? "PENDING" : "APPROVED";
    }
  }

  return { event, user, participant };
}

export function updateLiveOutfitInStore(input: {
  eventId: string;
  userId: string;
  liveOutfitStatus: string;
  attendingFunctions?: string[];
}): EventParticipant {
  const store = getStore();
  const participant = store.participants.find(
    (p) => p.event_id === input.eventId && p.user_id === input.userId
  );
  if (!participant) throw new Error("Participant not found");
  participant.live_outfit_status = input.liveOutfitStatus;
  if (input.attendingFunctions) {
    participant.attending_functions = input.attendingFunctions;
  }
  return participant;
}

export function getDiscoveryFeedForUser(
  eventId: string,
  viewerUserId: string
): DiscoveryCandidate[] {
  const store = getStore();
  const viewerParticipant = store.participants.find(
    (p) => p.event_id === eventId && p.user_id === viewerUserId
  );
  const viewerUser = store.users.find((u) => u.id === viewerUserId);
  if (
    !viewerParticipant ||
    !viewerUser ||
    viewerParticipant.status !== "APPROVED"
  ) {
    return [];
  }

  const alreadySwipedIds = new Set(
    store.swipes
      .filter((s) => s.event_id === eventId && s.swiper_id === viewerUserId)
      .map((s) => s.swiped_id)
  );

  const candidates: DiscoveryCandidate[] = [];

  for (const targetParticipant of store.participants) {
    if (
      targetParticipant.event_id !== eventId ||
      targetParticipant.user_id === viewerUserId ||
      targetParticipant.status !== "APPROVED" ||
      alreadySwipedIds.has(targetParticipant.user_id)
    ) {
      continue;
    }

    const targetUser = store.users.find(
      (u) => u.id === targetParticipant.user_id
    );
    if (!targetUser) continue;

    if (
      isRelativeHidden(
        viewerParticipant,
        viewerUser,
        targetParticipant,
        targetUser
      )
    ) {
      continue;
    }

    const incomingCompliment = store.swipes.find(
      (s) =>
        s.event_id === eventId &&
        s.swiper_id === targetUser.id &&
        s.swiped_id === viewerUserId &&
        (s.direction === "LIKE" || s.direction === "COMPLIMENT") &&
        Boolean(s.compliment_text)
    );

    candidates.push({
      user_id: targetUser.id,
      full_name: targetUser.full_name,
      age: calculateAge(targetUser.dob),
      gender: targetUser.gender,
      city: targetUser.city,
      profession: targetUser.profession,
      avatar_url: targetUser.avatar_url,
      is_verified: targetUser.is_verified,
      side: targetParticipant.side,
      relation_tag: targetParticipant.relation_tag,
      attending_functions: targetParticipant.attending_functions,
      live_outfit_status: targetParticipant.live_outfit_status,
      icebreaker_prompt: targetParticipant.icebreaker_prompt,
      icebreaker_answer: targetParticipant.icebreaker_answer,
      is_incognito: targetParticipant.is_incognito,
      compliment_received: incomingCompliment?.compliment_text ?? null,
    });
  }

  return candidates;
}

export function submitSwipeInStore(input: {
  eventId: string;
  swiperUserId: string;
  swipedUserId: string;
  direction: SwipeDirection;
  complimentText?: string;
}): { matched: boolean; match: MatchWithProfile | null } {
  const store = getStore();
  if (input.swiperUserId === input.swipedUserId) {
    throw new Error("Cannot swipe yourself");
  }

  const swiperUser = store.users.find((u) => u.id === input.swiperUserId);
  const swipedUser = store.users.find((u) => u.id === input.swipedUserId);
  if (!swiperUser || !swipedUser || isPhoneBlockedBetween(swiperUser, swipedUser)) {
    throw new Error("Participant is unavailable");
  }

  const swiperPart = store.participants.find(
    (p) =>
      p.event_id === input.eventId &&
      p.user_id === input.swiperUserId &&
      p.status === "APPROVED"
  );
  const swipedPart = store.participants.find(
    (p) =>
      p.event_id === input.eventId &&
      p.user_id === input.swipedUserId &&
      p.status === "APPROVED"
  );
  if (!swiperPart || !swipedPart) {
    throw new Error("Both guests must be approved in this event");
  }

  const existing = store.swipes.find(
    (s) =>
      s.event_id === input.eventId &&
      s.swiper_id === input.swiperUserId &&
      s.swiped_id === input.swipedUserId
  );

  const cleanedCompliment = input.complimentText?.trim() || null;

  if (existing) {
    existing.direction = input.direction;
    if (cleanedCompliment) existing.compliment_text = cleanedCompliment;
  } else {
    store.swipes.push({
      id: randomUUID(),
      event_id: input.eventId,
      swiper_id: input.swiperUserId,
      swiped_id: input.swipedUserId,
      direction: input.direction,
      compliment_text: cleanedCompliment,
      created_at: new Date().toISOString(),
    });
  }

  if (input.direction === "PASS") {
    return { matched: false, match: null };
  }

  const reciprocal = store.swipes.find(
    (s) =>
      s.event_id === input.eventId &&
      s.swiper_id === input.swipedUserId &&
      s.swiped_id === input.swiperUserId &&
      (s.direction === "LIKE" || s.direction === "COMPLIMENT")
  );

  if (!reciprocal) {
    return { matched: false, match: null };
  }

  const [userA, userB] =
    input.swiperUserId < input.swipedUserId
      ? [input.swiperUserId, input.swipedUserId]
      : [input.swipedUserId, input.swiperUserId];

  let matchRecord: MatchRecord | undefined = store.matches.find(
    (m) =>
      m.event_id === input.eventId &&
      m.user_a_id === userA &&
      m.user_b_id === userB
  );

  if (!matchRecord) {
    matchRecord = {
      id: randomUUID(),
      event_id: input.eventId,
      user_a_id: userA,
      user_b_id: userB,
      instagram_shared_a: false,
      instagram_shared_b: false,
      created_at: new Date().toISOString(),
    };
    store.matches.push(matchRecord);
  }

  const enriched = hydrateMatchForUser(matchRecord, input.swiperUserId);
  return { matched: true, match: enriched };
}

export function hydrateMatchForUser(
  match: MatchRecord,
  viewerUserId: string
): MatchWithProfile | null {
  const store = getStore();
  const isA = match.user_a_id === viewerUserId;
  const isB = match.user_b_id === viewerUserId;
  if (!isA && !isB) return null;

  const partnerId = isA ? match.user_b_id : match.user_a_id;
  const viewerUser = store.users.find((u) => u.id === viewerUserId);
  const partnerUser = store.users.find((u) => u.id === partnerId);
  const partnerPart = store.participants.find(
    (p) => p.event_id === match.event_id && p.user_id === partnerId
  );
  if (!viewerUser || !partnerUser || !partnerPart) return null;
  if (isPhoneBlockedBetween(viewerUser, partnerUser)) return null;

  const myShared = isA ? match.instagram_shared_a : match.instagram_shared_b;
  const partnerShared = isA
    ? match.instagram_shared_b
    : match.instagram_shared_a;

  const matchMessages = store.messages
    .filter((m) => m.match_id === match.id)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));

  return {
    match_id: match.id,
    event_id: match.event_id,
    created_at: match.created_at,
    partner: {
      user_id: partnerUser.id,
      full_name: partnerUser.full_name,
      age: calculateAge(partnerUser.dob),
      city: partnerUser.city,
      profession: partnerUser.profession,
      avatar_url: partnerUser.avatar_url,
      side: partnerPart.side,
      relation_tag: partnerPart.relation_tag,
      attending_functions: partnerPart.attending_functions,
      live_outfit_status: partnerPart.live_outfit_status,
      icebreaker_prompt: partnerPart.icebreaker_prompt,
      icebreaker_answer: partnerPart.icebreaker_answer,
      instagram_handle: partnerShared ? partnerUser.instagram_handle : null,
      linkedin_url: partnerShared ? partnerUser.linkedin_url : null,
    },
    my_instagram_shared: myShared,
    partner_instagram_shared: partnerShared,
    last_message: matchMessages[matchMessages.length - 1] ?? null,
  };
}

export function getMatchesForUser(
  eventId: string,
  viewerUserId: string
): MatchWithProfile[] {
  const store = getStore();
  return store.matches
    .filter(
      (m) =>
        m.event_id === eventId &&
        (m.user_a_id === viewerUserId || m.user_b_id === viewerUserId)
    )
    .map((m) => hydrateMatchForUser(m, viewerUserId))
    .filter((m): m is MatchWithProfile => m !== null)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function getMessagesForMatch(
  matchId: string,
  viewerUserId: string
): ChatMessage[] {
  const store = getStore();
  const match = store.matches.find((m) => m.id === matchId);
  if (
    !match ||
    (match.user_a_id !== viewerUserId && match.user_b_id !== viewerUserId)
  ) {
    throw new Error("Forbidden");
  }
  const userA = store.users.find((u) => u.id === match.user_a_id);
  const userB = store.users.find((u) => u.id === match.user_b_id);
  if (userA && userB && isPhoneBlockedBetween(userA, userB)) {
    throw new Error("Conversation unavailable");
  }

  return store.messages
    .filter((m) => m.match_id === matchId)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export function sendMessageInStore(
  matchId: string,
  senderId: string,
  content: string
): ChatMessage {
  const store = getStore();
  const match = store.matches.find((m) => m.id === matchId);
  if (
    !match ||
    (match.user_a_id !== senderId && match.user_b_id !== senderId)
  ) {
    throw new Error("You are not a participant of this match");
  }
  const userA = store.users.find((u) => u.id === match.user_a_id);
  const userB = store.users.find((u) => u.id === match.user_b_id);
  if (userA && userB && isPhoneBlockedBetween(userA, userB)) {
    throw new Error("Conversation unavailable");
  }

  const msg: ChatMessage = {
    id: randomUUID(),
    match_id: matchId,
    sender_id: senderId,
    content: content.trim(),
    created_at: new Date().toISOString(),
  };
  store.messages.push(msg);
  return msg;
}

export function toggleInstagramShareInStore(
  matchId: string,
  userId: string,
  share: boolean
): MatchWithProfile {
  const store = getStore();
  const match = store.matches.find((m) => m.id === matchId);
  if (!match) throw new Error("Match not found");
  if (match.user_a_id === userId) {
    match.instagram_shared_a = share;
  } else if (match.user_b_id === userId) {
    match.instagram_shared_b = share;
  } else {
    throw new Error("Forbidden");
  }
  const hydrated = hydrateMatchForUser(match, userId);
  if (!hydrated) throw new Error("Unable to load match");
  return hydrated;
}

export function updatePrivacyShieldInStore(input: {
  eventId: string;
  userId: string;
  hideFromRelatives: boolean;
  isIncognito: boolean;
  blockedPhones: string[];
}): { participant: EventParticipant; blockedCount: number } {
  const store = getStore();
  const participant = store.participants.find(
    (p) => p.event_id === input.eventId && p.user_id === input.userId
  );
  const user = store.users.find((u) => u.id === input.userId);
  if (!participant || !user) throw new Error("Participant not found");

  participant.hide_from_relatives = input.hideFromRelatives;
  participant.is_incognito = input.isIncognito;
  const normalizedBlocked = Array.from(
    new Set(input.blockedPhones.map((p) => normalizePhoneE164(p)))
  );
  user.blocked_phones = normalizedBlocked;

  return { participant, blockedCount: normalizedBlocked.length };
}

export function reportOrBlockUserInStore(input: {
  eventId: string;
  reporterUserId: string;
  targetUserId: string;
  actionType: "BLOCK" | "REPORT_AND_BLOCK";
  reason: string;
}): { blocked: boolean; autoHidden: boolean } {
  const store = getStore();
  if (input.reporterUserId === input.targetUserId) {
    throw new Error("Cannot report yourself");
  }

  const reporter = store.users.find((u) => u.id === input.reporterUserId);
  const target = store.users.find((u) => u.id === input.targetUserId);
  if (!reporter || !target) throw new Error("User not found");

  if (!reporter.blocked_phones.includes(target.phone)) {
    reporter.blocked_phones.push(target.phone);
  }

  let autoHidden = false;
  if (input.actionType === "REPORT_AND_BLOCK") {
    const existing = store.reports.find(
      (r) =>
        r.event_id === input.eventId &&
        r.reporter_id === input.reporterUserId &&
        r.reported_user_id === input.targetUserId
    );
    if (!existing) {
      store.reports.push({
        id: randomUUID(),
        event_id: input.eventId,
        reporter_id: input.reporterUserId,
        reported_user_id: input.targetUserId,
        reason: input.reason,
        created_at: new Date().toISOString(),
      });
    }

    const reportCount = store.reports.filter(
      (r) =>
        r.event_id === input.eventId &&
        r.reported_user_id === input.targetUserId
    ).length;

    if (reportCount >= 2) {
      const targetPart = store.participants.find(
        (p) => p.event_id === input.eventId && p.user_id === input.targetUserId
      );
      if (targetPart) {
        targetPart.status = "HIDDEN";
        autoHidden = true;
      }
    }
  }

  return { blocked: true, autoHidden };
}

export function createEventInStore(input: {
  orgId?: string;
  coupleNames: string;
  venueName: string;
  city: string;
  planTier?: PlanTier;
  geoFenceRadiusM?: number | null;
  venueLat?: number | null;
  venueLng?: number | null;
  subEvents: string[];
  startDate: string;
  expiresInDays: number;
  requireApproval: boolean;
}): WeddingEvent {
  const store = getStore();
  const org = store.organizations.find(
    (o) => o.id === (input.orgId ?? DEMO_ORG_ID)
  );
  if (org && org.event_credits > 0) {
    org.event_credits -= 1;
  }

  const baseSlug = input.coupleNames
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  const suffix = Math.floor(100 + Math.random() * 900);
  const qr_slug = `${baseSlug || "wedding"}-${suffix}`;
  const event_pin = String(Math.floor(100000 + Math.random() * 900000));
  const start = new Date(input.startDate);
  const expiresAt = new Date(
    start.getTime() + input.expiresInDays * 24 * 60 * 60 * 1000
  ).toISOString();

  const ev: WeddingEvent = {
    id: randomUUID(),
    org_id: input.orgId ?? DEMO_ORG_ID,
    couple_names: input.coupleNames,
    sub_events: input.subEvents,
    event_pin,
    qr_slug,
    venue_name: input.venueName,
    city: input.city,
    plan_tier: input.planTier ?? "GRAND",
    geo_fence_radius_m: input.geoFenceRadiusM ?? null,
    venue_lat: input.venueLat ?? null,
    venue_lng: input.venueLng ?? null,
    start_date: start.toISOString(),
    expires_at: expiresAt,
    require_approval: input.requireApproval,
    is_active: true,
    created_at: new Date().toISOString(),
  };
  store.events.unshift(ev);
  return ev;
}

export function getEventAnalyticsFromStore(eventId: string): EventAnalytics {
  const store = getStore();
  const participants = store.participants.filter((p) => p.event_id === eventId);
  const matches = store.matches.filter((m) => m.event_id === eventId);

  return {
    total_guests_joined: participants.length,
    pending_approvals: participants.filter((p) => p.status === "PENDING").length,
    active_singles: participants.filter((p) => p.status === "APPROVED").length,
    matches_made: matches.length,
    bride_side_count: participants.filter((p) => p.side === "BRIDE").length,
    groom_side_count: participants.filter((p) => p.side === "GROOM").length,
  };
}

export function getModerationQueueFromStore(
  eventId: string
): PendingParticipantCard[] {
  const store = getStore();
  return store.participants
    .filter((p) => p.event_id === eventId)
    .map((p) => {
      const user = store.users.find((u) => u.id === p.user_id);
      return {
        participant_id: p.id,
        user_id: p.user_id,
        full_name: user?.full_name ?? "Guest",
        side: p.side,
        relation_tag: p.relation_tag,
        phone_last4: user ? getPhoneLast4(user.phone) : "0000",
        status: p.status,
        is_verified: user?.is_verified ?? false,
        joined_at: p.joined_at,
      };
    })
    .sort((a, b) => {
      if (a.status === "PENDING" && b.status !== "PENDING") return -1;
      if (a.status !== "PENDING" && b.status === "PENDING") return 1;
      return b.joined_at.localeCompare(a.joined_at);
    });
}
