import { GoalBar } from "@/components/GoalBar";
import { SwarmGraph } from "@/components/SwarmGraph";
import { SidePanel } from "@/components/SidePanel";
import { RecentRuns } from "@/components/RecentRuns";
import { SwarmBackground } from "@/components/SwarmBackground";
import { IdleHero } from "@/components/IdleHero";
import { RunHud, StatusPill } from "@/components/RunStatus";

export default function Home() {
  return (
    <main className="murmur-app">
      <SwarmBackground />
      <header className="murmur-header">
        <div className="murmur-brand">
          <span className="murmur-logo">✺</span>
          <div>
            <h1>Murmur</h1>
            <p>An agent swarm that plans, delegates, validates, and synthesizes — live.</p>
          </div>
        </div>
        <div className="murmur-header-right">
          <StatusPill />
          <a className="murmur-gh" href="https://github.com/adityasinghmann/murmur" target="_blank" rel="noreferrer">
            Contributor — Aditya Singh
          </a>
        </div>
      </header>

      <GoalBar />

      <section className="murmur-stage">
        <RecentRuns />
        <div className="murmur-graph">
          <SwarmGraph />
          <IdleHero />
          <RunHud />
        </div>
        <SidePanel />
      </section>
    </main>
  );
}
