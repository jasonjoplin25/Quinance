import { Request, Response, NextFunction } from 'express';
import * as jwt from 'jsonwebtoken';

// Define types inline to avoid circular dependencies
interface User {
  id: string;
  email: string;
  company_id?: string;
}

interface AuthRequest extends Request {
  user?: User;
  tenant?: {
    userId: string;
    companyId: string;
    email: string;
  };
}

interface JWTPayload {
  user_id: string;
  email: string;
  company_id?: string;
}

// Tenant middleware to extract and validate tenant context
export const validateTenantAccess = (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    // Skip tenant validation for auth endpoints
    if (req.path.includes('/auth/') || req.path === '/health') {
      return next();
    }

    // User should already be attached by auth middleware
    if (!req.user || !req.user.company_id) {
      return res.status(401).json({ error: 'Missing tenant context' });
    }

    // Tenant context is already available through req.user
    next();
  } catch (error) {
    return res.status(500).json({ error: 'Tenant validation failed' });
  }
};

// Legacy tenant middleware for backward compatibility
const tenantMiddleware = (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    // Skip tenant validation for auth endpoints
    if (req.path.includes('/auth/') || req.path === '/health') {
      return next();
    }

    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({ error: 'Access token required' });
    }

    const payload = jwt.verify(token, process.env.JWT_SECRET!) as JWTPayload;
    
    if (!payload.company_id) {
      return res.status(401).json({ error: 'Invalid token: missing tenant information' });
    }

    // Attach tenant context to request
    req.tenant = {
      userId: payload.user_id,
      companyId: payload.company_id,
      email: payload.email
    };

    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

export default tenantMiddleware;