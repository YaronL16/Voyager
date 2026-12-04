import { cn } from "@/lib/utils";
import type { Member } from "@/lib/voyager/types";

export function MemberAvatar({
  member,
  className,
}: {
  member: Pick<Member, "avatar" | "name" | "role">;
  className?: string;
}) {
  return (
    <span
      title={member.name}
      className={cn(
        "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-secondary text-[11px] font-semibold text-secondary-foreground",
        member.role === "admin" && "border-accent/60 bg-accent/15 text-accent",
        className,
      )}
    >
      {member.avatar}
    </span>
  );
}
