import { ForbiddenException } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { frontOrigin } from '../utils/safe-redirect.util.js';

// Các endpoint dùng cookie refresh nên phải chặn CSRF ở tầng middleware:
// - Origin phải trùng tuyệt đối với origin frontend.
// - Nếu trình duyệt gửi Sec-Fetch-Site thì chỉ chấp nhận same-origin/same-site.
// So sánh chuỗi trực tiếp là đủ vì origin không phải bí mật; điều quan trọng là
// không dùng startsWith/endsWith để tránh bypass kiểu "https://front.evil.com".
export function trustedOrigin(request: Request, _response: Response, next: NextFunction): void {
  const origin = request.headers.origin;
  // Ném lỗi (thay vì next(err)) để Nest bắt qua middleware proxy và trả về đúng
  // định dạng JSON của exception filter thay vì error handler mặc định của Express.
  if (typeof origin !== 'string' || origin !== frontOrigin()) {
    throw new ForbiddenException('Origin không được phép');
  }

  // Chặn thêm request do trang khác khởi tạo (CSRF) ngay cả khi đã giả Origin.
  const site = request.headers['sec-fetch-site'];
  if (typeof site === 'string' && site !== 'same-origin' && site !== 'same-site' && site !== 'none') {
    throw new ForbiddenException('Yêu cầu cross-site không được phép');
  }

  next();
}
