import { Response } from 'express';
import { validationResult } from 'express-validator';
import { AuthRequest } from '@/types';
import db from '@/config/database';
import AccountingService from '@/services/accounting.service';
import ChartOfAccountsService from '@/services/chartOfAccounts.service';
import { emailService } from '@/services/email.service';
import logger from '@/utils/logger';

export const getInvoices = async (req: AuthRequest, res: Response) => {
  try {
    const companyId = req.params.companyId;
    const { 
      page = 1, 
      limit = 50, 
      status,
      customer_id,
      from_date,
      to_date,
      overdue_only = 'false'
    } = req.query;
    
    const offset = (parseInt(page as string) - 1) * parseInt(limit as string);
    
    let query = db('invoices')
      .join('customers', 'invoices.customer_id', 'customers.id')
      .where('invoices.company_id', companyId)
      .select(
        'invoices.*',
        'customers.name as customer_name',
        'customers.customer_number',
        'customers.email as customer_email',
        'customers.phone as customer_phone',
        'customers.billing_address as customer_address',
        'customers.billing_city as customer_city',
        'customers.billing_state as customer_state',
        'customers.billing_zip as customer_zip'
      )
      .orderBy('invoices.invoice_date', 'desc')
      .limit(parseInt(limit as string))
      .offset(offset);
    
    // Apply filters
    if (status) {
      query = query.where('invoices.status', status);
    }
    
    if (customer_id) {
      query = query.where('invoices.customer_id', customer_id);
    }
    
    if (from_date) {
      query = query.where('invoices.invoice_date', '>=', from_date);
    }
    
    if (to_date) {
      query = query.where('invoices.invoice_date', '<=', to_date);
    }
    
    if (overdue_only === 'true') {
      query = query.where('invoices.due_date', '<', new Date())
        .where('invoices.amount_due', '>', 0);
    }
    
    const invoices = await query;
    
    // Get line items for each invoice
    for (const invoice of invoices) {
      const lineItems = await db('invoice_line_items')
        .where({ invoice_id: invoice.id })
        .select('*');
      invoice.line_items = lineItems;
    }
    
    // Get total count for pagination
    let countQuery = db('invoices')
      .where('company_id', companyId)
      .count('* as total');
    
    if (status) countQuery = countQuery.where('status', status);
    if (customer_id) countQuery = countQuery.where('customer_id', customer_id);
    if (from_date) countQuery = countQuery.where('invoice_date', '>=', from_date);
    if (to_date) countQuery = countQuery.where('invoice_date', '<=', to_date);
    if (overdue_only === 'true') {
      countQuery = countQuery.where('due_date', '<', new Date())
        .where('amount_due', '>', 0);
    }
    
    const [{ total }] = await countQuery;
    
    res.json({
      invoices,
      pagination: {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        total: parseInt(total as string),
        pages: Math.ceil(parseInt(total as string) / parseInt(limit as string))
      }
    });
  } catch (error) {
    logger.error('Error fetching invoices:', error);
    res.status(500).json({ error: 'Failed to fetch invoices' });
  }
};

export const getInvoice = async (req: AuthRequest, res: Response) => {
  try {
    const { companyId, invoiceId } = req.params;
    
    const invoice = await db('invoices')
      .join('customers', 'invoices.customer_id', 'customers.id')
      .where('invoices.id', invoiceId)
      .where('invoices.company_id', companyId)
      .select(
        'invoices.*',
        'customers.name as customer_name',
        'customers.customer_number',
        'customers.email as customer_email',
        'customers.phone as customer_phone',
        'customers.billing_address',
        'customers.billing_city',
        'customers.billing_state',
        'customers.billing_zip'
      )
      .first();
    
    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found' });
    }
    
    // Get line items for the invoice
    const lineItems = await db('invoice_line_items')
      .where({ invoice_id: invoiceId })
      .select('*');
    invoice.line_items = lineItems;
    
    // Get associated transaction if exists
    let transaction = null;
    if (invoice.transaction_id) {
      transaction = await db('transactions')
        .where('id', invoice.transaction_id)
        .first();
    }
    
    res.json({
      invoice,
      transaction
    });
  } catch (error) {
    logger.error('Error fetching invoice:', error);
    res.status(500).json({ error: 'Failed to fetch invoice' });
  }
};

export const createInvoice = async (req: AuthRequest, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    const companyId = req.params.companyId;
    const userId = req.user?.id;
    const {
      customer_id,
      invoice_date,
      due_date,
      description,
      terms,
      line_items,
      tax_rate = 0,
      discount_amount = 0,
      create_transaction = true
    } = req.body;
    
    // Validate customer exists
    const customer = await db('customers')
      .where({ id: customer_id, company_id: companyId })
      .first();
    
    if (!customer) {
      return res.status(400).json({ error: 'Customer not found' });
    }
    
    // Calculate totals
    const subtotal = line_items.reduce((sum: number, item: any) => 
      sum + (item.quantity * item.unit_price), 0);
    const discountAmount = Math.abs(discount_amount) || 0; // Ensure positive
    const taxAmount = (subtotal - discountAmount) * (tax_rate / 100);
    const totalAmount = subtotal - discountAmount + taxAmount;
    
    // Generate invoice number
    const lastInvoice = await db('invoices')
      .where('company_id', companyId)
      .orderBy('invoice_number', 'desc')
      .first();
    
    const nextNumber = lastInvoice 
      ? parseInt(lastInvoice.invoice_number.replace(/\D/g, '')) + 1 
      : 1;
    
    const invoiceNumber = `INV-${nextNumber.toString().padStart(6, '0')}`;
    
    const result = await db.transaction(async (trx) => {
      // Create invoice
      const [invoice] = await trx('invoices').insert({
        company_id: companyId,
        customer_id,
        invoice_number: invoiceNumber,
        invoice_date: new Date(invoice_date + 'T12:00:00'),
        due_date: new Date(due_date + 'T12:00:00'),
        description,
        terms,
        subtotal,
        discount_amount: discountAmount,
        tax_amount: taxAmount,
        total_amount: totalAmount,
        amount_due: totalAmount,
        status: 'draft'
      }).returning('*');
      
      // Store line items
      if (line_items && line_items.length > 0) {
        const lineItemsData = line_items.map((item: any) => ({
          invoice_id: invoice.id,
          description: item.description,
          quantity: parseFloat(item.quantity) || 1,
          unit_price: parseFloat(item.unit_price) || 0,
          total: (parseFloat(item.quantity) || 1) * (parseFloat(item.unit_price) || 0)
        }));
        
        await trx('invoice_line_items').insert(lineItemsData);
      }
      
      let transaction = null;
      
      // Create accounting transaction if requested
      if (create_transaction) {
        const systemAccounts = await ChartOfAccountsService.getSystemAccounts(companyId);
        
        if (!systemAccounts['1100'] || !systemAccounts['4000']) {
          throw new Error('Required accounts not found (Accounts Receivable or Sales Revenue)');
        }
        
        const journalEntries = [
          {
            account_id: systemAccounts['1100'].id, // Accounts Receivable
            debit_amount: totalAmount,
            credit_amount: 0,
            description: `Invoice ${invoiceNumber} - ${customer.name}`,
            entity_id: customer_id,
            entity_type: 'customer'
          },
          {
            account_id: systemAccounts['4000'].id, // Sales Revenue
            debit_amount: 0,
            credit_amount: subtotal,
            description: `Sales revenue from invoice ${invoiceNumber}`
          }
        ];
        
        // Add discount entry if applicable
        if (discountAmount > 0) {
          // Find an existing discount account (try multiple names)
          let discountAccount = await db('accounts')
            .where('company_id', companyId)
            .where(builder => {
              builder.where('name', 'ilike', '%discount%')
                .orWhere('name', 'ilike', '%allowance%')
                .orWhere('name', 'Sales Discounts')
                .orWhere('name', 'Sales Returns and Allowances');
            })
            .first();
            
          if (!discountAccount) {
            // Create a sales discount account if it doesn't exist
            const discountCategory = await db('account_categories')
              .join('account_types', 'account_categories.account_type_id', 'account_types.id')
              .where('account_types.name', 'Revenue')
              .where('account_categories.name', 'like', '%Revenue%')
              .first();
              
            if (discountCategory) {
              // Find next available code in 4200 series
              const existingCodes = await db('accounts')
                .where('company_id', companyId)
                .where('code', 'like', '42%')
                .select('code');
              
              const usedCodes = existingCodes.map(acc => parseInt(acc.code));
              let nextCode = 4200;
              while (usedCodes.includes(nextCode)) {
                nextCode++;
              }
              
              [discountAccount] = await db('accounts').insert({
                company_id: companyId,
                account_category_id: discountCategory.id,
                name: 'Sales Discounts',
                code: nextCode.toString(),
                description: 'Discounts given on sales',
                normal_balance: 'debit',
                is_active: true,
                is_system_account: false
              }).returning('*');
            }
          }
          
          if (discountAccount) {
            journalEntries.push({
              account_id: discountAccount.id,
              debit_amount: discountAmount,
              credit_amount: 0,
              description: `Sales discount on invoice ${invoiceNumber}`
            });
          }
        }
        
        // Add tax entry if applicable
        if (taxAmount > 0) {
          const salesTaxAccount = await db('accounts')
            .where({ company_id: companyId, name: 'Sales Tax Payable' })
            .first();
          
          if (salesTaxAccount) {
            journalEntries.push({
              account_id: salesTaxAccount.id,
              debit_amount: 0,
              credit_amount: taxAmount,
              description: `Sales tax on invoice ${invoiceNumber}`
            });
          }
        }
        
        const transactionData = {
          company_id: companyId,
          transaction_date: new Date(invoice_date + 'T12:00:00'),
          description: `Invoice ${invoiceNumber} - ${customer.name}`,
          type: 'invoice' as const,
          entries: journalEntries,
          created_by: userId,
          reference: invoiceNumber
        };
        
        logger.info('Creating accounting transaction for invoice', {
          invoiceNumber,
          companyId,
          totalAmount,
          systemAccounts: Object.keys(systemAccounts)
        });

        const transactionResult = await AccountingService.createTransaction(transactionData);
        
        if (transactionResult.success) {
          transaction = transactionResult.transaction?.transaction;
          
          logger.info('Transaction created successfully', {
            transactionId: transaction.id,
            invoiceNumber
          });
          
          // Link transaction to invoice
          await trx('invoices')
            .where('id', invoice.id)
            .update({ transaction_id: transaction.id });
        } else {
          logger.error('Failed to create accounting transaction for invoice', {
            invoiceNumber,
            errors: transactionResult.errors,
            transactionData
          });
          throw new Error(`Failed to create accounting transaction: ${transactionResult.errors?.join(', ')}`);
        }
      }
      
      return { invoice, transaction };
    });
    
    res.status(201).json({
      message: 'Invoice created successfully',
      invoice: result.invoice,
      transaction: result.transaction
    });
  } catch (error) {
    logger.error('Error creating invoice:', {
      error: error instanceof Error ? error.message : error,
      stack: error instanceof Error ? error.stack : undefined,
      companyId: req.params.companyId,
      requestBody: req.body
    });
    res.status(500).json({ 
      error: 'Failed to create invoice',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

export const updateInvoice = async (req: AuthRequest, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    const { companyId, invoiceId } = req.params;
    const updateData = req.body;
    
    const invoice = await db('invoices')
      .where({ id: invoiceId, company_id: companyId })
      .first();
    
    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found' });
    }
    
    if (invoice.status === 'paid') {
      return res.status(400).json({ error: 'Cannot modify paid invoice' });
    }
    
    // Update line items if provided
    if (updateData.line_items) {
      await db.transaction(async (trx) => {
        // Delete existing line items
        await trx('invoice_line_items').where({ invoice_id: invoiceId }).del();
        
        // Insert new line items
        if (updateData.line_items.length > 0) {
          const lineItemsData = updateData.line_items.map((item: any) => ({
            invoice_id: invoiceId,
            description: item.description,
            quantity: parseFloat(item.quantity) || 1,
            unit_price: parseFloat(item.unit_price) || 0,
            total: (parseFloat(item.quantity) || 1) * (parseFloat(item.unit_price) || 0)
          }));
          
          await trx('invoice_line_items').insert(lineItemsData);
        }
      });
      
      // Recalculate totals
      const subtotal = updateData.line_items.reduce((sum: number, item: any) => 
        sum + (item.quantity * item.unit_price), 0);
      const discountAmount = Math.abs(updateData.discount_amount || 0);
      const taxAmount = (subtotal - discountAmount) * ((updateData.tax_rate || 0) / 100);
      const totalAmount = subtotal - discountAmount + taxAmount;
      
      updateData.subtotal = subtotal;
      updateData.tax_amount = taxAmount;
      updateData.total_amount = totalAmount;
      
      // Update amount due if no payments made
      if (parseFloat(invoice.amount_paid || 0) === 0) {
        updateData.amount_due = totalAmount;
      } else {
        updateData.amount_due = totalAmount - parseFloat(invoice.amount_paid || 0);
      }
    }
    
    // Recalculate totals if discount_amount or tax_rate changed (without line items)
    if (!updateData.line_items && (updateData.discount_amount !== undefined || updateData.tax_rate !== undefined)) {
      const currentSubtotal = parseFloat(invoice.subtotal);
      const discountAmount = Math.abs(updateData.discount_amount !== undefined ? updateData.discount_amount : 0);
      const taxRate = updateData.tax_rate !== undefined ? updateData.tax_rate : (invoice.tax_amount ? parseFloat(invoice.tax_amount) / currentSubtotal * 100 : 0);
      
      const taxAmount = (currentSubtotal - discountAmount) * (taxRate / 100);
      const totalAmount = currentSubtotal - discountAmount + taxAmount;
      
      updateData.tax_amount = taxAmount;
      updateData.total_amount = totalAmount;
      
      // Update amount due if no payments made
      if (parseFloat(invoice.amount_paid || 0) === 0) {
        updateData.amount_due = totalAmount;
      } else {
        updateData.amount_due = totalAmount - parseFloat(invoice.amount_paid || 0);
      }
    }
    
    // Only include fields that exist in the invoices table
    const allowedFields = ['customer_id', 'invoice_date', 'due_date', 'description', 'terms', 'subtotal', 'tax_amount', 'total_amount', 'amount_due', 'status', 'discount_amount'];
    const invoiceUpdateData = Object.keys(updateData)
      .filter(key => allowedFields.includes(key))
      .reduce((obj, key) => {
        obj[key] = updateData[key];
        return obj;
      }, {} as any);
    
    const [updatedInvoice] = await db('invoices')
      .where({ id: invoiceId, company_id: companyId })
      .update({
        ...invoiceUpdateData,
        updated_at: new Date()
      })
      .returning('*');
    
    res.json({
      message: 'Invoice updated successfully',
      invoice: updatedInvoice
    });
  } catch (error) {
    logger.error('Error updating invoice:', error);
    res.status(500).json({ error: 'Failed to update invoice' });
  }
};

export const sendInvoice = async (req: AuthRequest, res: Response) => {
  try {
    const { companyId, invoiceId } = req.params;
    
    const invoice = await db('invoices')
      .where({ id: invoiceId, company_id: companyId })
      .first();
    
    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found' });
    }
    
    if (invoice.status !== 'draft') {
      return res.status(400).json({ error: 'Only draft invoices can be sent' });
    }
    
    // Update invoice status
    await db('invoices')
      .where({ id: invoiceId, company_id: companyId })
      .update({ 
        status: 'sent',
        sent_at: new Date(),
        updated_at: new Date()
      });
    
    // Get customer and company information for email
    const customer = await db('customers')
      .where({ id: invoice.customer_id, company_id: companyId })
      .first();

    const company = await db('companies')
      .where({ id: companyId })
      .first();

    const lineItems = await db('invoice_line_items')
      .where({ invoice_id: invoiceId })
      .select('*');

    if (customer && customer.email) {
      // Send invoice email
      const emailSent = await emailService.sendInvoice({
        invoice_number: invoice.invoice_number,
        customer_name: customer.name,
        customer_email: customer.email,
        company_name: company?.name || 'Your Company',
        total_amount: parseFloat(invoice.total_amount),
        due_date: invoice.due_date,
        line_items: lineItems.map(item => ({
          description: item.description,
          quantity: item.quantity,
          unit_price: parseFloat(item.unit_price),
          total: parseFloat(item.total)
        }))
      });

      if (emailSent) {
        logger.info(`Invoice ${invoiceId} emailed successfully to ${customer.email}`);
        res.json({ 
          message: 'Invoice sent successfully',
          email_sent: true,
          recipient: customer.email
        });
      } else {
        logger.warn(`Invoice ${invoiceId} marked as sent but email failed to ${customer.email}`);
        res.json({ 
          message: 'Invoice marked as sent but email delivery failed',
          email_sent: false
        });
      }
    } else {
      logger.info(`Invoice ${invoiceId} marked as sent (no customer email available)`);
      res.json({ 
        message: 'Invoice marked as sent (no customer email available)',
        email_sent: false
      });
    }
  } catch (error) {
    logger.error('Error sending invoice:', error);
    res.status(500).json({ error: 'Failed to send invoice' });
  }
};

export const voidInvoice = async (req: AuthRequest, res: Response) => {
  try {
    const { companyId, invoiceId } = req.params;
    
    const invoice = await db('invoices')
      .where({ id: invoiceId, company_id: companyId })
      .first();
    
    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found' });
    }
    
    if (invoice.status === 'paid') {
      return res.status(400).json({ error: 'Cannot void paid invoice' });
    }
    
    await db.transaction(async (trx) => {
      // Update invoice status
      await trx('invoices')
        .where({ id: invoiceId, company_id: companyId })
        .update({ 
          status: 'void',
          amount_due: 0,
          updated_at: new Date()
        });
      
      // Void associated transaction if exists
      if (invoice.transaction_id) {
        await trx('transactions')
          .where('id', invoice.transaction_id)
          .update({ 
            status: 'void',
            updated_at: new Date()
          });
      }
    });
    
    res.json({ message: 'Invoice voided successfully' });
  } catch (error) {
    logger.error('Error voiding invoice:', error);
    res.status(500).json({ error: 'Failed to void invoice' });
  }
};

export const getInvoiceSummary = async (req: AuthRequest, res: Response) => {
  try {
    const companyId = req.params.companyId;
    
    const summary = await db('invoices')
      .where('company_id', companyId)
      .select(
        db.raw('COUNT(*) as total_invoices'),
        db.raw('SUM(total_amount) as total_amount'),
        db.raw('SUM(amount_due) as total_outstanding'),
        db.raw('SUM(amount_paid) as total_paid'),
        db.raw('COUNT(CASE WHEN status = \'draft\' THEN 1 END) as draft_count'),
        db.raw('COUNT(CASE WHEN status = \'sent\' THEN 1 END) as sent_count'),
        db.raw('COUNT(CASE WHEN status = \'overdue\' THEN 1 END) as overdue_count'),
        db.raw('COUNT(CASE WHEN status = \'paid\' THEN 1 END) as paid_count'),
        db.raw('COUNT(CASE WHEN due_date < CURRENT_DATE AND amount_due > 0 THEN 1 END) as past_due_count')
      )
      .first();
    
    res.json({
      summary: {
        total_invoices: parseInt(summary.total_invoices),
        total_amount: parseFloat(summary.total_amount || '0'),
        total_outstanding: parseFloat(summary.total_outstanding || '0'),
        total_paid: parseFloat(summary.total_paid || '0'),
        draft_count: parseInt(summary.draft_count || '0'),
        sent_count: parseInt(summary.sent_count || '0'),
        overdue_count: parseInt(summary.overdue_count || '0'),
        paid_count: parseInt(summary.paid_count || '0'),
        past_due_count: parseInt(summary.past_due_count || '0')
      }
    });
  } catch (error) {
    logger.error('Error fetching invoice summary:', error);
    res.status(500).json({ error: 'Failed to fetch invoice summary' });
  }
};