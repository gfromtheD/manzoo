import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCreatorBySlug } from "@/lib/supabase/queries";
import { CreatorSupportPage } from "@/components/features/creator/creator-support-page";

export const dynamic = "force-dynamic";
interface Props { params: Promise<{ slug: string }> }
export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  const creator = await getCreatorBySlug(params.slug);
  return { title: creator ? `Apoya a ${creator.nombre}` : "Apoyar al creador", robots: { index: false, follow: true } };
}
export default async function SupportPage(props: Props) {
  const params = await props.params;
  const creator = await getCreatorBySlug(params.slug);
  if (!creator) notFound();
  return <CreatorSupportPage creator={creator} />;
}
