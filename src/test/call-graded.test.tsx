// The first graded Call (iDroid, due 28 Dec 2026): every place that shows a result must agree.
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Outcome } from "@/components/call-receipt";
import { eventText } from "@/lib/discord-alerts";
import { HIT_7D, MIN_RATE_CALLS, callOutcome, hitRecord, rateText } from "@/lib/early";
import { callsCardSvg } from "@/lib/og-card";

const AT = 18_013; // tiann/iDroid stars at Call #1
const NEED = 19_815; // smallest count that is +10%

describe("first graded call", () => {
  it("grades exactly at the +10% line", () => {
    expect(callOutcome(AT, NEED - 1, HIT_7D)).toBe("miss");
    expect(callOutcome(AT, NEED, HIT_7D)).toBe("hit");
    expect(callOutcome(AT, null, HIT_7D)).toBe("pending");
  });

  it("shows a hit and a miss with the recorded stars", () => {
    const { unmount } = render(
      <Outcome
        at={AT}
        later={20_100}
        needed={HIT_7D}
        calledAt="2026-12-21T11:41:12Z"
        afterDays={7}
      />,
    );
    expect(screen.getByText("Hit")).toBeInTheDocument();
    expect(screen.getByText(/20,100/)).toBeInTheDocument();
    unmount();
    render(
      <Outcome
        at={AT}
        later={19_000}
        needed={HIT_7D}
        calledAt="2026-12-21T11:41:12Z"
        afterDays={7}
      />,
    );
    expect(screen.getByText("Miss")).toBeInTheDocument();
  });

  it("says Due with the date while ungraded", () => {
    render(
      <Outcome
        at={AT}
        later={null}
        needed={HIT_7D}
        calledAt="2026-12-21T11:41:12Z"
        afterDays={7}
      />,
    );
    expect(screen.getByText(/Due/)).toHaveTextContent("28 Dec");
  });

  it("never shows a percentage from too few graded calls", () => {
    expect(rateText(1, 1)).toBe("1 of 1");
    expect(rateText(0, 1)).toBe("0 of 1");
    expect(rateText(0, 0)).toBeNull();
    expect(rateText(3, MIN_RATE_CALLS)).toBe("60%");
    const rec = hitRecord([
      { stars_at_call: AT, stars_7d: 20_100, stars_30d: null },
      { stars_at_call: 1_892, stars_7d: null, stars_30d: null },
    ]);
    expect(rec).toMatchObject({ calls: 2, checked7: 1, hits7: 1 });
    const svg = callsCardSvg(rec);
    expect(svg).toContain("1 of 1");
    expect(svg).not.toContain("100%");
  });

  it("posts the 7-day result to Discord with the real change", () => {
    const text = eventText({
      kind: "grade7",
      call: {
        id: 1,
        full_name: "tiann/iDroid",
        called_at: "2026-12-21T11:41:12Z",
        score: 72,
        confidence: 75,
        stars_at_call: AT,
        stars_7d: 20_100,
        checked_7d_at: "2026-12-28T12:00:00Z",
        stars_30d: null,
        checked_30d_at: null,
      },
    });
    expect(text).toContain("✅ Hit at 7 days");
    expect(text).toContain("+11.6%");
  });
  it("labels the reading the grade used and the mark, as two separate times", () => {
    render(
      <Outcome
        at={1_892}
        later={3_689}
        needed={HIT_7D}
        calledAt="2026-12-23T05:25:00Z"
        afterDays={7}
        checkedAt="2026-12-30T04:14:00Z"
        stamp
      />,
    );
    expect(screen.getByTestId("graded-at")).toHaveTextContent(
      "Day-7 reading 30 Dec 2026, 04:14 UTC",
    );
    expect(screen.getByTestId("graded-mark")).toHaveTextContent("Mark 30 Dec 2026, 05:25 UTC");
  });
});
