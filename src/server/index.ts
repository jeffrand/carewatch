import { createApp } from './app.js';

const PORT = Number(process.env.PORT || process.env.APP_PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';

const { app } = createApp();

const server = app.listen(PORT, HOST, () => {
  console.log(`CareWatch server listening on http://${HOST}:${PORT}`);
});

function shutdown(signal: string): void {
  console.log(`Received ${signal}, shutting down CareWatch server...`);
  server.close(() => {
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
