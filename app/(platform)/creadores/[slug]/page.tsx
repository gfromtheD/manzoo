import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCreatorBySlug, getCreatorFilmsByTitulos } from "@/lib/supabase/queries";
import { CreatorProfilePage } from "@/components/features/creator/creator-profile";

export const revalidate = 3600;

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  const creator = await getCreatorBySlug(params.slug);
  if (!creator) return { title: "Creador no encontrado" };
  return { title: creator.nombre };
}

export default async function CreatorPage(props: Props) {
  const params = await props.params;
  const creator = await getCreatorBySlug(params.slug);
  if (!creator) notFound();

  const films = await getCreatorFilmsByTitulos(creator.titulos);

  return <CreatorProfilePage creator={creator} films={films} />;
}
