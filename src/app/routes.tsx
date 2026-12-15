import type { RouteObject } from 'react-router';
import { NotFoundPage } from '../pages/NotFoundPage';
import { PageLoading, RouteErrorPage } from '../pages/RouteErrorPage';
import { AppLayout, type RouteHandle } from './layout/AppLayout';

const focusHandle: RouteHandle = { focus: true };

/**
 * Route table. Patterns mirror `paths.ts`. Feature pages load lazily (one chunk per page); a lazy
 * module exports `Component` and optionally `loader`. The home page loads its loader and page
 * separately, so a first launch redirects to the welcome screen without the course map chunk.
 * React Router marks loaded lazy properties on the route objects, so every router gets its own.
 */
export function createRoutes(): RouteObject[] {
  return [
    {
      path: '/',
      element: <AppLayout />,
      hydrateFallbackElement: <PageLoading />,
      children: [
        {
          errorElement: <RouteErrorPage />,
          children: [
            {
              index: true,
              lazy: {
                loader: async () =>
                  (await import('../features/onboarding/onboarding')).welcomeRedirect,
                Component: async () => (await import('../features/course/CourseMapPage')).Component,
              },
            },
            {
              path: 'welcome',
              handle: focusHandle,
              lazy: () => import('../features/onboarding/WelcomePage'),
            },
            { path: 'modules/:moduleId', lazy: () => import('../features/course/ModulePage') },
            {
              path: 'modules/:moduleId/lessons/:lessonId',
              handle: focusHandle,
              lazy: () => import('../features/lessons/LessonPage'),
            },
            {
              path: 'modules/:moduleId/test',
              handle: focusHandle,
              lazy: () => import('../features/lessons/ModuleTestPage'),
            },
            { path: 'tests', lazy: () => import('../features/lessons/TopicTestsPage') },
            { path: 'rules', lazy: () => import('../features/reader/RulesIndexPage') },
            { path: 'rules/:section', lazy: () => import('../features/reader/SectionPage') },
            { path: 'glossary', lazy: () => import('../features/reader/GlossaryPage') },
            { path: 'signs', lazy: () => import('../features/trainers/SignsPage') },
            { path: 'signs/:signId', lazy: () => import('../features/trainers/SignPage') },
            { path: 'markings', lazy: () => import('../features/trainers/MarkingsPage') },
            { path: 'markings/:markingId', lazy: () => import('../features/trainers/MarkingPage') },
            { path: 'signals', lazy: () => import('../features/trainers/SignalsPage') },
            { path: 'search', lazy: () => import('../features/search/SearchPage') },
            { path: 'review', lazy: () => import('../features/review/PracticePage') },
            {
              path: 'review/session',
              handle: { newTabLinks: true } satisfies RouteHandle,
              lazy: () => import('../features/review/ReviewSessionPage'),
            },
            { path: 'trainers/:trainer', lazy: () => import('../features/trainers/TrainerPage') },
            { path: 'exam', lazy: () => import('../features/exam/ExamIntroPage') },
            {
              path: 'exam/run',
              handle: focusHandle,
              lazy: () => import('../features/exam/ExamRunPage'),
            },
            {
              path: 'exam/results/:attemptId',
              lazy: () => import('../features/exam/ExamResultPage'),
            },
            { path: 'mistakes', lazy: () => import('../features/mistakes/MistakesPage') },
            {
              path: 'mistakes/session',
              handle: focusHandle,
              lazy: () => import('../features/mistakes/MistakesSessionPage'),
            },
            { path: 'stats', lazy: () => import('../features/stats/StatsPage') },
            { path: 'achievements', lazy: () => import('../features/stats/AchievementsPage') },
            { path: 'bookmarks', lazy: () => import('../features/reader/BookmarksPage') },
            { path: 'settings', lazy: () => import('../features/settings/SettingsPage') },
            { path: 'sources', lazy: () => import('../features/settings/SourcesPage') },
            { path: '*', element: <NotFoundPage /> },
          ],
        },
      ],
    },
  ];
}
