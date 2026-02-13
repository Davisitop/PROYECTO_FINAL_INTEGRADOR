import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { NotificationService } from '../notification.service';
import { FirebaseService } from '../firebase.service';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, FormsModule, MatSnackBarModule, MatDialogModule],
  templateUrl: './sidebar.component.html',
  styleUrls: ['./sidebar.component.css']
})
export class SidebarComponent {
  @Input() selectedConfigId: string|null = null;
  @Output() selectedConfigChange = new EventEmitter<string>();
  @Input() configs: any[] = [];
  @Output() configSaved = new EventEmitter<any>();
  expandedConfigId: string|null = null;
  editingConfigId: string|null = null;
  editedConfig: any = null;

  constructor(public notification: NotificationService, public dialog: MatDialog, private firebase: FirebaseService) {}

  toggleConfig(id: string) {
    this.expandedConfigId = this.expandedConfigId === id ? null : id;
  }

  openCreateConfigDialog() {
    import('./config-dialog.component').then(({ ConfigDialogComponent }) => {
      const dialogRef = this.dialog.open(ConfigDialogComponent, {
        width: '840px',
        maxWidth: '95vw',
        data: {
          config: {
            plantCategory: 'INDOOR_ORNAMENTAL',
            plantType: '',
            name: '',
            humidityThreshold: null,
            humidityMax: 70,
            temperatureThreshold: null,
            waterNeedCategory: 'MODERATE',
            irrigationDurationSec: 25,
            minIntervalBetweenIrrigationMin: 300,
            allowNightIrrigation: false,
            rainProtectionEnabled: true,
            programState: true,
            lastWatered: null
          }
        }
      });
      dialogRef.afterClosed().subscribe(result => {
        if (result) {
          this.configSaved.emit(result);
        }
      });
    });
  }

  openAboutModal() {
    import('../about/about.component').then(({ AboutComponent }) => {
      this.dialog.open(AboutComponent, {
        width: '500px',
      });
    });
  }

  async generateReport() {
    this.firebase.getSensorData().subscribe(data => {
      if (data) {
        const sensorData = data.casa;
        let csvContent = "data:text/csv;charset=utf-8,";
        csvContent += "Fecha,Temperatura,Humedad\n";
        const now = new Date();
        const formattedDate = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, '0')}-${now.getDate().toString().padStart(2, '0')} ${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;
        csvContent += `${formattedDate},${sensorData.temperatura},${sensorData.humedad_aire}\n`;

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "reporte_sensores.csv");
        document.body.appendChild(link); // Required for FF

        link.click();
        this.notification.show('Reporte generado exitosamente', 'Cerrar', 3500, {horizontal: 'right', vertical: 'bottom'});

      } else {
        this.notification.show('No hay datos para generar el reporte', 'Cerrar', 3500, {horizontal: 'right', vertical: 'bottom'});
      }
    });
  }

  onConfigSelect(id: string) {
    this.selectedConfigId = id;
    this.selectedConfigChange.emit(id);
  }

  editConfig(config: any, event: Event) {
    event.stopPropagation();
    this.editingConfigId = config._id;
      this.editedConfig = { 
        _id: config._id,
        name: config.name,
        plantCategory: config.plantCategory ?? 'INDOOR_ORNAMENTAL',
        temperatureThreshold: Number(config.temperatureThreshold),
        humidityThreshold: Number(config.humidityThreshold),
        humidityMax: Number(config.humidityMax ?? 80),
        plantType: config.plantType,
        waterNeedCategory: config.waterNeedCategory ?? 'MODERATE',
        irrigationDurationSec: Number(config.irrigationDurationSec ?? 30),
        minIntervalBetweenIrrigationMin: Number(config.minIntervalBetweenIrrigationMin ?? 240),
        allowNightIrrigation: Boolean(config.allowNightIrrigation),
        rainProtectionEnabled: Boolean(config.rainProtectionEnabled ?? true),
        programState: config.programState,
        lastWatered: config.lastWatered,
        userId: config.userId
    };
  }

  saveConfig(config: any, event: Event) {
    event.stopPropagation();
    if (this.editedConfig) {
      // Asegurar que los números son válidos
      const updatedConfig = {
        _id: config._id,
        name: this.editedConfig.name || config.name,
        plantCategory: this.editedConfig.plantCategory || config.plantCategory || 'INDOOR_ORNAMENTAL',
        temperatureThreshold: Number(this.editedConfig.temperatureThreshold),
        humidityThreshold: Number(this.editedConfig.humidityThreshold),
        humidityMax: Number(this.editedConfig.humidityMax ?? 80),
        plantType: config.plantType,
        waterNeedCategory: this.editedConfig.waterNeedCategory || 'MODERATE',
        irrigationDurationSec: Number(this.editedConfig.irrigationDurationSec || 30),
        minIntervalBetweenIrrigationMin: Number(this.editedConfig.minIntervalBetweenIrrigationMin || 240),
        allowNightIrrigation: Boolean(this.editedConfig.allowNightIrrigation),
        rainProtectionEnabled: Boolean(this.editedConfig.rainProtectionEnabled),
        programState: config.programState,
        lastWatered: config.lastWatered,
        userId: config.userId
      };
      
      // Validar que los números sean válidos
      if (isNaN(updatedConfig.temperatureThreshold) || isNaN(updatedConfig.humidityThreshold)) {
        this.notification.show('❌ Los valores deben ser números válidos', 'Cerrar', 2000, {horizontal: 'right', vertical: 'bottom'});
        return;
      }
      
      this.configSaved.emit(updatedConfig);
      this.editingConfigId = null;
      this.editedConfig = null;
    }
  }

  deleteConfig(config: any, event: Event) {
    event.stopPropagation();
    if (confirm('¿Seguro que deseas eliminar esta configuración?')) {
      this.configSaved.emit({ _id: config._id, _delete: true });
    }
  }

  getWaterStatusIcon(config: any): string {
    if (config.lastWatered) {
      const lastWateredTime = new Date(config.lastWatered).getTime();
      const now = new Date().getTime();
      const hoursSince = (now - lastWateredTime) / (1000 * 60 * 60);
      
      return hoursSince < 24 ? '💧' : '🏜️';
    }
    return '🏜️';
  }

  getWaterStatusTitle(config: any): string {
    if (config.lastWatered) {
      return `Regado: ${new Date(config.lastWatered).toLocaleString('es-ES')}`;
    }
    return 'Nunca fue regado';
  }

  getLastWatered(config: any): string {
    if (!config.lastWatered) return '';
    
    const lastWateredTime = new Date(config.lastWatered);
    const now = new Date();
    const diffMs = now.getTime() - lastWateredTime.getTime();
    
    const seconds = Math.floor(diffMs / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `hace ${days} ${days === 1 ? 'día' : 'días'}`;
    if (hours > 0) return `hace ${hours} ${hours === 1 ? 'hora' : 'horas'}`;
    if (minutes > 0) return `hace ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}`;
    return 'ahora mismo';
  }

  markAsWatered(config: any, event: Event) {
    event.stopPropagation();
    const updatedConfig = {
      ...config,
      lastWatered: new Date().toISOString()
    };
    this.configSaved.emit(updatedConfig);
    this.notification.show('💧 ¡Planta regada!', 'Cerrar', 2000, {horizontal: 'right', vertical: 'bottom'});
  }
}
