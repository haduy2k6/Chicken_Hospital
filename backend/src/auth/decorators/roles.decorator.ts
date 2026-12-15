import { SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { UserRole } from '../../entities/user-role.enum.js';

export const Roles = Reflector.createDecorator<UserRole[]>();

export const IS_PUBLIC_KEY = 'auth:public';
export const AUTHENTICATED_ONLY_KEY = 'auth:authenticated-only';

/** Bỏ qua AccessGuard/RolesGuard cho endpoint công khai (health, danh sách bác sĩ...). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/** Chỉ cần đăng nhập, không ràng buộc vai trò cụ thể. */
export const Authenticated = () => SetMetadata(AUTHENTICATED_ONLY_KEY, true);
