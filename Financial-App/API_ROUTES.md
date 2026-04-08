# Financial AI App - API Routes Reference

## Base URL
```
http://localhost:3001/api/v1
```

## Authentication Required
All routes except `/auth/register` and `/auth/login` require the `Authorization: Bearer <token>` header.

## Working API Routes

### 🔐 Authentication
- `POST /auth/register` - User registration ✅
- `POST /auth/login` - User login ✅  
- `GET /auth/profile` - Get user profile
- `POST /auth/logout` - Logout

### 🏢 Company & User Info
Test with company ID: `f0a13b9d-8d33-4022-bdf3-6f15206e6ee1`

### 📊 Chart of Accounts
- `GET /accounts/categories` - Get account categories ✅
- `GET /accounts/{companyId}/chart` - Get chart of accounts ✅
- `POST /accounts/{companyId}` - Create new account ✅
- `PUT /accounts/{companyId}/{accountId}` - Update account
- `DELETE /accounts/{companyId}/{accountId}` - Deactivate account

### 💰 Transactions  
- `GET /{companyId}/transactions` - Get transactions ✅
- `POST /{companyId}/transactions` - Create transaction
- `GET /{companyId}/transactions/{transactionId}` - Get specific transaction
- `PATCH /{companyId}/transactions/{transactionId}/void` - Void transaction
- `GET /{companyId}/general-ledger` - Get general ledger
- `GET /{companyId}/trial-balance` - Get trial balance
- `GET /{companyId}/accounts/{accountId}/balance` - Get account balance

### 👥 Customers
- `GET /{companyId}/customers` - Get customers ✅
- `POST /{companyId}/customers` - Create customer
- `GET /{companyId}/customers/{customerId}` - Get specific customer
- `PUT /{companyId}/customers/{customerId}` - Update customer
- `DELETE /{companyId}/customers/{customerId}` - Delete customer

### 🏪 Vendors
- `GET /{companyId}/vendors` - Get vendors ✅  
- `POST /{companyId}/vendors` - Create vendor
- `GET /{companyId}/vendors/{vendorId}` - Get specific vendor
- `PUT /{companyId}/vendors/{vendorId}` - Update vendor
- `DELETE /{companyId}/vendors/{vendorId}` - Delete vendor

### 📄 Documents
- `POST /documents/{companyId}/upload` - Upload document
- `GET /documents/{companyId}` - Get documents
- `GET /documents/{companyId}/{documentId}` - Get specific document
- `DELETE /documents/{companyId}/{documentId}` - Delete document

### 🤖 AI Agent
- `POST /ai/{companyId}/analyze-transaction` - Analyze transaction with AI
- `POST /ai/{companyId}/categorize` - Categorize transaction
- `POST /ai/{companyId}/ocr` - Process OCR

### 💳 Bank Sync
- `GET /bank/{companyId}/connections` - Get bank connections
- `POST /bank/{companyId}/connect` - Connect bank account
- `POST /bank/{companyId}/sync` - Sync transactions
- `DELETE /bank/{companyId}/connections/{connectionId}` - Disconnect bank

### 📧 Email
- `POST /email/{companyId}/send-invoice` - Send invoice email
- `POST /email/{companyId}/send-statement` - Send statement email

### 📈 Advanced Reporting
- `GET /reports/{companyId}/financial-metrics` - Get financial metrics
- `GET /reports/{companyId}/cash-flow` - Get cash flow report
- `GET /reports/{companyId}/profit-loss` - Get P&L report
- `GET /reports/{companyId}/balance-sheet` - Get balance sheet

### 💱 Currency
- `GET /currency/supported` - Get supported currencies
- `GET /currency/rates` - Get exchange rates
- `POST /currency/convert` - Convert currency

### 🔧 Tax Agent
- `GET /tax/{companyId}/calculations` - Get tax calculations
- `POST /tax/{companyId}/calculate` - Calculate taxes

## Example Usage

### Register a new user:
```bash
curl -X POST http://localhost:3001/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "password123",
    "first_name": "John",
    "last_name": "Doe", 
    "company_name": "My Company"
  }'
```

### Login:
```bash
curl -X POST http://localhost:3001/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "password123"
  }'
```

### Get chart of accounts:
```bash
curl -X GET "http://localhost:3001/api/v1/accounts/{companyId}/chart" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Create an account:
```bash
curl -X POST "http://localhost:3001/api/v1/accounts/{companyId}" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "account_category_id": "category-uuid",
    "code": "1001",
    "name": "Cash",
    "description": "Cash on hand"
  }'
```

## Important Notes

1. **Company ID Required**: Most routes require the company ID from the user's token
2. **JWT Token**: Include the token from login/register response in Authorization header
3. **Route Structure**: Some routes are mounted under different base paths:
   - `/accounts/*` for account management
   - `/{companyId}/*` for company-specific resources
   - `/auth/*` for authentication

## Test Company
Use this company ID for testing: `f0a13b9d-8d33-4022-bdf3-6f15206e6ee1`

## Database Seeding
Run `npm run db:seed` to populate default account types and categories.

## Status
✅ = Tested and working
📋 = Available but not tested