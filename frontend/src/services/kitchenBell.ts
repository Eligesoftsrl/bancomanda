import { Platform } from 'react-native';
import { create } from 'zustand';
import { notify } from '../store/toastStore';

// Suono "nuovo piatto" caricato dal titolare (file pubblico)
const SOUND_URL = 'https://customer-assets-gfyr7b9c.emergentagent.net/job_bistrot-hub--1m3cnv6f/artifacts/553f9a4d6a318d6e_nuovo_piatto.mp3';
const KEY = 'bancomanda.kitchenBell';
const isWeb = Platform.OS === 'web';

let audio: HTMLAudioElement | null = null;
let primed = false;
let warned = false;

const sound = () => {
  if (!audio) {
    audio = new Audio(SOUND_URL);
    audio.preload = 'auto';
  }
  return audio;
};

// I browser (iPad compreso) fanno suonare solo dopo un tocco: il primo tocco sblocca l'audio
const primeOnFirstTouch = () => {
  if (!isWeb || primed || typeof document === 'undefined') return;
  primed = true;
  const unlock = () => {
    const a = sound();
    a.muted = true;
    a.play().then(() => { a.pause(); a.currentTime = 0; a.muted = false; }).catch(() => { a.muted = false; });
    document.removeEventListener('pointerdown', unlock);
  };
  document.addEventListener('pointerdown', unlock);
};

export const playKitchenBell = () => {
  if (!isWeb) return;
  const a = sound();
  a.muted = false;
  a.currentTime = 0;
  a.play().catch(() => {
    if (warned) return;
    warned = true;
    notify('Nuovo piatto in cucina: tocca lo schermo per attivare il suono del campanello', 'error');
  });
};

const load = () => {
  try {
    return isWeb && globalThis.localStorage?.getItem(KEY) === '1';
  } catch {
    return false;
  }
};

type BellState = { enabled: boolean; toggle: () => void };

// Campanello acceso o spento su questo dispositivo (es. solo sul tablet della cucina)
export const useKitchenBell = create<BellState>((set, get) => ({
  enabled: load(),
  toggle: () => {
    const next = !get().enabled;
    if (isWeb) globalThis.localStorage?.setItem(KEY, next ? '1' : '0');
    set({ enabled: next });
    if (next) playKitchenBell();
  },
}));

if (load()) primeOnFirstTouch();
useKitchenBell.subscribe((s) => { if (s.enabled) primeOnFirstTouch(); });

// Firma dei piatti in cucina: quanti piatti con lo stesso nome ha ogni ordine (indici esclusi: cambiano se si toglie un piatto)
const kitchenSignature = (groups: { dishName: string; entries: { orderId: string }[] }[]) => {
  const counts: Record<string, number> = {};
  groups.forEach((g) => g.entries.forEach((e) => {
    const k = `${e.orderId}|${g.dishName}`;
    counts[k] = (counts[k] || 0) + 1;
  }));
  return counts;
};

const hasNewKitchenDish = (prev: Record<string, number>, next: Record<string, number>) =>
  Object.entries(next).some(([k, n]) => n > (prev[k] || 0));

let last: { day: string; counts: Record<string, number> } | null = null;

// A ogni aggiornamento della cucina di oggi: suona se c'è un piatto nuovo rispetto al precedente
export const checkKitchenBell = (day: string, groups: Parameters<typeof kitchenSignature>[0]) => {
  const counts = kitchenSignature(groups);
  if (last && last.day === day && hasNewKitchenDish(last.counts, counts) && useKitchenBell.getState().enabled) playKitchenBell();
  last = { day, counts };
};
