import type { RouteObject } from 'react-router';
import { NotFoundPage } from '../pages/NotFoundPage';
import { PlaceholderPage } from '../pages/PlaceholderPage';
import { PageLoading, RouteErrorPage } from '../pages/RouteErrorPage';
import { AppLayout } from './layout/AppLayout';

/**
 * Route table. Patterns mirror `paths.ts`. Feature pages load lazily (one chunk per page); a lazy
 * module exports `Component` and optionally `loader`.
 */
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <AppLayout />,
    hydrateFallbackElement: <PageLoading />,
    children: [
      {
        errorElement: <RouteErrorPage />,
        children: [
          { index: true, lazy: () => import('../features/course/CourseMapPage') },
          { path: 'modules/:moduleId', lazy: () => import('../features/course/ModulePage') },
          {
            path: 'modules/:moduleId/lessons/:lessonId',
            element: <PlaceholderPage title="Урок" />,
          },
          { path: 'modules/:moduleId/test', element: <PlaceholderPage title="Тест модуля" /> },
          { path: 'rules', lazy: () => import('../features/reader/RulesIndexPage') },
          { path: 'rules/:section', lazy: () => import('../features/reader/SectionPage') },
          { path: 'glossary', lazy: () => import('../features/reader/GlossaryPage') },
          { path: 'signs', element: <PlaceholderPage title="Дорожні знаки" /> },
          { path: 'signs/:signId', element: <PlaceholderPage title="Дорожній знак" /> },
          { path: 'markings', element: <PlaceholderPage title="Дорожня розмітка" /> },
          { path: 'markings/:markingId', element: <PlaceholderPage title="Розмітка" /> },
          { path: 'signals', element: <PlaceholderPage title="Світлофор і регулювальник" /> },
          { path: 'search', lazy: () => import('../features/search/SearchPage') },
          { path: 'review', element: <PlaceholderPage title="Повторення" /> },
          { path: 'trainers/:trainer', element: <PlaceholderPage title="Тренажер" /> },
          { path: 'exam', element: <PlaceholderPage title="Іспит" /> },
          { path: 'mistakes', element: <PlaceholderPage title="Робота над помилками" /> },
          { path: 'stats', element: <PlaceholderPage title="Статистика" /> },
          { path: 'bookmarks', lazy: () => import('../features/reader/BookmarksPage') },
          { path: 'settings', lazy: () => import('../features/settings/SettingsPage') },
          { path: 'sources', lazy: () => import('../features/settings/SourcesPage') },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
];
