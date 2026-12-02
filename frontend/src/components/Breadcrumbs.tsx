import Link from "next/link";
import { ChevronRight } from "lucide-react";

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export default function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  if (!items.length) return null;
  return (
    <nav aria-label="Breadcrumb" style={{ marginBottom: 16 }}>
      <ol
        className="inline muted"
        style={{
          listStyle: "none",
          padding: 0,
          margin: 0,
          gap: 6,
          fontSize: 13,
          flexWrap: "wrap",
        }}
      >
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li key={item.path} className="inline" style={{ gap: 6 }}>
              {idx > 0 && <ChevronRight size={14} aria-hidden="true" />}
              {isLast ? (
                <span aria-current="page" style={{ color: "var(--ink)" }}>
                  {item.name}
                </span>
              ) : (
                <Link href={item.path} className="hover:underline">
                  {item.name}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
