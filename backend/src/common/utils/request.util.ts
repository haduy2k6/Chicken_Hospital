import type { Request } from 'express';

export function bearerTokenFrom(request: Request): string | null {
  const header = request.get('Authorization');
  if (!header) return null;

  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  const token = match?.[1]?.trim();
  return token || null;
}
