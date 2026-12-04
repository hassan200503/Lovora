"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { INVITE_CREATED_EVENT } from "@/components/invite-partner";

/**
 * The new account's checklist. The invite step starts unchecked and is ticked
 * by the INVITE_CREATED_EVENT the invite component dispatches once a usable
 * link exists — creating a link is the action, sharing it is the follow-up.
 */
export function WelcomeChecklist({ helloDone, questionDone }: { helloDone: boolean; questionDone: boolean }) {
  const [invited, setInvited] = useState(false);
  useEffect(() => {
    const markInvited = () => setInvited(true);
    window.addEventListener(INVITE_CREATED_EVENT, markInvited);
    return () => window.removeEventListener(INVITE_CREATED_EVENT, markInvited);
  }, []);

  const steps = [
    { key: "invite", label: "Send your partner their invite", href: null as string | null, done: invited },
    { key: "hello", label: "Say the first hello in chat", href: "/together/chat", done: helloDone },
    { key: "question", label: "Answer today's question", href: "/together", done: questionDone },
  ];

  return (
    <ul className="mt-3 space-y-2.5">
      {steps.map((s) => (
        <li key={s.key} className="flex items-center gap-3 text-sm">
          <span aria-hidden className={s.done ? "text-[#9ad5a2]" : "text-white/35"}>
            {s.done ? "✓" : "○"}
          </span>
          {s.href && !s.done ? (
            <Link href={s.href} className="text-white/85 underline-offset-4 hover:underline">
              {s.label}
            </Link>
          ) : (
            <span className={s.done ? "text-white/45 line-through" : "text-white/85"}>{s.label}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
