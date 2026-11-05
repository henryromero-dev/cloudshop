import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from './api-base-url';

export type QueryParams = Record<string, string | number | boolean | null | undefined>;

export interface RequestOptions {
  params?: QueryParams;
  context?: HttpContext;
}

/**
 * Thin wrapper over HttpClient: prefixes the API base url and drops empty query params
 * (null, undefined and empty strings are never sent).
 */
@Injectable({ providedIn: 'root' })
export class ApiClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  public get<T>(path: string, options: RequestOptions = {}): Observable<T> {
    return this.http.get<T>(this.url(path), this.toHttpOptions(options));
  }

  /** Downloads a binary response (e.g. a PDF). */
  public getBlob(path: string, options: RequestOptions = {}): Observable<Blob> {
    return this.http.get(this.url(path), { ...this.toHttpOptions(options), responseType: 'blob' });
  }

  public post<T>(path: string, body?: unknown, options: RequestOptions = {}): Observable<T> {
    return this.http.post<T>(this.url(path), body ?? {}, this.toHttpOptions(options));
  }

  public put<T>(path: string, body: unknown, options: RequestOptions = {}): Observable<T> {
    return this.http.put<T>(this.url(path), body, this.toHttpOptions(options));
  }

  public delete(path: string, options: RequestOptions = {}): Observable<void> {
    return this.http.delete<void>(this.url(path), this.toHttpOptions(options));
  }

  private url(path: string): string {
    return `${this.baseUrl}${path}`;
  }

  private toHttpOptions(options: RequestOptions): { params: HttpParams; context?: HttpContext } {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(options.params ?? {})) {
      if (value !== null && value !== undefined && value !== '') {
        params = params.set(key, String(value));
      }
    }
    return { params, context: options.context };
  }
}
