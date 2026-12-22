export function formatDate(value?: string | null): string {
  if (!value) return "";
  const [year, month, day] = value.slice(0, 10).split("-");
  if (!year || !month || !day) return value;
  return `${day}/${month}/${year}`;
}

export function parseDisplayDate(value: string): string | null {
  const clean = value.trim();
  if (!clean) return null;
  const match = clean.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const test = new Date(year, month - 1, day);
  if (test.getFullYear() !== year || test.getMonth() !== month - 1 || test.getDate() !== day) {
    return null;
  }
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function formatYear(value?: string | null): string {
  if (!value) return "";
  return value.slice(0, 4);
}

function parseDay(value?: string | null): Date | null {
  if (!value) return null;
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

/** Whole years between the birth date and the death date or today. */
export function yearsBetween(dob?: string | null, end?: string | null): number | null {
  const start = parseDay(dob);
  if (!start) return null;
  const last = parseDay(end) ?? new Date();
  let years = last.getFullYear() - start.getFullYear();
  const beforeBirthday =
    last.getMonth() < start.getMonth() ||
    (last.getMonth() === start.getMonth() && last.getDate() < start.getDate());
  if (beforeBirthday) years -= 1;
  return Math.max(0, years);
}

export function ageText(dob?: string | null, end?: string | null): string {
  const years = yearsBetween(dob, end);
  return years === null ? "" : String(years);
}

/** For a death year without a day, the year difference is the best count. */
export function livedYears(dob?: string | null, dod?: string | null): number | null {
  if (!dob || !dod) return null;
  return Math.max(0, Number(formatYear(dod)) - Number(formatYear(dob)));
}
