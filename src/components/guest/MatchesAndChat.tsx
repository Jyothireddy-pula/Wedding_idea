"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Flag,
  Instagram,
  Linkedin,
  Lock,
  MessageCircleHeart,
  Send,
  Shirt,
} from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import {
  getMatchMessagesAction,
  reportOrBlockUserAction,
  sendMessageAction,
  toggleInstagramShareAction,
} from "@/app/actions/wedding";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { createSupabaseBrowserClient } from "@/lib/db/supabase";
import { useWeddingStore } from "@/lib/state/useWeddingStore";
import type { MatchWithProfile } from "@/lib/types/domain";

export function MatchesAndChat({
  eventId,
  currentUserId,
  matches,
  onMutated,
}: {
  eventId: string;
  currentUserId: string;
  matches: MatchWithProfile[];
  onMutated: () => Promise<void>;
}) {
  const queryClient = useQueryClient();
  const {
    activeChatMatchId,
    offlineMessages,
    setActiveChatMatchId,
    enqueueMessage,
  } = useWeddingStore();
  const [draft, setDraft] = useState("");
  const [isPending, startTransition] = useTransition();

  const selectedMatch =
    matches.find((m) => m.match_id === activeChatMatchId) ?? null;

  const messagesQuery = useQuery({
    queryKey: ["match-messages", selectedMatch?.match_id],
    queryFn: async () => {
      if (!selectedMatch) return [];
      const res = await getMatchMessagesAction(selectedMatch.match_id);
      if (!res.ok) throw new Error(res.error ?? "Failed to load chat");
      return res.messages;
    },
    enabled: Boolean(selectedMatch),
    refetchInterval: 2500,
  });

  useEffect(() => {
    if (!selectedMatch) return;
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`match-chat-${selectedMatch.match_id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `match_id=eq.${selectedMatch.match_id}`,
        },
        () => {
          void queryClient.invalidateQueries({
            queryKey: ["match-messages", selectedMatch.match_id],
          });
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [selectedMatch, queryClient]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMatch || !draft.trim()) return;
    const content = draft.trim();
    setDraft("");

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      enqueueMessage({ matchId: selectedMatch.match_id, content });
      return;
    }

    startTransition(async () => {
      const res = await sendMessageAction({
        matchId: selectedMatch.match_id,
        content,
      });
      if (res.ok) {
        await queryClient.invalidateQueries({
          queryKey: ["match-messages", selectedMatch.match_id],
        });
        await onMutated();
      }
    });
  };

  const handleToggleInstagram = () => {
    if (!selectedMatch) return;
    startTransition(async () => {
      await toggleInstagramShareAction(
        selectedMatch.match_id,
        !selectedMatch.my_instagram_shared
      );
      await onMutated();
    });
  };

  const handleBlockAndReport = () => {
    if (!selectedMatch) return;
    startTransition(async () => {
      await reportOrBlockUserAction({
        eventId,
        targetUserId: selectedMatch.partner.user_id,
        actionType: "REPORT_AND_BLOCK",
        reason: "Reported from match chat",
      });
      setActiveChatMatchId(null);
      await onMutated();
    });
  };

  if (selectedMatch) {
    const messages = messagesQuery.data ?? [];
    const queuedForThisChat = offlineMessages.filter(
      (m) => m.matchId === selectedMatch.match_id
    );

    return (
      <div className="flex h-[560px] flex-col">
        {/* Chat Header */}
        <Card className="mb-2.5 flex items-center justify-between p-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setActiveChatMatchId(null)}
              className="rounded-xl p-1.5 text-maroon hover:bg-maroon/10"
              aria-label="Back to matches"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <img
              src={selectedMatch.partner.avatar_url}
              alt={selectedMatch.partner.full_name}
              className="h-10 w-10 rounded-full border border-gold object-cover"
            />
            <div>
              <h3 className="font-serif text-sm font-bold text-charcoal">
                {selectedMatch.partner.full_name}
              </h3>
              <p className="text-[11px] text-stone-500">
                {selectedMatch.partner.side === "BRIDE"
                  ? "Team Bride"
                  : "Team Groom"}{" "}
                &middot; {selectedMatch.partner.relation_tag}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={selectedMatch.my_instagram_shared ? "gold" : "outline"}
              onClick={handleToggleInstagram}
              disabled={isPending}
            >
              <Instagram className="h-3.5 w-3.5" />
              {selectedMatch.my_instagram_shared ? "Shared" : "Share IG"}
            </Button>
            <button
              type="button"
              onClick={handleBlockAndReport}
              disabled={isPending}
              title="Block & Report"
              aria-label="Block and report match"
              className="rounded-xl p-2 text-stone-500 hover:bg-red-50 hover:text-red-700"
            >
              <Flag className="h-4 w-4" />
            </button>
          </div>
        </Card>

        {selectedMatch.partner.live_outfit_status && (
          <div className="mb-2 flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-[11px] text-stone-700 border border-stone-200">
            <Shirt className="h-3.5 w-3.5 shrink-0 text-maroon" />
            <span className="truncate">{selectedMatch.partner.live_outfit_status}</span>
          </div>
        )}

        {/* Socials Reveal Banner */}
        <div className="mb-2.5 rounded-2xl border border-gold/40 bg-gold-light/60 px-3.5 py-2 text-xs text-maroon-dark">
          {selectedMatch.partner_instagram_shared &&
          (selectedMatch.partner.instagram_handle ||
            selectedMatch.partner.linkedin_url) ? (
            <div className="flex flex-wrap items-center gap-3 font-medium">
              {selectedMatch.partner.instagram_handle && (
                <span>
                  <Instagram className="mr-1 inline h-3.5 w-3.5" />@
                  {selectedMatch.partner.instagram_handle}
                </span>
              )}
              {selectedMatch.partner.linkedin_url && (
                <a
                  href={selectedMatch.partner.linkedin_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 underline"
                >
                  <Linkedin className="h-3.5 w-3.5" /> LinkedIn
                </a>
              )}
            </div>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-stone-700">
              <Lock className="h-3.5 w-3.5 text-maroon" />
              Instagram &amp; LinkedIn stay hidden until each person chooses to share.
            </span>
          )}
        </div>

        {/* Messages Thread */}
        <Card className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
          {messagesQuery.isLoading ? (
            <p className="py-10 text-center text-xs text-stone-400">
              Loading conversation...
            </p>
          ) : messages.length === 0 && queuedForThisChat.length === 0 ? (
            <div className="py-10 text-center">
              <p className="font-serif text-sm font-semibold text-charcoal">
                Break the ice!
              </p>
              <p className="mt-1 text-xs text-stone-500">
                Ask about &ldquo;{selectedMatch.partner.icebreaker_answer}&rdquo;
              </p>
            </div>
          ) : (
            <>
              {messages.map((msg) => {
                const mine = msg.sender_id === currentUserId;
                return (
                  <div
                    key={msg.id}
                    className={`flex ${mine ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${
                        mine
                          ? "rounded-br-sm bg-maroon text-ivory"
                          : "rounded-bl-sm border border-stone-200 bg-ivory text-charcoal"
                      }`}
                    >
                      <p>{msg.content}</p>
                      <p
                        className={`mt-1 text-[10px] ${
                          mine ? "text-gold-light/80" : "text-stone-400"
                        }`}
                      >
                        {new Date(msg.created_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                  </div>
                );
              })}

              {queuedForThisChat.map((q) => (
                <div key={q.id} className="flex justify-end">
                  <div className="max-w-[80%] rounded-2xl rounded-br-sm bg-maroon/70 px-3.5 py-2 text-sm text-ivory">
                    <p>{q.content}</p>
                    <p className="mt-1 text-[10px] text-gold-light">
                      Queued offline &middot; sending when signal returns
                    </p>
                  </div>
                </div>
              ))}
            </>
          )}
        </Card>

        {/* Composer */}
        <form onSubmit={handleSend} className="mt-2.5 flex gap-2">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Write a message..."
            maxLength={1000}
          />
          <Button type="submit" disabled={isPending || !draft.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-lg font-bold text-charcoal">
          Your Wedding Matches
        </h2>
        <Badge variant="gold">{matches.length} Active</Badge>
      </div>

      {matches.length === 0 ? (
        <Card className="p-8 text-center">
          <MessageCircleHeart className="mx-auto mb-3 h-10 w-10 text-maroon/60" />
          <h3 className="font-serif text-base font-semibold text-charcoal">
            No matches yet
          </h3>
          <p className="mt-1 text-xs text-stone-500">
            Swipe right on fellow wedding guests in Discover. Mutual sparks
            appear here immediately!
          </p>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {matches.map((m) => (
            <button
              key={m.match_id}
              type="button"
              onClick={() => setActiveChatMatchId(m.match_id)}
              className="w-full text-left"
            >
              <Card className="flex items-center gap-3 p-3.5 transition hover:border-gold">
                <img
                  src={m.partner.avatar_url}
                  alt={m.partner.full_name}
                  className="h-14 w-14 shrink-0 rounded-2xl border border-gold object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="truncate font-serif text-base font-bold text-charcoal">
                      {m.partner.full_name}
                    </h3>
                    <Badge variant="maroon">
                      {m.partner.side === "BRIDE" ? "Ladkiwale" : "Ladkewale"}
                    </Badge>
                  </div>
                  <p className="text-[11px] font-medium text-maroon">
                    {m.partner.relation_tag}
                  </p>
                  <p className="mt-1 truncate text-xs text-stone-500">
                    {m.last_message?.content ?? "Tap to start chatting!"}
                  </p>
                </div>
              </Card>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
