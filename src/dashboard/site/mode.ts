/** True inside the installed Android app. The public website is for browsers only; the app goes straight to sign-in. */
export const isNativeApp = (): boolean => {
  try { return (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.() === true; } catch { return false; }
};
// yk-eof
