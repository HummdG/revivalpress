import { Fragment } from "react";
import { italicizeArabic } from "@/lib/italicize-arabic";
import type { Segment } from "@/lib/search/query";

/** Text with the searched-for words marked, Arabic terms still italic. */
export function Highlighted({ segments }: { segments: Segment[] }) {
  return (
    <>
      {segments.map((s, i) =>
        s.hit ? (
          <mark
            key={i}
            className="rounded-[3px] bg-accent/15 px-0.5 text-inherit"
          >
            {italicizeArabic(s.text)}
          </mark>
        ) : (
          <Fragment key={i}>{italicizeArabic(s.text)}</Fragment>
        ),
      )}
    </>
  );
}
