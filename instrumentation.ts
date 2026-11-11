export async function register() {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  ) {
    const { isServerlessRuntime } = await import("@/lib/server/storage");
    if (isServerlessRuntime()) return;

    const { startWeeklyServerSyncScheduler } = await import(
      "@/lib/server/weekly-sync"
    );
    startWeeklyServerSyncScheduler();
  }
}

