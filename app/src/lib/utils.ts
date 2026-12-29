import { clsx, type ClassValue } from "clsx";
import { differenceInCalendarDays } from "date-fns";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatLastActivity(dateStr: string): string {
  const date = new Date(dateStr);
  const diffInDays = differenceInCalendarDays(new Date(), date);

  if (diffInDays === 0) return 'Today';
  if (diffInDays === 1) return 'Yesterday';
  if (diffInDays > 1 && diffInDays < 7) return `${diffInDays} days ago`;
  if (diffInDays >= 7 && diffInDays < 14) return '1 week ago';
  if (diffInDays >= 14 && diffInDays < 30) return `${Math.floor(diffInDays / 7)} weeks ago`;
  return date.toLocaleDateString('en-US', { dateStyle: 'medium' });
}
