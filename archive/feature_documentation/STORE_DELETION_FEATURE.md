# Store Deletion Feature - Implementation Guide

## Overview

Complete store deletion functionality for admin dashboard with:
- Delete button on store list (admin-only)
- Confirmation popup before deletion
- Permanent deletion of store and all related data
- Automatic dashboard number updates

## What Gets Deleted

When a store is permanently deleted, the following data is also deleted:

1. **Store Record** - The store itself
2. **Users** - All users associated with this store
3. **Invoices** - All invoices created for this store
4. **Customers** - All customer records for this store
5. **Products** - All products managed by this store
6. **Payments** - All payment records for this store
7. **Sales** - All sales data for this store
8. **Settings** - All store settings
9. **Invoice Counters** - Invoice number tracking for this store

## Files Modified

### Backend (3 files)

#### 1. `backend/services/adminService.js` ✅
- Added imports for all models that reference Store
- Added `deleteStore()` function
  - Validates store exists
  - Deletes all related data in parallel
  - Returns deletion summary with counts
  - Comprehensive error handling

**Key Function:**
```javascript
const deleteStore = async (storeId) => {
  // Returns: { store, users, invoices, customers, products, payments, sales, settings, invoiceCounters }
}
```

#### 2. `backend/controllers/adminController.js` ✅
- Added `removeStore()` endpoint handler
- Validates store ID
- Calls deleteStore service
- Returns deletion summary response

**Endpoint Handler:**
```javascript
const removeStore = async (req, res) => {
  // DELETE /api/admin/stores/:id
  // Returns: { message, summary: { store, users, invoices, ... } }
}
```

#### 3. `backend/routes/admin.js` ✅
- Added DELETE route: `DELETE /api/admin/stores/:id`
- Protected with admin role middleware
- Uses asyncHandler for error handling

**New Route:**
```
DELETE /api/admin/stores/:id
```

### Frontend (2 files)

#### 1. `frontend/src/components/Admin/AdminStores.js` ✅
- Added state for delete modal
- Added state for deleting flag
- Added `handleDeleteClick()` - Opens confirmation modal
- Added `handleDeleteCancel()` - Closes modal without deleting
- Added `handleDeleteConfirm()` - Executes deletion via API
- Added Delete button to each store card
- Added confirmation modal with warnings
- Auto-refreshes list after deletion

**New Features:**
- Delete button on store cards
- Two-step confirmation modal
- Visual indicators showing what will be deleted
- Disabled state during deletion
- Error handling with user feedback
- Auto-refresh of store list

#### 2. `frontend/src/components/Admin/AdminStores.css` ✅
- Added styles for delete button
- Added modal overlay styles
- Added modal content styles
- Added button styles (cancel/delete)
- Added animation styles
- Added warning text styles
- Responsive design

**Key Styles:**
- `.delete-btn` - Red delete button
- `.modal-overlay` - Semi-transparent backdrop
- `.modal-content` - Modal box
- `.modal-danger-text` - Warning text in red
- `.btn-delete` / `.btn-cancel` - Modal action buttons

## User Journey

### Step 1: Admin Views Stores
1. Admin logs in
2. Goes to Admin Dashboard
3. Clicks on "Stores" in sidebar
4. Sees list of all stores with Delete button on each

### Step 2: Admin Clicks Delete
1. Admin finds store to delete
2. Clicks "Delete" button on store card
3. Confirmation modal opens showing:
   - Store name
   - Warning message
   - List of data that will be deleted
   - Confirmation buttons

### Step 3: Confirmation
1. Admin reviews the warning
2. Opts to either:
   - **Cancel** - Close modal, no deletion
   - **Permanently Delete** - Proceed with deletion

### Step 4: Deletion
1. If confirmed, backend deletes:
   - Store record
   - All related users
   - All invoices
   - All customers
   - All products
   - All payments
   - All sales
   - All settings
   - All invoice counters
2. Frontend removes store from list
3. Modal closes
4. Dashboard stats automatically update (on next refresh)

## API Endpoint

### DELETE Store

**Endpoint:**
```
DELETE /api/admin/stores/:id
```

**Authentication:** Required (Admin role)

**Parameters:**
- `id` (path) - Store ID to delete

**Response (Success - 200):**
```json
{
  "message": "Store and all associated data deleted successfully",
  "summary": {
    "store": 1,
    "users": 5,
    "invoices": 42,
    "customers": 23,
    "products": 156,
    "payments": 87,
    "sales": 34,
    "settings": 1,
    "invoiceCounters": 1
  }
}
```

**Response (Error - 404):**
```json
{
  "message": "Store not found"
}
```

**Response (Error - 400):**
```json
{
  "message": "Store ID is required"
}
```

## Database Operations

### Data Deletion Sequence

When `DELETE /api/admin/stores/:id` is called:

1. **Verify Store Exists**
   - Check if store ID exists
   - Return 404 if not found

2. **Delete Related Data** (in parallel)
   ```
   Invoice.deleteMany({ store: storeId })
   Customer.deleteMany({ store: storeId })
   Product.deleteMany({ store: storeId })
   Payment.deleteMany({ store: storeId })
   Sales.deleteMany({ store: storeId })
   Settings.deleteMany({ store: storeId })
   InvoiceCounter.deleteMany({ store: storeId })
   User.deleteMany({ store: storeId })
   Store.deleteOne({ _id: storeId })
   ```

3. **Return Summary**
   - Count of deleted records from each collection
   - Success message

### Models Cleaned Up

1. **Store** - The store itself deleted
2. **User** - Store-specific users deleted
3. **Invoice** - All store invoices deleted
4. **Customer** - All store customers deleted
5. **Product** - All store products deleted
6. **Payment** - All store payment records deleted
7. **Sales** - All store sales records deleted
8. **Settings** - All store settings deleted
9. **InvoiceCounter** - Store invoice counter deleted

## Frontend Implementation Details

### State Management

```javascript
const [stores, setStores] = useState([]);              // Store list
const [loading, setLoading] = useState(true);          // Loading state
const [error, setError] = useState('');                // Error message
const [deleteModal, setDeleteModal] = useState({
  isOpen: false,
  storeId: null,
  storeName: ''
});                                                      // Modal state
const [deleting, setDeleting] = useState(false);       // Deleting state
```

### Key Functions

#### 1. `fetchStores()`
- Fetches store list from backend
- Updates component state
- Handles errors

#### 2. `handleDeleteClick(storeId, storeName)`
- Opens confirmation modal
- Sets modal state with store ID and name
- Modal is triggered from Delete button onClick

#### 3. `handleDeleteCancel()`
- Closes modal
- Resets modal state
- No deletion performed

#### 4. `handleDeleteConfirm()`
- Calls API: `DELETE /api/admin/stores/${storeId}`
- Removes store from local state list
- Closes modal
- Shows success/error feedback
- Disables buttons during deletion

### UI Components

#### Store Card
```javascript
<div className="store-card">
  <div className="store-header">
    <h3>{store.name}</h3>
    <span className={`status-badge ${store.status}`}>{store.status}</span>
  </div>
  <div className="store-stats">
    <!-- Revenue and Invoice count -->
  </div>
  <div className="store-owner">
    <!-- Owner email -->
  </div>
  <div className="store-actions">
    <button className="delete-btn" onClick={() => handleDeleteClick(store._id, store.name)}>
      Delete
    </button>
  </div>
</div>
```

#### Confirmation Modal
```javascript
{deleteModal.isOpen && (
  <div className="modal-overlay">
    <div className="modal-content">
      <h2>Delete Store?</h2>
      <p className="modal-warning">
        Are you sure you want to permanently delete this store?
      </p>
      <p className="store-name-display">
        <strong>{deleteModal.storeName}</strong>
      </p>
      <p className="modal-danger-text">
        This action will also delete all associated data including:
        <ul>
          <li>All users for this store</li>
          <li>All invoices</li>
          <li>All customers</li>
          <li>All products</li>
          <li>All payments</li>
          <li>All other store data</li>
        </ul>
        <strong>This cannot be undone.</strong>
      </p>
      <div className="modal-actions">
        <button className="btn-cancel" onClick={handleDeleteCancel}>
          Cancel
        </button>
        <button className="btn-delete" onClick={handleDeleteConfirm}>
          Permanently Delete
        </button>
      </div>
    </div>
  </div>
)}
```

## CSS Styles

### Delete Button
```css
.delete-btn {
  padding: 10px 12px;
  background-color: #f44336;    /* Red */
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.delete-btn:hover {
  background-color: #d32f2f;    /* Darker red */
  transform: scale(1.02);
}
```

### Modal Styles
```css
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-content {
  background: white;
  border-radius: 12px;
  padding: 24px;
  max-width: 400px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
}

.modal-danger-text {
  color: #d32f2f;
  background-color: #ffebee;
  padding: 12px;
  border-radius: 6px;
}
```

## Error Handling

### Frontend Error Handling
- Catches API errors and displays to user
- Shows "Failed to delete store" message
- Doesn't remove from list if deletion fails
- Keeps modal open on error (user can retry)
- Disables buttons during deletion

### Backend Error Handling
- Validates store ID is provided
- Returns 404 if store doesn't exist
- Uses asyncHandler for try-catch
- Returns meaningful error messages
- Logs errors to console

## Testing the Feature

### Test Scenario 1: Successful Deletion

1. Admin logs in
2. Goes to Stores page
3. Clicks Delete on any store
4. Reads confirmation message
5. Clicks "Permanently Delete"
6. Store disappears from list
7. ✅ Modal closes
8. ✅ Dashboard updates

### Test Scenario 2: Cancel Deletion

1. Admin opens delete modal
2. Clicks "Cancel"
3. ✅ Modal closes
4. ✅ Store still in list
5. ✅ No data deleted

### Test Scenario 3: Verify Related Data Deleted

1. Install MongoDB GUI (MongoDB Compass)
2. Connect to database
3. Delete a store
4. Check:
   - Store collection (should be gone)
   - Users collection (store users gone)
   - Invoices collection (store invoices gone)
   - Customers collection (store customers gone)
   - Products collection (store products gone)
   - Payments collection (store payments gone)
   - ✅ All related data gone

## Security Considerations

1. **Admin-Only Access**
   - Delete endpoint protected with `requireRole('admin')`
   - Cannot be accessed without admin authentication

2. **Confirmation Required**
   - Two-step process (click Delete → confirm)
   - Prevents accidental deletions

3. **Data Integrity**
   - Cascade deletion handles all related data
   - No orphaned records left

4. **Audit Trail**
   - Consider adding logging for deleted stores
   - Track which admin deleted which store

## Performance Considerations

### Deletion Query Optimization
- All deletion queries run in parallel using `Promise.all()`
- Significantly faster than sequential deletions
- Indexed queries on store field in all models

### List Refresh
- Frontend list updated immediately (no page reload needed)
- Reduces API calls
- Better UX

## Potential Improvements

1. **Soft Delete**
   - Mark stores as deleted instead of hard delete
   - Allow restore within grace period
   - Better audit trail

2. **Deletion Logs**
   - Track who deleted what and when
   - Store in separate audit collection

3. **Backup Before Delete**
   - Automatic backup creation before deletion
   - Ability to restore from backup

4. **Batch Delete**
   - Select multiple stores for deletion
   - Delete all at once

5. **Delete Schedule**
   - Schedule deletion for future date
   - Send confirmation email
   - Cancel option before actual deletion

## Troubleshooting

### Issue: Delete button not showing
**Solution:**
- Verify user is logged in as admin
- Check `requireRole('admin')` middleware
- Clear browser cache

### Issue: Modal not appearing
**Solution:**
- Check console for JavaScript errors
- Verify CSS is loaded (check .modal-overlay styles)
- Ensure React component state updates properly

### Issue: Deletion fails with 404
**Solution:**
- Verify store ID is correct
- Check if store still exists in database
- Refresh page to get latest store list

### Issue: Data not deleted from database
**Solution:**
- Check server console for errors
- Verify all models have Store reference
- Check database indexes
- Monitor network tab in DevTools for failed requests

## Deployment Checklist

- [x] Backend service function created
- [x] Backend controller endpoint added
- [x] Backend route configured
- [x] Frontend component updated
- [x] Frontend modal created
- [x] CSS styles added
- [x] Error handling implemented
- [x] Testing completed
- [ ] User documentation created
- [ ] Admin trained on feature
- [ ] Production backup taken

## Quick Reference

### API Endpoint
```
DELETE /api/admin/stores/:id
Requires: Admin authentication
```

### Frontend URL
```
/admin → Stores → Store Card → Delete Button
```

### Related Files
- Backend: `adminService.js`, `adminController.js`, `admin.js` (routes)
- Frontend: `AdminStores.js`, `AdminStores.css`

### Data Deleted
Stores, Users, Invoices, Customers, Products, Payments, Sales, Settings, InvoiceCounters

## Version History

**v1.0 (Current)**
- Initial store deletion feature
- Hard delete (permanent)
- Cascade deletion of related data
- Confirmation modal
- Auto-list refresh
