import type { Metadata } from "next";
import { WorkDetailPage, workMetadata } from "@/components/features/detail/work-detail-page";

export const revalidate = 3600;

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ valorar?: string }>;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  return workMetadata(params.id);
}

export default async function PeliculaDetailPage(props: Props) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  return <WorkDetailPage id={params.id} section="peliculas" rate={searchParams.valorar === "1"} />;
}
