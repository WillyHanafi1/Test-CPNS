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
  }>;
}) {
  const [{ id }, { filter, segment, question }] = await Promise.all([
    params,
    searchParams,
  ]);
  return (
    <ReviewView
      key={`${id}:${filter}:${segment}:${question}`}
      id={id}
      initialFilter={filter}
      initialSegment={segment}
      initialQuestion={question}
    />
  );
}
