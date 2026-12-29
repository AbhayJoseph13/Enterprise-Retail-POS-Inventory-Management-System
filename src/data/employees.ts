import { DEFAULT_AVATAR_SILHOUETTE, User } from '../types';

/**
 * LEDGER - Store Owner
 */
export const INITIAL_USERS: User[] = [
  {
    id: 'owner-1',
    name: 'Rajesh Sharma',
    role: 'owner',
    avatar: DEFAULT_AVATAR_SILHOUETTE,
    pin: '1234',
  },
];
