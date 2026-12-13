"use client";

import { useEffect, useState } from "react";
import { useSwarm, type RunStatus } from "@/lib/store";

const LABEL: Record<RunStatus, string> = {
  idle: "Ready",
  running: "Swarm active",
  done: "Complete",
  error: "Error",
};

export function StatusPill() {
  const status = useSwarm((s) => s.runStatus);
  return (
    <span className={`murmur-pill is-${status}`}>
      <i />
      {LABEL[status]}
    </span>
  );
}

function Elapsed() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const id = window.setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <span className="murmur-hud-time">
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </span>
  );
}

/** Live progress shown over the graph while a run is in flight. */
export function RunHud() {
  const status = useSwarm((s) => s.runStatus);
  const agents = useSwarm((s) => s.agents);
  if (status !== "running") return null;

  const all = Object.values(agents);
  const workers = all.filter((a) => !["planner", "validator", "synthesizer"].includes(a.agentType));
  const finished = workers.filter((a) => a.status === "done" || a.status === "failed").length;
  const synthesizing = all.some((a) => a.agentType === "synthesizer");

  // Planning is the first slice, workers the middle, synthesis the last.
  const progress = synthesizing ? 88 : workers.length ? 15 + (finished / workers.length) * 65 : 8;
  const stage = synthesizing
    ? "Merging results"
    : workers.length
      ? `${finished} of ${workers.length} agents finished`
      : "Planning";

  return (
    <div className="murmur-hud">
      <div className="murmur-hud-row">
        <span>{stage}…</span>
        <Elapsed />
      </div>
      <div className="murmur-hud-track">
        <div style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}
