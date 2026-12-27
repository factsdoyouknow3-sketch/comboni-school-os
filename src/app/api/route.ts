import { NextResponse } from "next/server";

/** GET /api — service banner. Public by design (see the middleware allowlist). */
export async function GET() {
  return NextResponse.json({ ok: true, app: "COMBONI OS", api: "v1" });
}
