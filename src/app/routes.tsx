import type { RouteObject } from 'react-router';
import { CourseMapPage } from '../pages/CourseMapPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { PlaceholderPage } from '../pages/PlaceholderPage';
import { AppLayout } from './layout/AppLayout';

/**
 * Route table. Patterns mirror `paths.ts`. Feature tickets replace a placeholder with their page,
 * preferably via `lazy: () => import('../features/<feature>/route')` to keep chunks per feature.
 */
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <CourseMapPage /> },
      { path: 'modules/:moduleId', element: <PlaceholderPage title="Модуль" /> },
      { path: 'modules/:moduleId/lessons/:lessonId', element: <PlaceholderPage title="Урок" /> },
      { path: 'modules/:moduleId/test', element: <PlaceholderPage title="Тест модуля" /> },
      { path: 'rules', element: <PlaceholderPage title="Правила дорожнього руху" /> },
      { path: 'rules/:section', element: <PlaceholderPage title="Розділ ПДР" /> },
      { path: 'glossary', element: <PlaceholderPage title="Глосарій" /> },
      { path: 'signs', element: <PlaceholderPage title="Дорожні знаки" /> },
      { path: 'signs/:signId', element: <PlaceholderPage title="Дорожній знак" /> },
      { path: 'markings', element: <PlaceholderPage title="Дорожня розмітка" /> },
      { path: 'markings/:markingId', element: <PlaceholderPage title="Розмітка" /> },
      { path: 'signals', element: <PlaceholderPage title="Світлофор і регулювальник" /> },
      { path: 'search', element: <PlaceholderPage title="Пошук" /> },
      { path: 'review', element: <PlaceholderPage title="Повторення" /> },
      { path: 'trainers/:trainer', element: <PlaceholderPage title="Тренажер" /> },
      { path: 'exam', element: <PlaceholderPage title="Іспит" /> },
      { path: 'mistakes', element: <PlaceholderPage title="Робота над помилками" /> },
      { path: 'stats', element: <PlaceholderPage title="Статистика" /> },
      { path: 'bookmarks', element: <PlaceholderPage title="Закладки" /> },
      { path: 'settings', element: <PlaceholderPage title="Налаштування" /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
