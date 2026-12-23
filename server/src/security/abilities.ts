import { AbilityBuilder, createMongoAbility, type ForcedSubject, type MongoAbility } from '@casl/ability';

export type Action = 'manage' | 'create' | 'read' | 'update' | 'delete';
export type Subject =
  | 'ReadingItem'
  | 'ReadingNote'
  | 'StudySchedule'
  | 'StudySession'
  | 'StudyAssessment'
  | 'Workout'
  | 'FinanceTransaction'
  | 'FixedCost'
  | 'PushSubscription'
  | 'SecurityPin'
  | 'MediaProxy'
  | 'all';

export type OwnedResource = {
  user_id: string;
};

export type AppSubjects = Subject | (OwnedResource & ForcedSubject<Subject>);
export type AppAbility = MongoAbility<[Action, AppSubjects], OwnedResource>;

export function defineAbilitiesFor(user: { id: string } | null): AppAbility {
  const { can, build } = new AbilityBuilder<AppAbility>(createMongoAbility);

  if (user) {
    // Cada usuário autenticado só manipula recursos pertencentes ao próprio user_id
    can(['read', 'create', 'update', 'delete'], 'ReadingItem', { user_id: user.id });
    can(['read', 'create', 'update', 'delete'], 'ReadingNote', { user_id: user.id });
    can(['read', 'create', 'update', 'delete'], 'StudySchedule', { user_id: user.id });
    can(['read', 'create', 'update', 'delete'], 'StudySession', { user_id: user.id });
    can(['read', 'create', 'update', 'delete'], 'StudyAssessment', { user_id: user.id });
    can(['read', 'create', 'update', 'delete'], 'Workout', { user_id: user.id });
    can(['read', 'create', 'update', 'delete'], 'FinanceTransaction', { user_id: user.id });
    can(['read', 'create', 'update', 'delete'], 'FixedCost', { user_id: user.id });
    can(['create', 'delete'], 'PushSubscription', { user_id: user.id });
    can(['read', 'update'], 'SecurityPin', { user_id: user.id });
    can('read', 'MediaProxy');
  }

  return build();
}
