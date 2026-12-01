// Advent calendar of December 2026: one door a day, each revealing a piece of
// a poster. The doors of the title band open last, and the last door
// announces the trailer.
//
// Everything about the event is set here. To move the start, change
// `FIRST_DAY` only: door 1 opens that day at midnight (Paris time), door 2 the
// next day, and so on; the last day follows from the number of doors.

const FIRST_DAY = 2;

export const ADVENT = {
  year: 2026,
  // December.
  month: 12,
  // Day of the month when door 1 opens.
  firstDay: FIRST_DAY,
  // Day the last door opens (derived, don't edit).
  lastDay: 0,
  // The series (or film) whose trailer the calendar announces. Once a trailer
  // is posted on it, "Voir le trailer" appears under the poster by itself
  // (last door's popup, popup of the day after, calendar page); until then
  // there's no trailer button.
  trailerFor: "Zorimon",
  // Shown on the closed doors, as one big image across the calendar.
  logo: "/calendrier/logo-loopanimation.jpg",
};

// The grid is `GRID_COLS` columns wide and `ROWS` rows tall, laid over the
// poster (1073 × 1514). Each door covers a rectangle of it (col/row are
// 0-based); `number` is the door number, i.e. its opening order.
//
// The title "ZORIMON" fills the top seventh of the poster. Its band is cut
// between the letters, so it appears in three steps: "ZO" (door 15), "ON"
// (door 16), and the middle "RIM" (the biggest clue, with the pokéball) last
// (door 17). 36 columns: cuts at x ≈ 417 and 686 px, in the gaps after the
// "o" and the "M".
export const GRID_COLS = 36;
export const ROWS = 7;

type DoorPlace = { number: number; col: number; row: number; colSpan: number; rowSpan: number };

const LAYOUT: DoorPlace[] = [
  // Title band.
  { number: 15, col: 0, row: 0, colSpan: 14, rowSpan: 1 },
  { number: 17, col: 14, row: 0, colSpan: 9, rowSpan: 1 },
  { number: 16, col: 23, row: 0, colSpan: 13, rowSpan: 1 },

  // The rest: one row tall each, two or three doors per row, offset from one
  // row to the next like bricks, so every door is about the same size.
  { number: 6, col: 0, row: 1, colSpan: 20, rowSpan: 1 },
  { number: 1, col: 20, row: 1, colSpan: 16, rowSpan: 1 },

  { number: 10, col: 0, row: 2, colSpan: 12, rowSpan: 1 },
  { number: 12, col: 12, row: 2, colSpan: 12, rowSpan: 1 },
  { number: 3, col: 24, row: 2, colSpan: 12, rowSpan: 1 },

  { number: 8, col: 0, row: 3, colSpan: 16, rowSpan: 1 },
  { number: 4, col: 16, row: 3, colSpan: 20, rowSpan: 1 },

  { number: 2, col: 0, row: 4, colSpan: 12, rowSpan: 1 },
  { number: 13, col: 12, row: 4, colSpan: 12, rowSpan: 1 },
  { number: 9, col: 24, row: 4, colSpan: 12, rowSpan: 1 },

  { number: 5, col: 0, row: 5, colSpan: 20, rowSpan: 1 },
  { number: 11, col: 20, row: 5, colSpan: 16, rowSpan: 1 },

  { number: 14, col: 0, row: 6, colSpan: 16, rowSpan: 1 },
  { number: 7, col: 16, row: 6, colSpan: 20, rowSpan: 1 },
];

// Each door with the day of December it opens.
export type AdventDoor = DoorPlace & { day: number };

export const DOORS: AdventDoor[] = LAYOUT.map((d) => ({ ...d, day: FIRST_DAY + d.number - 1 }));
export const DOOR_COUNT = DOORS.length;
ADVENT.lastDay = FIRST_DAY + DOOR_COUNT - 1;

// Doors opened by the visitor, remembered in their browser (comma-separated
// days of December).
export const OPENED_KEY = `zoranim-advent-${ADVENT.year}`;

// Door number of the door opening on a given day.
export function doorNumber(day: number): number {
  return day - ADVENT.firstDay + 1;
}

// Today's date in Paris. In development, ADVENT_NOW (an ISO date) stands in
// for the current time, to try the calendar on any day.
function parisDate(now: Date): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day") };
}

export function adventNow(): Date {
  const override = process.env.NODE_ENV !== "production" ? process.env.ADVENT_NOW : undefined;
  const date = override ? new Date(override) : new Date();
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

export type AdventState = {
  // Last door that can be opened (0 before the event, lastDay after it).
  unlockedUpTo: number;
  // The event is running: from the first to the last door's day.
  running: boolean;
  // Today's day of December while it runs (popup and banner), else null.
  today: number | null;
  // The day after the last door (Paris time): the whole poster is shown in a
  // popup on arrival, for those 24 hours.
  reveal: boolean;
};

export function adventState(now: Date = adventNow()): AdventState {
  const { year, month, day } = parisDate(now);
  const before = year < ADVENT.year || (year === ADVENT.year && month < ADVENT.month);
  const inMonth = year === ADVENT.year && month === ADVENT.month;
  const unlockedUpTo = before
    ? 0
    : inMonth
      ? day < ADVENT.firstDay
        ? 0
        : Math.min(day, ADVENT.lastDay)
      : ADVENT.lastDay;
  const running = inMonth && day >= ADVENT.firstDay && day <= ADVENT.lastDay;
  return { unlockedUpTo, running, today: running ? day : null, reveal: inMonth && day === ADVENT.lastDay + 1 };
}

// The whole poster can be shown once every door is unlocked.
export function isPosterUnlocked(state: AdventState = adventState()): boolean {
  return state.unlockedUpTo >= ADVENT.lastDay;
}

export function isDoorUnlocked(day: number, state: AdventState = adventState()): boolean {
  return DOORS.some((d) => d.day === day) && day <= state.unlockedUpTo;
}
