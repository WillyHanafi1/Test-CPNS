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
    topic?: string;
    pace?: string;
    practice?: string;
  }>;
}) {
  const [{ id }, { filter, segment, question, group, topic, pace, practice }] =
    await Promise.all([params, searchParams]);
  return (
    <ReviewView
      key={JSON.stringify([
        id,
        filter,
        segment,
        question,
        group,
        topic,
        pace,
        practice,
      ])}
      initialTopic={typeof topic === "string" ? topic : undefined}
      initialPace={pace}
      initialPractice={practice}
      initialGroup={group}
      id={id}
      initialFilter={filter}
      initialSegment={segment}
      initialQuestion={question}
    />
  );
}
