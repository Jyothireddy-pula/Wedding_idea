import { createFestiveAvatarDataUrl } from "@/lib/avatars";
import type {
  ChatMessage,
  EventParticipant,
  GuestUser,
  MatchRecord,
  Organization,
  ReportRecord,
  SwipeRecord,
  WeddingEvent,
} from "@/lib/types/domain";

export const DEMO_EVENT_ID = "10000000-0000-4000-8000-000000000001";
export const DEMO_ORG_ID = "20000000-0000-4000-8000-000000000001";
export const DEMO_GUEST_USER_ID = "30000000-0000-4000-8000-000000000001"; // Kabir Malhotra

export const DEMO_CREDENTIALS = {
  qrSlug: "rohan-ananya-udaipur",
  eventPin: "241208",
  demoGuestPhone: "+919876543210",
  demoOtpCode: "123456",
  demoPlannerEmail: "planner@shaadispark.in",
  demoPlannerPasscode: "241208",
} as const;

export interface SeedDataset {
  organizations: Organization[];
  events: WeddingEvent[];
  users: GuestUser[];
  participants: EventParticipant[];
  swipes: SwipeRecord[];
  matches: MatchRecord[];
  messages: ChatMessage[];
  reports: ReportRecord[];
}

export function createSeedDataset(now = new Date()): SeedDataset {
  const start = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const expires = new Date(now.getTime() + 6 * 24 * 60 * 60 * 1000).toISOString();

  const organizations: Organization[] = [
    {
      id: DEMO_ORG_ID,
      owner_user_id: null,
      name: "Royal Udaipur Celebrations",
      contact_email: "planner@shaadispark.in",
      plan_tier: "GRAND",
      event_credits: 4,
      created_at: start,
    },
  ];

  const events: WeddingEvent[] = [
    {
      id: DEMO_EVENT_ID,
      org_id: DEMO_ORG_ID,
      couple_names: "Rohan & Ananya's Udaipur Wedding",
      sub_events: ["Mehendi", "Sangeet", "Pheras", "Reception"],
      event_pin: DEMO_CREDENTIALS.eventPin,
      qr_slug: DEMO_CREDENTIALS.qrSlug,
      venue_name: "Taj Lake Palace, Pichola",
      city: "Udaipur",
      plan_tier: "GRAND",
      geo_fence_radius_m: 350,
      venue_lat: 24.5754,
      venue_lng: 73.6808,
      start_date: start,
      expires_at: expires,
      require_approval: false,
      is_active: true,
      created_at: start,
    },
  ];

  const profilesSpec: Array<{
    id: string;
    phone: string;
    full_name: string;
    initials: string;
    gender: GuestUser["gender"];
    dob: string;
    city: string;
    profession: string;
    instagram_handle: string;
    linkedin_url: string;
    side: "BRIDE" | "GROOM";
    relation_tag: string;
    attending_functions: string[];
    live_outfit_status: string;
    icebreaker_prompt: string;
    icebreaker_answer: string;
    is_incognito?: boolean;
    status?: "PENDING" | "APPROVED" | "HIDDEN";
    palette: [string, string, string];
    motif: "lotus" | "paisley" | "mandala" | "arch";
  }> = [
    {
      id: DEMO_GUEST_USER_ID,
      phone: DEMO_CREDENTIALS.demoGuestPhone,
      full_name: "Kabir Malhotra",
      initials: "KM",
      gender: "MAN",
      dob: "1997-04-12",
      city: "Delhi",
      profession: "Product Lead at Fintech",
      instagram_handle: "kabir.malhotra",
      linkedin_url: "https://linkedin.com/in/kabir-malhotra",
      side: "GROOM",
      relation_tag: "Groom's College Roommate",
      attending_functions: ["Mehendi", "Sangeet", "Pheras", "Reception"],
      live_outfit_status: "Wearing ivory silk kurta & gold Nehru jacket • Near the Courtyard Bar",
      icebreaker_prompt: "Find me near the...",
      icebreaker_answer: "Live Jalebi & Rabri counter right after the Baraat",
      palette: ["#7A1C24", "#4A0F14", "#D4AF37"],
      motif: "arch",
    },
    {
      id: "30000000-0000-4000-8000-000000000002",
      phone: "+919811110002",
      full_name: "Meera Kapoor",
      initials: "MK",
      gender: "WOMAN",
      dob: "1998-08-21",
      city: "Mumbai",
      profession: "Architectural Designer",
      instagram_handle: "meera.spaces",
      linkedin_url: "https://linkedin.com/in/meera-kapoor-arch",
      side: "BRIDE",
      relation_tag: "Bride's Childhood Bestie",
      attending_functions: ["Mehendi", "Sangeet", "Pheras", "Reception"],
      live_outfit_status: "Wearing emerald green lehenga • Near the Chaat counter",
      icebreaker_prompt: "Find me near the...",
      icebreaker_answer: "Paneer Tikka platter & guarding Ananya's kaleere",
      palette: ["#8A2230", "#51121B", "#E6C25C"],
      motif: "lotus",
    },
    {
      id: "30000000-0000-4000-8000-000000000003",
      phone: "+919811110003",
      full_name: "Tara Nair",
      initials: "TN",
      gender: "WOMAN",
      dob: "1999-01-17",
      city: "Bengaluru",
      profession: "Staff UX Researcher",
      instagram_handle: "tara.nair",
      linkedin_url: "https://linkedin.com/in/tara-nair-ux",
      side: "BRIDE",
      relation_tag: "Bride's NIFT Wingmate",
      attending_functions: ["Sangeet", "Pheras", "Reception"],
      live_outfit_status: "Wearing champagne sequin saree • Front row of Dance Floor",
      icebreaker_prompt: "My signature wedding move is...",
      icebreaker_answer: "The 11 PM Badtameez Dil hook-step without spilling my chai",
      palette: ["#6D1B2B", "#3A0D16", "#D4AF37"],
      motif: "mandala",
    },
    {
      id: "30000000-0000-4000-8000-000000000004",
      phone: "+919811110004",
      full_name: "Ishita Verma",
      initials: "IV",
      gender: "WOMAN",
      dob: "1997-11-03",
      city: "Pune",
      profession: "Pediatric Dentist",
      instagram_handle: "ishita.smiles",
      linkedin_url: "https://linkedin.com/in/ishita-verma-dds",
      side: "BRIDE",
      relation_tag: "Bride's First Cousin",
      attending_functions: ["Mehendi", "Sangeet", "Pheras", "Reception"],
      live_outfit_status: "Wearing marigold organza sharara • By the Pichola Jetty",
      icebreaker_prompt: "Negotiate joota chupai with me over...",
      icebreaker_answer: "Filter coffee and genuinely good Bollywood trivia",
      palette: ["#7E2320", "#451210", "#E5C158"],
      motif: "paisley",
    },
    {
      id: "30000000-0000-4000-8000-000000000005",
      phone: "+919811110005",
      full_name: "Rhea Sengupta",
      initials: "RS",
      gender: "WOMAN",
      dob: "1996-06-29",
      city: "Kolkata",
      profession: "Classical Vocalist & Producer",
      instagram_handle: "rhea.sings",
      linkedin_url: "https://linkedin.com/in/rhea-sengupta",
      side: "BRIDE",
      relation_tag: "Bride's Music Conservatory Friend",
      attending_functions: ["Mehendi", "Sangeet"],
      live_outfit_status: "Wearing crimson banarasi dupatta • Acoustic lounge corner",
      icebreaker_prompt: "Best Sangeet memory so far...",
      icebreaker_answer: "Watching Uncle & Auntie out-dance the entire choreo crew",
      is_incognito: true,
      palette: ["#611B33", "#360C1B", "#D4AF37"],
      motif: "lotus",
    },
    {
      id: "30000000-0000-4000-8000-000000000006",
      phone: "+919811110006",
      full_name: "Zoya Qureshi",
      initials: "ZQ",
      gender: "WOMAN",
      dob: "1998-03-08",
      city: "Hyderabad",
      profession: "Climate Venture Analyst",
      instagram_handle: "zoya.q",
      linkedin_url: "https://linkedin.com/in/zoya-qureshi",
      side: "GROOM",
      relation_tag: "Groom's Work Mentor",
      attending_functions: ["Sangeet", "Reception"],
      live_outfit_status: "Wearing midnight blue velvet anarkali • Rooftop Terrace",
      icebreaker_prompt: "Find me near the...",
      icebreaker_answer: "Sunset boat jetty taking golden-hour portraits for everyone",
      palette: ["#7A1C24", "#3F0D13", "#DFB848"],
      motif: "arch",
    },
    {
      id: "30000000-0000-4000-8000-000000000007",
      phone: "+919811110007",
      full_name: "Arjun Deshmukh",
      initials: "AD",
      gender: "MAN",
      dob: "1996-09-19",
      city: "Mumbai",
      profession: "Maritime Counsel",
      instagram_handle: "arjun.deshmukh",
      linkedin_url: "https://linkedin.com/in/arjun-deshmukh",
      side: "GROOM",
      relation_tag: "Groom's First Cousin",
      attending_functions: ["Mehendi", "Sangeet", "Pheras", "Reception"],
      live_outfit_status: "Wearing maroon bandhgala & pocket square • Baraat Stage",
      icebreaker_prompt: "My signature wedding move is...",
      icebreaker_answer: "Coordinating the Baraat dhol timing & rescuing lost relatives",
      palette: ["#5B1721", "#2F0B10", "#D4AF37"],
      motif: "mandala",
    },
    {
      id: "30000000-0000-4000-8000-000000000008",
      phone: "+919811110008",
      full_name: "Vivaan Khanna",
      initials: "VK",
      gender: "MAN",
      dob: "1997-12-25",
      city: "Gurugram",
      profession: "Specialty Coffee Roaster",
      instagram_handle: "vivaan.brews",
      linkedin_url: "https://linkedin.com/in/vivaan-khanna",
      side: "GROOM",
      relation_tag: "Groom's School Friend",
      attending_functions: ["Mehendi", "Sangeet", "Reception"],
      live_outfit_status: "Wearing sage linen sherwani • Espresso & Chai Counter",
      icebreaker_prompt: "Ask me about...",
      icebreaker_answer: "The secret pour-over bar I smuggled into Suite 204",
      is_incognito: true,
      palette: ["#721D1D", "#3B0E0E", "#E3BF54"],
      motif: "paisley",
    },
    {
      id: "30000000-0000-4000-8000-000000000009",
      phone: "+919811110009",
      full_name: "Devika Menon",
      initials: "DM",
      gender: "WOMAN",
      dob: "1999-05-11",
      city: "Kochi",
      profession: "Documentary Filmmaker",
      instagram_handle: "devika.frames",
      linkedin_url: "https://linkedin.com/in/devika-menon",
      side: "BRIDE",
      relation_tag: "Bride's Family Friend",
      attending_functions: ["Mehendi", "Pheras", "Reception"],
      live_outfit_status: "Wearing kasavu gold saree • Mehendi Courtyard",
      icebreaker_prompt: "Find me near the...",
      icebreaker_answer: "Mehendi courtyard hunting for the crispiest moong dal chilla",
      palette: ["#6F1B2E", "#3D0D18", "#D4AF37"],
      motif: "lotus",
    },
    {
      id: "30000000-0000-4000-8000-000000000010",
      phone: "+919811110010",
      full_name: "Siddharth Rao",
      initials: "SR",
      gender: "MAN",
      dob: "1995-07-30",
      city: "Jaipur",
      profession: "Heritage Hotelier",
      instagram_handle: "sid.rao",
      linkedin_url: "https://linkedin.com/in/siddharth-rao",
      side: "GROOM",
      relation_tag: "Groom's MBA Batchmate",
      attending_functions: ["Sangeet", "Reception"],
      live_outfit_status: "Wearing charcoal achkan • Lakeview Verandah",
      icebreaker_prompt: "My signature wedding move is...",
      icebreaker_answer: "Knowing every hidden lakeside terrace in Udaipur",
      status: "PENDING",
      palette: ["#631823", "#340B11", "#D4AF37"],
      motif: "arch",
    },
  ];

  const users: GuestUser[] = profilesSpec.map((p) => ({
    id: p.id,
    phone: p.phone,
    full_name: p.full_name,
    gender: p.gender,
    dob: p.dob,
    city: p.city,
    profession: p.profession,
    instagram_handle: p.instagram_handle,
    linkedin_url: p.linkedin_url,
    avatar_url: createFestiveAvatarDataUrl({
      initials: p.initials,
      bgStart: p.palette[0],
      bgEnd: p.palette[1],
      accent: p.palette[2],
      motif: p.motif,
    }),
    is_verified: true,
    blocked_phones: [],
    created_at: start,
  }));

  const participants: EventParticipant[] = profilesSpec.map((p) => ({
    id: `40000000-0000-4000-8000-${p.id.slice(-12)}`,
    event_id: DEMO_EVENT_ID,
    user_id: p.id,
    side: p.side,
    relation_tag: p.relation_tag,
    attending_functions: p.attending_functions,
    live_outfit_status: p.live_outfit_status,
    icebreaker_prompt: p.icebreaker_prompt,
    icebreaker_answer: p.icebreaker_answer,
    is_incognito: p.is_incognito ?? false,
    status: p.status ?? "APPROVED",
    hide_from_relatives: false,
    joined_at: start,
  }));

  const swipes: SwipeRecord[] = [
    {
      id: "50000000-0000-4000-8000-000000000001",
      event_id: DEMO_EVENT_ID,
      swiper_id: "30000000-0000-4000-8000-000000000002", // Meera
      swiped_id: DEMO_GUEST_USER_ID,
      direction: "COMPLIMENT",
      compliment_text: "10/10 silk kurta! Meet near the Chaat counter?",
      created_at: start,
    },
    {
      id: "50000000-0000-4000-8000-000000000002",
      event_id: DEMO_EVENT_ID,
      swiper_id: "30000000-0000-4000-8000-000000000003", // Tara
      swiped_id: DEMO_GUEST_USER_ID,
      direction: "LIKE",
      compliment_text: "See you near the dance floor!",
      created_at: start,
    },
    {
      id: "50000000-0000-4000-8000-000000000003",
      event_id: DEMO_EVENT_ID,
      swiper_id: DEMO_GUEST_USER_ID,
      swiped_id: "30000000-0000-4000-8000-000000000004",
      direction: "LIKE",
      compliment_text: "Best joota chupai strategy on Team Bride!",
      created_at: start,
    },
    {
      id: "50000000-0000-4000-8000-000000000004",
      event_id: DEMO_EVENT_ID,
      swiper_id: "30000000-0000-4000-8000-000000000004",
      swiped_id: DEMO_GUEST_USER_ID,
      direction: "LIKE",
      compliment_text: "Team Groom better bring their A-game!",
      created_at: start,
    },
  ];

  const matches: MatchRecord[] = [
    {
      id: "60000000-0000-4000-8000-000000000001",
      event_id: DEMO_EVENT_ID,
      user_a_id: DEMO_GUEST_USER_ID,
      user_b_id: "30000000-0000-4000-8000-000000000004",
      instagram_shared_a: false,
      instagram_shared_b: true,
      created_at: start,
    },
  ];

  const messages: ChatMessage[] = [
    {
      id: "70000000-0000-4000-8000-000000000001",
      match_id: "60000000-0000-4000-8000-000000000001",
      sender_id: "30000000-0000-4000-8000-000000000004",
      content: "Hey Kabir! Team Bride is already guarding the mandap shoes 😄",
      created_at: new Date(now.getTime() - 20 * 60 * 1000).toISOString(),
    },
    {
      id: "70000000-0000-4000-8000-000000000002",
      match_id: "60000000-0000-4000-8000-000000000001",
      sender_id: DEMO_GUEST_USER_ID,
      content: "Fair warning, we brought backup sneakers. Chai by the lakeside terrace after Mehendi?",
      created_at: new Date(now.getTime() - 12 * 60 * 1000).toISOString(),
    },
  ];

  return {
    organizations,
    events,
    users,
    participants,
    swipes,
    matches,
    messages,
    reports: [],
  };
}
