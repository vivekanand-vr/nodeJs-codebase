import type { Metadata } from "next";
import { GuessLobby } from "@/components/guess/GuessLobby";

export const metadata: Metadata = {
  title: "Guess the Output",
  description: "Timed JavaScript output puzzles: coercion, hoisting, closures, this, the event loop and more.",
};

export default function GuessPage() {
  return <GuessLobby />;
}
