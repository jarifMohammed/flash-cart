import { Request, Response } from "express";

export const setTestEnv = () => {
  process.env.NODE_ENV = "test";
  process.env.PORT = process.env.PORT || "8000";
  process.env.MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/flashcart_test";
  process.env.REDIS_URL = process.env.REDIS_URL || "redis://127.0.0.1:6379";
  process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret-key";
};

export interface MockResponse {
  statusCode: number;
  body: unknown;
  status: (code: number) => MockResponse;
  json: (payload: unknown) => MockResponse;
}

export const createMockResponse = (): MockResponse => {
  const res: MockResponse = {
    statusCode: 200,
    body: undefined,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
  };
  return res;
};

export const asReq = (overrides: Partial<Request>): Request => overrides as Request;
export const asRes = (res: MockResponse): Response => res as unknown as Response;
