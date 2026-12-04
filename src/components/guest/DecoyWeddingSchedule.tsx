"use client";

import { Calendar, UtensilsCrossed } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";
import type { WeddingEvent } from "@/lib/types/domain";

export function DecoyWeddingSchedule({
  event,
  onExitDecoy,
}: {
  event: WeddingEvent;
  onExitDecoy: () => void;
}) {
  return (
    <div className="mx-auto min-h-screen max-w-md bg-ivory px-4 py-5">
      <header className="mb-4 flex items-center justify-between border-b border-gold/40 pb-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-maroon">
            Guest Hospitality Guide
          </p>
          <h1 className="font-serif text-lg font-bold text-charcoal">
            {event.couple_names}
          </h1>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={onExitDecoy}>
          Close Guide
        </Button>
      </header>

      <div className="space-y-4">
        <Card className="space-y-3 p-4">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-maroon" />
            <h2 className="font-serif text-base font-bold text-charcoal">
              Celebration Schedule
            </h2>
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between rounded-xl bg-ivory px-3 py-2">
              <span className="font-semibold">Mehendi &amp; High Tea</span>
              <span className="text-stone-600">1:30 PM &middot; Lily Pond</span>
            </div>
            <div className="flex justify-between rounded-xl bg-ivory px-3 py-2">
              <span className="font-semibold">Sangeet &amp; Cocktail Night</span>
              <span className="text-stone-600">7:30 PM &middot; Darbar Courtyard</span>
            </div>
            <div className="flex justify-between rounded-xl bg-ivory px-3 py-2">
              <span className="font-semibold">Baraat &amp; Sunset Pheras</span>
              <span className="text-stone-600">4:30 PM &middot; Pichola Jetty</span>
            </div>
            <div className="flex justify-between rounded-xl bg-ivory px-3 py-2">
              <span className="font-semibold">Grand Reception</span>
              <span className="text-stone-600">8:30 PM &middot; Crystal Ballroom</span>
            </div>
          </div>
        </Card>

        <Card className="space-y-3 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <UtensilsCrossed className="h-4 w-4 text-maroon" />
              <h2 className="font-serif text-base font-bold text-charcoal">
                Royal Banquet Menu
              </h2>
            </div>
            <Badge variant="gold">Pure Veg + Live Counters</Badge>
          </div>
          <ul className="space-y-2 text-xs text-stone-700">
            <li className="rounded-xl border border-stone-200/80 px-3 py-2">
              <p className="font-semibold text-charcoal">Live Chaat &amp; Starters</p>
              <p className="text-stone-500">
                Palak Patta Chaat, Tandoori Paneer Tikka, Jodhpuri Mirchi Vada
              </p>
            </li>
            <li className="rounded-xl border border-stone-200/80 px-3 py-2">
              <p className="font-semibold text-charcoal">Mewari &amp; North Indian Mains</p>
              <p className="text-stone-500">
                Dal Baati Churma, Ker Sangri, Gatte ki Sabzi, Subz Dum Biryani
              </p>
            </li>
            <li className="rounded-xl border border-stone-200/80 px-3 py-2">
              <p className="font-semibold text-charcoal">Desserts &amp; Chai Bar</p>
              <p className="text-stone-500">
                Kesar Jalebi with Rabri, Malpua, Kulhad Masala Chai
              </p>
            </li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
