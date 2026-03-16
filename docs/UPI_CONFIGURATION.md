# UPI QR Code Configuration Guide

## Overview

This application generates **dynamic QR codes** for UPI payments based on the selected subscription plan. The QR codes contain UPI payment information that automatically adjusts the amount based on the plan chosen by the user.

## Current Configuration

### Plan Pricing
- **Medium Plan**: ₹1/month
- **Pro Plan**: ₹3/month

### How It Works

1. When a user selects a plan during registration or upgrade, a QR code is generated dynamically
2. The QR code contains:
   - Your UPI ID (payee address)
   - Your merchant/business name
   - The exact amount for the selected plan
   - Currency (INR)
3. Users can scan the QR code with any UPI app (GPay, PhonePe, Paytm, BHIM, etc.)
4. The payment app automatically pre-fills the amount and merchant details

## Updating Your UPI Details

### Step 1: Locate the Configuration File

Open the file: `frontend/src/config/upiConfig.js`

### Step 2: Update Your Details

```javascript
export const UPI_CONFIG = {
  // Replace with YOUR actual UPI ID
  upiId: 'yourusername@paytm',  // Example: 'store@paytm', 'merchant@upi'
  
  // Replace with YOUR merchant/business name
  merchantName: 'Your Actual Store Name',
  
  // Keep as INR (unless operating in different currency)
  currency: 'INR'
};
```

### Step 3: Verify Plan Amounts (Optional)

If you want to change the plan prices, update:

```javascript
export const PLAN_AMOUNTS = {
  medium: 199,  // Change this amount
  pro: 399      // Change this amount
};
```

### Step 4: Save and Restart

After making changes:
1. Save the file
2. Restart your React development server
3. Test by selecting a plan and checking the generated QR code

## Testing the QR Codes

### Test on Registration Page

1. Go to `/register`
2. Fill in the registration form
3. Select either **Medium** or **Pro** plan
4. Click "Register"
5. You'll be redirected to `/payment` page
6. Scan the QR code with a UPI app
7. Verify the amount is correct (₹1 or ₹3)

### Test on Subscription Page

1. Login to the application
2. Go to `/subscription`
3. Click "Upgrade to Medium" or "Upgrade to Pro"
4. A modal appears with the QR code
5. Scan and verify the amount

## Where QR Codes Are Used

The dynamic QR codes appear in two places:

1. **Registration Payment Page** (`/payment`)
   - Shown after user completes registration with a paid plan
   - Amount based on selected plan (Medium = ₹1, Pro = ₹3)

2. **Subscription Upgrade Modal** (`/subscription`)
   - Shown when logged-in user upgrades their plan
   - Amount based on selected plan

## UPI Payment URL Format

The QR codes encode a UPI deep link in this format:

```
upi://pay?pa=YOUR_UPI_ID&pn=YOUR_MERCHANT_NAME&am=AMOUNT&cu=INR
```

Parameters:
- `pa` = Payee Address (your UPI ID)
- `pn` = Payee Name (your merchant name, URL encoded)
- `am` = Amount (automatically set based on plan)
- `cu` = Currency (INR for Indian Rupees)

## Security Notes

⚠️ **Important**: 
- Never commit sensitive UPI credentials to public repositories
- The UPI ID in the QR code is visible to users (this is normal)
- Verify payments on your UPI app before activating subscriptions
- Consider using environment variables for production deployments

## Supported UPI Apps

The generated QR codes work with all major UPI apps:
- Google Pay (GPay)
- PhonePe
- Paytm
- BHIM
- Amazon Pay
- Any other UPI-enabled app

## Troubleshooting

### QR Code Not Scanning
- Ensure your UPI ID is in correct format (username@bank)
- Check that merchant name doesn't contain special characters
- Verify the amount is a valid number

### Amount Not Pre-filling
- Confirm the `am` parameter contains only numbers (no ₹ symbol)
- Check that PLAN_AMOUNTS values are numbers, not strings

### Different Amount Showing
- Verify you saved changes to `upiConfig.js`
- Restart the React server after making changes
- Clear browser cache if needed

## Additional Customization

### Adding More Plans

If you add new plans, update `PLAN_AMOUNTS`:

```javascript
export const PLAN_AMOUNTS = {
  medium: 199,
  pro: 399,
  enterprise: 999  // New plan
};
```

### Changing Currency

For non-INR currencies, update:

```javascript
export const UPI_CONFIG = {
  // ...
  currency: 'USD'  // or 'EUR', etc.
};
```

Note: UPI is primarily for Indian Rupees (INR). For international payments, consider integrating other payment gateways.

## Support

If you have questions about UPI configuration:
1. Check your UPI app for your correct UPI ID format
2. Contact your bank for UPI integration support
3. Refer to NPCI UPI documentation: https://www.npci.org.in/what-we-do/upi

---

**Last Updated**: February 2026  
**Version**: 1.0
