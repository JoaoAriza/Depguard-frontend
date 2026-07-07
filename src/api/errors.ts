import axios from 'axios';

export function extractErrorMessage(err: unknown, fallback = 'Algo deu errado. Tente novamente.'): string {
  if (axios.isAxiosError(err)) {
    const body = err.response?.data as { error?: string } | undefined;
    if (body?.error) {
      return body.error;
    }
  }
  return fallback;
}
