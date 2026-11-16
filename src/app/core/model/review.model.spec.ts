import { describe, expect, it } from 'vitest';
import { REVIEW_MAX_COMMENT, REVIEW_MAX_TITLE, reviewIssues } from './review.model';

const draft = (overrides: Partial<Parameters<typeof reviewIssues>[0]> = {}) => ({ rating: 5, title: '', comment: '', ...overrides });

describe('reviewIssues', () => {
  it('has none for a rating on its own, or with a title and a comment', () => {
    expect(reviewIssues(draft())).toEqual([]);
    expect(reviewIssues(draft({ title: 'Bien', comment: 'Todo en orden' }))).toEqual([]);
  });

  it.each([0, 6, 3.5, -1, NaN])('asks for a rating between one and five stars (not %s)', (rating) => {
    expect(reviewIssues(draft({ rating }))).toEqual(['rating']);
  });

  it('counts the text without the spaces around it', () => {
    expect(reviewIssues(draft({ title: `  ${'a'.repeat(REVIEW_MAX_TITLE)}  `, comment: `${'b'.repeat(REVIEW_MAX_COMMENT)} ` }))).toEqual([]);
  });

  it('names what is too long, in the order it is filled in', () => {
    expect(reviewIssues({ rating: 0, title: 'a'.repeat(REVIEW_MAX_TITLE + 1), comment: 'b'.repeat(REVIEW_MAX_COMMENT + 1) })).toEqual(['rating', 'title', 'comment']);
  });
});
