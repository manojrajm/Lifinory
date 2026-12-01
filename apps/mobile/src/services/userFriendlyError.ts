export type FileOperation = 'load' | 'preview' | 'download' | 'upload' | 'offline-pin';

export interface UserFriendlyError {
  title: string;
  message: string;
  canRetry: boolean;
  logCode: 'NETWORK' | 'TIMEOUT' | 'PERMISSION' | 'UNSUPPORTED_FILE' | 'SERVER' | 'UNKNOWN';
}

/**
 * Converts implementation and provider errors into messages a vault user can act on.
 * Keep the original error for diagnostics only; never render it directly in the UI.
 */
export function getUserFriendlyError(error: unknown, operation: FileOperation): UserFriendlyError {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  const message = raw.toLowerCase();
  const action = operation === 'upload' ? 'upload this file' : 'open this file';

  if (
    /unknownhost|unable to resolve host|network request failed|network error|offline|internet|dns|failed to fetch/.test(message)
  ) {
    return {
      title: 'No Internet Connection',
      message: `An internet connection is needed to ${action}. Turn on Wi-Fi or mobile data and try again. Your file remains safe in your Vault.`,
      canRetry: true,
      logCode: 'NETWORK',
    };
  }

  if (/timeout|timed out|etimedout/.test(message)) {
    return {
      title: 'Connection Is Taking Too Long',
      message: `We could not ${action} before the connection timed out. Check your internet connection and try again.`,
      canRetry: true,
      logCode: 'TIMEOUT',
    };
  }

  if (/permission|not authorized|access denied|forbidden|eacces/.test(message)) {
    return {
      title: 'Permission Needed',
      message: 'Lifinory needs permission to access this file. Allow the permission in your device settings and try again.',
      canRetry: true,
      logCode: 'PERMISSION',
    };
  }

  if (/unsupported|not supported|invalid mime|file type/.test(message)) {
    return {
      title: 'File Type Not Supported',
      message: 'Choose a supported document or image file and try again.',
      canRetry: false,
      logCode: 'UNSUPPORTED_FILE',
    };
  }

  if (/\b5\d\d\b|service unavailable|internal server|server error/.test(message)) {
    return {
      title: 'Service Temporarily Unavailable',
      message: 'The service is temporarily unavailable. Please try again in a few minutes.',
      canRetry: true,
      logCode: 'SERVER',
    };
  }

  return {
    title: operation === 'upload' ? 'Upload Could Not Finish' : 'Could Not Open File',
    message: `We could not ${action}. Please try again.`,
    canRetry: true,
    logCode: 'UNKNOWN',
  };
}
