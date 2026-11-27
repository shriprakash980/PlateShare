/**
 * PlateShare - Request Validation Middleware Factory
 * 
 * DESIGN DECISION:
 * Express controllers should NOT spend 50 lines doing manual `if (!req.body.name)` checks.
 * This higher-order middleware accepts a Zod schema and validates `req.body`, `req.query`,
 * or `req.params`. Any malformed input fails BEFORE hitting controller logic,
 * guaranteeing type safety and clean domain separation.
 */

const validate = (schema) => (req, res, next) => {
  try {
    const validated = schema.parse({
      body: req.body,
      query: req.query,
      params: req.params
    });

    // Replace request parts with sanitized & typed data from Zod
    if (validated.body) req.body = validated.body;
    if (validated.query) req.query = validated.query;
    if (validated.params) req.params = validated.params;

    next();
  } catch (error) {
    next(error); // Caught by centralized error middleware
  }
};

module.exports = validate;
