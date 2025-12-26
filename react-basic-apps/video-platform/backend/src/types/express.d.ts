import 'express';

declare global {
  namespace Express {
    interface Request {
      user?: { id: string; org: string; role: string };
    }
  }
}
