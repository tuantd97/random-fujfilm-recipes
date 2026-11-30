import { Button } from "@/components/ui/button";

/** Pill-shaped radio button used by the scene and tag filters. */
export function FilterChip({
  active,
  onClick,
  size = "sm",
  disabled,
  children,
}: {
  active: boolean;
  onClick: () => void;
  size?: "sm" | "xs";
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Button
      role="radio"
      aria-checked={active}
      size={size}
      variant={active ? "default" : "outline"}
      className="rounded-full"
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}
