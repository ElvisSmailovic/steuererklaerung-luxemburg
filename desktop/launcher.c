/* Steuererklärung 2025 – Starter für Windows
   Öffnet das Programm in einem eigenen Fenster (ohne Adressleiste) über den auf Windows vorhandenen Edge (ersatzweise Chrome).
   Das Programm selbst wird von der Online-Adresse geladen und bleibt dadurch immer aktuell; es hat ein eigenes Datenverzeichnis
   unter %LOCALAPPDATA%\Steuererklaerung-Luxemburg, getrennt vom normalen Browser. Nach dem ersten Start läuft es auch ohne Internet. */
#ifndef UNICODE
#define UNICODE
#endif
#ifndef _UNICODE
#define _UNICODE
#endif
#include <windows.h>
#include <shellapi.h>

#define APP_URL L"https://steuererklaerung-production.up.railway.app/?app=desktop"
#define APP_DIR L"Steuererklaerung-Luxemburg"
#define NBUF 1024

static BOOL isFile(const wchar_t *p) { DWORD a = GetFileAttributesW(p); return a != INVALID_FILE_ATTRIBUTES && !(a & FILE_ATTRIBUTE_DIRECTORY); }

/* Pfad aus der Windows-Registrierung („App Paths“) – dort tragen sich Edge und Chrome ein */
static BOOL fromAppPaths(const wchar_t *exe, wchar_t *out) {
  static const HKEY roots[2] = { HKEY_LOCAL_MACHINE, HKEY_CURRENT_USER };
  wchar_t key[300]; int i;
  lstrcpyW(key, L"SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\"); lstrcatW(key, exe);
  for (i = 0; i < 2; i++) {
    DWORD sz = NBUF * sizeof(wchar_t);
    if (RegGetValueW(roots[i], key, NULL, RRF_RT_REG_SZ, NULL, out, &sz) == ERROR_SUCCESS && isFile(out)) return TRUE;
  }
  return FALSE;
}
/* Üblicher Installationsort, z. B. %ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe */
static BOOL fromFolder(const wchar_t *env, const wchar_t *tail, wchar_t *out) {
  wchar_t base[MAX_PATH]; DWORD n = GetEnvironmentVariableW(env, base, MAX_PATH);
  if (!n || n >= MAX_PATH || lstrlenW(base) + lstrlenW(tail) + 1 >= NBUF) return FALSE;
  lstrcpyW(out, base); lstrcatW(out, tail); return isFile(out);
}
static BOOL findBrowser(wchar_t *out) {
  return fromAppPaths(L"msedge.exe", out)
      || fromFolder(L"ProgramFiles(x86)", L"\\Microsoft\\Edge\\Application\\msedge.exe", out)
      || fromFolder(L"ProgramFiles", L"\\Microsoft\\Edge\\Application\\msedge.exe", out)
      || fromAppPaths(L"chrome.exe", out)
      || fromFolder(L"ProgramFiles", L"\\Google\\Chrome\\Application\\chrome.exe", out)
      || fromFolder(L"ProgramFiles(x86)", L"\\Google\\Chrome\\Application\\chrome.exe", out)
      || fromFolder(L"LOCALAPPDATA", L"\\Google\\Chrome\\Application\\chrome.exe", out);
}

int WINAPI WinMain(HINSTANCE hInst, HINSTANCE hPrev, LPSTR lpCmd, int nShow) {
  static wchar_t browser[NBUF], profile[NBUF], cmd[4 * NBUF];
  wchar_t local[MAX_PATH]; DWORD n;
  STARTUPINFOW si; PROCESS_INFORMATION pi;
  (void)hInst; (void)hPrev; (void)lpCmd; (void)nShow;

  if (!findBrowser(browser)) {            /* weder Edge noch Chrome: im Standardbrowser öffnen */
    ShellExecuteW(NULL, L"open", APP_URL, NULL, NULL, SW_SHOWNORMAL);
    return 0;
  }
  profile[0] = 0;                          /* eigenes Datenverzeichnis des Programms */
  n = GetEnvironmentVariableW(L"LOCALAPPDATA", local, MAX_PATH);
  if (n && n < MAX_PATH) {
    lstrcpyW(profile, local); lstrcatW(profile, L"\\" APP_DIR); CreateDirectoryW(profile, NULL);
    lstrcatW(profile, L"\\Profil"); CreateDirectoryW(profile, NULL);
  }
  lstrcpyW(cmd, L"\""); lstrcatW(cmd, browser); lstrcatW(cmd, L"\" --app=" APP_URL L" --no-first-run --no-default-browser-check --window-size=1500,950");
  if (profile[0]) { lstrcatW(cmd, L" --user-data-dir=\""); lstrcatW(cmd, profile); lstrcatW(cmd, L"\""); }

  ZeroMemory(&si, sizeof(si)); si.cb = sizeof(si); ZeroMemory(&pi, sizeof(pi));
  if (!CreateProcessW(browser, cmd, NULL, NULL, FALSE, 0, NULL, NULL, &si, &pi)) {
    ShellExecuteW(NULL, L"open", APP_URL, NULL, NULL, SW_SHOWNORMAL);
    return 0;
  }
  CloseHandle(pi.hThread); CloseHandle(pi.hProcess);
  return 0;
}
