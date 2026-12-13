import type { LucideIcon } from "lucide-react";
import { badgeIcon, badgePill, chip, pageSubtitle, pageTitle } from "./styles";

type Tag = { icon: LucideIcon; label: string };

export function PageHeader({
  icon: Icon,
  badge,
  title,
  subtitle,
  tags,
  align = "center",
}: {
  icon: LucideIcon;
  badge: string;
  title: string;
  subtitle?: string;
  tags?: Tag[];
  align?: "center" | "left";
}) {
  const centered = align === "center";
  return (
    <div className={`w-full max-w-4xl ${centered ? "text-center" : "text-left"} space-y-3.5`}>
      <div className={`inline-flex ${badgePill}`}>
        <Icon className={badgeIcon} />
        <span>{badge}</span>
      </div>

      <h1 className={pageTitle}>{title}</h1>
      {subtitle ? <p className={`${pageSubtitle} ${centered ? "" : "mx-0"}`}>{subtitle}</p> : null}

      {tags?.length ? (
        <div className={`flex flex-wrap gap-3 pt-2 ${centered ? "justify-center" : ""}`}>
          {tags.map(({ icon: TagIcon, label }) => (
            <span key={label} className={chip}>
              <TagIcon className="h-4 w-4 text-cyan-700" />
              {label}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
