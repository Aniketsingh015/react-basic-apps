# Video Platform - Backend

Minimal TypeScript/Express scaffold for the video platform project.

Next steps:
- Add auth and RBAC
- Add database models + migrations
- Implement upload endpoints and processing worker
 - Worker: `scripts/worker.ts` scans for uploaded videos and processes them with FFmpeg. Configure `WORKER_TOKEN` and `WORKER_API_URL` in env to allow worker to post progress updates.
 - Worker: `scripts/worker.ts` scans for uploaded videos and processes them with FFmpeg. It now extracts a thumbnail and runs a simple brightness-based sensitivity heuristic (mock). Configure `WORKER_TOKEN` and `WORKER_API_URL` in env to allow worker to post progress updates.
