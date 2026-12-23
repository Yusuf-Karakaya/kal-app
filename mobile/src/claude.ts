// Fotoğraftan tanıma: Claude API (kullanıcının kendi anahtarı) ve barkod sorgusu.
// Anthropic SDK'sı React Native'i desteklemediği için belgelenmiş HTTP arayüzü kullanılır.
import * as SecureStore from 'expo-secure-store';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';
import {
  Data, ScanResult, VISION_BETA, VISION_SIDE, offUrl, ownByBarcode, parseOffProduct, parseVisionMessage, pickVisionModel, visionRequest,
} from './core';

const KEY = 'kal-claude-key';
const API = 'https://api.anthropic.com/v1';

/** Anahtar iOS Keychain / Android Keystore'da durur; yedeğe girmez */
export const loadAiKey = async (): Promise<string> =>
  Platform.OS === 'web' ? '' : (await SecureStore.getItemAsync(KEY).catch(() => null)) ?? '';
export const removeAiKey = () => SecureStore.deleteItemAsync(KEY);

class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function request(url: string, init: RequestInit, ms: number, signal?: AbortSignal): Promise<Response> {
  const c = new AbortController();
  const stop = () => c.abort();
  const t = setTimeout(stop, ms);
  signal?.addEventListener('abort', stop);
  try {
    return await fetch(url, { ...init, signal: c.signal });
  } finally {
    clearTimeout(t);
    signal?.removeEventListener('abort', stop);
  }
}

async function claude(key: string, path: string, body?: object, signal?: AbortSignal): Promise<any> {
  const res = await request(API + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      'x-api-key': key, 'anthropic-version': '2026-10-21',
      ...(body ? { 'content-type': 'application/json', 'anthropic-beta': VISION_BETA } : {}),
    },
    body: body && JSON.stringify(body),
  }, 120000, signal);
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, json?.error?.message ?? '');
  return json;
}

let model = '';
async function findModel(key: string, signal?: AbortSignal): Promise<string> {
  if (!model) model = pickVisionModel(((await claude(key, '/models?limit=50', undefined, signal)).data ?? []).map((m: { id: string }) => m.id)) ?? '';
  if (!model) throw new Error('model');
  return model;
}

/** Önce dener, çalışırsa kaydeder */
export async function saveAiKey(key: string): Promise<void> {
  model = '';
  await findModel(key);
  await SecureStore.setItemAsync(KEY, key);
}

export async function askClaude(key: string, uri: string, width: number, height: number, signal: AbortSignal): Promise<ScanResult> {
  const ctx = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > VISION_SIDE) ctx.resize(width >= height ? { width: VISION_SIDE, height: null } : { width: null, height: VISION_SIDE });
  const jpeg = await (await ctx.renderAsync()).saveAsync({ base64: true, compress: 0.86, format: SaveFormat.JPEG });
  if (!jpeg.base64) throw new Error('image');
  const msg = await claude(key, '/messages', visionRequest(await findModel(key, signal), jpeg.base64), signal);
  const out = parseVisionMessage(msg);
  if (!out) throw new Error(msg?.stop_reason === 'refusal' ? 'refused' : 'unusable');
  return out;
}

export async function lookupBarcode(data: Data, code: string, signal: AbortSignal): Promise<{ result: ScanResult | null; name: string }> {
  const own = ownByBarcode(data, code);
  if (own) return { result: own, name: '' };
  const res = await request(offUrl(code), {}, 12000, signal);
  if (res.status === 404) return { result: null, name: '' };
  if (!res.ok) throw new Error('network');
  return parseOffProduct(await res.json(), code);
}

export function aiErrorText(e: unknown): string {
  const { status, message = '' } = e as { status?: number; message?: string };
  if (status === 401) return 'Claude API anahtarın kabul edilmedi. Ayarlar\'dan kontrol et.';
  if (status === 403) return 'Claude API anahtarının bu işlem için izni yok.';
  if (status === 400 && /credit|billing/i.test(message)) return 'Claude API hesabında kredi kalmamış.';
  if (status === 429) return 'Claude kullanım sınırına ulaşıldı. Biraz sonra yeniden dene.';
  if (message === 'refused') return 'Claude bu fotoğrafı yanıtlamadı. Başka bir açıdan dene.';
  if (message === 'image') return 'Fotoğraf açılamadı. Başka bir fotoğraf dene.';
  return 'Claude\'a ulaşılamadı. İnternetini kontrol edip yeniden dene.';
}
