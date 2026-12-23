import { BookOpen, FlaskConical, House, RotateCcw, Target, Timer, UserRound, type LucideIcon } from "lucide-react";

export const NAV_ITEMS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/", label: "Home", icon: House },
  { href: "/learn/", label: "Learn", icon: BookOpen },
  { href: "/guess/", label: "Guess the Output", icon: Timer },
  { href: "/quiz/", label: "Quiz", icon: Target },
  { href: "/review/", label: "Review", icon: RotateCcw },
  { href: "/playground/", label: "Playground", icon: FlaskConical },
  { href: "/profile/", label: "Profile", icon: UserRound },
];
