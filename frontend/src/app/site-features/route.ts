import { donationsEnabled } from "@/lib/donation-feature";

export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(
    { donations: donationsEnabled() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
