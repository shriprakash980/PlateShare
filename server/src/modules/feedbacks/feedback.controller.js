/**
 * PlateShare - Feedbacks Controller Layer
 */

const feedbackService = require('./feedback.service');
const ApiResponse = require('../../utils/api-response');

class FeedbackController {
  async create(req, res, next) {
    try {
      const feedback = await feedbackService.createFeedback(req.user, req.body);
      return ApiResponse.created(
        res,
        feedback,
        'Thank you! Your rating and feedback have been recorded.'
      );
    } catch (err) {
      next(err);
    }
  }

  async getAdminIssues(req, res, next) {
    try {
      const issues = await feedbackService.getAdminIssues();
      return ApiResponse.success(res, issues, 'Reported issues retrieved');
    } catch (err) {
      next(err);
    }
  }

  async resolveIssue(req, res, next) {
    try {
      const resolved = await feedbackService.resolveIssue(req.params.id);
      return ApiResponse.success(res, resolved, 'Issue marked as resolved');
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new FeedbackController();
