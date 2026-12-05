import { redirect } from "next/navigation";
import { DEMO_CREDENTIALS } from "@/lib/seed";

export default function JoinSlugRedirect() {
  redirect(`/app?pin=${DEMO_CREDENTIALS.eventPin}`);
}
