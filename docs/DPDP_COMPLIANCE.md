# ShaadiSpark — DPDP Act 2023 & DPDP Rules 2025 Alignment (Phase 1)

This document maps product controls to India's Digital Personal Data Protection (DPDP) Act, 2023 and DPDP Rules, 2025.

| Requirement | Implementation in ShaadiSpark |
|---|---|
| **Clear & Itemized Notice** | Before OTP/profile collection, guests receive a plain-language notice (English + Hindi) detailing what data is collected, why (event-scoped matchmaking), retention (30 days post-wedding), and grievance officer contact. |
| **Free, Specific, Informed, Unconditional Consent** | `consents` table logs granular consent purposes separately: `age_18_plus`, `event_matchmaking_dpdp`, `photo_processing`, and `post_event_chat_retention`. Guests can attend an event without opting into matchmaking. |
| **Easy Withdrawal of Consent** | Settings & Privacy screen lets guests pause visibility (`is_paused`) or withdraw matchmaking consent (`is_opted_in = false`) in one tap, immediately hiding them from discovery. |
| **Right to Access & Correction** | Guests can view and edit their profile, photos, hidden contacts, and download a JSON summary of their event data (`consents`, `profiles`, `matches`). |
| **Right to Erasure** | "Delete My Profile / Account" executes server-side erasure: removes storage objects (`photos`), scrubs PII from `profiles` / `users`, deletes `likes` / `hidden_contacts`, closes matches, and records a non-PII `audit_logs` entry. |
| **Storage Limitation (Auto-Expiry)** | Event data auto-expires 30 days after `events.ends_at` (`expires_at`). Match chat continues past expiry only if **both** participants explicitly record `post_event_chat_retention` consent. |
| **No Child Data Processing (<18)** | Strictly 18+ enforced via Zod + DB `CHECK` constraint + moderation reporting. No verifiable parental consent flow is supported because minors are excluded entirely. |
| **Data Fiduciary & Grievance Redressal** | Configurable Grievance Officer name, email, and response SLA (`72 hours` / statutory window) shown in footer, consent modal, and Settings & Privacy page. |
| **No Misleading Verification Claims** | UI explicitly states: *"Phone number verified via OTP. ShaadiSpark does not perform identity, background, or marital-status checks."* |

