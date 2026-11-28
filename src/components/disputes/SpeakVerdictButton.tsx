"use client";

import { Pause, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { speakVerdictAction } from "@/app/(app)/disputes/actions";
import { useWorkspace } from "@/components/shell/WorkspaceProvider";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/States";

/** Reads the verdict summary aloud (ElevenLabs). Audio is generated once, then replayed. */
export function SpeakVerdictButton({ disputeId }: { disputeId: string }) {
  const { dataSource } = useWorkspace();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "playing">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => audioRef.current?.pause(), []);

  if (dataSource !== "supabase") return null;

  async function toggle() {
    setError(null);
    if (state === "playing") {
      audioRef.current?.pause();
      return setState("idle");
    }
    if (!audioRef.current) {
      setState("loading");
      const r = await speakVerdictAction(disputeId).catch(() => ({ ok: false as const, error: "The server could not be reached." }));
      if (!r.ok) {
        setState("idle");
        return setError(r.error);
      }
      audioRef.current = new Audio(r.audio);
      audioRef.current.onended = () => setState("idle");
    }
    try {
      await audioRef.current.play();
      setState("playing");
    } catch {
      setState("idle");
      setError("Your browser blocked audio playback.");
    }
  }

  return (
    <span className="flex flex-col items-end">
      <Button variant="ghost" size="sm" onClick={toggle} disabled={state === "loading"} title="Read the verdict aloud (ElevenLabs)">
        {state === "loading" ? <Spinner /> : state === "playing" ? <Pause /> : <Volume2 />}
        {state === "playing" ? "Pause" : "Listen"}
      </Button>
      {error && <span className="mt-1 max-w-[200px] text-right text-[11px] text-danger">{error}</span>}
    </span>
  );
}
