import { NextResponse } from "next/server";
import { APP_CONFIG } from "@/lib/config/app";

export async function GET() {
  return NextResponse.json({
    ok: true,
    app: APP_CONFIG.appName,
    timestamp: new Date().toISOString(),
  });
}

