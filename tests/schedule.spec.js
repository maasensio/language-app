const { test, expect } = require("@playwright/test");
const { addDays, buildSession, daysBetween, nextSessionDay, review, toDay } = require("../js/schedule.js");

const TODAY = "2027-01-30";
const cards = Array.from({ length: 12 }, (_, index) => ({ id: `card-${index + 1}` }));
const ids = (list) => list.map(({ id }) => id);

test("right answers go through every interval and stay at the last one", () => {
  let record;
  let day = TODAY;
  const waits = [];
  for (let i = 0; i < 9; i++) {
    record = review(record, "right", day);
    waits.push(daysBetween(day, record.due));
    day = record.due;
  }
  expect(waits).toEqual([1, 3, 7, 14, 30, 60, 120, 120, 120]);
  expect(record.started).toBe(TODAY);
});

test("unsure repeats the interval", () => {
  const record = { step: 2, due: TODAY, started: "2027-01-01" };
  expect(review(record, "unsure", TODAY)).toEqual({ step: 2, due: "2027-02-06", started: "2027-01-01" });
  expect(review(undefined, "unsure", TODAY).due).toBe("2027-01-31");
});

test("wrong comes back today and starts again", () => {
  const record = { step: 5, due: TODAY, started: "2027-01-01" };
  const failed = review(record, "wrong", TODAY);
  expect(failed).toEqual({ step: -1, due: TODAY, started: "2027-01-01" });
  expect(review(failed, "right", TODAY).due).toBe("2027-01-31");
});

test("a session has 5 new cards a day at most", () => {
  expect(ids(buildSession(cards, {}, TODAY))).toEqual(["card-1", "card-2", "card-3", "card-4", "card-5"]);
  const progress = {
    "card-1": { step: 0, due: "2027-01-31", started: TODAY },
    "card-2": { step: 0, due: "2027-01-31", started: TODAY },
  };
  expect(ids(buildSession(cards, progress, TODAY))).toEqual(["card-3", "card-4", "card-5"]);
});

test("reviews come first, starting with the oldest, and future ones wait", () => {
  const progress = {
    "card-1": { step: 1, due: TODAY, started: "2027-01-01" },
    "card-2": { step: 1, due: "2027-01-10", started: "2027-01-01" },
    "card-3": { step: 1, due: "2027-01-31", started: "2027-01-01" },
  };
  expect(ids(buildSession(cards, progress, TODAY))).toEqual([
    "card-2", "card-1", "card-4", "card-5", "card-6", "card-7", "card-8",
  ]);
});

test("the next session is tomorrow with new cards left, or the first review", () => {
  const seen = (due) => ({ step: 3, due, started: "2027-01-01" });
  const two = cards.slice(0, 2);
  expect(nextSessionDay(two, { "card-1": seen("2027-02-10") }, TODAY)).toBe("2027-01-31");
  expect(nextSessionDay(two, { "card-1": seen("2027-02-10"), "card-2": seen("2027-02-05") }, TODAY)).toBe("2027-02-05");
});

test("days are correct across months, leap years and clock changes", () => {
  expect(addDays("2027-12-31", 1)).toBe("2028-01-01");
  expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  for (const start of ["2027-03-27", "2027-10-30"]) {
    expect(addDays(start, 3)).toBe(addDays(addDays(addDays(start, 1), 1), 1));
    expect(daysBetween(start, addDays(start, 3))).toBe(3);
  }
  expect(toDay(new Date(2027, 0, 5, 23, 59))).toBe("2027-01-05");
});
