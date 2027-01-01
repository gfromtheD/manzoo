import { notFound } from "next/navigation";
import { SERIES, EPISODES_BY_SERIES } from "@/lib/data/catalog";
import { SeriesDetail } from "@/components/features/detail/series-detail";

interface Props {
  params: Promise<{ id: string }>;
}

export function generateStaticParams() {
  return SERIES.map((s) => ({ id: s.id }));
}

export default async function SeriesDetailPage(props: Props) {
  const params = await props.params;
  const series = SERIES.find((s) => s.id === params.id);
  if (!series) notFound();

  const episodes = EPISODES_BY_SERIES[params.id] ?? [];

  const related = SERIES.filter(
    (s) =>
      s.id !== params.id &&
      s.categories.some((c) => series.categories.includes(c))
  ).slice(0, 4);

  return <SeriesDetail series={series} episodes={episodes} related={related} />;
}
