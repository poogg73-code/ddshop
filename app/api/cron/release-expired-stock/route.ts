import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

function isAuthorizedCronRequest(request: Request): {
  authorized: boolean;
  reason?: string;
  status?: number;
} {
  const expected = process.env.CRON_SECRET;
  if (!expected) {
    return {
      authorized: false,
      reason: "CRON_SECRET is not configured",
      status: 503,
    };
  }

  const authHeader = request.headers.get("authorization");
  const bearerToken = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : null;
  const headerSecret = request.headers.get("x-cron-secret")?.trim() ?? null;
  const provided = bearerToken || headerSecret;

  if (!provided) {
    return { authorized: false, reason: "Unauthorized", status: 401 };
  }

  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(provided, "utf8");

  if (
    expectedBuf.length !== providedBuf.length ||
    !timingSafeEqual(expectedBuf, providedBuf)
  ) {
    return { authorized: false, reason: "Unauthorized", status: 401 };
  }

  return { authorized: true };
}

async function handleReleaseExpiredStock(request: Request) {
  const auth = isAuthorizedCronRequest(request);
  if (!auth.authorized) {
    return NextResponse.json(
      { error: auth.reason },
      { status: auth.status ?? 401 },
    );
  }

  try {
    const admin = createAdminClient();
    const { data: releasedCount, error } = await admin.rpc(
      "release_expired_product_reservations",
    );
    if (error) {
      return NextResponse.json(
        { error: "Failed to release expired stock" },
        { status: 500 },
      );
    }

    return NextResponse.json({
      ok: true,
      releasedCount: releasedCount ?? 0,
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      { error: "Cron handler is not configured correctly" },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  return handleReleaseExpiredStock(request);
}

export async function POST(request: Request) {
  return handleReleaseExpiredStock(request);
}
