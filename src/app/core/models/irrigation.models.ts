export type SystemMode = 'AUTO' | 'OFF';

export type LedMode = 'ECO' | 'STATUS' | 'SCHEDULED' | 'MANUAL';

export type WaterNeedCategory = 'LOW' | 'MODERATE' | 'HIGH' | 'CUSTOM';
export type PlantCategory =
  | 'INDOOR_ORNAMENTAL'
  | 'AROMATIC_HERBS'
  | 'FRUIT_VEGETABLES'
  | 'LEAFY_VEGETABLES'
  | 'SUCCULENTS'
  | 'OUTDOOR_GENERAL'
  | 'CUSTOM';

export interface SensorReadings {
  temperatureAir: number;
  humidityAir: number;
  humiditySoil: number;
  soilRaw: number;
  ldrRaw: number;
  isRaining: boolean;
  isDaylight: boolean;
  fanActive: boolean;
  fanReported: boolean;
  pumpActive: boolean;
  ledOn: boolean;
  powerLedLevel: number;
  timestamp: Date;
}

export interface PlantProfile {
  _id?: string;
  userId?: string;
  name: string;
  plantCategory?: PlantCategory;
  plantType: string;
  waterNeedCategory: WaterNeedCategory;
  humidityThreshold: number;
  humidityMax?: number | null;
  temperatureThreshold: number;
  irrigationDurationSec: number;
  minIntervalBetweenIrrigationMin: number;
  allowNightIrrigation: boolean;
  rainProtectionEnabled: boolean;
  systemMode?: SystemMode;
  ledMode?: LedMode;
  nightLedEnabled?: boolean;
  programState: boolean;
  lastWatered: string | null;
}

export interface DecisionContext {
  mode: SystemMode;
  profile: PlantProfile | null;
  sensors: SensorReadings;
  minutesSinceLastIrrigation: number | null;
}

export interface DecisionResult {
  shouldIrrigate: boolean;
  reason: string;
  severity: 'optimal' | 'warning' | 'critical';
  code:
    | 'SYSTEM_OFF'
    | 'NO_PROFILE'
    | 'RAIN_BLOCK'
    | 'NIGHT_BLOCK'
    | 'INTERVAL_BLOCK'
    | 'SOIL_OPTIMAL'
    | 'SOIL_DRY';
}

export interface StatusCardViewModel {
  icon: string;
  title: string;
  value: string;
  detail: string;
  tone: 'optimal' | 'warning' | 'critical' | 'neutral';
}

export interface GaugeViewModel {
  label: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  statusText: string;
  tone: 'optimal' | 'warning' | 'critical';
}

export interface TimelineEvent {
  id: string;
  type: 'irrigation' | 'mode' | 'rain' | 'decision';
  title: string;
  detail: string;
  timestamp: Date;
}

export interface IrrigationEventPayload {
  userId: string;
  configId?: string | null;
  type: TimelineEvent['type'] | 'system';
  title: string;
  detail: string;
  metadata?: Record<string, unknown>;
  timestamp?: string;
}
