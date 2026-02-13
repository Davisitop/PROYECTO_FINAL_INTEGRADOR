import { ChangeDetectorRef, Component, Input, OnInit, OnDestroy, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClientModule } from '@angular/common/http';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { AuthService } from '../auth/auth.service';
import { FirebaseService } from '../firebase.service';
import { GaugeComponent } from '../gauge/gauge.component';
import { SensorReportService } from '../sensor-report.service';
import {
  DecisionResult,
  GaugeViewModel,
  PlantProfile,
  SensorReadings,
  StatusCardViewModel,
  SystemMode,
  TimelineEvent
} from '../core/models/irrigation.models';
import { DecisionEngineService } from '../core/services/decision-engine.service';
import { IrrigationEventService } from '../irrigation-event.service';
import { DecisionApiService } from '../decision-api.service';
import { PlantConfigApiService } from '../plant-config-api.service';

declare var Chart: any;

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, HttpClientModule, GaugeComponent],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css'],
  providers: [FirebaseService, SensorReportService]
})
export class DashboardComponent implements OnInit, OnDestroy, AfterViewInit {
  private readonly intervalGuardEnabled = false;

  @Input() set config(value: unknown) {
    this._config = this.mapConfig(value);
    if (this._config?.systemMode) {
      this.systemMode = this._config.systemMode;
    }
    if (typeof this._config?.nightLedEnabled === 'boolean') {
      this.nightLedEnabled = this._config.nightLedEnabled;
    }
    this.queueRefreshDecisionAndCards();
  }

  get config(): PlantProfile | null {
    return this._config;
  }

  private _config: PlantProfile | null = null;
  private destroy$ = new Subject<void>();
  private chart: any;
  private reportIntervalId: ReturnType<typeof setInterval> | null = null;
  private sensorHistory: Array<{ time: Date; temp: number; humAir: number; humSoil: number }> = [];
  private previousRainState = false;
  private refreshQueued = false;

  systemMode: SystemMode = 'AUTO';
  nightLedEnabled = true;
  sensorReadings: SensorReadings = {
    temperatureAir: 0,
    humidityAir: 0,
    humiditySoil: 0,
    soilRaw: 0,
    ldrRaw: 0,
    isRaining: false,
    isDaylight: true,
    fanActive: false,
    fanReported: false,
    pumpActive: false,
    ledOn: false,
    powerLedLevel: 0,
    timestamp: new Date()
  };

  gaugeModels: GaugeViewModel[] = [];
  statusCards: StatusCardViewModel[] = [];
  decision: DecisionResult = {
    shouldIrrigate: false,
    reason: 'Esperando lecturas del sistema...',
    severity: 'warning',
    code: 'NO_PROFILE'
  };
  backendDecisionReason: string | null = null;
  timelineEvents: TimelineEvent[] = [];

  constructor(
    private firebase: FirebaseService,
    private sensorReportService: SensorReportService,
    private authService: AuthService,
    private decisionEngine: DecisionEngineService,
    private irrigationEventService: IrrigationEventService,
    private decisionApiService: DecisionApiService,
    private plantConfigApi: PlantConfigApiService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.authService.user$
      .pipe(takeUntil(this.destroy$))
      .subscribe((user) => {
        if (user) {
          this.initializeDashboard();
        } else {
          this.cleanupDashboard();
        }
      });
  }

  ngAfterViewInit(): void {
    setTimeout(() => {
      this.initChart();
      this.updateChart();
    }, 100);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.cleanupDashboard();
  }

  private initializeDashboard(): void {
    this.seedInitialData();

    this.firebase
      .getNormalizedSensorData()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (sensors) => this.onNewSensorReading(sensors),
        error: () => this.onNewSensorReading(this.generateFallbackReading())
      });

    if (!this.reportIntervalId) {
      const sixHoursInMs = 6 * 60 * 60 * 1000;
      this.reportIntervalId = setInterval(() => this.captureReportSnapshot(), sixHoursInMs);
      setTimeout(() => this.captureReportSnapshot(), 60000);
    }
  }

  private cleanupDashboard(): void {
    if (this.reportIntervalId) {
      clearInterval(this.reportIntervalId);
      this.reportIntervalId = null;
    }

    this.sensorHistory = [];
    this.timelineEvents = [];
    this.sensorReadings = this.generateFallbackReading();
    this.queueRefreshDecisionAndCards();
  }

  private seedInitialData(): void {
    this.sensorHistory = [];
    const now = new Date();
    for (let i = 9; i >= 0; i -= 1) {
      const time = new Date(now.getTime() - i * 60000);
      this.sensorHistory.push({
        time,
        temp: 20 + Math.random() * 8,
        humAir: 50 + Math.random() * 25,
        humSoil: 45 + Math.random() * 20
      });
    }

    const last = this.sensorHistory[this.sensorHistory.length - 1];
    this.sensorReadings = {
      ...this.sensorReadings,
      temperatureAir: Math.round(last.temp * 10) / 10,
      humidityAir: Math.round(last.humAir * 10) / 10,
      humiditySoil: Math.round(last.humSoil * 10) / 10,
      timestamp: new Date()
    };
    this.queueRefreshDecisionAndCards();
  }

  private onNewSensorReading(reading: SensorReadings): void {
    this.sensorReadings = reading;
    this.sensorHistory.push({
      time: reading.timestamp,
      temp: reading.temperatureAir,
      humAir: reading.humidityAir,
      humSoil: reading.humiditySoil
    });

    if (this.sensorHistory.length > 40) {
      this.sensorHistory.shift();
    }

    if (reading.isRaining !== this.previousRainState) {
      this.addTimelineEvent('rain', 'Cambio de lluvia', reading.isRaining ? 'Lluvia detectada' : 'Lluvia finalizada');
      this.previousRainState = reading.isRaining;
    }

    this.queueRefreshDecisionAndCards();
    this.updateChart();
  }

  private queueRefreshDecisionAndCards(): void {
    if (this.refreshQueued) {
      return;
    }
    this.refreshQueued = true;
    queueMicrotask(() => {
      this.refreshQueued = false;
      this.refreshDecisionAndCards();
      this.cdr.markForCheck();
    });
  }

  private initChart(): void {
    const ctx = document.getElementById('sensorChart') as HTMLCanvasElement;
    if (!ctx) {
      return;
    }

    const labels = this.sensorHistory.map((d) =>
      d.time.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
    );

    this.chart = new Chart(ctx.getContext('2d'), {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Humedad de Suelo (%)',
            data: this.sensorHistory.map((d) => Math.round(d.humSoil * 10) / 10),
            borderColor: '#15803d',
            backgroundColor: 'rgba(22, 163, 74, 0.16)',
            borderWidth: 2.5,
            tension: 0.35,
            fill: true,
            yAxisID: 'y-soil'
          },
          {
            label: 'Temperatura Ambiente (C)',
            data: this.sensorHistory.map((d) => d.temp),
            borderColor: '#d97706',
            backgroundColor: 'rgba(217, 119, 6, 0.1)',
            borderWidth: 1.5,
            tension: 0.4,
            fill: false,
            yAxisID: 'y-temp'
          },
          {
            label: 'Humedad Ambiente (%)',
            data: this.sensorHistory.map((d) => Math.round(d.humAir * 10) / 10),
            borderColor: '#0f766e',
            backgroundColor: 'rgba(15, 118, 110, 0.1)',
            borderWidth: 1.5,
            tension: 0.4,
            fill: false,
            yAxisID: 'y-hum'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: true,
        interaction: {
          mode: 'index',
          intersect: false
        },
        plugins: {
          legend: {
            display: true,
            position: 'top'
          }
        },
        scales: {
          x: {
            display: true,
            title: {
              display: true,
              text: 'Tiempo'
            }
          },
          'y-soil': {
            type: 'linear',
            position: 'left',
            min: 0,
            max: 100,
            title: {
              display: true,
              text: 'Suelo (%)'
            }
          },
          'y-temp': {
            type: 'linear',
            position: 'right',
            min: 0,
            max: 45,
            title: {
              display: true,
              text: 'Temperatura (C)'
            },
            grid: {
              drawOnChartArea: false
            }
          },
          'y-hum': {
            type: 'linear',
            position: 'right',
            min: 0,
            max: 100,
            title: {
              display: true,
              text: 'Ambiente (%)'
            },
            grid: {
              drawOnChartArea: false
            }
          }
        }
      }
    } as any);
  }

  private updateChart(): void {
    if (!this.chart || !this.sensorHistory.length) {
      return;
    }

    const labels = this.sensorHistory.map((d) =>
      d.time.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
    );

    const soilData = this.sensorHistory.map((d) => {
      const val = parseFloat(d.humSoil.toString());
      return Number.isNaN(val) ? 0 : Math.min(100, val);
    });

    const tempData = this.sensorHistory.map((d) => {
      const val = parseFloat(d.temp.toString());
      return Number.isNaN(val) ? 0 : val;
    });

    const humData = this.sensorHistory.map((d) => {
      const val = parseFloat(d.humAir.toString());
      return Number.isNaN(val) ? 0 : Math.min(100, val);
    });

    this.chart.data.labels = labels;
    this.chart.data.datasets[0].data = soilData;
    this.chart.data.datasets[1].data = tempData;
    this.chart.data.datasets[2].data = humData;
    this.chart.update('none');
  }

  private refreshDecisionAndCards(): void {
    const minutesSinceLast = this.intervalGuardEnabled ? this.getMinutesSinceLastIrrigation() : null;
    const newDecision = this.decisionEngine.evaluate({
      mode: this.systemMode,
      profile: this.config,
      sensors: this.sensorReadings,
      minutesSinceLastIrrigation: minutesSinceLast
    });

    const previousCode = this.decision.code;
    this.decision = newDecision;

    if (newDecision.code !== previousCode) {
      this.addTimelineEvent('decision', 'Decision inteligente', newDecision.reason);
      this.auditDecisionWithBackend();
    }
    this.gaugeModels = this.buildGaugeModels();
    this.statusCards = this.buildStatusCards();
  }

  private buildGaugeModels(): GaugeViewModel[] {
    const soilThreshold = this.config?.humidityThreshold ?? 60;
    const soilMax = this.config?.humidityMax ?? 85;

    return [
      {
        label: 'Humedad de Suelo',
        value: this.sensorReadings.humiditySoil,
        unit: '%',
        min: 0,
        max: 100,
        statusText: this.getSoilStatusText(this.sensorReadings.humiditySoil, this.sensorReadings.soilRaw, soilThreshold, soilMax),
        tone: this.getSoilTone(this.sensorReadings.humiditySoil, this.sensorReadings.soilRaw, soilThreshold, soilMax)
      },
      {
        label: 'Temperatura Ambiente',
        value: this.sensorReadings.temperatureAir,
        unit: 'C',
        min: 0,
        max: 45,
        statusText: this.getTemperatureStatusText(
          this.sensorReadings.temperatureAir,
          this.config?.temperatureThreshold ?? 20
        ),
        tone: this.getTemperatureTone(this.sensorReadings.temperatureAir, this.config?.temperatureThreshold ?? 20)
      },
      {
        label: 'Humedad Ambiente',
        value: this.sensorReadings.humidityAir,
        unit: '%',
        min: 0,
        max: 100,
        statusText: this.getAmbientHumidityText(this.sensorReadings.humidityAir),
        tone: this.getAmbientHumidityTone(this.sensorReadings.humidityAir)
      }
    ];
  }

  private buildStatusCards(): StatusCardViewModel[] {
    return [
      {
        icon: this.sensorReadings.isRaining ? '/icons/rain-on.svg' : '/icons/rain-off.svg',
        title: 'Lluvia',
        value: this.sensorReadings.isRaining ? 'Lluvia detectada' : 'Sin lluvia',
        detail: this.sensorReadings.isRaining
          ? 'Proteccion de riego por lluvia activa.'
          : 'No hay bloqueo meteorologico para regar.',
        tone: this.sensorReadings.isRaining ? 'warning' : 'optimal'
      },
      {
        icon: this.sensorReadings.isDaylight ? '/icons/day.svg' : '/icons/night.svg',
        title: 'Ciclo Dia/Noche',
        value: this.sensorReadings.isDaylight ? 'Dia' : 'Noche',
        detail: this.sensorReadings.isDaylight
          ? 'Se permite riego diurno por defecto.'
          : 'Se evalua permiso nocturno del perfil activo.',
        tone: this.sensorReadings.isDaylight ? 'optimal' : 'neutral'
      },
      {
        icon: this.sensorReadings.fanReported ? (this.sensorReadings.fanActive ? 'FAN' : 'OFF') : 'N/A',
        title: 'Ventilador',
        value: this.sensorReadings.fanReported
          ? (this.sensorReadings.fanActive ? 'Encendido' : 'Apagado')
          : 'Sin dato',
        detail: this.sensorReadings.fanReported
          ? (this.sensorReadings.fanActive
              ? 'Control termico activo por temperatura ambiente.'
              : 'Sin necesidad de ventilacion adicional.')
          : 'El ESP32 aun no reporta la variable ventilador.',
        tone: this.sensorReadings.fanReported ? (this.sensorReadings.fanActive ? 'warning' : 'optimal') : 'neutral'
      },
      {
        icon: this.sensorReadings.pumpActive ? '/icons/pump-on.svg' : '/icons/pump-off.svg',
        title: 'Bomba',
        value: this.sensorReadings.pumpActive ? 'Encendida' : 'Apagada',
        detail: this.sensorReadings.pumpActive
          ? 'El sistema esta aplicando riego.'
          : 'Bomba en espera de condicion valida.',
        tone: this.sensorReadings.pumpActive ? 'critical' : 'optimal'
      },
      {
        icon: this.systemMode === 'AUTO' ? '/icons/mode-auto.svg' : '/icons/mode-off.svg',
        title: 'Modo Sistema',
        value: this.systemMode === 'AUTO' ? 'Automatico' : 'Desactivado',
        detail: this.systemMode === 'AUTO'
          ? 'Decision contextual con reglas del perfil.'
          : 'Monitoreo activo sin riego automatico.',
        tone: this.systemMode === 'AUTO' ? 'optimal' : 'warning'
      }
    ];
  }

  onSystemModeChange(mode: SystemMode): void {
    if (this.systemMode === mode) {
      return;
    }
    this.systemMode = mode;
    this.addTimelineEvent('mode', 'Cambio de modo', `Modo actualizado a ${this.getModeLabel(mode)}.`);
    this.persistControlState();
    this.refreshDecisionAndCards();
  }

  get ledStateLabel(): string {
    return this.sensorReadings.ledOn ? 'Encendido' : 'Apagado';
  }

  onNightLedToggle(): void {
    this.nightLedEnabled = !this.nightLedEnabled;
    this.addTimelineEvent(
      'mode',
      'Control LED nocturno',
      this.nightLedEnabled ? 'LED nocturno habilitado por usuario.' : 'LED nocturno apagado por usuario.'
    );
    this.persistControlState();
  }

  isIconAsset(icon: string): boolean {
    return typeof icon === 'string' && icon.startsWith('/icons/');
  }

  private getModeLabel(mode: SystemMode): string {
    if (mode === 'AUTO') return 'Automatico';
    return 'Desactivado';
  }

  private getMinutesSinceLastIrrigation(): number | null {
    if (!this.config?.lastWatered) {
      return null;
    }
    const last = new Date(this.config.lastWatered);
    if (Number.isNaN(last.getTime())) {
      return null;
    }
    return Math.floor((Date.now() - last.getTime()) / (1000 * 60));
  }

  private addTimelineEvent(type: TimelineEvent['type'], title: string, detail: string): void {
    const event: TimelineEvent = {
      id: `${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      type,
      title,
      detail,
      timestamp: new Date()
    };
    this.timelineEvents.unshift(event);

    if (this.timelineEvents.length > 12) {
      this.timelineEvents = this.timelineEvents.slice(0, 12);
    }

    this.persistTimelineEvent(event);
  }

  private mapConfig(value: unknown): PlantProfile | null {
    if (!value || typeof value !== 'object') {
      return null;
    }

    const raw = value as Record<string, unknown>;
    return {
      _id: typeof raw['_id'] === 'string' ? raw['_id'] : undefined,
      userId: typeof raw['userId'] === 'string' ? raw['userId'] : undefined,
      name: String(raw['name'] ?? ''),
      plantType: String(raw['plantType'] ?? 'General'),
      waterNeedCategory: this.parseWaterNeedCategory(raw['waterNeedCategory']),
      humidityThreshold: Number(raw['humidityThreshold'] ?? 60),
      humidityMax: raw['humidityMax'] == null ? null : Number(raw['humidityMax']),
      temperatureThreshold: Number(raw['temperatureThreshold'] ?? 20),
      irrigationDurationSec: Number(raw['irrigationDurationSec'] ?? 30),
      minIntervalBetweenIrrigationMin: Number(raw['minIntervalBetweenIrrigationMin'] ?? 180),
      allowNightIrrigation: this.parseBoolean(raw['allowNightIrrigation'], false),
      rainProtectionEnabled: this.parseBoolean(raw['rainProtectionEnabled'], true),
      systemMode: this.parseSystemMode(raw['systemMode']),
      nightLedEnabled: this.parseBoolean(raw['nightLedEnabled'], true),
      programState: this.parseBoolean(raw['programState'], true),
      lastWatered: raw['lastWatered'] == null ? null : String(raw['lastWatered'])
    };
  }

  private parseWaterNeedCategory(value: unknown): PlantProfile['waterNeedCategory'] {
    const normalized = String(value ?? 'CUSTOM').toUpperCase();
    if (normalized === 'LOW' || normalized === 'MODERATE' || normalized === 'HIGH' || normalized === 'CUSTOM') {
      return normalized;
    }
    return 'CUSTOM';
  }

  private parseBoolean(value: unknown, fallback: boolean): boolean {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value === 1;
    if (typeof value === 'string') {
      const normalized = value.toLowerCase().trim();
      if (normalized === 'true' || normalized === '1' || normalized === 'si') return true;
      if (normalized === 'false' || normalized === '0' || normalized === 'no') return false;
    }
    return fallback;
  }

  private parseSystemMode(value: unknown): SystemMode | undefined {
    const normalized = String(value ?? '').toUpperCase();
    if (normalized === 'AUTO' || normalized === 'OFF') {
      return normalized;
    }
    return undefined;
  }

  private getSoilTone(value: number, soilRaw: number, threshold: number, max: number): GaugeViewModel['tone'] {
    if (value <= 0 && soilRaw >= 4090) return 'warning';
    if (value < threshold) return 'critical';
    if (value > max) return 'warning';
    return 'optimal';
  }

  private getSoilStatusText(value: number, soilRaw: number, threshold: number, max: number): string {
    if (value <= 0 && soilRaw >= 4090) return 'Sin lectura valida de suelo (sensor desconectado o fuera de rango).';
    if (value < threshold) return 'Suelo seco, riego recomendado.';
    if (value > max) return 'Suelo muy humedo, evitar exceso de riego.';
    return 'Suelo en rango optimo.';
  }

  private getTemperatureTone(value: number, minAllowed: number): GaugeViewModel['tone'] {
    if (value < minAllowed - 4) return 'critical';
    if (value < minAllowed) return 'warning';
    return 'optimal';
  }

  private getTemperatureStatusText(value: number, minAllowed: number): string {
    if (value < minAllowed - 4) return 'Temperatura baja para la planta.';
    if (value < minAllowed) return 'Temperatura cercana al minimo recomendado.';
    return 'Temperatura en condicion favorable.';
  }

  private getAmbientHumidityTone(value: number): GaugeViewModel['tone'] {
    if (value < 35) return 'critical';
    if (value < 50 || value > 80) return 'warning';
    return 'optimal';
  }

  private getAmbientHumidityText(value: number): string {
    if (value < 35) return 'Ambiente muy seco.';
    if (value < 50) return 'Ambiente algo seco.';
    if (value > 80) return 'Ambiente muy humedo.';
    return 'Humedad ambiente estable.';
  }

  private generateFallbackReading(): SensorReadings {
    const hour = new Date().getHours();
    return {
      temperatureAir: Math.round((20 + Math.random() * 8) * 10) / 10,
      humidityAir: Math.round((45 + Math.random() * 30) * 10) / 10,
      humiditySoil: Math.round((40 + Math.random() * 35) * 10) / 10,
      soilRaw: 0,
      ldrRaw: 0,
      isRaining: false,
      isDaylight: hour >= 6 && hour < 19,
      fanActive: false,
      fanReported: false,
      pumpActive: false,
      ledOn: false,
      powerLedLevel: 0,
      timestamp: new Date()
    };
  }

  captureReportSnapshot(): void {
    const userStr = localStorage.getItem('user');
    if (!userStr || !this.config?._id) {
      return;
    }

    try {
      const user = JSON.parse(userStr) as Record<string, string>;
      const userId = user['id'] || user['_id'];
      if (!userId) {
        return;
      }

      this.sensorReportService
        .captureSnapshot(
          userId,
          this.config._id,
          this.config.name,
          this.sensorReadings.temperatureAir,
          this.sensorReadings.humiditySoil,
          'Captura automatica de decision contextual'
        )
        .subscribe();
    } catch (e) {
      console.error('Error parsing user from localStorage:', e);
    }
  }

  private persistTimelineEvent(event: TimelineEvent): void {
    const userRaw = localStorage.getItem('user');
    if (!userRaw) {
      return;
    }

    try {
      const user = JSON.parse(userRaw) as Record<string, string>;
      const userId = user['id'] || user['_id'];
      if (!userId) {
        return;
      }

      this.irrigationEventService
        .createEvent({
          userId,
          configId: this.config?._id ?? null,
          type: event.type,
          title: event.title,
          detail: event.detail,
          timestamp: event.timestamp.toISOString(),
          metadata: {
            systemMode: this.systemMode,
            nightLedEnabled: this.nightLedEnabled,
            decisionCode: this.decision.code
          }
        })
        .subscribe({
          error: () => {
            // El timeline visual no depende de la persistencia remota.
          }
        });
    } catch (e) {
      console.error('No se pudo persistir el evento de riego', e);
    }
  }

  private auditDecisionWithBackend(): void {
    this.decisionApiService
      .evaluate({
        mode: this.systemMode,
        profile: this.config,
        sensors: {
          humiditySoil: this.sensorReadings.humiditySoil,
          isRaining: this.sensorReadings.isRaining,
          isDaylight: this.sensorReadings.isDaylight
        },
        minutesSinceLastIrrigation: this.intervalGuardEnabled ? this.getMinutesSinceLastIrrigation() : null
      })
      .subscribe({
        next: (response) => {
          queueMicrotask(() => {
            this.backendDecisionReason = response.reason;
            this.cdr.markForCheck();
          });
        },
        error: () => {
          queueMicrotask(() => {
            this.backendDecisionReason = null;
            this.cdr.markForCheck();
          });
        }
      });
  }

  private persistControlState(): void {
    if (!this.config?._id) {
      return;
    }

    this.plantConfigApi
      .update(this.config._id, {
        systemMode: this.systemMode,
        nightLedEnabled: this.nightLedEnabled
      })
      .subscribe({
        error: () => {
          // El control no se bloquea por una falla temporal de red.
        }
      });

    this.firebase.updateActiveProfileControl({
      systemMode: this.systemMode,
      nightLedEnabled: this.nightLedEnabled
    }).catch(() => {
      // La UI no se bloquea por una falla temporal en Firebase RTDB.
    });
  }
}
