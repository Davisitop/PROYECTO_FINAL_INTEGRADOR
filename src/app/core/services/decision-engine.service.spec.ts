import { DecisionEngineService } from './decision-engine.service';
import { DecisionContext } from '../models/irrigation.models';

describe('DecisionEngineService', () => {
  const service = new DecisionEngineService();

  const baseContext: DecisionContext = {
    mode: 'AUTO',
    profile: {
      name: 'Tomate',
      plantType: 'Tomate',
      waterNeedCategory: 'MODERATE',
      humidityThreshold: 60,
      humidityMax: 80,
      temperatureThreshold: 20,
      irrigationDurationSec: 30,
      minIntervalBetweenIrrigationMin: 240,
      allowNightIrrigation: false,
      rainProtectionEnabled: true,
      programState: true,
      lastWatered: null
    },
    sensors: {
      temperatureAir: 24,
      humidityAir: 55,
      humiditySoil: 45,
      soilRaw: 2200,
      ldrRaw: 1200,
      isRaining: false,
      isDaylight: true,
      fanActive: false,
      fanReported: true,
      pumpActive: false,
      ledOn: false,
      powerLedLevel: 0,
      timestamp: new Date()
    },
    minutesSinceLastIrrigation: 300
  };

  it('debe bloquear en modo OFF', () => {
    const result = service.evaluate({ ...baseContext, mode: 'OFF' });
    expect(result.code).toBe('SYSTEM_OFF');
    expect(result.shouldIrrigate).toBeFalse();
  });

  it('debe bloquear por lluvia si proteccion esta activa', () => {
    const result = service.evaluate({
      ...baseContext,
      sensors: { ...baseContext.sensors, isRaining: true }
    });
    expect(result.code).toBe('RAIN_BLOCK');
  });

  it('debe bloquear por intervalo minimo', () => {
    const result = service.evaluate({
      ...baseContext,
      minutesSinceLastIrrigation: 30
    });
    expect(result.code).toBe('INTERVAL_BLOCK');
  });

  it('debe permitir riego cuando suelo esta bajo minimo y sin bloqueos', () => {
    const result = service.evaluate({
      ...baseContext,
      sensors: { ...baseContext.sensors, humiditySoil: 35 },
      minutesSinceLastIrrigation: 300
    });
    expect(result.code).toBe('SOIL_DRY');
    expect(result.shouldIrrigate).toBeTrue();
  });

  it('debe bloquear por noche cuando el perfil no permite riego nocturno', () => {
    const result = service.evaluate({
      ...baseContext,
      sensors: { ...baseContext.sensors, isDaylight: false }
    });
    expect(result.code).toBe('NIGHT_BLOCK');
  });
});
