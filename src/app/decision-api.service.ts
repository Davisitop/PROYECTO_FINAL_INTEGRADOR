import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, retry, timeout } from 'rxjs';
import { PlantProfile, SensorReadings, SystemMode } from './core/models/irrigation.models';

interface DecisionEvaluateRequest {
  mode: SystemMode;
  profile: PlantProfile | null;
  sensors: Pick<SensorReadings, 'humiditySoil' | 'isRaining' | 'isDaylight'>;
  minutesSinceLastIrrigation: number | null;
}

interface DecisionEvaluateResponse {
  shouldIrrigate: boolean;
  reason: string;
  severity: 'optimal' | 'warning' | 'critical';
  code: string;
  evaluatedAt: string;
}

@Injectable({ providedIn: 'root' })
export class DecisionApiService {
  private readonly apiUrl = 'http://localhost:3000/api/decision';
  private readonly requestTimeoutMs = 6000;

  constructor(private http: HttpClient) {}

  evaluate(payload: DecisionEvaluateRequest): Observable<DecisionEvaluateResponse> {
    return this.http.post<DecisionEvaluateResponse>(`${this.apiUrl}/evaluate`, payload).pipe(
      timeout(this.requestTimeoutMs),
      retry({ count: 1, delay: 500 })
    );
  }
}
