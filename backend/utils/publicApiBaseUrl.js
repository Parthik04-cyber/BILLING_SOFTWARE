const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '::1', '0.0.0.0']);

const normalizeUrl = (value) => {
  const raw = String(value || '').trim();
  if (!raw) {
    return null;
  }

  try {
    const parsed = new URL(raw);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return null;
    }

    const normalizedPath = parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/+$/, '');
    return `${parsed.protocol}//${parsed.host}${normalizedPath}`;
  } catch (_error) {
    return null;
  }
};

const isLocalUrl = (urlValue) => {
  const normalized = normalizeUrl(urlValue);
  if (!normalized) {
    return false;
  }

  try {
    const parsed = new URL(normalized);
    return LOCAL_HOSTNAMES.has(parsed.hostname.toLowerCase());
  } catch (_error) {
    return false;
  }
};

const getRequestBaseUrl = (request) => {
  if (!request) {
    return null;
  }

  const forwardedProto = String(request.headers?.['x-forwarded-proto'] || '').split(',')[0].trim();
  const protocol = forwardedProto || request.protocol || 'http';

  const forwardedHost = String(request.headers?.['x-forwarded-host'] || '').split(',')[0].trim();
  const host = forwardedHost || request.get?.('host') || request.headers?.host;
  if (!host) {
    return null;
  }

  return normalizeUrl(`${protocol}://${host}`);
};

const resolvePublicApiBaseUrl = ({ request, requirePublic = false } = {}) => {
  const configuredBaseUrl = normalizeUrl(process.env.PUBLIC_API_BASE_URL);
  const requestBaseUrl = getRequestBaseUrl(request);

  const configuredIsLocal = configuredBaseUrl ? isLocalUrl(configuredBaseUrl) : false;
  const requestIsLocal = requestBaseUrl ? isLocalUrl(requestBaseUrl) : false;

  if (configuredBaseUrl && (!configuredIsLocal || !requirePublic)) {
    return configuredBaseUrl;
  }

  if (requestBaseUrl && (!requestIsLocal || !requirePublic)) {
    return requestBaseUrl;
  }

  throw new Error(
    'PUBLIC_API_BASE_URL must be set to a publicly reachable backend URL (for example, https://api.yourdomain.com).'
  );
};

module.exports = {
  resolvePublicApiBaseUrl,
  isLocalUrl
};
