// The countdown to a Call's grade: only in the last 48 hours, never claims a result at zero.
import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Outcome } from "@/components/call-receipt";
import { COUNTDOWN_WINDOW, GradeCountdown, clock } from "@/components/grade-countdown";
import { HIT_7D } from "@/lib/early";

const H = 3_600_000;
const DUE = Date.parse("2026-12-28T11:41:12Z");

afterEach(() => vi.useRealTimers());

describe("grade countdown", () => {
  it("formats as HH:MM:SS with hours past a day kept in the hours", () => {
    expect(clock(0)).toBe("00:00:00");
    expect(clock(3 * H + 5 * 60_000 + 9_000)).toBe("03:05:09");
    expect(clock(COUNTDOWN_WINDOW - 1000)).toBe("47:59:59");
    expect(clock(-5000)).toBe("00:00:00");
  });

  it("stays hidden more than 48 hours out", () => {
    render(<GradeCountdown due={DUE} now={DUE - COUNTDOWN_WINDOW - 1000} />);
    expect(screen.queryByTestId("grade-countdown")).toBeNull();
  });

  it("counts down inside the window", () => {
    render(<GradeCountdown due={DUE} now={DUE - 2 * H} />);
    expect(screen.getByTestId("grade-countdown")).toHaveTextContent("Grades in 02:00:00");
    expect(screen.getByRole("timer")).toHaveAttribute("datetime", "2026-12-28T11:41:12.000Z");
  });

  it("at zero says the hourly reading grades it, not a result", () => {
    render(<GradeCountdown due={DUE} now={DUE + 1000} />);
    const el = screen.getByTestId("grade-countdown");
    expect(el).toHaveTextContent("Grading at the next hourly reading");
    expect(el).not.toHaveTextContent(/hit|miss/i);
  });

  it("ticks every second in the browser", () => {
    vi.useFakeTimers();
    vi.setSystemTime(DUE - 10_000);
    render(<GradeCountdown due={DUE} />);
    expect(screen.getByRole("timer")).toHaveTextContent("00:00:10");
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getByRole("timer")).toHaveTextContent("00:00:07");
  });

  it("shows under a pending Outcome's due date, and never on a graded one", () => {
    vi.useFakeTimers();
    vi.setSystemTime(DUE - H);
    const calledAt = new Date(DUE - 7 * 86_400_000).toISOString();
    const { unmount } = render(
      <Outcome at={18_013} later={null} needed={HIT_7D} calledAt={calledAt} afterDays={7} />,
    );
    expect(screen.getByText(/Due 28 Dec 2026/)).toBeInTheDocument();
    expect(screen.getByRole("timer")).toHaveTextContent("01:00:00");
    unmount();
    render(
      <Outcome
        at={18_013}
        later={22_000}
        checkedAt="2026-12-28T12:25:00Z"
        needed={HIT_7D}
        calledAt={calledAt}
        afterDays={7}
      />,
    );
    expect(screen.queryByTestId("grade-countdown")).toBeNull();
  });
});
