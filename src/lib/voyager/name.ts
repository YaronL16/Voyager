/** "Yaron Lavi" -> "Yaron L." ; single-word names stay as-is; empty -> "Member". */
export function formatShortName(fullName?: string | null): string {
  const parts = (fullName ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Member";
  const first = parts[0]!;
  if (parts.length === 1) return first;
  const last = parts[parts.length - 1]!;
  return `${first} ${[...last][0]}.`;
}

/** Up to two initials for avatars. */
export function nameInitials(fullName?: string | null): string {
  const parts = (fullName ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 2);
  if (parts.length === 0) return "?";
  return parts.map((p) => [...p][0]!.toUpperCase()).join("");
}
