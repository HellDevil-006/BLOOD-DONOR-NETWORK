import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '@blood-donor/shared';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
