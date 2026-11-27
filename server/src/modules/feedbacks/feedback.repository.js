/**
 * PlateShare - Feedbacks & Issue Reports Repository
 */

const { query } = require('../../config/db');
const logger = require('../../utils/logger');

// Initial in-memory feedbacks for offline demo resilience
const memoryFeedbacks = [
  {
    id: 'fb-seed-1',
    reservation_id: 'res-seed-1',
    reviewer_id: '33333333-3333-4333-a333-333333333333', // Consumer
    reviewee_id: '22222222-2222-4222-a222-222222222222', // Provider
    rating: 5,
    comment: 'Delicious fresh buffet surplus! Hot, hygienic, and perfectly packed.',
    issue_type: 'NONE',
    issue_description: null,
    status: 'RESOLVED',
    created_at: new Date(Date.now() - 24 * 3600 * 1000)
  }
];

class FeedbackRepository {
  async create({
    reservationId,
    reviewerId,
    revieweeId,
    rating,
    comment,
    issueType = 'NONE',
    issueDescription = null
  }) {
    try {
      const text = `
        INSERT INTO feedbacks (
          reservation_id, reviewer_id, reviewee_id, rating, comment,
          issue_type, issue_description, status, created_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, 'ACTIVE', NOW())
        RETURNING *;
      `;
      const res = await query(text, [
        reservationId,
        reviewerId,
        revieweeId,
        rating,
        comment || null,
        issueType,
        issueDescription || null
      ]);
      return res.rows[0];
    } catch (err) {
      // In-memory unique constraint simulation
      const existing = memoryFeedbacks.find((f) => f.reservation_id === reservationId);
      if (existing) {
        const error = new Error('duplicate key value violates unique constraint "feedbacks_reservation_id_key"');
        error.code = '23505';
        throw error;
      }

      const newFeedback = {
        id: `fb-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        reservation_id: reservationId,
        reviewer_id: reviewerId,
        reviewee_id: revieweeId,
        rating,
        comment: comment || null,
        issue_type: issueType,
        issue_description: issueDescription || null,
        status: 'ACTIVE',
        created_at: new Date()
      };
      memoryFeedbacks.unshift(newFeedback);
      return newFeedback;
    }
  }

  async findByReservationId(reservationId) {
    try {
      const text = `
        SELECT *
        FROM feedbacks
        WHERE reservation_id = $1;
      `;
      const res = await query(text, [reservationId]);
      return res.rows[0] || null;
    } catch (err) {
      return memoryFeedbacks.find((f) => f.reservation_id === reservationId) || null;
    }
  }

  async findAllIssues() {
    try {
      const text = `
        SELECT f.*,
               u_reviewer.full_name as reviewer_name, u_reviewer.email as reviewer_email,
               u_reviewee.full_name as reviewee_name,
               fl.title as listing_title, fl.id as listing_id
        FROM feedbacks f
        JOIN reservations r ON r.id = f.reservation_id
        JOIN food_listings fl ON fl.id = r.listing_id
        JOIN users u_reviewer ON u_reviewer.id = f.reviewer_id
        JOIN users u_reviewee ON u_reviewee.id = f.reviewee_id
        WHERE f.issue_type != 'NONE'
        ORDER BY f.created_at DESC;
      `;
      const res = await query(text);
      return res.rows;
    } catch (err) {
      return memoryFeedbacks
        .filter((f) => f.issue_type && f.issue_type !== 'NONE')
        .map((f) => ({
          ...f,
          reviewer_name: 'Rahul Consumer',
          reviewer_email: 'consumer@gmail.com',
          reviewee_name: 'Green Bites Bistro',
          listing_title: 'Buffet Surplus - Paneer Butter Masala & Rotis',
          listing_id: 'lst-1'
        }));
    }
  }

  async resolveIssue(id) {
    try {
      const text = `
        UPDATE feedbacks
        SET status = 'RESOLVED'
        WHERE id = $1
        RETURNING *;
      `;
      const res = await query(text, [id]);
      return res.rows[0] || null;
    } catch (err) {
      const item = memoryFeedbacks.find((f) => f.id === id);
      if (item) {
        item.status = 'RESOLVED';
        return item;
      }
      return null;
    }
  }

  getMemoryFeedbacks() {
    return memoryFeedbacks;
  }
}

module.exports = new FeedbackRepository();
