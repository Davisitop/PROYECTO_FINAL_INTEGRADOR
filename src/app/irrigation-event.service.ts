import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, retry, timeout } from 'rxjs';
import { IrrigationEventPayload } from './core/models/irrigation.models';

export interface IrrigationEventRecord {
  _id: string;
  userId: string;
  configId?: string | null;
  type: 'irrigation' | 'mode' | 'rain' | 'decision' | 'system';
  title: string;
  detail: string;
  metadata?: Record<string, unknown>;
  timestamp: string;
}

@Injectable({ providedIn: 'root' })
export class IrrigationEventService {
  private readonly apiUrl = 'http://localhost:3000/api/irrigationEvent';
  private readonly requestTimeoutMs = 8000;

  constructor(private http: HttpClient) {}

  createEvent(payload: IrrigationEventPayload): Observable<unknown> {
    return this.http.post(this.apiUrl, payload).pipe(
      timeout(this.requestTimeoutMs),
      retry({ count: 1, delay: 500 })
    );
  }

  getEvents(params: {
    userId: string;
    configId?: string;
    fromDate?: string;
    toDate?: string;
    limit?: number;
  }): Observable<IrrigationEventRecord[]> {
    const query = new URLSearchParams();
    query.set('userId', params.userId);
    if (params.configId) query.set('configId', params.configId);
    if (params.fromDate) query.set('fromDate', params.fromDate);
    if (params.toDate) query.set('toDate', params.toDate);
    if (params.limit) query.set('limit', String(params.limit));

    return this.http.get<IrrigationEventRecord[]>(`${this.apiUrl}?${query.toString()}`).pipe(
      timeout(this.requestTimeoutMs),
      retry({ count: 1, delay: 500 })
    );
  }
}
