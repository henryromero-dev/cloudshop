import { HttpErrorResponse } from '@angular/common/http';
import { Observable, OperatorFunction, catchError, map, of, throwError } from 'rxjs';

export interface ApiProblem {
  statusCode: number;
  code?: string;
  message?: string | string[];
}

export const isHttpError = (error: unknown, status: number): error is HttpErrorResponse =>
  error instanceof HttpErrorResponse && error.status === status;

export const problemOf = (error: HttpErrorResponse): ApiProblem | null =>
  typeof error.error === 'object' && error.error !== null ? (error.error as ApiProblem) : null;

/**
 * Turns a 404 into `null`, so "not found" is a value instead of an error for detail lookups.
 */
export function nullIfNotFound<T>(): OperatorFunction<T, T | null> {
  return (source: Observable<T>) =>
    source.pipe(
      map((value): T | null => value),
      catchError((error: unknown) => (isHttpError(error, 404) ? of(null) : throwError(() => error))),
    );
}
