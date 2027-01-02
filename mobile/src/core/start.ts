// Salon programı ve kolay menünün birlikte başlaması
import { Data, addDays, keyToDate, todayKey } from './model';
import { gymDaysOf, startGym } from './gym';
import { planOf, setMenu } from './plan';

export const startProgram = (data: Data, tk = todayKey()): Data => ({ ...setMenu(startGym(data, tk), 'easy', tk), gymAsk: true });

/**
 * Uygulamayı önceden kullanan kurulumda program bir kez kendiliğinden başlar (Perşembe ve sonrasında gelecek Pazartesi için).
 * Yeni kurana, "Şimdi değil" diyene ve programı daha önce kullanıp bırakana dokunmaz; gerek yoksa null döner.
 */
export function autoStartProgram(data: Data, tk = todayKey()): Data | null {
  if (data.programFocus === 'gym' || data.gymStart || data.gymHide || data.gymAsk) return null;
  const gyms = (data.activities ?? []).filter((a) => a.type === 'gym');
  const next = startProgram(data, tk);
  // Gelecek Pazartesi başlayacaksa o güne kadar eski program sürer
  return { ...next, gymFrom: next.gymStart! > tk ? next.gymStart : tk, gymAuto: { at: tk, menu: planOf(data).menu ?? 'classic', ...(data.programFocus ? { focus: data.programFocus } : {}), ...(gyms.length ? { gyms } : {}) } };
}

/** Kendiliğinden başlayan programı geri alır: önceki program, menü ve haftalık salon aktiviteleri döner */
export function undoAutoProgram(data: Data, tk = todayKey()): Data {
  const a = data.gymAuto;
  if (!a) return data;
  const { gymAuto: _a, gymStart: _s, gymFrom: _f, gymPrev: _p, gymDays: _d, programFocus: _o, ...rest } = data;
  const ids = new Set((a.gyms ?? []).map((x) => x.id));
  const extraActivities = Object.fromEntries(Object.entries(data.extraActivities ?? {})
    .map(([k, l]) => [k, k < a.at ? l.filter((x) => !ids.has(x.id)) : l] as const).filter(([, l]) => l.length));
  return setMenu({ ...rest, extraActivities, activities: [...(data.activities ?? []), ...(a.gyms ?? [])], programFocus: a.focus ?? 'balanced', gymHide: true }, a.menu, tk);
}
export function okAutoProgram(data: Data): Data {
  const { gymAuto: _a, ...rest } = data;
  return rest;
}

/** Kendiliğinden başladığını söyleyen kartın metni; onaylanınca ya da ilk hafta bitince kalkar */
export function autoProgramNote(data: Data, tk = todayKey()): { title: string; text: string } | null {
  if (!data.gymAuto || data.programFocus !== 'gym' || !data.gymStart || tk >= addDays(data.gymStart, 7)) return null;
  const day = (i: number) => keyToDate(addDays(data.gymStart!, i)).toLocaleDateString('tr-TR', { weekday: 'long' });
  const days = gymDaysOf(data).map(day);
  const list = days.length > 1 ? `${days.slice(0, -1).join(', ')} ve ${days[days.length - 1]}` : days[0];
  const from = keyToDate(data.gymStart).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });
  return {
    title: tk < data.gymStart ? `Programın kuruldu: ${from} başlıyor` : '8 haftalık programın başladı',
    text: `Bir düğmeye basman gerekmiyor. Salon günlerin ${list}. Menü de kolay menüye geçti; alışveriş listesi buna göre hazır.`,
  };
}
