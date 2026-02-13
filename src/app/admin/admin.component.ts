import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AdminApiService } from './admin-api.service';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './admin.component.html',
  styleUrls: ['./admin.component.css']
})
export class AdminComponent implements OnInit {
  users: Array<{ _id: string; username: string; email: string; role: string }> = [];
  totals = { users: 0, reports: 0, events: 0 };
  latestReports: Array<{ timestamp: string; configName: string; temperatura: number; humedad: number }> = [];
  latestEvents: Array<{ timestamp: string; type: string; title: string; detail: string }> = [];
  loading = false;
  error = '';

  constructor(private adminApi: AdminApiService) {}

  ngOnInit(): void {
    this.loadAdminData();
  }

  loadAdminData(): void {
    const token = localStorage.getItem('token');
    if (!token) {
      this.error = 'No hay token de sesion.';
      return;
    }

    this.loading = true;
    this.error = '';

    this.adminApi.getUsers(token).subscribe({
      next: (users) => {
        this.users = users || [];
      },
      error: (e) => {
        this.error = e?.error?.message || 'No se pudo cargar la lista de usuarios.';
      }
    });

    this.adminApi.getSummary(token).subscribe({
      next: (summary) => {
        this.totals = summary.totals;
        this.latestReports = (summary.latestReports || []).slice(0, 10);
        this.latestEvents = (summary.latestEvents || []).slice(0, 10);
        this.loading = false;
      },
      error: (e) => {
        this.error = e?.error?.message || 'No se pudo cargar el resumen admin.';
        this.loading = false;
      }
    });
  }

  deleteUser(userId: string): void {
    const token = localStorage.getItem('token');
    if (!token) {
      return;
    }
    if (!confirm('¿Eliminar este usuario?')) {
      return;
    }

    this.adminApi.deleteUser(userId, token).subscribe({
      next: () => {
        this.users = this.users.filter((u) => u._id !== userId);
        this.totals.users = Math.max(0, this.totals.users - 1);
      },
      error: (e) => {
        this.error = e?.error?.message || 'No se pudo eliminar el usuario.';
      }
    });
  }
}
