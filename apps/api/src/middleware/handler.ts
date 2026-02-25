import type { Handler, HandlerEvent, HandlerContext, HandlerResponse } from '@netlify/functions';
import { extractToken, verifyToken } from '../lib/auth';

export interface AuthenticatedEvent extends HandlerEvent {
  dentistId: string;
  dentistEmail: string;
}

type RouteHandler = (event: HandlerEvent | AuthenticatedEvent, context: HandlerContext) => Promise<HandlerResponse>;

interface RouteConfig {
  GET?: RouteHandler;
  POST?: RouteHandler;
  PUT?: RouteHandler;
  PATCH?: RouteHandler;
  DELETE?: RouteHandler;
  OPTIONS?: RouteHandler;
}

export function json(statusCode: number, body: any): HandlerResponse {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    },
    body: JSON.stringify(body),
  };
}

export function corsHeaders(): HandlerResponse {
  return {
    statusCode: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    },
    body: '',
  };
}

export function createHandler(routes: RouteConfig): Handler {
  return async (event, context) => {
    if (event.httpMethod === 'OPTIONS') {
      return corsHeaders();
    }

    const method = event.httpMethod as keyof RouteConfig;
    const handler = routes[method];

    if (!handler) {
      return json(405, { success: false, error: 'Method not allowed' });
    }

    try {
      return await handler(event, context);
    } catch (error: any) {
      console.error(`[${method}] Error:`, error);
      return json(500, { success: false, error: error.message || 'Internal server error' });
    }
  };
}

export function createAuthHandler(routes: RouteConfig): Handler {
  return async (event, context) => {
    if (event.httpMethod === 'OPTIONS') {
      return corsHeaders();
    }

    const token = extractToken(event.headers.authorization || event.headers.Authorization);
    if (!token) {
      return json(401, { success: false, error: 'Missing authorization token' });
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return json(401, { success: false, error: 'Invalid or expired token' });
    }

    const authEvent = event as AuthenticatedEvent;
    authEvent.dentistId = decoded.id;
    authEvent.dentistEmail = decoded.email;

    const method = event.httpMethod as keyof RouteConfig;
    const handler = routes[method];

    if (!handler) {
      return json(405, { success: false, error: 'Method not allowed' });
    }

    try {
      return await handler(authEvent, context);
    } catch (error: any) {
      console.error(`[${method}] Error:`, error);
      return json(500, { success: false, error: error.message || 'Internal server error' });
    }
  };
}
