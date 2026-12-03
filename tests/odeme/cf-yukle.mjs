// node --import ./tests/odeme/cf-yukle.mjs …  (cloudflare:sockets taslağı; pos.js gibi Worker modüllerini Node'da yüklemek için)
import { register } from 'node:module';
register('./cf-kanca.mjs', import.meta.url);
