import fs from 'node:fs';
import { defineConfig } from 'astro/config';

const certFile = new URL('./.certs/cert.pem', import.meta.url);
const keyFile = new URL('./.certs/key.pem', import.meta.url);
const https = fs.existsSync(certFile) && fs.existsSync(keyFile)
  ? { cert: fs.readFileSync(certFile), key: fs.readFileSync(keyFile) }
  : undefined;

// The custom domain is the site root. The invitation is /, and photos are /photos.
// Local dev uses HTTPS so file downloads are treated as secure on this network.
export default defineConfig({
  site: 'https://wedding.biradarakshay.com',
  base: '/',
  vite: https ? { server: { https } } : undefined,
});
