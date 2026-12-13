"use client";

import { useSwarm } from "@/lib/store";
import { AGENT_META, type AgentType } from "@/lib/swarm/types";

const ORBIT: AgentType[] = ["researcher", "analyst", "writer", "coder", "validator"];

const STEPS = [
  { title: "Plan", text: "Splits your goal into tasks" },
  { title: "Swarm", text: "Agents work in parallel" },
  { title: "Review", text: "Weak drafts get sent back" },
  { title: "Merge", text: "One finished answer" },
];

/** Fills the empty graph before the first run. */
export function IdleHero() {
  const empty = useSwarm((s) => s.order.length === 0);
  if (!empty) return null;

  return (
    <div className="murmur-hero">
      <div className="murmur-orbit" aria-hidden="true">
        <div className="murmur-ring r1" />
        <div className="murmur-ring r2" />
        <div className="murmur-core">✺</div>
        <div className="murmur-satellites">
          {ORBIT.map((type, i) => (
            <div
              key={type}
              className="murmur-satellite"
              style={{ "--angle": `${(360 / ORBIT.length) * i}deg`, "--agent": AGENT_META[type].color } as React.CSSProperties}
            >
              <span>{AGENT_META[type].emoji}</span>
            </div>
          ))}
        </div>
      </div>

      <h2>
        One goal. <em>A whole swarm.</em>
      </h2>
      <p>Type a goal above, or pick an example, and watch AI agents team up on it live.</p>

      <ol className="murmur-steps">
        {STEPS.map((step, i) => (
          <li key={step.title} style={{ animationDelay: `${0.15 + i * 0.12}s` }}>
            <span className="murmur-step-num">{i + 1}</span>
            <strong>{step.title}</strong>
            <small>{step.text}</small>
          </li>
        ))}
      </ol>
    </div>
  );
}
