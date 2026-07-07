const STORAGE_KEY = 'depguard.token';

let currentToken: string | null = localStorage.getItem(STORAGE_KEY);

export const tokenStore = {
  get(): string | null {
    return currentToken;
  },
  set(token: string): void {
    currentToken = token;
    localStorage.setItem(STORAGE_KEY, token);
  },
  clear(): void {
    currentToken = null;
    localStorage.removeItem(STORAGE_KEY);
  },
};
