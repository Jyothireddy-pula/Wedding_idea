export type WeddingSide = "BRIDE" | "GROOM";

export interface AdminAccount {
  id: string;
  user_id: string;
  email: string;
  full_name: string;
  created_at: string;
}

export interface WeddingEvent {
  id: string;
  created_by: string;
  couple_names: string;
  venue: string;
  wedding_date: string;
  event_pin: string;
  expires_at: string;
  created_at: string;
}

export interface WeddingGuest {
  id: string;
  user_id: string;
  event_id: string;
  phone_number: string;
  full_name: string;
  age: number;
  profession: string;
  side: WeddingSide;
  relation_tag: string;
  prompt_answer: string;
  instagram_handle: string | null;
  photo_urls: string[]; // 1 to 3 photos
  created_at: string;
}

export interface SwipeRecord {
  id: string;
  event_id: string;
  swiper_id: string;
  swiped_id: string;
  liked: boolean;
  created_at: string;
}

export interface MatchRecord {
  id: string;
  event_id: string;
  guest_a_id: string;
  guest_b_id: string;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  match_id: string;
  sender_id: string;
  content: string;
  created_at: string;
}

export interface MatchWithPartner {
  match_id: string;
  event_id: string;
  created_at: string;
  partner: WeddingGuest;
  last_message: ChatMessage | null;
}

export interface EventLiveCounters {
  total_guests_joined: number;
  active_singles: number;
  matches_made: number;
}
