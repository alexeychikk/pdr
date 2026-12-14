import { describe, expect, it } from 'vitest';
import { paths } from '../paths';
import { navSection } from './navSection';

describe('navSection', () => {
  it.each([
    [paths.home(), 'course'],
    [paths.module('basics'), 'course'],
    [paths.lesson('basics', 'basics.one'), 'course'],
    [paths.stats(), 'course'],
    [paths.achievements(), 'course'],
    [paths.review(), 'practice'],
    [paths.reviewSession(), 'practice'],
    [paths.trainer('signs', { group: '2' }), 'practice'],
    [paths.mistakes(), 'practice'],
    [paths.rules(), 'rules'],
    [paths.section(10), 'rules'],
    [paths.glossary(), 'rules'],
    [paths.bookmarks(), 'rules'],
    [paths.signs('2'), 'signs'],
    [paths.sign('2.1'), 'signs'],
    [paths.marking('1.1'), 'signs'],
    [paths.signals(), 'signs'],
    [paths.exam(), 'exam'],
    [paths.examResult('x'), 'exam'],
    [paths.topicTests(), 'exam'],
  ])('puts %s under %s', (path, section) => {
    expect(navSection(path)).toBe(section);
  });

  it('leaves screens outside the main navigation unmarked', () => {
    expect(navSection(paths.settings())).toBeUndefined();
    expect(navSection(paths.search())).toBeUndefined();
    expect(navSection('/no-such-page')).toBeUndefined();
  });
});
