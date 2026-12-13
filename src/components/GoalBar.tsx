"use client";

import { useState } from "react";
import { useSwarm } from "@/lib/store";
import { useRunSwarm } from "@/lib/useRunSwarm";

const EXAMPLES = [
  { icon: "🚀", text: "Create a go-to-market strategy for an AI code-review startup" },
  { icon: "🎮", text: "Design a scalable architecture for a real-time multiplayer game" },
  { icon: "📈", text: "Write an investor-ready brief on the agentic AI market in 2026" },
  { icon: "💰", text: "Plan and spec a personal finance app with AI insights" },
];

export function GoalBar() {
  const [goal, setGoal] = useState("");
  const run = useRunSwarm();
  const runStatus = useSwarm((s) => s.runStatus);
  const busy = runStatus === "running";

  const submit = (g: string) => {
    const v = g.trim();
    if (v.length < 4 || busy) return;
    setGoal(v);
    run(v);
  };

  return (
    <div className="murmur-goalbar">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(goal);
        }}
        className="murmur-goalform"
      >
        <span className="murmur-spark" aria-hidden="true">✦</span>
        <input
          aria-label="Goal for the swarm"
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          placeholder="Give the swarm a complex goal…"
          className="murmur-input"
          disabled={busy}
        />
        <button type="submit" className="murmur-run" disabled={busy || goal.trim().length < 4}>
          {busy && <span className="murmur-spinner" aria-hidden="true" />}
          {busy ? "Swarming…" : "Deploy swarm →"}
        </button>
      </form>
      <div className="murmur-examples">
        {EXAMPLES.map((ex) => (
          <button key={ex.text} className="murmur-chip" onClick={() => submit(ex.text)} disabled={busy}>
            <span aria-hidden="true">{ex.icon}</span> {ex.text}
          </button>
        ))}
      </div>
    </div>
  );
}
