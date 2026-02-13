# Despliegue Backend ECO RIEGO en AWS (EC2 + Nginx + systemd)

Este documento NO ejecuta despliegue; solo describe pasos y archivos recomendados.

## 1. Arquitectura recomendada
- EC2 Ubuntu 22.04 LTS
- Node.js 20 LTS
- Backend Express escuchando en `127.0.0.1:3000`
- Nginx como reverse proxy en `80/443`
- SSL con Let's Encrypt (certbot)
- MongoDB Atlas como base de datos externa

## 2. Prerrequisitos
- Dominio (ej: `api.tudominio.com`) apuntando a la IP pública de EC2
- Grupo de seguridad EC2 con puertos:
  - 22 (tu IP)
  - 80 (0.0.0.0/0)
  - 443 (0.0.0.0/0)
- Credenciales Mongo Atlas con IP de EC2 en whitelist

## 3. Preparar servidor
```bash
sudo apt update && sudo apt upgrade -y
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs nginx git
node -v
npm -v
```

## 4. Clonar y configurar backend
```bash
cd /var/www
sudo mkdir -p eco-riego
sudo chown -R $USER:$USER eco-riego
cd eco-riego
git clone https://github.com/marco4u41/PROYECTO_INTEGRADOR_V3.git .
cd backend
npm ci
cp deploy/aws/.env.production.example .env
nano .env
```

Variables mínimas en `.env`:
- `MONGODB_URI`
- `JWT_SECRET`
- `ADMIN_EMAIL`
- `ADMIN_USERNAME`
- `ADMIN_PASSWORD`
- `PORT=3000` (si luego adaptas server para usar `process.env.PORT`)

## 5. Ejecutar backend como servicio
1. Copiar plantilla `deploy/aws/ecoriego-backend.service.example` a `/etc/systemd/system/ecoriego-backend.service`
2. Ajustar rutas si cambia tu estructura
3. Activar servicio:
```bash
sudo systemctl daemon-reload
sudo systemctl enable ecoriego-backend
sudo systemctl start ecoriego-backend
sudo systemctl status ecoriego-backend
```

## 6. Configurar Nginx
1. Copiar `deploy/aws/nginx-ecoriego.conf.example` a `/etc/nginx/sites-available/ecoriego`
2. Ajustar `server_name`
3. Habilitar sitio y validar:
```bash
sudo ln -s /etc/nginx/sites-available/ecoriego /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

## 7. SSL (HTTPS)
```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d api.tudominio.com
```

## 8. Verificación
- `curl http://127.0.0.1:3000/`
- `curl https://api.tudominio.com/`
- Revisar logs:
```bash
sudo journalctl -u ecoriego-backend -f
sudo tail -f /var/log/nginx/error.log
```

## 9. Despliegues futuros
```bash
cd /var/www/eco-riego
git pull
cd backend
npm ci
sudo systemctl restart ecoriego-backend
```

## 10. Recomendaciones de hardening
- No usar usuario `root` para app
- Rotar `JWT_SECRET` periódicamente
- Guardar secretos con AWS SSM Parameter Store (ideal)
- Backup de Mongo Atlas + alertas

## Nota técnica actual del proyecto
Tu `backend/server.js` hoy usa `app.listen(3000)` fijo. En producción conviene cambiar a:
```js
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
```
