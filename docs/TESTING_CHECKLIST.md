# Testing Checklist - Billing Application

## Pre-Testing Setup
- [ ] MongoDB is running
- [ ] Backend dependencies installed (`npm install` in backend)
- [ ] Frontend dependencies installed (`npm install` in frontend)
- [ ] Backend running on http://localhost:5000
- [ ] Frontend running on http://localhost:3001

---

## Authentication Testing

### Register New User
- [ ] Navigate to http://localhost:3001
- [ ] Click "Register" link
- [ ] Enter username (e.g., "testuser")
- [ ] Enter email (e.g., "test@example.com")
- [ ] Enter password (min 6 characters)
- [ ] Click "Register"
- [ ] Verify redirected to Dashboard
- [ ] Verify "Welcome, testuser" appears in navbar

### Validation Tests
- [ ] Try registering with empty fields → Error message
- [ ] Try registering with password < 6 characters → Error message
- [ ] Try registering with invalid email → Backend validation
- [ ] Try registering with existing email → Error message

### Login
- [ ] Click "Logout"
- [ ] Click "Login" link
- [ ] Enter registered email
- [ ] Enter correct password
- [ ] Click "Login"
- [ ] Verify redirected to Dashboard

### Invalid Login
- [ ] Try with wrong password → Error message
- [ ] Try with non-existent email → Error message
- [ ] Try with empty fields → Error message

---

## Customer Management Testing

### Add Customer
- [ ] Click "Customers" in navbar
- [ ] Click "Add Customer" button
- [ ] Fill required fields (Name, Email, Phone)
- [ ] Fill optional fields (Address, GST Number)
- [ ] Click "Save"
- [ ] Verify customer appears in table
- [ ] Verify success feedback

### Validation Tests
- [ ] Try adding without Name → Error message
- [ ] Try adding without Email → Error message
- [ ] Try adding without Phone → Error message
- [ ] Try adding with invalid email (e.g., "test") → Error message
- [ ] Try adding invalid phone (e.g., "abc") → Error message
- [ ] Try adding invalid GST (not 15 chars) → Error message

### Edit Customer
- [ ] Click "Edit" on any customer
- [ ] Modify Name field
- [ ] Click "Save"
- [ ] Verify changes appear in table

### Delete Customer
- [ ] Click "Delete" on any customer
- [ ] Confirm deletion dialog
- [ ] Verify customer removed from table

---

## Product Management Testing

### Add Product
- [ ] Click "Products" in navbar
- [ ] Click "Add Product" button
- [ ] Enter Name (e.g., "Laptop")
- [ ] Enter Price (e.g., 50000)
- [ ] Enter GST Rate (default 18%)
- [ ] Enter Description (optional)
- [ ] Click "Save"
- [ ] Verify product appears in table

### Validation Tests
- [ ] Try adding without Name → Error message
- [ ] Try adding without Price → Error message
- [ ] Try adding negative price → Error message
- [ ] Try adding GST > 100% → Error message

### Edit Product
- [ ] Click "Edit" on product
- [ ] Change Price
- [ ] Click "Save"
- [ ] Verify price updated

### Delete Product
- [ ] Click "Delete" on product
- [ ] Confirm deletion
- [ ] Verify removed from table

---

## Invoice Management Testing

### Create Invoice
- [ ] Click "Invoices" in navbar
- [ ] Click "Create Invoice" button
- [ ] Select a customer (dropdown should show customers added)
- [ ] Select a product from dropdown
- [ ] Enter quantity (e.g., 2)
- [ ] Click "Add Item"
- [ ] Verify item added to table
- [ ] Verify totals showing:
  - [ ] Subtotal = price × quantity
  - [ ] GST = subtotal × gst_rate / 100
  - [ ] Total = subtotal + gst

### Multi-Item Invoice
- [ ] Add another product with different GST
- [ ] Verify each item shows correct GST calculation
- [ ] Verify total updated correctly
- [ ] Enter optional due date
- [ ] Enter optional notes
- [ ] Click "Create Invoice"
- [ ] Verify redirected to invoices list

### Validation Tests
- [ ] Try creating without customer selected → Error message
- [ ] Try creating without items → Error message
- [ ] Try adding item without selecting product → Error message
- [ ] Try adding with quantity 0 → Error message

### View Invoices
- [ ] Click "Invoices" in navbar
- [ ] Verify all created invoices listed
- [ ] Verify columns show: Invoice #, Customer, Date, Total, Status
- [ ] Verify status badges displayed with correct color

### Download PDF
- [ ] Click "PDF" button on any invoice
- [ ] Verify PDF downloads
- [ ] Open PDF and verify:
  - [ ] Invoice number correct
  - [ ] Customer details present
  - [ ] Items listed with quantities and prices
  - [ ] GST calculation visible
  - [ ] Total amount correct

### Delete Invoice
- [ ] Click "Delete" on any invoice
- [ ] Confirm deletion
- [ ] Verify invoice removed from list

---

## Dashboard Testing

### Dashboard Stats
- [ ] Click "Dashboard" in navbar
- [ ] Verify stat cards showing:
  - [ ] Customers count
  - [ ] Products count
  - [ ] Invoices count
  - [ ] Total Revenue

### Quick Actions
- [ ] Verify "Create Invoice" link works
- [ ] Verify "Add Customer" link works
- [ ] Verify "Add Product" link works

---

## Navigation Testing

### Navbar Links
- [ ] Click "Billing System" logo → Goes to Dashboard
- [ ] Click "Dashboard" → Dashboard page
- [ ] Click "Customers" → Customers page
- [ ] Click "Products" → Products page
- [ ] Click "Invoices" → Invoices page
- [ ] Navbar visible on all protected pages

### Unauthenticated Access
- [ ] Logout
- [ ] Try accessing /dashboard directly → Redirected to login
- [ ] Try accessing /customers directly → Redirected to login
- [ ] Try accessing /invoices directly → Redirected to login

---

## Error Handling Testing

### API Error Handling
- [ ] Stop MongoDB while app running
- [ ] Try to add customer → Error message appears
- [ ] Try to load invoices → Error message appears
- [ ] Start MongoDB again
- [ ] Operations work again

### Form Error Display
- [ ] Submit form with invalid data
- [ ] Verify error message displayed
- [ ] Fix validation error
- [ ] Form submits successfully

### Token Expiry (Optional - requires token manipulation)
- [ ] Wait 7 days or manually modify token in localStorage
- [ ] Try any operation
- [ ] Verify redirected to login
- [ ] Verify can login again

---

## Responsive Design Testing (Optional)

- [ ] Test on desktop (1920px width)
- [ ] Test on tablet (768px width)
- [ ] Test on mobile (375px width)
- [ ] Verify layout adapts properly
- [ ] Verify all buttons clickable on mobile

---

## Performance Testing (Optional)

- [ ] Create 50+ invoices
- [ ] Verify invoices page loads
- [ ] Create 50+ customers
- [ ] Verify customers page loads
- [ ] Verify PDF download completes
- [ ] Check for memory leaks (no significant increase)

---

## Browser Compatibility (Optional)

- [ ] Test on Chrome
- [ ] Test on Firefox
- [ ] Test on Safari
- [ ] Test on Edge

---

## Final Checks

- [ ] No console errors (F12 → Console tab)
- [ ] No broken links
- [ ] All forms validate properly
- [ ] All error messages are user-friendly
- [ ] Data persists after page refresh
- [ ] Logout clears authentication
- [ ] PDF downloads work
- [ ] Images/icons load properly

---

## Sign-Off

- [ ] All tests passed
- [ ] Ready for production
- [ ] No critical bugs found
- [ ] User experience acceptable

**Test Date**: _______________
**Tester Name**: _______________
**Notes**: _________________________________________________
