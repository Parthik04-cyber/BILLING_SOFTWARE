/**
 * OTP Store - In-memory storage for OTP codes with expiration
 * Stores OTP codes for password reset with email and timestamp
 * Automatically expires codes after 1 minute
 */

// Store OTP codes: { email: { code, timestamp, attempts, blocked } }
const otpStore = {};

// Configuration
const OTP_EXPIRATION_TIME = 1 * 60 * 1000; // 1 minute
const MAX_ATTEMPTS = 3;
const BLOCK_TIME = 30 * 60 * 1000; // 30 minutes

/**
 * Generate a random 6-digit OTP code
 * @returns {string} 6-digit OTP code
 */
function generateOTP() {
  const { randomInt } = require('crypto');
  return randomInt(100000, 1000000).toString();
}

/**
 * Store OTP for an email
 * @param {string} email - User email
 * @returns {string} Generated OTP code
 */
function storeOTP(email) {
  const emailLower = email.toLowerCase();
  
  // Check if user is blocked from too many attempts
  if (otpStore[emailLower]?.blocked) {
    const blockedUntil = otpStore[emailLower].blockedUntil || 0;
    if (Date.now() < blockedUntil) {
      throw new Error('Too many failed attempts. Please try again later.');
    }
    // Unblock if time has passed
    delete otpStore[emailLower];
  }

  const otp = generateOTP();
  const timestamp = Date.now();

  otpStore[emailLower] = {
    code: otp,
    timestamp,
    attempts: 0,
    verified: false
  };

  return otp;
}

/**
 * Verify OTP for an email
 * @param {string} email - User email
 * @param {string} otp - OTP code to verify
 * @returns {boolean} True if OTP is valid
 * @throws {Error} If OTP is invalid or expired
 */
function verifyOTP(email, otp) {
  const emailLower = email.toLowerCase();
  const stored = otpStore[emailLower];

  if (!stored) {
    throw new Error('No OTP found for this email. Please request a new one.');
  }

  // Check if blocked
  if (stored.blocked && Date.now() < (stored.blockedUntil || 0)) {
    throw new Error('Too many failed attempts. Please try again later.');
  }

  // Check if expired
  if (Date.now() - stored.timestamp > OTP_EXPIRATION_TIME) {
    delete otpStore[emailLower];
    throw new Error('OTP has expired. Please request a new one.');
  }

  // If already verified with the same code, keep it valid for password reset.
  if (stored.verified && stored.code === otp) {
    return true;
  }

  // Check attempt limit
  if (stored.attempts >= MAX_ATTEMPTS) {
    otpStore[emailLower].blocked = true;
    otpStore[emailLower].blockedUntil = Date.now() + BLOCK_TIME;
    throw new Error('Too many failed attempts. Please try again in 30 minutes.');
  }

  // Verify OTP
  if (stored.code !== otp) {
    otpStore[emailLower].attempts += 1;
    const remaining = MAX_ATTEMPTS - otpStore[emailLower].attempts;
    throw new Error(`Invalid OTP. ${remaining} attempts remaining.`);
  }

  // Mark as verified
  otpStore[emailLower].verified = true;
  otpStore[emailLower].verifiedAt = Date.now();
  return true;
}

/**
 * Validate OTP for password reset step.
 * Requires the OTP to be previously verified in the verify-otp endpoint.
 * @param {string} email - User email
 * @param {string} otp - OTP code to validate
 * @returns {boolean} True if OTP can be used for password reset
 */
function validateVerifiedOTP(email, otp) {
  const emailLower = email.toLowerCase();
  const stored = otpStore[emailLower];

  if (!stored) {
    throw new Error('No OTP found for this email. Please request a new one.');
  }

  if (Date.now() - stored.timestamp > OTP_EXPIRATION_TIME) {
    delete otpStore[emailLower];
    throw new Error('OTP has expired. Please request a new one.');
  }

  if (stored.code !== otp) {
    throw new Error('Invalid OTP. Please verify your OTP again.');
  }

  if (!stored.verified) {
    throw new Error('OTP is not verified yet. Please verify OTP before resetting password.');
  }

  return true;
}

/**
 * Mark OTP as used (after password reset)
 * @param {string} email - User email
 */
function consumeOTP(email) {
  const emailLower = email.toLowerCase();
  if (otpStore[emailLower]) {
    delete otpStore[emailLower];
  }
}

/**
 * Check if OTP exists and is valid
 * @param {string} email - User email
 * @returns {boolean} True if OTP exists and hasn't expired
 */
function hasValidOTP(email) {
  const emailLower = email.toLowerCase();
  const stored = otpStore[emailLower];

  if (!stored) {
    return false;
  }

  if (Date.now() - stored.timestamp > OTP_EXPIRATION_TIME) {
    delete otpStore[emailLower];
    return false;
  }

  return true;
}

/**
 * Get remaining time for OTP in seconds
 * @param {string} email - User email
 * @returns {number} Seconds remaining, or 0 if expired/not found
 */
function getOTPRemainingTime(email) {
  const emailLower = email.toLowerCase();
  const stored = otpStore[emailLower];

  if (!stored) {
    return 0;
  }

  const elapsed = Date.now() - stored.timestamp;
  const remaining = Math.max(0, OTP_EXPIRATION_TIME - elapsed);
  
  return Math.floor(remaining / 1000); // Return in seconds
}

/**
 * Clear all expired OTPs (cleanup function)
 * Call this periodically to clean up old OTPs
 */
function cleanupExpiredOTPs() {
  const now = Date.now();
  let cleaned = 0;

  for (const email in otpStore) {
    const stored = otpStore[email];
    
    // Remove if expired
    if (now - stored.timestamp > OTP_EXPIRATION_TIME) {
      delete otpStore[email];
      cleaned++;
    }
    
    // Remove if blocked time has passed
    if (stored.blocked && now > (stored.blockedUntil || 0)) {
      delete otpStore[email];
      cleaned++;
    }
  }

  if (cleaned > 0) {
    console.log(`Cleaned up ${cleaned} expired OTP records`);
  }
}

// Run cleanup every minute to keep 1-minute OTP storage fresh
setInterval(cleanupExpiredOTPs, 1 * 60 * 1000);

module.exports = {
  generateOTP,
  storeOTP,
  verifyOTP,
  validateVerifiedOTP,
  consumeOTP,
  hasValidOTP,
  getOTPRemainingTime,
  cleanupExpiredOTPs
};
