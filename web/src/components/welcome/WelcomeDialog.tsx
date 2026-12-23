"use client";
/** Shown once per browser, on the first visit: the features, the author, and how progress is saved. */
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, Briefcase, Download, Dumbbell, FlaskConical, HardDrive, Play, Rocket, Star, Target, Timer,
  TriangleAlert, Trophy, Upload, UserRound, type LucideIcon,
} from "lucide-react"; // prettier-ignore
import { useHydrated } from "@/lib/editor/use-hydrated";
import { KEYS, safeSetItem } from "@/lib/progress/storage";
import { site } from "@/lib/site";

const TITLES = ["Welcome! Here's what's inside", "Hi, I'm Vivekanand", "One last thing: your save file"];

const FEATURES: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Play, title: "138 lessons", text: "JavaScript, TypeScript, Node.js and frontend, with code you can run" },
  { icon: Timer, title: "Guess the Output", text: "Outsmart the engine, against the clock if you dare" },
  { icon: Dumbbell, title: "Challenges", text: "Write real code, get tested, defeat the bosses" },
  { icon: Target, title: "Quizzes", text: "Find the gaps, then review what you missed" },
  { icon: FlaskConical, title: "Playground", text: "Break things safely and share them by link" },
  { icon: Trophy, title: "XP, streaks, badges", text: "Because tests are nicer when they give you points" },
];

const SAVING: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: HardDrive, title: "Saved as you go", text: "XP, streaks, lessons and your code stay in this browser. No account, no server, no tracking." },
  { icon: TriangleAlert, title: "This browser only", text: "Clearing site data wipes your progress, and other browsers and devices start from zero." },
  { icon: Download, title: "Export a backup", text: "Your profile page downloads everything as one file. Do it now and then; future you says thanks." },
  { icon: Upload, title: "Import it anywhere", text: "New laptop? Import the file on its profile page and carry on where you left off." },
]; // prettier-ignore

const ring = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text";
const pill = `inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm transition hover:border-accent ${ring}`;

const seen = () => {
  try {
    return localStorage.getItem(KEYS.welcome) !== null;
  } catch {
    return true; // no storage: it would come back on every page
  }
};

export function WelcomeDialog() {
  const hydrated = useHydrated();
  return hydrated ? <Welcome /> : null;
}

function Welcome() {
  const [open, setOpen] = useState(() => !seen());
  const [slide, setSlide] = useState(0);
  const [moved, setMoved] = useState(false); // the first view appears at once, later slides fade in
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const last = slide === TITLES.length - 1;

  useEffect(() => {
    if (open && !dialog.current!.open) dialog.current!.showModal();
  }, [open]);
  // tell screen readers about the new slide, and start it at the top
  useEffect(() => {
    if (open) heading.current?.focus();
  }, [open, slide]);

  if (!open) return null;

  const go = (to: number) => {
    setMoved(true);
    setSlide(to);
  };
  const finish = () => {
    safeSetItem(KEYS.welcome, "1");
    dialog.current?.close();
    setOpen(false);
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby="welcome-title"
      // it closes from the last slide only
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        if (last) finish();
      }}
      onCancel={(e) => {
        e.preventDefault();
        if (last) finish();
      }}
      className="celebration m-auto w-[min(94vw,36rem)] rounded-2xl border border-accent bg-surface p-0 text-text shadow-glow"
    >
      <div className="flex max-h-[min(44rem,calc(100dvh-2rem))] flex-col">
        <div
          key={slide}
          role="group"
          aria-labelledby="welcome-title"
          tabIndex={0} // scrollable by keyboard on small screens
          className={`${moved ? "toast-in" : ""} outline-none flex flex-col gap-5 overflow-y-auto px-6 pt-7 pb-5 sm:px-8`}
        >
          <p className="font-mono text-xs tracking-[0.2em] text-accent-text uppercase">
            {site.name} · {slide + 1} of {TITLES.length}
          </p>
          <h2 id="welcome-title" ref={heading} tabIndex={-1} className="text-2xl font-bold tracking-tight outline-none">
            <span className="highlight">{TITLES[slide]}</span>
          </h2>
          {slide === 0 && <Features />}
          {slide === 1 && <About />}
          {slide === 2 && <Saving />}
        </div>

        <div className="flex items-center gap-2 border-t border-border px-4 py-4 sm:gap-3 sm:px-8">
          <span aria-hidden="true" className="flex gap-1.5">
            {TITLES.map((t, i) => (
              <span
                key={t}
                className={`h-2 rounded-full transition-all ${i === slide ? "w-6 bg-accent" : "w-2 bg-border"}`}
              />
            ))}
          </span>
          {slide > 0 && (
            <button type="button" onClick={() => go(slide - 1)} className={`${pill} ml-auto`}>
              <ArrowLeft aria-hidden="true" className="size-4" /> Back
            </button>
          )}
          <button
            type="button"
            onClick={() => (last ? finish() : go(slide + 1))}
            className={`inline-flex items-center gap-2 rounded-lg bg-accent px-4 whitespace-nowrap sm:px-5 py-2 font-semibold text-accent-contrast hover:brightness-105 ${ring} ${slide ? "" : "ml-auto"}`}
          >
            {last ? "Start learning" : "Next"}
            {last ? (
              <Rocket aria-hidden="true" className="size-4" />
            ) : (
              <ArrowRight aria-hidden="true" className="size-4" />
            )}
          </button>
        </div>
      </div>
    </dialog>
  );
}

function Cards({ items }: { items: typeof FEATURES }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {items.map(({ icon: CardIcon, title, text }) => (
        <li key={title} className="flex gap-3 rounded-xl border border-border p-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-contrast">
            <CardIcon aria-hidden="true" className="size-5" />
          </span>
          <span className="flex flex-col">
            <span className="text-sm font-semibold">{title}</span>
            <span className="text-xs leading-5 text-muted">{text}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Features() {
  return (
    <>
      <p className="text-muted">Less reading about code, more poking at it. All free, all in your browser.</p>
      <Cards items={FEATURES} />
    </>
  );
}

function Saving() {
  return (
    <>
      <p className="text-muted">Your progress lives in this browser, like a game save without the cloud.</p>
      <Cards items={SAVING} />
    </>
  );
}

function About() {
  return (
    <>
      <p className="leading-7 text-muted">
        I&apos;m <strong className="text-text">{site.author.name}</strong>, a full stack engineer from India. I enjoy
        building scalable, reliable web apps from the database up to the UI, mostly with Next.js, React, Node.js and
        Spring Boot.
      </p>
      <p className="leading-7 text-muted">
        {site.name} began as my own JavaScript notes. Then the notes learned to run code, hand out badges and ask tricky
        questions, so now they&apos;re yours too.
      </p>
      <div className="flex flex-wrap gap-2">
        <a href={site.author.portfolio} target="_blank" rel="noopener" className={pill}>
          <UserRound aria-hidden="true" className="size-4" /> Portfolio
        </a>
        <a href={site.author.linkedin} target="_blank" rel="noopener" className={pill}>
          <Briefcase aria-hidden="true" className="size-4" /> LinkedIn
        </a>
      </div>
      <div className="flex flex-col items-start gap-3 rounded-xl border border-accent bg-accent/10 p-4">
        <p className="text-sm leading-6">
          If this helps you, a star helps others find it. It takes one click and resolves immediately, no{" "}
          <code className="font-mono">await</code> needed.
        </p>
        <a
          href={site.repo}
          target="_blank"
          rel="noopener"
          className={`inline-flex items-center gap-2 rounded-lg border border-accent bg-surface px-4 py-2 text-sm font-semibold transition hover:shadow-glow ${ring}`}
        >
          <Star aria-hidden="true" className="size-4 fill-current text-accent-text" /> Give it a star on GitHub
        </a>
      </div>
    </>
  );
}
