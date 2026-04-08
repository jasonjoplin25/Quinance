import { Router } from 'express';
import { body } from 'express-validator';
import { register, login, getProfile, updateProfile, updateCompany, logout, changePassword } from '@/controllers/auth.controller';
import { authenticate } from '@/middleware/auth';

const router = Router();

// Register validation rules
const registerValidation = [
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  body('first_name').notEmpty().trim(),
  body('last_name').notEmpty().trim(),
  body('company_name').notEmpty().trim(),
  body('phone').optional({ checkFalsy: true }).isMobilePhone('any')
];

// Login validation rules
const loginValidation = [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty()
];

const updateProfileValidation = [
  body('first_name').optional().notEmpty().trim(),
  body('last_name').optional().notEmpty().trim(),
  body('email').optional().isEmail().normalizeEmail(),
  body('phone').optional({ checkFalsy: true }).isMobilePhone('any')
];

const updateCompanyValidation = [
  body('name').optional().notEmpty().trim(),
  body('accounting_method').optional().isIn(['accrual', 'cash']),
  body('base_currency').optional().isLength({ min: 3, max: 3 }),
  body('fiscal_year_end').optional().matches(/^\d{2}-\d{2}$/),
  body('tax_id').optional().trim(),
  body('address').optional().trim(),
  body('phone').optional().trim(),
  body('email').optional().isEmail().normalizeEmail()
];

const changePasswordValidation = [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  body('newPassword').isLength({ min: 8 }).withMessage('New password must be at least 8 characters')
];

// Routes
router.post('/register', registerValidation, register);
router.post('/login', loginValidation, login);
router.get('/profile', authenticate, getProfile);
router.patch('/profile', authenticate, updateProfileValidation, updateProfile);
router.patch('/company', authenticate, updateCompanyValidation, updateCompany);
router.post('/change-password', authenticate, changePasswordValidation, changePassword);
router.post('/logout', logout);

export default router;