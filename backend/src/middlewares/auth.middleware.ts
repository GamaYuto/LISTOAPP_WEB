import { Request, Response, NextFunction } from 'express';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { env } from '../config/env';
import { Role } from '../types/enums';

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
}

const isAuthUser = (payload: string | JwtPayload | undefined): payload is JwtPayload & AuthUser =>
  typeof payload === 'object' &&
  payload !== null &&
  typeof payload.id === 'string' &&
  typeof payload.email === 'string' &&
  Object.values(Role).includes(payload.role as Role);

export const authenticateToken = (req: AuthRequest, res: Response, next: NextFunction): void => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer <token>

  if (!token) {
    res.status(401).json({ message: 'No token provided, authorization denied' });
    return;
  }

  jwt.verify(token, env.JWT_SECRET, (err, decoded) => {
    if (err || !isAuthUser(decoded)) {
      res.status(401).json({ message: 'Invalid or expired token' });
      return;
    }
    req.user = { id: decoded.id, email: decoded.email, role: decoded.role };
    next();
  });
};

export const requireRole = (...roles: Role[]) =>
  (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ message: 'Forbidden: insufficient permissions' });
      return;
    }
    next();
  };
