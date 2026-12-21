import type { Metadata } from "next";
import { ProfileView } from "@/components/progress/ProfileView";
import { getCourse } from "@/lib/content/course";

export const metadata: Metadata = {
  title: "Profile",
  description: "Your level, streak, activity, badges and settings — stored only in this browser.",
};

export default function ProfilePage() {
  return <ProfileView totalLessons={getCourse().totals.lessons} />;
}
