// The logo with Santa's hat while Christmas is on (the site's menu, the sign-in screens, the app's menu).
import { Logo } from "@/components/Logo";
import { useHoliday } from "@/hooks/useHoliday";

export function FestiveLogo({ className }: { className?: string }) {
  const { on } = useHoliday();
  return <Logo className={className} hat={on} />;
}
