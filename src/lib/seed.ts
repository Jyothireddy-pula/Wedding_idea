import { createFestiveAvatarDataUrl } from "@/lib/avatars";
import type {
  AdminAccount,
  ChatMessage,
  MatchRecord,
  SwipeRecord,
  WeddingEvent,
  WeddingGuest,
} from "@/lib/types/domain";

export const DEMO_ADMIN_ID = "00000000-0000-4000-8000-000000000001";
export const DEMO_ADMIN_USER_ID = "00000000-0000-4000-8000-000000000099";
export const DEMO_EVENT_ID = "10000000-0000-4000-8000-000000000001";
export const DEMO_GUEST_ID = "30000000-0000-4000-8000-000000000001"; // Kabir Malhotra

export const DEMO_CREDENTIALS = {
  eventPin: "241208",
  demoOtp: process.env.DEMO_TEST_OTP?.trim() || "123456",
  demoPhone: "+919876543210",
  adminEmail: process.env.DEMO_ADMIN_EMAIL?.trim() || "planner@shaadispark.in",
  adminPassword: process.env.DEMO_ADMIN_PASSWORD?.trim() || "wedding2026",
} as const;

export interface SeedDataset {
  admins: AdminAccount[];
  events: WeddingEvent[];
  guests: WeddingGuest[];
  swipes: SwipeRecord[];
  matches: MatchRecord[];
  messages: ChatMessage[];
}

export function createSeedDataset(now = new Date()): SeedDataset {
  const createdAt = now.toISOString();
  const weddingDate = now.toISOString().slice(0, 10);
  const expiresAt = new Date(
    now.getTime() + 5 * 24 * 60 * 60 * 1000
  ).toISOString();

  const admins: AdminAccount[] = [
    {
      id: DEMO_ADMIN_ID,
      user_id: DEMO_ADMIN_USER_ID,
      email: DEMO_CREDENTIALS.adminEmail,
      full_name: "Anika Sharma (Royal Planners)",
      created_at: createdAt,
    },
  ];

  const events: WeddingEvent[] = [
    {
      id: DEMO_EVENT_ID,
      created_by: DEMO_ADMIN_ID,
      couple_names: "Rohan & Ananya",
      venue: "Taj Lake Palace, Udaipur",
      wedding_date: weddingDate,
      event_pin: DEMO_CREDENTIALS.eventPin,
      expires_at: expiresAt,
      created_at: createdAt,
    },
  ];

  const guestSpecs: Array<{
    id: string;
    phone_number: string;
    full_name: string;
    initials: string;
    age: number;
    profession: string;
    side: "BRIDE" | "GROOM";
    relation_tag: string;
    prompt_answer: string;
    instagram_handle: string;
    palette: [string, string, string];
    altPalette: [string, string, string];
    motif: "lotus" | "paisley" | "mandala" | "arch";
  }> = [
    {
      id: DEMO_GUEST_ID,
      phone_number: DEMO_CREDENTIALS.demoPhone,
      full_name: "Kabir Malhotra",
      initials: "KM",
      age: 29,
      profession: "Product Lead, Bengaluru",
      side: "GROOM",
      relation_tag: "Groom's College Roommate",
      prompt_answer: "Live Jalebi & Rabri counter right after the Baraat",
      instagram_handle: "kabir.malhotra",
      palette: ["#7A1C24", "#4A0F14", "#D4AF37"],
      altPalette: ["#4A0F14", "#29070A", "#E6C25C"],
      motif: "arch",
    },
    {
      id: "30000000-0000-4000-8000-000000000002",
      phone_number: "+919811110002",
      full_name: "Meera Kapoor",
      initials: "MK",
      age: 27,
      profession: "Architectural Designer, Mumbai",
      side: "BRIDE",
      relation_tag: "Bride's Childhood Bestie",
      prompt_answer: "Paneer Tikka Counter & guarding Ananya's kaleere",
      instagram_handle: "meera.spaces",
      palette: ["#8A2230", "#51121B", "#E6C25C"],
      altPalette: ["#1E4638", "#0F2920", "#D4AF37"],
      motif: "lotus",
    },
    {
      id: "30000000-0000-4000-8000-000000000003",
      phone_number: "+919811110003",
      full_name: "Tara Nair",
      initials: "TN",
      age: 26,
      profession: "UX Researcher, Bengaluru",
      side: "BRIDE",
      relation_tag: "Bride's College Friend",
      prompt_answer: "Dance Floor — front row for the 11 PM Badtameez Dil set",
      instagram_handle: "tara.nair",
      palette: ["#6D1B2B", "#3A0D16", "#D4AF37"],
      altPalette: ["#7A3B12", "#471F06", "#F3D37A"],
      motif: "mandala",
    },
    {
      id: "30000000-0000-4000-8000-000000000004",
      phone_number: "+919811110004",
      full_name: "Ishita Verma",
      initials: "IV",
      age: 28,
      profession: "Pediatric Dentist, Pune",
      side: "BRIDE",
      relation_tag: "Bride's First Cousin",
      prompt_answer: "Filter coffee bar & leading Team Bride's joota chupai",
      instagram_handle: "ishita.smiles",
      palette: ["#7E2320", "#451210", "#E5C158"],
      altPalette: ["#9C5214", "#5A2D07", "#FBE49D"],
      motif: "paisley",
    },
    {
      id: "30000000-0000-4000-8000-000000000005",
      phone_number: "+919811110005",
      full_name: "Rhea Sengupta",
      initials: "RS",
      age: 29,
      profession: "Music Producer, Kolkata",
      side: "BRIDE",
      relation_tag: "Family Friend",
      prompt_answer: "Acoustic courtyard lounge before the Sangeet begins",
      instagram_handle: "rhea.sings",
      palette: ["#611B33", "#360C1B", "#D4AF37"],
      altPalette: ["#27335C", "#131932", "#E6C25C"],
      motif: "lotus",
    },
    {
      id: "30000000-0000-4000-8000-000000000006",
      phone_number: "+919811110006",
      full_name: "Arjun Deshmukh",
      initials: "AD",
      age: 30,
      profession: "Maritime Counsel, Mumbai",
      side: "GROOM",
      relation_tag: "Groom's First Cousin",
      prompt_answer: "Baraat dhol circle & rescuing lost out-of-town guests",
      instagram_handle: "arjun.deshmukh",
      palette: ["#5B1721", "#2F0B10", "#D4AF37"],
      altPalette: ["#2B2B2B", "#161616", "#D4AF37"],
      motif: "mandala",
    },
    {
      id: "30000000-0000-4000-8000-000000000007",
      phone_number: "+919811110007",
      full_name: "Vivaan Khanna",
      initials: "VK",
      age: 28,
      profession: "Specialty Coffee Roaster, Gurugram",
      side: "GROOM",
      relation_tag: "Groom's School Friend",
      prompt_answer: "Open Bar & secretly brewing pour-over coffee for friends",
      instagram_handle: "vivaan.brews",
      palette: ["#721D1D", "#3B0E0E", "#E3BF54"],
      altPalette: ["#29463B", "#13241E", "#D4AF37"],
      motif: "paisley",
    },
    {
      id: "30000000-0000-4000-8000-000000000008",
      phone_number: "+919811110008",
      full_name: "Zoya Qureshi",
      initials: "ZQ",
      age: 27,
      profession: "Venture Analyst, Hyderabad",
      side: "GROOM",
      relation_tag: "Groom's Work Colleague",
      prompt_answer: "Pichola sunset jetty taking golden-hour portraits",
      instagram_handle: "zoya.q",
      palette: ["#7A1C24", "#3F0D13", "#DFB848"],
      altPalette: ["#1E365C", "#0D1A30", "#E6C25C"],
      motif: "arch",
    },
  ];

  const guests: WeddingGuest[] = guestSpecs.map((g) => ({
    id: g.id,
    user_id: g.id,
    event_id: DEMO_EVENT_ID,
    phone_number: g.phone_number,
    full_name: g.full_name,
    age: g.age,
    profession: g.profession,
    side: g.side,
    relation_tag: g.relation_tag,
    prompt_answer: g.prompt_answer,
    instagram_handle: g.instagram_handle,
    photo_urls: [
      createFestiveAvatarDataUrl({
        initials: g.initials,
        bgStart: g.palette[0],
        bgEnd: g.palette[1],
        accent: g.palette[2],
        motif: g.motif,
        tagline: "SANGEET LOOK",
      }),
      createFestiveAvatarDataUrl({
        initials: g.initials,
        bgStart: g.altPalette[0],
        bgEnd: g.altPalette[1],
        accent: g.altPalette[2],
        motif: g.motif === "lotus" ? "mandala" : "lotus",
        tagline: "MEHENDI VIBES",
      }),
      createFestiveAvatarDataUrl({
        initials: g.initials,
        bgStart: g.palette[1],
        bgEnd: g.altPalette[0],
        accent: g.palette[2],
        motif: "arch",
        tagline: "PHERAS & RECEPTION",
      }),
    ],
    created_at: createdAt,
  }));

  const swipes: SwipeRecord[] = [
    {
      id: "50000000-0000-4000-8000-000000000001",
      event_id: DEMO_EVENT_ID,
      swiper_id: "30000000-0000-4000-8000-000000000002",
      swiped_id: DEMO_GUEST_ID,
      liked: true,
      created_at: createdAt,
    },
    {
      id: "50000000-0000-4000-8000-000000000002",
      event_id: DEMO_EVENT_ID,
      swiper_id: "30000000-0000-4000-8000-000000000003",
      swiped_id: DEMO_GUEST_ID,
      liked: true,
      created_at: createdAt,
    },
    {
      id: "50000000-0000-4000-8000-000000000003",
      event_id: DEMO_EVENT_ID,
      swiper_id: DEMO_GUEST_ID,
      swiped_id: "30000000-0000-4000-8000-000000000004",
      liked: true,
      created_at: createdAt,
    },
    {
      id: "50000000-0000-4000-8000-000000000004",
      event_id: DEMO_EVENT_ID,
      swiper_id: "30000000-0000-4000-8000-000000000004",
      swiped_id: DEMO_GUEST_ID,
      liked: true,
      created_at: createdAt,
    },
  ];

  const matches: MatchRecord[] = [
    {
      id: "60000000-0000-4000-8000-000000000001",
      event_id: DEMO_EVENT_ID,
      guest_a_id: DEMO_GUEST_ID,
      guest_b_id: "30000000-0000-4000-8000-000000000004",
      created_at: createdAt,
    },
  ];

  const messages: ChatMessage[] = [
    {
      id: "70000000-0000-4000-8000-000000000001",
      match_id: "60000000-0000-4000-8000-000000000001",
      sender_id: "30000000-0000-4000-8000-000000000004",
      content: "Hey Kabir! Team Bride is already guarding the mandap shoes 😄",
      created_at: new Date(now.getTime() - 18 * 60 * 1000).toISOString(),
    },
    {
      id: "70000000-0000-4000-8000-000000000002",
      match_id: "60000000-0000-4000-8000-000000000001",
      sender_id: DEMO_GUEST_ID,
      content: "Fair warning, we brought backup sneakers. Chai near the courtyard?",
      created_at: new Date(now.getTime() - 10 * 60 * 1000).toISOString(),
    },
  ];

  return { admins, events, guests, swipes, matches, messages };
}
