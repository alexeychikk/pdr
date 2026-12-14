import { parseRef, type Ref } from '../content/schema';

/** Every in-app URL is built here so links stay consistent across features. */
export const paths = {
  home: () => '/',
  module: (moduleId: string) => `/modules/${moduleId}`,
  lesson: (moduleId: string, lessonId: string) => `/modules/${moduleId}/lessons/${lessonId}`,
  moduleTest: (moduleId: string) => `/modules/${moduleId}/test`,
  rules: () => '/rules',
  section: (number: number) => `/rules/${number}`,
  rulePoint: (pointId: string) => `/rules/${pointId.split('.')[0] ?? ''}#p${pointId}`,
  glossary: () => '/glossary',
  term: (termId: string) => `/glossary#${termId}`,
  signs: () => '/signs',
  sign: (signId: string) => `/signs/${signId}`,
  markings: () => '/markings',
  marking: (markingId: string) => `/markings/${markingId}`,
  signals: () => '/signals',
  signal: (kind: 'light' | 'reg', id: string) => `/signals#${kind}-${id}`,
  search: (query?: string) => (query ? `/search?q=${encodeURIComponent(query)}` : '/search'),
  review: () => '/review',
  trainer: (trainer: string) => `/trainers/${trainer}`,
  topicTests: () => '/tests',
  exam: () => '/exam',
  examRun: () => '/exam/run',
  examResult: (attemptId: string) => `/exam/results/${attemptId}`,
  mistakes: () => '/mistakes',
  mistakesSession: (moduleId?: string) =>
    moduleId ? `/mistakes/session?module=${encodeURIComponent(moduleId)}` : '/mistakes/session',
  stats: () => '/stats',
  bookmarks: () => '/bookmarks',
  settings: () => '/settings',
  sources: () => '/sources',
} as const;

/** In-app URL of the entity a content ref points to. */
export function refHref(ref: Ref): string {
  const { kind, id } = parseRef(ref);
  switch (kind) {
    case 'p':
      return paths.rulePoint(id);
    case 'sec':
      return paths.section(Number(id));
    case 'sign':
      return paths.sign(id);
    case 'mark':
      return paths.marking(id);
    case 'term':
      return paths.term(id);
    case 'light':
    case 'reg':
      return paths.signal(kind, id);
  }
}
