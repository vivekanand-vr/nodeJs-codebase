import type { Metadata } from "next";
import { Playground } from "@/components/playground/Playground";

export const metadata: Metadata = {
  title: "Playground",
  description: "A free JavaScript, TypeScript, Node.js and web page editor. Files stay in this browser; share by link.",
};

export default function PlaygroundPage() {
  return (
    <div className="flex flex-1 flex-col gap-4">
      <h1 className="text-3xl font-bold tracking-tight">Playground</h1>
      <Playground />
    </div>
  );
}
