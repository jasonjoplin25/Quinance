import { Request, Response } from 'express';
import { validationResult } from 'express-validator';
import { hashPassword, verifyPassword, generateToken } from '@/utils/auth';
import { LoginRequest, RegisterRequest, JWTPayload } from '@/types';
import db from '@/config/database';
import logger from '@/utils/logger';
import ChartOfAccountsService from '@/services/chartOfAccounts.service';
import { emailService } from '@/services/email.service';

export const register = async (req: Request<{}, {}, RegisterRequest>, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password, first_name, last_name, phone, company_name } = req.body;

    // Check if user already exists
    const existingUser = await db('users').where({ email }).first();
    if (existingUser) {
      return res.status(400).json({ error: 'User with this email already exists' });
    }

    // Start transaction
    const result = await db.transaction(async (trx) => {
      // Create user
      const hashedPassword = await hashPassword(password);
      const [user] = await trx('users').insert({
        email,
        password_hash: hashedPassword,
        first_name,
        last_name,
        phone,
        role: 'user'
      }).returning('*');

      // Create company
      const [company] = await trx('companies').insert({
        name: company_name,
        accounting_method: 'accrual',
        base_currency: 'USD'
      }).returning('*');

      // Link user to company as owner
      await trx('user_companies').insert({
        user_id: user.id,
        company_id: company.id,
        role: 'owner'
      });

      return { user, company };
    });

    // Set up default chart of accounts
    const chartResult = await ChartOfAccountsService.setupDefaultChartOfAccounts(result.company.id);
    if (!chartResult.success) {
      logger.warn(`Failed to create default chart of accounts for company ${result.company.id}: ${chartResult.error}`);
    }

    // Generate JWT token
    const payload: JWTPayload = {
      user_id: result.user.id,
      email: result.user.email,
      role: result.user.role,
      company_id: result.company.id
    };
    const token = generateToken(payload);

    // Remove password hash from response
    const { password_hash, ...userResponse } = result.user;

    // Send welcome email (non-blocking)
    emailService.sendWelcomeEmail(
      result.user.email,
      result.user.first_name,
      result.company.name
    ).catch(error => {
      logger.warn('Failed to send welcome email:', error);
    });

    return res.status(201).json({
      message: 'User registered successfully',
      user: userResponse,
      company: result.company,
      token
    });
  } catch (error) {
    logger.error('Registration error:', error);
    return res.status(500).json({ error: 'Registration failed' });
  }
};

export const login = async (req: Request<{}, {}, LoginRequest>, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;

    // Find user
    const user = await db('users')
      .where({ email, is_active: true })
      .first();

    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Get user's primary company
    const userCompany = await db('user_companies')
      .join('companies', 'user_companies.company_id', 'companies.id')
      .where({
        'user_companies.user_id': user.id,
        'user_companies.is_active': true,
        'companies.is_active': true
      })
      .select('companies.*', 'user_companies.role as user_role')
      .first();

    // Generate JWT token
    const payload: JWTPayload = {
      user_id: user.id,
      email: user.email,
      role: user.role,
      company_id: userCompany?.id
    };
    const token = generateToken(payload);

    // Update last login
    await db('users')
      .where({ id: user.id })
      .update({ last_login_at: new Date() });

    // Remove password hash from response
    const { password_hash, ...userResponse } = user;

    return res.json({
      message: 'Login successful',
      user: userResponse,
      company: userCompany || null,
      token
    });
  } catch (error) {
    logger.error('Login error:', error);
    return res.status(500).json({ error: 'Login failed' });
  }
};

export const getProfile = async (req: any, res: Response) => {
  try {
    const user = req.user;
    const { password_hash, ...userResponse } = user;
    
    // Get user's companies
    const companies = await db('user_companies')
      .join('companies', 'user_companies.company_id', 'companies.id')
      .where({
        'user_companies.user_id': user.id,
        'user_companies.is_active': true,
        'companies.is_active': true
      })
      .select('companies.*', 'user_companies.role as user_role');

    res.json({
      user: userResponse,
      companies
    });
  } catch (error) {
    logger.error('Get profile error:', error);
    res.status(500).json({ error: 'Failed to get profile' });
  }
};

export const updateProfile = async (req: any, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const userId = req.user.id;
    const { first_name, last_name, email, phone } = req.body;

    // Check if email is already taken by another user
    if (email && email !== req.user.email) {
      const existingUser = await db('users')
        .where({ email })
        .whereNot({ id: userId })
        .first();

      if (existingUser) {
        return res.status(400).json({ error: 'Email already in use' });
      }
    }

    // Update user profile
    const updateData: any = {};
    if (first_name !== undefined) updateData.first_name = first_name;
    if (last_name !== undefined) updateData.last_name = last_name;
    if (email !== undefined) updateData.email = email;
    if (phone !== undefined) updateData.phone = phone;

    if (Object.keys(updateData).length > 0) {
      updateData.updated_at = new Date();
      
      await db('users')
        .where({ id: userId })
        .update(updateData);
    }

    // Get updated user data
    const updatedUser = await db('users')
      .where({ id: userId })
      .select('id', 'email', 'first_name', 'last_name', 'phone', 'role', 'created_at', 'updated_at')
      .first();

    res.json({
      message: 'Profile updated successfully',
      user: updatedUser
    });
  } catch (error) {
    logger.error('Update profile error:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
};

export const updateCompany = async (req: any, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const userId = req.user.id;
    const { 
      name, 
      accounting_method, 
      base_currency, 
      fiscal_year_end,
      tax_id,
      address,
      city,
      state,
      zip_code,
      phone,
      email
    } = req.body;

    // Get user's primary company
    const userCompany = await db('user_companies')
      .join('companies', 'user_companies.company_id', 'companies.id')
      .where({
        'user_companies.user_id': userId,
        'user_companies.is_active': true,
        'companies.is_active': true
      })
      .select('companies.*', 'user_companies.role as user_role')
      .first();

    if (!userCompany) {
      return res.status(404).json({ error: 'No active company found' });
    }

    // Check if user has permission to update company
    if (userCompany.user_role !== 'owner' && userCompany.user_role !== 'admin') {
      return res.status(403).json({ error: 'Insufficient permissions to update company' });
    }

    // Update company data
    const updateData: any = {};
    if (name !== undefined) updateData.name = name;
    if (accounting_method !== undefined) updateData.accounting_method = accounting_method;
    if (base_currency !== undefined) updateData.base_currency = base_currency;
    if (fiscal_year_end !== undefined) {
      // Convert MM-DD format to full date (using current year as placeholder)
      if (fiscal_year_end && fiscal_year_end.match(/^\d{1,2}-\d{1,2}$/)) {
        const currentYear = new Date().getFullYear();
        updateData.fiscal_year_end = new Date(`${currentYear}-${fiscal_year_end}T12:00:00`);
      } else {
        updateData.fiscal_year_end = fiscal_year_end;
      }
    }
    if (tax_id !== undefined) updateData.tax_id = tax_id;
    if (address !== undefined) updateData.address = address;
    if (city !== undefined) updateData.city = city;
    if (state !== undefined) updateData.state = state;
    if (zip_code !== undefined) updateData.zip_code = zip_code;
    if (phone !== undefined) updateData.phone = phone;
    if (email !== undefined) updateData.email = email;

    if (Object.keys(updateData).length > 0) {
      updateData.updated_at = new Date();
      
      await db('companies')
        .where({ id: userCompany.id })
        .update(updateData);
    }

    // Get updated company data
    const updatedCompany = await db('companies')
      .where({ id: userCompany.id })
      .first();

    res.json({
      message: 'Company settings updated successfully',
      company: updatedCompany
    });
  } catch (error) {
    logger.error('Update company error:', error);
    res.status(500).json({ error: 'Failed to update company settings' });
  }
};

export const changePassword = async (req: any, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const userId = req.user.id;
    const { currentPassword, newPassword } = req.body;

    // Get current user with password
    const user = await db('users')
      .where({ id: userId })
      .select('id', 'email', 'password_hash')
      .first();

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Verify current password
    const bcrypt = require('bcrypt');
    const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password_hash);

    if (!isCurrentPasswordValid) {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }

    // Hash new password
    const saltRounds = parseInt(process.env.BCRYPT_ROUNDS || '12');
    const newPasswordHash = await bcrypt.hash(newPassword, saltRounds);

    // Update password
    await db('users')
      .where({ id: userId })
      .update({
        password_hash: newPasswordHash,
        updated_at: new Date()
      });

    res.json({
      message: 'Password changed successfully'
    });
  } catch (error) {
    logger.error('Change password error:', error);
    res.status(500).json({ error: 'Failed to change password' });
  }
};

export const logout = (req: Request, res: Response) => {
  // Since we're using stateless JWT, logout is handled client-side
  res.json({ message: 'Logged out successfully' });
};