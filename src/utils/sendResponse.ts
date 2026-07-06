import type { Response } from "express";

type ApiResponse<T> = {
  statusCode?: number;
  message: string;
  data?: T;
  meta?: Record<string, unknown>;
};

export const sendResponse = <T>(res: Response, response: ApiResponse<T>) => {
  const { statusCode = 200, ...body } = response;
  return res.status(statusCode).json({ success: true, ...body });
};
