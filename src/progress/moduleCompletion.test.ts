import { describe, expect, it } from 'vitest';
import { correctAnswersToPass, passesModuleTest } from './moduleCompletion';

describe('passesModuleTest', () => {
  it('needs 80 % after every lesson and 90 % to test out early', () => {
    expect(passesModuleTest(0.8, true)).toBe(true);
    expect(passesModuleTest(0.8, false)).toBe(false);
    expect(passesModuleTest(0.9, false)).toBe(true);
  });
});

describe('correctAnswersToPass', () => {
  it('asks for the test-out threshold while lessons are left', () => {
    expect(correctAnswersToPass(10, true)).toBe(8);
    expect(correctAnswersToPass(10, false)).toBe(9);
  });

  it('rounds up for short tests', () => {
    expect(correctAnswersToPass(9, true)).toBe(8);
    expect(correctAnswersToPass(9, false)).toBe(9);
    expect(correctAnswersToPass(15, true)).toBe(12);
  });
});
