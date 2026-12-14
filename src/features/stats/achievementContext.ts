import { course, signs } from '../../content/load';
import type { AchievementContext } from './achievements';

let cached: AchievementContext | undefined;

/** Course modules and sign groups the achievements are measured against. */
export function achievementContext(): AchievementContext {
  cached ??= {
    moduleIds: course.modules.map((module) => module.id),
    signGroups: signs.groups.map((group) => ({
      id: String(group.id),
      title: group.title,
      refs: signs.signs.filter((sign) => sign.group === group.id).map((sign) => `sign:${sign.id}`),
    })),
  };
  return cached;
}
