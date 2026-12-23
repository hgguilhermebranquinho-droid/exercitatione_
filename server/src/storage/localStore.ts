import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { z } from 'zod';
import type { userStateSchema } from '../security/sanitize.js';

export type UserStateData = z.infer<typeof userStateSchema>;

export interface StoredUser {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string;
  createdAt: string;
}

interface StoreFileShape {
  users: Record<string, StoredUser>; // key: lowercased email
  states: Record<string, UserStateData>; // key: userId
}

export function createEmptyUserState(displayName: string): UserStateData {
  return {
    preferences: {
      displayName,
      defaultRestSeconds: 90,
      studyReminderTime: '08:00',
    },
    readingItems: [],
    studySchedules: [],
    studySessions: [],
    studyAssessments: [],
    workouts: [],
    runningLogs: [],
    weeklyActivities: [],
    transactions: [],
    fixedCosts: [],
  };
}

export class LocalStore {
  private data: StoreFileShape = { users: {}, states: {} };
  private readonly filePath: string | null;

  constructor(filePath: string | null) {
    this.filePath = filePath;
    if (filePath && fs.existsSync(filePath)) {
      try {
        const raw = fs.readFileSync(filePath, 'utf-8');
        const parsed = JSON.parse(raw) as StoreFileShape;
        if (parsed && typeof parsed === 'object') {
          this.data = {
            users: parsed.users ?? {},
            states: parsed.states ?? {},
          };
        }
      } catch {
        this.data = { users: {}, states: {} };
      }
    }
  }

  private persist(): void {
    if (!this.filePath) return;
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf-8');
    fs.renameSync(tmp, this.filePath);
  }

  findUserByEmail(email: string): StoredUser | undefined {
    return this.data.users[email.trim().toLowerCase()];
  }

  findUserById(userId: string): StoredUser | undefined {
    return Object.values(this.data.users).find((u) => u.id === userId);
  }

  createUser(params: { email: string; displayName: string; passwordHash: string }): StoredUser {
    const normEmail = params.email.trim().toLowerCase();
    if (this.data.users[normEmail]) {
      throw new Error('USER_EXISTS');
    }
    const user: StoredUser = {
      id: randomUUID(),
      email: normEmail,
      displayName: params.displayName,
      passwordHash: params.passwordHash,
      createdAt: new Date().toISOString(),
    };
    this.data.users[normEmail] = user;
    this.data.states[user.id] = createEmptyUserState(params.displayName);
    this.persist();
    return user;
  }

  getUserState(userId: string): UserStateData {
    if (!this.data.states[userId]) {
      const user = this.findUserById(userId);
      this.data.states[userId] = createEmptyUserState(user?.displayName ?? 'Usuário');
      this.persist();
    }
    return structuredClone(this.data.states[userId]);
  }

  setUserState(userId: string, nextState: UserStateData): UserStateData {
    this.data.states[userId] = structuredClone(nextState);
    this.persist();
    return this.getUserState(userId);
  }
}
