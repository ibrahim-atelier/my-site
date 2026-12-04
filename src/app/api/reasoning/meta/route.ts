import { NextResponse } from "next/server";

/**
 * ── Challenge 2, step 1: announce the service ─────────────────────────────
 * Why this route exists: before the grader sends your site 30 problems, it
 * knocks on this door and asks "who lives here?". The route answers with
 * your course token (the same SITE_TOKEN your /api/health echoes), which
 * proves the service answering is YOURS and not a classmate's URL pasted by
 * mistake. It also names the wire-contract version it speaks, so the grader
 * knows how to talk to it.
 *
 * The build guide (course book, end of Lane 2) walks through this handshake.
 */
export async function GET() {
  return NextResponse.json({
    service: "reasoning",
    specVersion: "1",
    studentToken: process.env.SITE_TOKEN,
  });
}
