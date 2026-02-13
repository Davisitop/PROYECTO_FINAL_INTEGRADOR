import { Injectable } from '@angular/core';
import { DecisionContext, DecisionResult } from '../models/irrigation.models';

@Injectable({ providedIn: 'root' })
export class DecisionEngineService {
  evaluate(context: DecisionContext): DecisionResult {
    const { mode, profile, sensors, minutesSinceLastIrrigation } = context;

    if (mode === 'OFF') {
      return {
        shouldIrrigate: false,
        reason: 'No se riega porque el sistema esta desactivado.',
        severity: 'warning',
        code: 'SYSTEM_OFF'
      };
    }

    if (!profile) {
      return {
        shouldIrrigate: false,
        reason: 'No se riega porque no hay perfil de planta seleccionado.',
        severity: 'warning',
        code: 'NO_PROFILE'
      };
    }

    if (profile.rainProtectionEnabled && sensors.isRaining) {
      return {
        shouldIrrigate: false,
        reason: 'No se riega porque esta lloviendo y la proteccion de lluvia esta activa.',
        severity: 'optimal',
        code: 'RAIN_BLOCK'
      };
    }

    if (!profile.allowNightIrrigation && !sensors.isDaylight) {
      return {
        shouldIrrigate: false,
        reason: 'No se riega porque es de noche y el perfil no permite riego nocturno.',
        severity: 'warning',
        code: 'NIGHT_BLOCK'
      };
    }

    if (
      minutesSinceLastIrrigation !== null &&
      minutesSinceLastIrrigation < profile.minIntervalBetweenIrrigationMin
    ) {
      return {
        shouldIrrigate: false,
        reason: `No se riega porque aun no se cumple el intervalo minimo de ${profile.minIntervalBetweenIrrigationMin} min.`,
        severity: 'warning',
        code: 'INTERVAL_BLOCK'
      };
    }

    if (sensors.humiditySoil >= profile.humidityThreshold) {
      return {
        shouldIrrigate: false,
        reason: 'No se riega porque la humedad del suelo esta en rango optimo.',
        severity: 'optimal',
        code: 'SOIL_OPTIMAL'
      };
    }

    return {
      shouldIrrigate: true,
      reason: 'Riego activado por suelo seco bajo el minimo configurado.',
      severity: 'critical',
      code: 'SOIL_DRY'
    };
  }
}
