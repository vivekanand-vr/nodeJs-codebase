import {
  Award, BookOpen, Brain, CalendarCheck, CircleCheck, Dumbbell, Flame, FlaskConical, FlaskRound, Gem, Goal,
  GraduationCap, Heart, Landmark, ListOrdered, Medal, Moon, Puzzle, Repeat, Rocket, Skull, Snowflake, Sparkles,
  Star, Sun, Target, Timer, Trophy, WandSparkles, Wrench, Zap, type LucideIcon, type LucideProps,
} from "lucide-react"; // prettier-ignore
import type { IconName } from "@/lib/icons";

const ICONS: Record<IconName, LucideIcon> = {
  Rocket, FlaskConical, FlaskRound, GraduationCap, BookOpen, Landmark, Star, Puzzle, CircleCheck, Target,
  Dumbbell, Wrench, Brain, Sparkles, WandSparkles, Zap, Snowflake, Trophy, Repeat, Skull, Sun, CalendarCheck,
  Flame, Gem, Goal, Moon, Award, Medal, Timer, Heart, ListOrdered,
}; // prettier-ignore

/** A lucide icon picked by name (for badges and modes, whose data stores the name). Decorative by default. */
export function Icon({ name, ...props }: { name: IconName } & LucideProps) {
  const Component = ICONS[name];
  return <Component aria-hidden="true" {...props} />;
}
