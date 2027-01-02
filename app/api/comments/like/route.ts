import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getUserId } from "@/lib/api/auth";
import { rateLimit } from "@/lib/api/rate-limit";
import { requestProfileId } from "@/lib/comments/ownership";
import { isOwnProfile } from "@/lib/profiles/own-profile";

const UNIQUE_VIOLATION = "23505";

/** Da o quita «me gusta». `comments.like_count` lo actualiza la base. */
export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!rateLimit(`${ip}/comment-like`, 30)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const userId = await getUserId(request);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { commentId?: unknown } | null;
  const commentId = body?.commentId;
  if (typeof commentId !== "number" || !Number.isInteger(commentId) || commentId <= 0) {
    return NextResponse.json({ error: "commentId required" }, { status: 400 });
  }
  const profileId = requestProfileId(body);

  try {
    if (!(await isOwnProfile(userId, profileId))) return NextResponse.json({ error: "Invalid profile" }, { status: 400 });
    const admin = getSupabaseAdminClient();

    const { data: comment, error: commentError } = await admin
      .from("comments").select("id").eq("id", commentId).eq("is_deleted", false).maybeSingle();
    if (commentError) throw new Error(commentError.code);
    if (!comment) return NextResponse.json({ error: "Not found" }, { status: 404 });

    // Quitar primero: si había «me gusta» se borra y ya está; si no había, se añade.
    const { data: removed, error: removeError } = await admin
      .from("comment_likes").delete()
      .eq("comment_id", commentId).eq("user_id", userId).eq("profile_id", profileId)
      .select("comment_id");
    if (removeError) throw new Error(removeError.code);
    if (removed.length > 0) return NextResponse.json({ liked: false });

    const { error: insertError } = await admin
      .from("comment_likes").insert({ comment_id: commentId, user_id: userId, profile_id: profileId });
    if (insertError && insertError.code !== UNIQUE_VIOLATION) throw new Error(insertError.code);
    return NextResponse.json({ liked: true });
  } catch (error) {
    console.error("[api/comments/like]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
