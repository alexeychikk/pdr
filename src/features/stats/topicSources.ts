import { paths } from '../../app/paths';
import { course } from '../../content/load';
import type { ModuleContent } from '../../content/schema';
import { achievementContext } from './achievementContext';
import { catalogTrainerId } from '../trainers/catalogTrainers';
import type { TopicAccuracy, TopicSource } from './topics';

/** Course modules (their questions) as topics. */
export function moduleTopics(contents: Readonly<Record<string, ModuleContent>>): TopicSource[] {
  return course.modules.map((module, index) => ({
    id: module.id,
    kind: 'module',
    title: `${String(index + 1)}. ${module.title}`,
    keys: (contents[module.id]?.questions ?? []).map((question) => question.id),
  }));
}

/** Sign groups (trainer drills of their signs) as topics. */
export function signGroupTopics(): TopicSource[] {
  return achievementContext().signGroups.map((group) => ({
    id: group.id,
    kind: 'signs',
    title: group.title,
    keys: group.refs,
  }));
}

/** Where «Тренувати» leads: the module's topic test or the sign quiz of the group. */
export function topicTrainingHref(topic: Pick<TopicAccuracy, 'id' | 'kind'>): string {
  return topic.kind === 'signs'
    ? paths.trainer(catalogTrainerId('sign', 'meaning'), { group: topic.id })
    : paths.moduleTest(topic.id);
}
