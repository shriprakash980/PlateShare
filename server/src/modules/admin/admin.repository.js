/**
 * PlateShare - Admin Governance Repository
 */

const { query } = require('../../config/db');
const authRepository = require('../auth/auth.repository');
const listingRepository = require('../listings/listing.repository');
const logger = require('../../utils/logger');

class AdminRepository {
  async findPendingOrganizations() {
    try {
      const providerQuery = `
        SELECT pp.*, u.email as user_email, u.full_name as user_full_name, u.phone as user_phone, 'PROVIDER' as org_type
        FROM provider_profiles pp
        JOIN users u ON u.id = pp.user_id
        WHERE pp.verification_status = 'PENDING'
        ORDER BY pp.created_at ASC;
      `;
      const ngoQuery = `
        SELECT np.*, u.email as user_email, u.full_name as user_full_name, u.phone as user_phone, 'NGO' as org_type
        FROM ngo_profiles np
        JOIN users u ON u.id = np.user_id
        WHERE np.verification_status = 'PENDING'
        ORDER BY np.created_at ASC;
      `;

      const [provRes, ngoRes] = await Promise.all([query(providerQuery), query(ngoQuery)]);
      return {
        providers: provRes.rows,
        ngos: ngoRes.rows,
        totalPending: provRes.rows.length + ngoRes.rows.length
      };
    } catch (err) {
      const memoryStore = authRepository.getMemoryStore();
      const providers = memoryStore.providerProfiles
        .filter((p) => p.verification_status === 'PENDING')
        .map((p) => {
          const u = memoryStore.users.find((user) => user.id === p.user_id) || {};
          return {
            ...p,
            user_email: u.email,
            user_full_name: u.full_name,
            user_phone: u.phone,
            org_type: 'PROVIDER'
          };
        });

      const ngos = memoryStore.ngoProfiles
        .filter((n) => n.verification_status === 'PENDING')
        .map((n) => {
          const u = memoryStore.users.find((user) => user.id === n.user_id) || {};
          return {
            ...n,
            user_email: u.email,
            user_full_name: u.full_name,
            user_phone: u.phone,
            org_type: 'NGO'
          };
        });

      return {
        providers,
        ngos,
        totalPending: providers.length + ngos.length
      };
    }
  }

  async findAllOrganizations() {
    try {
      const providerQuery = `
        SELECT pp.*, u.email as user_email, u.full_name as user_full_name, 'PROVIDER' as org_type
        FROM provider_profiles pp
        JOIN users u ON u.id = pp.user_id
        ORDER BY pp.created_at DESC;
      `;
      const ngoQuery = `
        SELECT np.*, u.email as user_email, u.full_name as user_full_name, 'NGO' as org_type
        FROM ngo_profiles np
        JOIN users u ON u.id = np.user_id
        ORDER BY np.created_at DESC;
      `;
      const [provRes, ngoRes] = await Promise.all([query(providerQuery), query(ngoQuery)]);
      return {
        providers: provRes.rows,
        ngos: ngoRes.rows
      };
    } catch (err) {
      const memoryStore = authRepository.getMemoryStore();
      return {
        providers: memoryStore.providerProfiles,
        ngos: memoryStore.ngoProfiles
      };
    }
  }

  async updateProviderStatus(idOrUserId, status, notes = '') {
    return await authRepository.updateProviderVerification(idOrUserId, status, notes);
  }

  async updateNgoStatus(idOrUserId, status, notes = '') {
    return await authRepository.updateNgoVerification(idOrUserId, status, notes);
  }

  async findAllListings(statusFilter = null) {
    try {
      let text = `
        SELECT fl.*, pp.organization_name as provider_name, u.email as provider_email
        FROM food_listings fl
        JOIN users u ON u.id = fl.provider_id
        LEFT JOIN provider_profiles pp ON pp.user_id = fl.provider_id
      `;
      const values = [];
      if (statusFilter && statusFilter !== 'ALL') {
        text += ` WHERE fl.status = $1`;
        values.push(statusFilter);
      }
      text += ` ORDER BY fl.created_at DESC;`;

      const res = await query(text, values);
      return res.rows;
    } catch (err) {
      const memoryListings = listingRepository.getMemoryListings();
      if (statusFilter && statusFilter !== 'ALL') {
        return memoryListings.filter((l) => l.status === statusFilter);
      }
      return memoryListings;
    }
  }

  async moderateListing(id, reason = 'Removed by administrator moderation') {
    return await listingRepository.updateStatus(id, 'CANCELLED');
  }
}

module.exports = new AdminRepository();
