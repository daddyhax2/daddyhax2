import { existsSync } from 'node:fs';
import { join } from 'node:path';
const envFile = join(import.meta.dirname, '..', '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);
const { createApp } = await import('./app.js');
const { refreshAll } = await import('./collection.js');
const HOST = process.env.HOST || '127.0.0.1', PORT = Number(process.env.PORT) || 4321;
createApp().listen(PORT, HOST, () => console.log(`CardVault is running at http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`));
// Checks hourly; each card is only fetched once per day.
const tick = () => refreshAll().catch((e) => console.error('Price refresh failed:', e.message));
tick();
setInterval(tick, 3600000);
