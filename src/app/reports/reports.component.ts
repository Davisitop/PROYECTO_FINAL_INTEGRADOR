import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClientModule } from '@angular/common/http';
import { SensorReportService } from '../sensor-report.service';
import { AuthService } from '../auth/auth.service';
import { Subject } from 'rxjs';
import { takeUntil, delay, finalize } from 'rxjs/operators';

declare var Chart: any;

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule, FormsModule, HttpClientModule],
  templateUrl: './reports.component.html',
  styleUrls: ['./reports.component.css']
})
export class ReportsComponent implements OnInit, OnDestroy {
  reports: any[] = [];
  filteredReports: any[] = [];
  selectedConfig: any;
  selectedConfigId: string = '';
  dateFrom: string = '';
  dateTo: string = '';
  isLoading: boolean = false;
  errorMessage: string = '';
  private destroy$ = new Subject<void>();
  private filterChart: any = null;

  constructor(
    private sensorReportService: SensorReportService,
    private authService: AuthService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    this.loadReports(true);

    this.authService.user$
      .pipe(
        delay(500),
        takeUntil(this.destroy$)
      )
      .subscribe((user) => {
        if (user) {
          console.log('Usuario autenticado, recargando reportes...');
          this.loadReports(true);
        } else {
          console.log('Usuario desautenticado');
          this.reports = [];
          this.filteredReports = [];
          this.errorMessage = '';
          this.cdr.markForCheck();
        }
      });
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private formatLocalDate(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  private normalizeId(value: any): string {
    if (!value) return '';
    if (typeof value === 'string') return value;
    if (typeof value === 'object' && value._id) return String(value._id);
    return String(value);
  }

  loadReports(forceRefresh: boolean = false) {
    if (!forceRefresh && this.reports.length > 0) {
      this.applyFilters();
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';
    this.cdr.markForCheck();

    const userStr = localStorage.getItem('user');
    if (!userStr) {
      this.errorMessage = 'Usuario no autenticado. Inicia sesion primero.';
      this.isLoading = false;
      this.cdr.markForCheck();
      return;
    }

    try {
      const user = JSON.parse(userStr);
      const userId = user.id || user._id;

      if (!userId) {
        this.errorMessage = 'ID de usuario invalido. Cierra sesion e ingresa nuevamente.';
        this.isLoading = false;
        this.cdr.markForCheck();
        return;
      }

      this.sensorReportService.getReports(userId)
        .pipe(
          delay(300),
          takeUntil(this.destroy$),
          finalize(() => {
            this.isLoading = false;
            this.cdr.markForCheck();
          })
        )
        .subscribe({
          next: (data: any) => {
            this.reports = data || [];
            this.applyFilters();
            this.errorMessage = '';
            this.cdr.markForCheck();
          },
          error: (error: any) => {
            const errorMsg = error?.error?.message || error?.message || 'Error al cargar los reportes';
            this.errorMessage = errorMsg;
            this.cdr.markForCheck();
          }
        });
    } catch (e) {
      this.errorMessage = 'Error al procesar la solicitud';
      this.isLoading = false;
      this.cdr.markForCheck();
    }
  }

  filterByConfig(selected: string) {
    this.selectedConfigId = selected || '';
    this.applyFilters();
  }

  onDateChange() {
    this.applyFilters();
  }

  clearFilters() {
    this.selectedConfigId = '';
    this.dateFrom = '';
    this.dateTo = '';
    this.applyFilters();
  }

  private applyFilters() {
    let filtered = [...this.reports];

    const selectedConfigId = this.normalizeId(this.selectedConfigId);
    if (selectedConfigId) {
      filtered = filtered.filter((r) => this.normalizeId(r.configId) === selectedConfigId);
    }

    if (this.dateFrom) {
      filtered = filtered.filter((r) => this.formatLocalDate(new Date(r.timestamp)) >= this.dateFrom);
    }

    if (this.dateTo) {
      filtered = filtered.filter((r) => this.formatLocalDate(new Date(r.timestamp)) <= this.dateTo);
    }

    this.filteredReports = filtered;
    this.cdr.markForCheck();

    setTimeout(() => this.updateFilterChart(), 50);
  }


  private initFilterChart() {
    const el = document.getElementById('reportsChart') as HTMLCanvasElement;
    if (!el) return;

    if (this.filterChart) {
      this.filterChart.destroy();
    }

    const ctx = el.getContext('2d');
    this.filterChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: [],
        datasets: [
          { label: 'Temperatura (C)', data: [], borderColor: '#FF6384', backgroundColor: 'rgba(255,99,132,0.1)', tension: 0.3 },
          { label: 'Humedad (%)', data: [], borderColor: '#36A2EB', backgroundColor: 'rgba(54,162,235,0.1)', tension: 0.3 }
        ]
      },
      options: { responsive: true, maintainAspectRatio: false }
    });
  }

  private updateFilterChart() {
    if (!this.filterChart) {
      this.initFilterChart();
      if (!this.filterChart) return;
    }

    const labels = this.filteredReports.map((r) => {
      const d = new Date(r.timestamp);
      return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')} ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
    });

    this.filterChart.data.labels = labels;
    this.filterChart.data.datasets[0].data = this.filteredReports.map((r) => Number(r.temperatura) || 0);
    this.filterChart.data.datasets[1].data = this.filteredReports.map((r) => Number(r.humedad) || 0);
    this.filterChart.update('none');
  }

  getAverageTemperature(): number {
    if (this.filteredReports.length === 0) return 0;
    const sum = this.filteredReports.reduce((acc: number, r: any) => acc + r.temperatura, 0);
    return sum / this.filteredReports.length;
  }

  getAverageHumidity(): number {
    if (this.filteredReports.length === 0) return 0;
    const sum = this.filteredReports.reduce((acc: number, r: any) => acc + r.humedad, 0);
    return sum / this.filteredReports.length;
  }

  exportToCSV() {
    if (this.filteredReports.length === 0) {
      alert('No hay datos para exportar');
      return;
    }

    const headers = ['Fecha', 'Configuracion', 'Temperatura (C)', 'Humedad (%)', 'Notas'];
    const rows = this.filteredReports.map((r) => [
      new Date(r.timestamp).toLocaleString('es-ES'),
      r.configName,
      Number(r.temperatura).toFixed(1),
      Number(r.humedad).toFixed(1),
      r.notes || ''
    ]);

    let csv = headers.join(',') + '\n';
    rows.forEach((row) => {
      csv += row.map((cell) => `"${cell}"`).join(',') + '\n';
    });

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reporte_sensores_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  }

  getUniquePlants() {
    const plants = new Map<string, string>();
    this.reports.forEach((r) => {
      const id = this.normalizeId(r.configId);
      if (id && !plants.has(id)) {
        plants.set(id, r.configName || 'Sin nombre');
      }
    });
    return Array.from(plants, ([id, name]) => ({ id, name }));
  }

}
