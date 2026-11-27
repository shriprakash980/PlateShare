/**
 * PlateShare - Standardized JSON API Response Envelope
 * 
 * DESIGN DECISION:
 * Having a uniform API response envelope guarantees client predictability.
 * Every response contains:
 * {
 *   success: boolean,
 *   message: string,
 *   data: any,
 *   timestamp: ISO string
 * }
 */

class ApiResponse {
  constructor(statusCode, data, message = 'Success') {
    this.statusCode = statusCode;
    this.success = statusCode < 400;
    this.message = message;
    this.data = data;
    this.timestamp = new Date().toISOString();
  }

  static success(res, data, message = 'Operation successful', statusCode = 200) {
    return res.status(statusCode).json(new ApiResponse(statusCode, data, message));
  }

  static created(res, data, message = 'Resource created successfully') {
    return res.status(201).json(new ApiResponse(201, data, message));
  }
}

module.exports = ApiResponse;
