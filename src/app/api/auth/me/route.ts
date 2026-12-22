import { NextResponse } from "next/server";
import { getActiveUserContext } from "@/lib/auth/session";

export async function GET() {
  const user = await getActiveUserContext();
  if (!user) {
    return NextResponse.json({ authenticated: false, user: null });
  }
  return NextResponse.json({ authenticated: true, user });
}
