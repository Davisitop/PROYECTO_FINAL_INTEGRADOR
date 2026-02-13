const express = require('express');

const router = express.Router();

const parseBoolean = (value, fallback = false) => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;
  if (typeof value === 'string') {
    const normalized = value.toLowerCase().trim();
    if (normalized === 'true' || normalized === '1' || normalized === 'si') return true;
    if (normalized === 'false' || normalized === '0' || normalized === 'no') return false;
  }
  return fallback;
};

router.post('/evaluate', async (req, res) => {
  try {
    const { mode, profile, sensors, minutesSinceLastIrrigation } = req.body || {};

    if (!mode || !sensors) {
      return res.status(400).json({ message: 'mode y sensors son requeridos' });
    }

    const decision = evaluateDecision({
      mode: String(mode).toUpperCase(),
      profile: profile || null,
      sensors: {
        humiditySoil: Number(sensors.humiditySoil ?? 0),
        isRaining: parseBoolean(sensors.isRaining, false),
        isDaylight: parseBoolean(sensors.isDaylight, true)
      },
      minutesSinceLastIrrigation:
        minutesSinceLastIrrigation == null ? null : Number(minutesSinceLastIrrigation)
    });

    return res.json({
      ...decision,
      evaluatedAt: new Date().toISOString()
    });
  } catch (error) {
    return res.status(500).json({ message: 'Error al evaluar decision', error: error.message });
  }
});

function evaluateDecision(context) {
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

  if (parseBoolean(profile.rainProtectionEnabled, true) && sensors.isRaining) {
    return {
      shouldIrrigate: false,
      reason: 'No se riega porque esta lloviendo y la proteccion de lluvia esta activa.',
      severity: 'optimal',
      code: 'RAIN_BLOCK'
    };
  }

  if (!parseBoolean(profile.allowNightIrrigation, false) && !sensors.isDaylight) {
    return {
      shouldIrrigate: false,
      reason: 'No se riega porque es de noche y el perfil no permite riego nocturno.',
      severity: 'warning',
      code: 'NIGHT_BLOCK'
    };
  }

  const minInterval = Number(profile.minIntervalBetweenIrrigationMin ?? 0);
  if (
    minutesSinceLastIrrigation !== null &&
    Number.isFinite(minutesSinceLastIrrigation) &&
    minInterval > 0 &&
    minutesSinceLastIrrigation < minInterval
  ) {
    return {
      shouldIrrigate: false,
      reason: `No se riega porque aun no se cumple el intervalo minimo de ${minInterval} min.`,
      severity: 'warning',
      code: 'INTERVAL_BLOCK'
    };
  }

  const minSoil = Number(profile.humidityThreshold ?? 60);
  if (sensors.humiditySoil >= minSoil) {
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

module.exports = router;
