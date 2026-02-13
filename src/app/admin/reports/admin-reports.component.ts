import { AfterViewInit, ChangeDetectorRef, Component, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminApiService, AdminSensorReport, AdminUser } from '../admin-api.service';
import { forkJoin } from 'rxjs';
import { finalize } from 'rxjs/operators';

declare var Chart: any;

@Component({
  selector: 'app-admin-reports',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-reports.component.html',
  styleUrls: ['./admin-reports.component.css']
})
export class AdminReportsComponent implements AfterViewInit, OnDestroy {
  users: AdminUser[] = [];
  reports: AdminSensorReport[] = [];
  filteredReports: AdminSensorReport[] = [];
  selectedUserId = '';
  dateFrom = '';
  dateTo = '';
  loading = false;
  error = '';

  private trendChart: any = null;
  private userChart: any = null;
  private soilBandChart: any = null;

  constructor(private adminApi: AdminApiService, private cdr: ChangeDetectorRef) {}

  ngAfterViewInit(): void {
    setTimeout(() => this.loadData(), 0);
  }

  ngOnDestroy(): void {
    if (this.trendChart) this.trendChart.destroy();
    if (this.userChart) this.userChart.destroy();
    if (this.soilBandChart) this.soilBandChart.destroy();
  }

  loadData(): void {
    const token = localStorage.getItem('token');
    if (!token) {
      this.error = 'Sesion invalida.';
      return;
    }

    this.loading = true;
    this.error = '';
    forkJoin({
      users: this.adminApi.getUsers(token),
      reports: this.adminApi.getReports(token, {
        userId: this.selectedUserId || undefined,
        fromDate: this.dateFrom || undefined,
        toDate: this.dateTo || undefined,
        limit: 1000
      })
    })
      .pipe(
        finalize(() => {
          this.loading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: ({ users, reports }) => {
          this.users = users || [];
          this.reports = reports || [];
          this.filteredReports = [...this.reports];
          this.cdr.detectChanges();
          setTimeout(() => this.renderCharts(), 50);
        },
        error: (e) => {
          this.error = e?.error?.message || 'No se pudieron cargar reportes administrativos.';
          this.cdr.detectChanges();
        }
      });
  }

  private renderCharts(): void {
    this.renderTrendChart();
    this.renderUserChart();
    this.renderSoilBandChart();
  }

  private renderTrendChart(): void {
    const el = document.getElementById('adminTrendChart') as HTMLCanvasElement | null;
    if (!el) return;
    if (this.trendChart) this.trendChart.destroy();

    const source = this.filteredReports.length
      ? [...this.filteredReports]
      : [{ timestamp: new Date().toISOString(), temperatura: 0, humedad: 0 } as AdminSensorReport];

    const labels = [...source]
      .reverse()
      .map((r) => new Date(r.timestamp).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }));

    this.trendChart = new Chart(el.getContext('2d'), {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Temperatura (C)',
            data: [...source].reverse().map((r) => Number(r.temperatura) || 0),
            borderColor: '#d97706',
            backgroundColor: 'rgba(217, 119, 6, 0.12)',
            tension: 0.3
          },
          {
            label: 'Humedad suelo (%)',
            data: [...source].reverse().map((r) => Number(r.humedad) || 0),
            borderColor: '#15803d',
            backgroundColor: 'rgba(21, 128, 61, 0.12)',
            tension: 0.3
          }
        ]
      },
      options: { responsive: true, maintainAspectRatio: false }
    });
  }

  private renderUserChart(): void {
    const el = document.getElementById('adminUserChart') as HTMLCanvasElement | null;
    if (!el) return;
    if (this.userChart) this.userChart.destroy();

    const byUser = new Map<string, number>();
    this.filteredReports.forEach((r) => {
      const key = r.userId?.username || 'Sin usuario';
      byUser.set(key, (byUser.get(key) || 0) + 1);
    });
    if (!byUser.size) {
      byUser.set('Sin datos', 0);
    }

    this.userChart = new Chart(el.getContext('2d'), {
      type: 'bar',
      data: {
        labels: Array.from(byUser.keys()),
        datasets: [
          {
            label: 'Cantidad de reportes',
            data: Array.from(byUser.values()),
            backgroundColor: '#3b82f6'
          }
        ]
      },
      options: { responsive: true, maintainAspectRatio: false }
    });
  }

  private renderSoilBandChart(): void {
    const el = document.getElementById('adminSoilBandChart') as HTMLCanvasElement | null;
    if (!el) return;
    if (this.soilBandChart) this.soilBandChart.destroy();

    const dry = this.filteredReports.filter((r) => Number(r.humedad) < 50).length;
    const normal = this.filteredReports.filter((r) => Number(r.humedad) >= 50 && Number(r.humedad) <= 75).length;
    const wet = this.filteredReports.filter((r) => Number(r.humedad) > 75).length;

    this.soilBandChart = new Chart(el.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: ['Suelo seco (<50%)', 'Rango estable (50-75%)', 'Suelo humedo (>75%)'],
        datasets: [
          {
            data: [dry, normal, wet],
            backgroundColor: ['#ef4444', '#22c55e', '#3b82f6']
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom'
          }
        }
      }
    });
  }

  get totalReports(): number {
    return this.filteredReports.length;
  }

  get avgTemp(): number {
    if (!this.filteredReports.length) return 0;
    const sum = this.filteredReports.reduce((acc, r) => acc + (Number(r.temperatura) || 0), 0);
    return sum / this.filteredReports.length;
  }

  get avgHumidity(): number {
    if (!this.filteredReports.length) return 0;
    const sum = this.filteredReports.reduce((acc, r) => acc + (Number(r.humedad) || 0), 0);
    return sum / this.filteredReports.length;
  }

  get alertsCount(): number {
    return this.filteredReports.filter((r) => Number(r.humedad) < 50 || Number(r.humedad) > 85).length;
  }
}
