const requiredInProduction = ['JWT_SECRET', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'PUBLIC_API_BASE_URL'];

const isLocalUrl = (value) => {
  const raw = String(value || '').trim();
  if (!raw) return false;

  try {
    const parsed = new URL(raw);
    return ['localhost', '127.0.0.1', '::1', '0.0.0.0'].includes(parsed.hostname);
  } catch (_error) {
    return false;
  }
};

const validateEnv = () => {
  if (process.env.NODE_ENV !== 'production') {
    return;
  }

  const missing = requiredInProduction.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    console.warn(`Missing required environment variables: ${missing.join(', ')}`);
  }

  if (isLocalUrl(process.env.PUBLIC_API_BASE_URL)) {
    console.warn('PUBLIC_API_BASE_URL points to localhost. Email approval links will not work from external devices.');
  }
};

module.exports = { validateEnv };
