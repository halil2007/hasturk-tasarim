import ziraat from './ziraat.js';
import paratika from './paratika.js';
import paytr from './paytr.js';
import tami from './tami.js';

export const SAGLAYICILAR = [ziraat, paratika, paytr, tami];
export const saglayici = (kod) => SAGLAYICILAR.find((x) => x.kod === kod) || null;
export const FORM_HOSTLARI = [...new Set(SAGLAYICILAR.flatMap((x) => x.formHostlari || []))];
