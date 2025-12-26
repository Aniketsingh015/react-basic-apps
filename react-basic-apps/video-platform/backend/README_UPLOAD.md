Upload & Streaming

- POST /api/videos/ (multipart/form-data) file: (video) -> requires auth (editor/admin)
- GET /api/videos?status=processed -> list videos within user's organization
- GET /api/videos/:id -> metadata
- GET /api/videos/:id/stream -> streaming with Range support

Uploads are stored in `uploads/` using a local adapter. Replace the adapter with S3 by implementing an S3 storage adapter in `src/utils/storage.ts`.
