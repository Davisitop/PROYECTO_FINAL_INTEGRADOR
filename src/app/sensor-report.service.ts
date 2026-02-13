import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, timeout, retry } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class SensorReportService {
  private apiUrl = 'http://localhost:3000/api/sensorReport';
  private readonly REQUEST_TIMEOUT = 10000; // 10 segundos
  private readonly MAX_RETRIES = 3;

  constructor(private http: HttpClient) {}

  // Crear un nuevo reporte de sensores
  createReport(reportData: any): Observable<any> {
    return this.http.post(this.apiUrl, reportData).pipe(
      timeout(this.REQUEST_TIMEOUT),
      retry({ count: this.MAX_RETRIES, delay: 1000 })
    );
  }

  // Obtener reportes filtrados
  getReports(userId: string, configId?: string, dateRange?: { fromDate: Date; toDate: Date }): Observable<any> {
    let url = `${this.apiUrl}?userId=${userId}`;
    
    if (configId) {
      url += `&configId=${configId}`;
    }
    
    if (dateRange) {
      url += `&fromDate=${dateRange.fromDate.toISOString()}&toDate=${dateRange.toDate.toISOString()}`;
    }
    
    return this.http.get(url).pipe(
      timeout(this.REQUEST_TIMEOUT),
      retry({ count: this.MAX_RETRIES, delay: 1000 })
    );
  }

  // Capturar datos de sensores actuales y guardar como reporte
  captureSnapshot(userId: string, configId: string, configName: string, temperatura: number, humedad: number, notes?: string): Observable<any> {
    const reportData = {
      userId,
      configId,
      timestamp: new Date(),
      temperatura,
      humedad,
      configName,
      notes: notes || 'Captura automática cada 6 horas'
    };
    
    return this.createReport(reportData);
  }
}
