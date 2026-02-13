import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { NotificationService } from './notification.service';
import { AuthService } from './auth/auth.service';
import { CommonModule } from '@angular/common';
import { HeaderComponent } from './header/header.component';
import { SidebarComponent } from './sidebar/sidebar.component';
import { DashboardComponent } from './dashboard/dashboard.component';
import { FooterComponent } from './footer/footer.component';
import { AuthComponent } from './auth/auth.component';
import { ReportsComponent } from './reports/reports.component';
import { PlantProfile } from './core/models/irrigation.models';
import { PlantConfigApiService } from './plant-config-api.service';
import { firstValueFrom } from 'rxjs';
import { EventsComponent } from './events/events.component';
import { AdminUsersComponent } from './admin/users/admin-users.component';
import { AdminReportsComponent } from './admin/reports/admin-reports.component';
import { AdminPdfComponent } from './admin/pdf/admin-pdf.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    HeaderComponent,
    SidebarComponent,
    DashboardComponent,
    FooterComponent,
    AuthComponent,
    MatSnackBarModule,
    ReportsComponent,
    EventsComponent,
    AdminUsersComponent,
    AdminReportsComponent,
    AdminPdfComponent
  ],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent implements OnInit {
  get selectedConfig() {
    return this.configs.find((c) => c._id === this.selectedConfigId) || this.configs[0] || null;
  }

  title = 'eco-riego';
  sidebarOpen = true;
  selectedConfigId: string | null = null;
  authModal: 'signin' | 'register' | null = null;
  currentDate: Date = new Date();
  user: any = null;
  configs: PlantProfile[] = [];
  currentView: 'dashboard' | 'reports' | 'events' | 'admin-users' | 'admin-reports' | 'admin-pdf' = 'dashboard';

  constructor(
    private notification: NotificationService,
    private authService: AuthService,
    private cdr: ChangeDetectorRef,
    private plantConfigApi: PlantConfigApiService
  ) {
    setInterval(() => this.updateTime(), 1000);
  }

  ngOnInit() {
    // Restaurar sesion guardada y sincronizar con backend
    void this.restoreSession();
  }

  async restoreSession() {
    const savedUser = localStorage.getItem('user');
    const savedConfigs = localStorage.getItem('configs');
    const token = localStorage.getItem('token');

    if (savedUser && token) {
      try {
        this.user = JSON.parse(savedUser);
        this.configs = savedConfigs ? JSON.parse(savedConfigs) : [];
        this.selectedConfigId = this.configs[0]?._id || null;
        this.currentView = this.user?.role === 'admin' ? 'admin-users' : 'dashboard';

        // Mantener AuthService sincronizado
        this.authService.setUser(this.user);

        // Siempre traer la fuente de verdad desde MongoDB
        await this.fetchUserConfigs();

        console.log('Sesion restaurada desde localStorage');
      } catch (e) {
        console.error('Error restaurando sesion:', e);
        this.logout();
      }
    }
  }

  logout() {
    this.authService.logout();
    this.user = null;
    this.configs = [];
    this.selectedConfigId = null;
    this.notification.show('Se cerro sesion', 'Cerrar', 2000);
  }

  updateTime() {
    this.currentDate = new Date();
  }

  closeSidebar() {
    this.sidebarOpen = false;
  }

  openSidebar() {
    this.sidebarOpen = true;
  }

  openAuth(type: 'signin' | 'register') {
    this.authModal = type;
  }

  closeAuth() {
    this.authModal = null;
  }

  onAuthSuccess(event: any) {
    this.user = event.user;
    this.configs = event.configs || [];
    this.selectedConfigId = this.configs[0]?._id || null;
    this.currentView = this.user?.role === 'admin' ? 'admin-users' : 'dashboard';
    localStorage.setItem('configs', JSON.stringify(this.configs));
    this.closeAuth();
  }

  onSelectedConfigChange(id: string) {
    this.selectedConfigId = id;
  }

  switchView(view: 'dashboard' | 'reports' | 'events' | 'admin-users' | 'admin-reports' | 'admin-pdf') {
    this.currentView = view;
  }

  async fetchUserConfigs() {
    if (!this.user?._id) return;

    try {
      const configs = await firstValueFrom(this.plantConfigApi.getByUser(this.user._id));
      this.configs = [...configs];
      localStorage.setItem('configs', JSON.stringify(this.configs));

      if (!this.selectedConfigId && configs.length) {
        this.selectedConfigId = configs[0]._id ?? null;
      } else if (this.selectedConfigId && !configs.find((c: PlantProfile) => c._id === this.selectedConfigId)) {
        this.selectedConfigId = configs[0]?._id ?? null;
      }

      this.cdr.markForCheck();
    } catch (err) {
      console.error('Error en fetchUserConfigs:', err);
    }
  }

  async onConfigSaved(config: Partial<PlantProfile> & { _id?: string; _delete?: boolean }) {
    if (config._delete && config._id) {
      try {
        await firstValueFrom(this.plantConfigApi.delete(config._id));
        await this.fetchUserConfigs();
        this.cdr.markForCheck();
        this.notification.show('Configuracion eliminada', 'Cerrar', 2500, { horizontal: 'right', vertical: 'bottom' });
      } catch (err) {
        console.error('Error al eliminar:', err);
        this.notification.show('Error de red al eliminar la configuracion', 'Cerrar', 4000, { horizontal: 'right', vertical: 'bottom' });
      }
      return;
    }

    if (config._id) {
      try {
        await firstValueFrom(this.plantConfigApi.update(config._id, config));
        await this.fetchUserConfigs();
        this.cdr.markForCheck();
        this.notification.show('Configuracion actualizada', 'Cerrar', 2500, { horizontal: 'right', vertical: 'bottom' });
      } catch (err) {
        console.error('Error al actualizar:', err);
        this.notification.show('Error de red al guardar la configuracion', 'Cerrar', 4000, { horizontal: 'right', vertical: 'bottom' });
      }
    } else {
      try {
        const payload = {
          ...config,
          userId: this.user?._id
        };

        await firstValueFrom(this.plantConfigApi.create(payload));
        await this.fetchUserConfigs();
        this.cdr.markForCheck();
        this.notification.show('Configuracion creada', 'Cerrar', 2500, { horizontal: 'right', vertical: 'bottom' });
      } catch (err) {
        console.error('Error al crear:', err);
        this.notification.show('Error de red al crear la configuracion', 'Cerrar', 4000, { horizontal: 'right', vertical: 'bottom' });
      }
    }
  }
}

