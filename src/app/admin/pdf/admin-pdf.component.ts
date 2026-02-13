import { AfterViewInit, ChangeDetectorRef, Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminApiService, AdminSensorReport, AdminSummary, AdminUser } from '../admin-api.service';
import { forkJoin } from 'rxjs';
import { finalize } from 'rxjs/operators';

@Component({
  selector: 'app-admin-pdf',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-pdf.component.html',
  styleUrls: ['./admin-pdf.component.css']
})
export class AdminPdfComponent implements AfterViewInit {
  users: AdminUser[] = [];
  reports: AdminSensorReport[] = [];
  summary: AdminSummary | null = null;
  selectedUserId = '';
  dateFrom = '';
  dateTo = '';
  loading = false;
  error = '';

  constructor(private adminApi: AdminApiService, private cdr: ChangeDetectorRef) {}

  ngAfterViewInit(): void {
    setTimeout(() => this.load(), 0);
  }

  load(): void {
    const token = localStorage.getItem('token');
    if (!token) {
      this.error = 'Sesion invalida.';
      return;
    }
    this.loading = true;
    this.error = '';
    forkJoin({
      users: this.adminApi.getUsers(token),
      summary: this.adminApi.getSummary(token),
      reports: this.adminApi.getReports(token, {
        userId: this.selectedUserId || undefined,
        fromDate: this.dateFrom || undefined,
        toDate: this.dateTo || undefined,
        limit: 500
      })
    })
      .pipe(
        finalize(() => {
          this.loading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: ({ users, summary, reports }) => {
          this.users = users || [];
          this.summary = summary;
          this.reports = reports || [];
          this.cdr.detectChanges();
        },
        error: (e) => {
          this.error = e?.error?.message || 'No se pudieron cargar datos para informe.';
          this.cdr.detectChanges();
        }
      });
  }

  print(): void {
    window.print();
  }
}
