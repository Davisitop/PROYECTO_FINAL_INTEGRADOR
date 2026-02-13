import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { retry, timeout } from 'rxjs/operators';

export interface AdminUser {
  _id: string;
  username: string;
  email: string;
  role: 'user' | 'admin';
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminSummary {
  totals: {
    users: number;
    reports: number;
    events: number;
  };
  latestReports: Array<{ timestamp: string; configName: string; temperatura: number; humedad: number; userId: string }>;
  latestEvents: Array<{ timestamp: string; type: string; title: string; detail: string }>;
}

export interface AdminSensorReport {
  _id: string;
  userId: {
    _id: string;
    username: string;
    email: string;
    role: 'user' | 'admin';
  };
  configName: string;
  temperatura: number;
  humedad: number;
  notes?: string;
  timestamp: string;
}

@Injectable({ providedIn: 'root' })
export class AdminApiService {
  private readonly apiUrl = 'http://localhost:3000/api/admin';
  private readonly requestTimeoutMs = 12000;

  constructor(private http: HttpClient) {}

  getUsers(token: string): Observable<AdminUser[]> {
    return this.http.get<AdminUser[]>(`${this.apiUrl}/users`, { headers: this.buildHeaders(token) }).pipe(
      timeout(this.requestTimeoutMs),
      retry({ count: 1, delay: 500 })
    );
  }

  updateUser(userId: string, payload: Partial<Pick<AdminUser, 'username' | 'email' | 'role'>>, token: string): Observable<AdminUser> {
    return this.http.put<AdminUser>(`${this.apiUrl}/users/${userId}`, payload, { headers: this.buildHeaders(token) }).pipe(
      timeout(this.requestTimeoutMs),
      retry({ count: 1, delay: 500 })
    );
  }

  deleteUser(userId: string, token: string): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(`${this.apiUrl}/users/${userId}`, {
      headers: this.buildHeaders(token)
    }).pipe(
      timeout(this.requestTimeoutMs),
      retry({ count: 1, delay: 500 })
    );
  }

  getSummary(token: string): Observable<AdminSummary> {
    return this.http.get<AdminSummary>(`${this.apiUrl}/reports/summary`, { headers: this.buildHeaders(token) }).pipe(
      timeout(this.requestTimeoutMs),
      retry({ count: 1, delay: 500 })
    );
  }

  getReports(token: string, params: { userId?: string; fromDate?: string; toDate?: string; limit?: number }): Observable<AdminSensorReport[]> {
    const query = new URLSearchParams();
    if (params.userId) query.set('userId', params.userId);
    if (params.fromDate) query.set('fromDate', params.fromDate);
    if (params.toDate) query.set('toDate', params.toDate);
    if (params.limit) query.set('limit', String(params.limit));
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return this.http.get<AdminSensorReport[]>(`${this.apiUrl}/reports${suffix}`, { headers: this.buildHeaders(token) }).pipe(
      timeout(this.requestTimeoutMs),
      retry({ count: 1, delay: 500 })
    );
  }

  private buildHeaders(token: string): HttpHeaders {
    return new HttpHeaders({
      Authorization: `Bearer ${token}`
    });
  }
}
