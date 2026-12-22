import type { NextRequest } from "next/server";
import { handlers } from "@/server/auth";

export async function GET(req: NextRequest) {
  const err = req.nextUrl.searchParams.get("error");
  if (err) {
    console.error("[oauth-callback-error]", {
      path: req.nextUrl.pathname,
      error: err,
      errorDescription: req.nextUrl.searchParams.get("error_description"),
    });
  }
  return handlers.GET(req);
}

export const POST = handlers.POST;
