import { describe, expect, it } from 'vitest';
import { buildQuota, MAX_CASES_PER_PATIENT } from './case-quota.util.js';

const cases = (count: number) =>
  Array.from({ length: count }, (_, i) => ({ id: `case-${i}`, createdAt: new Date(`2026-01-${i + 1}`) }));

describe('buildQuota', () => {
  it('cho phép gửi đến 3 ca', () => {
    const quota = buildQuota(cases(3));

    expect(quota).toEqual({ used: 3, max: MAX_CASES_PER_PATIENT, remaining: 1, blocked: false });
  });

  it('chặn gửi mới khi đã có 4 ca mà không tự xóa ca cũ', () => {
    const existing = cases(4);
    const quota = buildQuota(existing);

    expect(quota).toEqual({ used: 4, max: MAX_CASES_PER_PATIENT, remaining: 0, blocked: true });
    expect(existing).toHaveLength(4);
  });
});
