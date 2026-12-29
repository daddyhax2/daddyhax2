import { existsSync } from 'node:fs';
import { join } from 'node:path';
const envFile = join(import.meta.dirname, '..', '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);
const { createApp } = await import('./app.js');
const { refresh } = await import('./collection.js');
const backup = await import('./backup.js');
const phone = await import('./phone.js');
const HOST = process.env.HOST || '127.0.0.1', PORT = Number(process.env.PORT) || 4321;
createApp().listen(PORT, HOST, () => console.log(`CardVault is running at http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`));
// Checks hourly; new prices are only fetched once per day.
const tick = () => { try { backup.daily(); } catch (e) { console.error('Backup failed:', e.message); } phone.sync(createApp); return refresh().catch((e) => console.error('Price refresh failed:', e.message)); };
tick();
setInterval(tick, 3600000);
