import { Response } from 'express';
import { validationResult } from 'express-validator';
import { AuthRequest } from '@/types';
import db from '@/config/database';
import AccountingService from '@/services/accounting.service';
import ChartOfAccountsService from '@/services/chartOfAccounts.service';
import logger from '@/utils/logger';

export const getPayments = async (req: AuthRequest, res: Response) => {
  try {
    const companyId = req.params.companyId;
    const { 
      page = 1, 
      limit = 50, 
      type,
      status,
      method,
      from_date,
      to_date,
      search
    } = req.query;
    
    const offset = (parseInt(page as string) - 1) * parseInt(limit as string);
    
    let query = db('payments')
      .leftJoin('customers', function() {
        this.on('payments.entity_id', 'customers.id')
          .andOn('payments.type', db.raw('?', ['customer_payment']));
      })
      .leftJoin('vendors', function() {
        this.on('payments.entity_id', 'vendors.id')
          .andOn('payments.type', db.raw('?', ['vendor_payment']));
      })
      .leftJoin('accounts as bank_accounts', 'payments.bank_account_id', 'bank_accounts.id')
      .where('payments.company_id', companyId)
      .select(
        'payments.*',
        'customers.name as customer_name',
        'vendors.name as vendor_name',
        'bank_accounts.name as bank_account_name',
        'bank_accounts.code as bank_account_code'
      )
      .orderBy('payments.payment_date', 'desc')
      .limit(parseInt(limit as string))
      .offset(offset);
    
    // Convert frontend type filter to database type
    if (type) {
      const dbType = type === 'receipt' ? 'customer_payment' : 'vendor_payment';
      query = query.where('payments.type', dbType);
    }
    
    if (status) {
      query = query.where('payments.status', status);
    }
    
    if (method) {
      query = query.where('payments.method', method);
    }
    
    if (from_date) {
      query = query.where('payments.payment_date', '>=', from_date);
    }
    
    if (to_date) {
      query = query.where('payments.payment_date', '<=', to_date);
    }
    
    if (search) {
      query = query.where(function() {
        this.where('payments.reference', 'ilike', `%${search}%`)
          .orWhere('payments.memo', 'ilike', `%${search}%`)
          .orWhere('customers.name', 'ilike', `%${search}%`)
          .orWhere('vendors.name', 'ilike', `%${search}%`);
      });
    }
    
    const paymentsData = await query;
    
    // Transform payments to match frontend interface
    const payments = paymentsData.map(payment => ({
      id: payment.id,
      type: payment.type === 'customer_payment' ? 'receipt' : 'payment',
      reference: payment.reference || payment.payment_number,
      payment_date: payment.payment_date,
      contact_id: payment.entity_id,
      contact_name: payment.customer_name || payment.vendor_name,
      customer_name: payment.customer_name,
      vendor_name: payment.vendor_name,
      amount: parseFloat(payment.amount),
      payment_method: payment.method,
      account_code: payment.bank_account_code,
      account_name: payment.bank_account_name,
      description: payment.memo,
      status: payment.status,
      bank_reference: payment.reference,
      reconciled: false, // Will be updated when reconciliation is implemented
      created_at: payment.created_at,
      transaction_id: payment.transaction_id
    }));
    
    // Get total count for pagination
    let countQuery = db('payments')
      .where('company_id', companyId)
      .count('* as total');
    
    if (type) {
      const dbType = type === 'receipt' ? 'customer_payment' : 'vendor_payment';
      countQuery = countQuery.where('type', dbType);
    }
    if (status) countQuery = countQuery.where('status', status);
    if (method) countQuery = countQuery.where('method', method);
    if (from_date) countQuery = countQuery.where('payment_date', '>=', from_date);
    if (to_date) countQuery = countQuery.where('payment_date', '<=', to_date);
    
    const [{ total }] = await countQuery;
    
    res.json({
      payments,
      pagination: {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        total: parseInt(total as string),
        pages: Math.ceil(parseInt(total as string) / parseInt(limit as string))
      }
    });
  } catch (error) {
    logger.error('Error fetching payments:', error);
    res.status(500).json({ error: 'Failed to fetch payments' });
  }
};

export const getPayment = async (req: AuthRequest, res: Response) => {
  try {
    const { companyId, paymentId } = req.params;
    
    const payment = await db('payments')
      .leftJoin('customers', 'payments.customer_id', 'customers.id')
      .leftJoin('vendors', 'payments.vendor_id', 'vendors.id')
      .leftJoin('invoices', 'payments.invoice_id', 'invoices.id')
      .leftJoin('bills', 'payments.bill_id', 'bills.id')
      .leftJoin('accounts', 'payments.account_id', 'accounts.id')
      .where('payments.id', paymentId)
      .where('payments.company_id', companyId)
      .select(
        'payments.*',
        'customers.name as customer_name',
        'vendors.name as vendor_name',
        'invoices.invoice_number',
        'bills.bill_number',
        'accounts.name as account_name',
        'accounts.code as account_code'
      )
      .first();
    
    if (!payment) {
      return res.status(404).json({ error: 'Payment not found' });
    }
    
    // Get associated transaction if exists
    let transaction = null;
    if (payment.transaction_id) {
      transaction = await db('transactions')
        .where('id', payment.transaction_id)
        .first();
    }
    
    res.json({
      payment,
      transaction
    });
  } catch (error) {
    logger.error('Error fetching payment:', error);
    res.status(500).json({ error: 'Failed to fetch payment' });
  }
};

export const createPayment = async (req: AuthRequest, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    const companyId = req.params.companyId;
    const userId = req.user?.id;
    const {
      type,
      payment_date,
      amount,
      payment_method,
      account_id,
      customer_id,
      vendor_id,
      invoice_id,
      bill_id,
      description,
      reference,
      bank_reference,
      create_transaction = true
    } = req.body;
    
    // Map frontend type to database type
    const dbType = type === 'receipt' ? 'customer_payment' : 'vendor_payment';
    const entityId = type === 'receipt' ? customer_id : vendor_id;
    
    if (!entityId && !invoice_id && !bill_id) {
      // For general payments without specific entity, we can use a default handling
      // but we need an entity_id for the database constraint
    }
    
    // Get account by ID or code
    let bankAccount: any = null;
    if (account_id) {
      if (account_id.length > 10) {
        // Assume it's a UUID
        bankAccount = await db('accounts')
          .where({ id: account_id, company_id: companyId })
          .first();
      } else {
        // Assume it's an account code
        bankAccount = await db('accounts')
          .where({ code: account_id, company_id: companyId })
          .first();
      }
      
      if (!bankAccount) {
        return res.status(400).json({ error: 'Invalid account specified' });
      }
    }
    
    // Generate payment number
    const lastPayment = await db('payments')
      .where('company_id', companyId)
      .orderBy('payment_number', 'desc')
      .first();
    
    let nextNumber = 1;
    if (lastPayment && lastPayment.payment_number) {
      const matches = lastPayment.payment_number.match(/(\d+)$/);
      if (matches) {
        nextNumber = parseInt(matches[1]) + 1;
      }
    }
    
    const paymentNumber = `PAY-${String(nextNumber).padStart(6, '0')}`;
    const paymentReference = reference || paymentNumber;
    
    const result = await db.transaction(async (trx) => {
      // For general payments without specific customer/vendor, create a temporary entity
      let finalEntityId = entityId;
      
      if (!finalEntityId) {
        // Create a general entity or use company as entity
        finalEntityId = companyId; // Use company ID as fallback
      }
      
      // Create payment record
      const [payment] = await trx('payments').insert({
        company_id: companyId,
        payment_number: paymentNumber,
        type: dbType,
        payment_date: new Date(payment_date),
        amount: parseFloat(amount),
        method: payment_method, // Database field is 'method' not 'payment_method'
        bank_account_id: bankAccount?.id,
        entity_id: finalEntityId,
        reference: paymentReference,
        memo: description,
        status: 'cleared'
      }).returning('*');
      
      let transaction = null;
      
      // Create accounting transaction if requested
      if (create_transaction && bankAccount) {
        let journalEntries = [];
        
        if (type === 'receipt') {
          // Customer payment received - Debit Cash, Credit Revenue
          const revenueAccount = await trx('accounts')
            .where({ company_id: companyId, code: '4000' })
            .first();
          
          if (!revenueAccount) {
            throw new Error('Sales Revenue account (4000) not found');
          }
          
          journalEntries = [
            {
              account_id: bankAccount.id, // Cash/Bank account (debit)
              debit_amount: parseFloat(amount),
              credit_amount: 0,
              description: `Payment received - ${description}`,
              line_number: 1
            },
            {
              account_id: revenueAccount.id, // Revenue account (credit)
              debit_amount: 0,
              credit_amount: parseFloat(amount),
              description: `Revenue from receipt - ${paymentReference}`,
              line_number: 2
            }
          ];
        } else {
          // Payment made - Debit Expense, Credit Cash
          const expenseAccount = await trx('accounts')
            .where({ company_id: companyId, code: '6700' })
            .first();
          
          if (!expenseAccount) {
            throw new Error('General Expense account (6700) not found');
          }
          
          journalEntries = [
            {
              account_id: expenseAccount.id, // Expense account (debit)
              debit_amount: parseFloat(amount),
              credit_amount: 0,
              description: `Expense - ${description}`,
              line_number: 1
            },
            {
              account_id: bankAccount.id, // Cash/Bank account (credit)
              debit_amount: 0,
              credit_amount: parseFloat(amount),
              description: `Payment made - ${paymentReference}`,
              line_number: 2
            }
          ];
        }
        
        // Generate transaction number
        const lastTransaction = await trx('transactions')
          .where('company_id', companyId)
          .orderBy('transaction_number', 'desc')
          .first();
        
        let nextTransactionNumber = 1;
        if (lastTransaction && lastTransaction.transaction_number) {
          const matches = lastTransaction.transaction_number.match(/(\d+)$/);
          if (matches) {
            nextTransactionNumber = parseInt(matches[1]) + 1;
          }
        }
        
        const transactionNumber = `TXN-${String(nextTransactionNumber).padStart(6, '0')}`;
        
        // Create transaction with appropriate type
        const transactionType = type === 'receipt' ? 'deposit' : 'payment';
        const [createdTransaction] = await trx('transactions').insert({
          company_id: companyId,
          transaction_number: transactionNumber,
          reference: paymentReference,
          transaction_date: new Date(payment_date),
          description: `${type === 'receipt' ? 'Receipt' : 'Payment'}: ${description}`,
          total_amount: parseFloat(amount),
          type: transactionType,
          status: 'posted'
        }).returning('*');
        
        // Create transaction entries
        for (const entry of journalEntries) {
          await trx('transaction_entries').insert({
            transaction_id: createdTransaction.id,
            account_id: entry.account_id,
            debit_amount: entry.debit_amount,
            credit_amount: entry.credit_amount,
            description: entry.description,
            line_number: entry.line_number
          });
        }
        
        transaction = createdTransaction;
        
        // Link transaction to payment
        await trx('payments')
          .where('id', payment.id)
          .update({ transaction_id: transaction.id });
      }
      
      return { payment, transaction };
    });
    
    res.status(201).json({
      message: 'Payment recorded successfully',
      payment: result.payment,
      transaction: result.transaction
    });
  } catch (error) {
    logger.error('Error creating payment:', error);
    res.status(500).json({ error: 'Failed to create payment' });
  }
};

export const updatePayment = async (req: AuthRequest, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    const { companyId, paymentId } = req.params;
    const updateData = req.body;
    
    const payment = await db('payments')
      .where({ id: paymentId, company_id: companyId })
      .first();
    
    if (!payment) {
      return res.status(404).json({ error: 'Payment not found' });
    }
    
    if (payment.reconciled) {
      return res.status(400).json({ error: 'Cannot modify reconciled payment' });
    }
    
    const [updatedPayment] = await db('payments')
      .where({ id: paymentId, company_id: companyId })
      .update({
        ...updateData,
        updated_at: new Date()
      })
      .returning('*');
    
    res.json({
      message: 'Payment updated successfully',
      payment: updatedPayment
    });
  } catch (error) {
    logger.error('Error updating payment:', error);
    res.status(500).json({ error: 'Failed to update payment' });
  }
};

export const reconcilePayment = async (req: AuthRequest, res: Response) => {
  try {
    const { companyId, paymentId } = req.params;
    const { bank_transaction_id, reconciled_date } = req.body;
    
    const payment = await db('payments')
      .where({ id: paymentId, company_id: companyId })
      .first();
    
    if (!payment) {
      return res.status(404).json({ error: 'Payment not found' });
    }
    
    await db('payments')
      .where({ id: paymentId, company_id: companyId })
      .update({
        reconciled: true,
        reconciled_date: reconciled_date ? new Date(reconciled_date) : new Date(),
        bank_transaction_id,
        updated_at: new Date()
      });
    
    res.json({ message: 'Payment reconciled successfully' });
  } catch (error) {
    logger.error('Error reconciling payment:', error);
    res.status(500).json({ error: 'Failed to reconcile payment' });
  }
};

export const getPaymentSummary = async (req: AuthRequest, res: Response) => {
  try {
    const companyId = req.params.companyId;
    
    const summary = await db('payments')
      .where('company_id', companyId)
      .select(
        db.raw('COUNT(*) as total_payments'),
        db.raw('SUM(CASE WHEN type = \'customer_payment\' THEN amount ELSE 0 END) as total_receipts'),
        db.raw('SUM(CASE WHEN type = \'vendor_payment\' THEN amount ELSE 0 END) as total_payments_amount'),
        db.raw('COUNT(CASE WHEN status = \'cleared\' THEN 1 ELSE NULL END) as cleared_count'),
        db.raw('SUM(CASE WHEN status = \'pending\' THEN amount ELSE 0 END) as pending_amount'),
        db.raw('COUNT(CASE WHEN status = \'pending\' THEN 1 ELSE NULL END) as pending_count'),
        db.raw('COUNT(*) as unreconciled_count') // For now, all payments are unreconciled
      )
      .first();
    
    res.json({
      summary: {
        total_payments: parseInt(summary.total_payments || '0'),
        total_receipts: parseFloat(summary.total_receipts || '0'),
        total_payments_amount: parseFloat(summary.total_payments_amount || '0'),
        unreconciled_count: parseInt(summary.unreconciled_count || '0'),
        pending_amount: parseFloat(summary.pending_amount || '0'),
        pending_count: parseInt(summary.pending_count || '0')
      }
    });
  } catch (error) {
    logger.error('Error fetching payment summary:', error);
    res.status(500).json({ error: 'Failed to fetch payment summary' });
  }
};