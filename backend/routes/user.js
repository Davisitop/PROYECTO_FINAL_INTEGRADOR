const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const dns = require('dns').promises;
const mongoose = require('mongoose');
const User = require('../models/User');
const PlantConfig = require('../models/PlantConfig');

const router = express.Router();

const isDbConnected = () => mongoose.connection.readyState === 1;

const isNetworkDnsError = (err) => {
  const code = err && typeof err.code === 'string' ? err.code : '';
  return ['ENOTFOUND', 'ETIMEOUT', 'EAI_AGAIN', 'ESERVFAIL'].includes(code);
};

router.post('/register', async (req, res) => {
  try {
    const { username, email, password } = req.body || {};

    if (!isDbConnected()) {
      return res.status(503).json({ message: 'Base de datos no disponible. Intenta nuevamente en unos segundos.' });
    }

    if (!username || typeof username !== 'string' || username.trim().length < 3) {
      return res.status(400).json({ message: 'Nombre de usuario invalido (minimo 3 caracteres).' });
    }

    if (!password || typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ message: 'Contrasena invalida (minimo 6 caracteres).' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!email || typeof email !== 'string' || !emailRegex.test(email)) {
      return res.status(400).json({ message: 'Email invalido.' });
    }

    try {
      const domain = email.split('@')[1];
      if (!domain) {
        return res.status(400).json({ message: 'Email invalido.' });
      }
      const mx = await dns.resolveMx(domain);
      if (!mx || mx.length === 0) {
        return res.status(400).json({ message: 'Dominio de email no valido o inexistente.' });
      }
    } catch (dnsErr) {
      // Si hay un fallo de red DNS del servidor, no bloqueamos el registro.
      if (!isNetworkDnsError(dnsErr)) {
        return res.status(400).json({ message: 'No se pudo verificar el dominio del email.' });
      }
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'Email ya registrado.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({
      username: username.trim(),
      email: email.trim().toLowerCase(),
      password: hashedPassword
    });
    await user.save();

    return res.status(201).json({
      message: 'Usuario registrado correctamente.',
      user: {
        _id: user._id,
        username: user.username,
        email: user.email,
        role: user.role
      }
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(400).json({ message: 'Email ya registrado.' });
    }
    console.error('Error en /api/user/register:', err);
    return res.status(500).json({
      message: 'Error en el registro.',
      error: err && err.message ? err.message : 'unknown'
    });
  }
});

router.post('/login', async (req, res) => {
  try {
    if (!isDbConnected()) {
      return res.status(503).json({ message: 'Base de datos no disponible. Intenta nuevamente en unos segundos.' });
    }

    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ message: 'Email y contrasena son requeridos.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(400).json({ message: 'Usuario no encontrado.' });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(400).json({ message: 'Contrasena incorrecta.' });
    }

    const token = jwt.sign({ userId: user._id }, 'secretkey', { expiresIn: '1d' });
    const configs = await PlantConfig.find({ userId: user._id });

    return res.json({
      token,
      user: {
        _id: user._id,
        username: user.username,
        email: user.email,
        role: user.role
      },
      configs
    });
  } catch (err) {
    console.error('Error en /api/user/login:', err);
    return res.status(500).json({
      message: 'Error en el login.',
      error: err && err.message ? err.message : 'unknown'
    });
  }
});

module.exports = router;
