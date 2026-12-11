import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { UserRole } from '@blood-donor/shared';

export interface JwtUserPayload {
  sub: string;
  phone: string;
  role: UserRole;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): JwtUserPayload => {
    const request = ctx.switchToHttp().getRequest<{ user: JwtUserPayload }>();
    return request.user;
  },
);
