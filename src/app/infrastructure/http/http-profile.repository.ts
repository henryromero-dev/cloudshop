import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Profile } from '../../core/model/profile.model';
import { ProfileRepository } from '../../core/ports/profile.repository';
import { ApiClient } from './api-client';

@Injectable()
export class HttpProfileRepository extends ProfileRepository {
  private readonly api = inject(ApiClient);

  public get(): Observable<Profile> {
    return this.api.get<Profile>('/profile');
  }

  public save(profile: Profile): Observable<Profile> {
    return this.api.put<Profile>('/profile', profile);
  }
}
