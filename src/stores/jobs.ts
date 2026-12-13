import { create } from "zustand";
import { isRunning } from "@/lib/formats";
import type { ConversionJob } from "@/types/api";

interface JobsStore {
  jobs: ConversionJob[];
  setJobs: (jobs: ConversionJob[]) => void;
  upsertJob: (job: ConversionJob) => void;
  removeJob: (id: string) => void;
}

const TERMINAL_STATES = new Set(["completed", "failed", "cancelled"]);

export const useJobs = create<JobsStore>((set) => ({
  jobs: [],
  setJobs: (jobs) => set({ jobs }),
  upsertJob: (job) =>
    set((s) => {
      const idx = s.jobs.findIndex((j) => j.id === job.id);
      if (idx === -1) return { jobs: [job, ...s.jobs] };
      const existing = s.jobs[idx]!;
      // Never let a stale HTTP 201 response overwrite a newer terminal SSE update.
      if (TERMINAL_STATES.has(existing.state) && !TERMINAL_STATES.has(job.state)) {
        return s;
      }
      const next = s.jobs.slice();
      next[idx] = job;
      return { jobs: next };
    }),
  removeJob: (id) => set((s) => ({ jobs: s.jobs.filter((j) => j.id !== id) })),
}));

export interface JobsSummary {
  active: number;
  running: number;
  queued: number;
  completed: number;
  failed: number;
  fraction: number | null;
}

export function summarizeJobs(jobs: ConversionJob[]): JobsSummary {
  let running = 0;
  let queued = 0;
  let completed = 0;
  let failed = 0;
  let progressSum = 0;
  let progressCount = 0;

  for (const job of jobs) {
    if (job.state === "converting") {
      running++;
      if (job.progress != null) {
        progressSum += job.progress;
        progressCount++;
      }
    } else if (job.state === "queued") {
      queued++;
    } else if (job.state === "completed") {
      completed++;
    } else if (job.state === "failed") {
      failed++;
    }
  }

  const active = running + queued;
  const fraction = active > 0 && progressCount > 0 ? progressSum / active : null;
  return { active, running, queued, completed, failed, fraction };
}

export function activeJobsList(jobs: ConversionJob[]): ConversionJob[] {
  return jobs.filter((j) => isRunning(j.state));
}
