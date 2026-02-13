import { EnvironmentInjector, Injectable, inject, runInInjectionContext } from '@angular/core';
import { Database, objectVal, ref } from '@angular/fire/database';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { SensorReadings } from './core/models/irrigation.models';

@Injectable({ providedIn: 'root' })
export class FirebaseService {
  private database: Database = inject(Database);
  private environmentInjector = inject(EnvironmentInjector);

  getSensorData(): Observable<any> {
    const dataRef = ref(this.database, '/');
    return runInInjectionContext(this.environmentInjector, () => objectVal(dataRef));
  }

  getNormalizedSensorData(): Observable<SensorReadings> {
    return this.getSensorData().pipe(map((snapshot) => this.normalizeSensorPayload(snapshot)));
  }

  private normalizeSensorPayload(snapshot: unknown): SensorReadings {
    const root = (snapshot ?? {}) as Record<string, unknown>;
    const casa = (root['casa'] ?? root) as Record<string, unknown>;

    const humiditySoil = this.readNumber(casa, [
      'humedad_suelo',
      'humedadSuelo',
      'soil_humidity',
      'soilMoisture'
    ]);

    const powerLedLevel = this.readNumber(casa, ['potencia_led', 'power_led', 'ledPower', 'led_level']);

    return {
      temperatureAir: this.readNumber(casa, ['temperatura', 'temperature', 'temp'], 0),
      humidityAir: this.readNumber(casa, ['humedad_aire', 'humidity_air', 'humidity'], 0),
      humiditySoil: humiditySoil === 0 ? this.readNumber(casa, ['moisture'], 0) : humiditySoil,
      isRaining: this.readBoolean(casa, ['lluvia', 'rain', 'rain_detected', 'isRaining']),
      isDaylight: this.readBoolean(casa, ['dia', 'daylight', 'isDay', 'is_day'], true),
      pumpActive: this.readBoolean(casa, ['bomba', 'pump', 'riego', 'irrigation']),
      powerLedLevel,
      timestamp: new Date()
    };
  }

  private readNumber(source: Record<string, unknown>, keys: string[], fallback = 0): number {
    for (const key of keys) {
      const value = source[key];
      if (typeof value === 'number' && Number.isFinite(value)) {
        return Math.round(value * 10) / 10;
      }
      if (typeof value === 'string') {
        const parsed = Number(value);
        if (Number.isFinite(parsed)) {
          return Math.round(parsed * 10) / 10;
        }
      }
    }
    return fallback;
  }

  private readBoolean(source: Record<string, unknown>, keys: string[], fallback = false): boolean {
    for (const key of keys) {
      const value = source[key];
      if (typeof value === 'boolean') {
        return value;
      }
      if (typeof value === 'number') {
        return value === 1;
      }
      if (typeof value === 'string') {
        const normalized = value.toLowerCase().trim();
        if (normalized === 'true' || normalized === '1' || normalized === 'si') {
          return true;
        }
        if (normalized === 'false' || normalized === '0' || normalized === 'no') {
          return false;
        }
      }
    }
    return fallback;
  }
}
