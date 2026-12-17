import { ReviewView } from "@/features/exam/Results";

export default async function Review({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    filter?: string;
    segment?: string;
    question?: string;
    group?: string;
  }>;
}) {
  const [{ id }, { filter, segment, question, group }] = await Promise.all([
    params,
    searchParams,
  ]);
  return (
    <ReviewView
      key={`${id}:${filter}:${segment}:${question}:${group}`}
      initialGroup={group}
      id={id}
      initialFilter={filter}
      initialSegment={segment}
      initialQuestion={question}
    />
  );
}
