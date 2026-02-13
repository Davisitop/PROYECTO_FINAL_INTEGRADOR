import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, retry, timeout } from 'rxjs';
import { PlantProfile } from './core/models/irrigation.models';

@Injectable({ providedIn: 'root' })
export class PlantConfigApiService {
  private readonly apiUrl = 'http://localhost:3000/api/plantConfig';
  private readonly requestTimeoutMs = 10000;

  constructor(private http: HttpClient) {}

  getByUser(userId: string): Observable<PlantProfile[]> {
    return this.http.get<PlantProfile[]>(`${this.apiUrl}?userId=${userId}`).pipe(
      timeout(this.requestTimeoutMs),
      retry({ count: 2, delay: 800 })
    );
  }

  create(payload: Partial<PlantProfile>): Observable<PlantProfile> {
    return this.http.post<PlantProfile>(this.apiUrl, payload).pipe(
      timeout(this.requestTimeoutMs),
      retry({ count: 2, delay: 800 })
    );
  }

  update(configId: string, payload: Partial<PlantProfile>): Observable<PlantProfile> {
    return this.http.put<PlantProfile>(`${this.apiUrl}/${configId}`, payload).pipe(
      timeout(this.requestTimeoutMs),
      retry({ count: 2, delay: 800 })
    );
  }

  delete(configId: string): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(`${this.apiUrl}/${configId}`).pipe(
      timeout(this.requestTimeoutMs),
      retry({ count: 2, delay: 800 })
    );
  }
}
