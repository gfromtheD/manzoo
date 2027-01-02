import { getSupabaseAdminClient } from "@/lib/supabase/admin";

/** ¿El perfil existe y es de esta cuenta? Vacío = perfil principal, siempre válido. Lanza si la base no responde. */
export async function isOwnProfile(userId: string, profileId: string): Promise<boolean> {
  if (profileId === "") return true;
  const { data, error } = await getSupabaseAdminClient()
    .from("sub_profiles").select("id").eq("id", profileId).eq("user_id", userId).maybeSingle();
  if (error) throw new Error(`sub_profiles: ${error.code}`);
  return Boolean(data);
}
