import { AfterViewInit, ChangeDetectorRef, Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminApiService, AdminUser } from '../admin-api.service';
import { finalize } from 'rxjs/operators';

@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-users.component.html',
  styleUrls: ['./admin-users.component.css']
})
export class AdminUsersComponent implements AfterViewInit {
  users: AdminUser[] = [];
  loading = false;
  error = '';
  editingUserId: string | null = null;
  editModel: Partial<AdminUser> = {};

  constructor(private adminApi: AdminApiService, private cdr: ChangeDetectorRef) {}

  ngAfterViewInit(): void {
    setTimeout(() => this.loadUsers(), 0);
  }

  loadUsers(): void {
    const token = localStorage.getItem('token');
    if (!token) {
      this.error = 'Sesion invalida.';
      return;
    }

    this.loading = true;
    this.error = '';
    this.adminApi
      .getUsers(token)
      .pipe(
        finalize(() => {
          this.loading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (users) => {
          this.users = users || [];
          this.cdr.detectChanges();
        },
        error: (e) => {
          this.error = e?.error?.message || 'No se pudo cargar usuarios.';
          this.cdr.detectChanges();
        }
      });
  }

  startEdit(user: AdminUser): void {
    this.editingUserId = user._id;
    this.editModel = { username: user.username, email: user.email, role: user.role };
  }

  cancelEdit(): void {
    this.editingUserId = null;
    this.editModel = {};
  }

  saveEdit(userId: string): void {
    const token = localStorage.getItem('token');
    if (!token) {
      return;
    }

    this.adminApi
      .updateUser(
        userId,
        {
          username: this.editModel.username,
          email: this.editModel.email,
          role: this.editModel.role as 'user' | 'admin'
        },
        token
      )
      .subscribe({
        next: (updated) => {
          this.users = this.users.map((u) => (u._id === updated._id ? updated : u));
          this.cancelEdit();
          this.cdr.detectChanges();
        },
        error: (e) => {
          this.error = e?.error?.message || 'No se pudo actualizar usuario.';
          this.cdr.detectChanges();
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
        this.cdr.detectChanges();
      },
      error: (e) => {
        this.error = e?.error?.message || 'No se pudo eliminar usuario.';
        this.cdr.detectChanges();
      }
    });
  }
}
