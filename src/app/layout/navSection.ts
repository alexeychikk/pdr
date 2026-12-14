import { paths } from '../paths';

export type NavSection = 'course' | 'practice' | 'rules' | 'signs' | 'exam';

function firstSegment(path: string): string {
  return `/${path.split(/[/?#]/)[1] ?? ''}`;
}

const SECTION_SCREENS: Record<NavSection, string[]> = {
  course: [paths.home(), paths.module('_'), paths.stats(), paths.achievements()],
  practice: [paths.review(), paths.trainer('_'), paths.mistakes()],
  rules: [paths.rules(), paths.glossary(), paths.bookmarks()],
  signs: [paths.signs(), paths.markings(), paths.signals()],
  exam: [paths.exam(), paths.topicTests()],
};

const SECTION_BY_SEGMENT = new Map(
  Object.entries(SECTION_SCREENS).flatMap(([section, screens]) =>
    screens.map((screen) => [firstSegment(screen), section as NavSection] as const),
  ),
);

/** The main navigation item a screen belongs to, so nested screens keep their item highlighted. */
export function navSection(pathname: string): NavSection | undefined {
  return SECTION_BY_SEGMENT.get(firstSegment(pathname));
}
