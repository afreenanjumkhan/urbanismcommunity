import '../../prototype/storage-preferences.js';

declare global {
  interface Window {
    boroughPrivacy: { allowed(): boolean; choice(): string | null; set(allow: boolean): void };
  }
}
export const privacy = window.boroughPrivacy;
