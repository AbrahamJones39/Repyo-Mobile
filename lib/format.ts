import { format, isThisYear, isToday, isTomorrow, parse } from "date-fns";

export function formatWhen(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  if (isToday(date)) return `Today · ${format(date, "h:mm a")}`;
  if (isTomorrow(date)) return `Tomorrow · ${format(date, "h:mm a")}`;
  return format(date, isThisYear(date) ? "MMM d · h:mm a" : "MMM d, yyyy · h:mm a");
}

export function formatShortDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return format(date, "MMM d");
}

/** "17:00" -> "5:00 PM" */
export function formatTime(value: string) {
  const time = parse(value, "HH:mm", new Date());
  return Number.isNaN(time.getTime()) ? value : format(time, "h:mm a");
}

export function monthKey(date: Date) {
  return format(date, "yyyy-MM");
}
