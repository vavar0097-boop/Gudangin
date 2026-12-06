import { NextResponse } from "next/server";

export function redirectToMasterData(request: Request, values: Record<string, string>) {
  const url = new URL("/master-data", request.url);
  for (const [key, value] of Object.entries(values)) {
    url.searchParams.set(key, value);
  }
  return NextResponse.redirect(url, 303);
}
