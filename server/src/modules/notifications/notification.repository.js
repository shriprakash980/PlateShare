/**
 * PlateShare - Notifications Repository (Data Access Layer)
 */

const { query } = require('../../config/db');
const logger = require('../../utils/logger');

// Initial in-memory notifications for offline demo resilience
const memoryNotifications = [
  {
    id: 'notif-seed-1',
    user_id: '33333333-3333-4333-a333-333333333333', // Consumer
    type: 'RESERVATION_CREATED',
    title: 'Food Reservation Confirmed',
    message: 'Your hold for 4x Paneer Butter Masala has been secured. Pickup code: 849201.',
    metadata: { reservationId: 'res-seed-1', pickupCode: '849201' },
    is_read: false,
    created_at: new Date(Date.now() - 5 * 60 * 1000)
  }
];

class NotificationRepository {
  async create({ userId, type, title, message, metadata = {} }) {
    try {
      const text = `
        INSERT INTO notifications (user_id, type, title, message, metadata, is_read, created_at)
        VALUES ($1, $2, $3, $4, $5, false, NOW())
        RETURNING *;
      `;
      const res = await query(text, [
        userId,
        type,
        title,
        message,
        JSON.stringify(metadata)
      ]);
      return res.rows[0];
    } catch (err) {
      const newNotif = {
        id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        user_id: userId,
        type,
        title,
        message,
        metadata,
        is_read: false,
        created_at: new Date()
      };
      memoryNotifications.unshift(newNotif);
      return newNotif;
    }
  }

  async findByUserId(userId, limit = 50) {
    try {
      const text = `
        SELECT *
        FROM notifications
        WHERE user_id = $1
        ORDER BY created_at DESC
        LIMIT $2;
      `;
      const res = await query(text, [userId, limit]);
      return res.rows;
    } catch (err) {
      return memoryNotifications
        .filter((n) => n.user_id === userId)
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .slice(0, limit);
    }
  }

  async markAsRead(id, userId) {
    try {
      const text = `
        UPDATE notifications
        SET is_read = true
        WHERE id = $1 AND user_id = $2
        RETURNING *;
      `;
      const res = await query(text, [id, userId]);
      return res.rows[0] || null;
    } catch (err) {
      const item = memoryNotifications.find((n) => n.id === id && n.user_id === userId);
      if (item) {
        item.is_read = true;
        return item;
      }
      return null;
    }
  }

  async markAllAsRead(userId) {
    try {
      const text = `
        UPDATE notifications
        SET is_read = true
        WHERE user_id = $1 AND is_read = false;
      `;
      await query(text, [userId]);
      return { success: true };
    } catch (err) {
      memoryNotifications.forEach((n) => {
        if (n.user_id === userId) n.is_read = true;
      });
      return { success: true };
    }
  }

  async countUnread(userId) {
    try {
      const text = `
        SELECT COUNT(*) as count
        FROM notifications
        WHERE user_id = $1 AND is_read = false;
      `;
      const res = await query(text, [userId]);
      return parseInt(res.rows[0]?.count || 0, 10);
    } catch (err) {
      return memoryNotifications.filter((n) => n.user_id === userId && !n.is_read).length;
    }
  }
}

module.exports = new NotificationRepository();
