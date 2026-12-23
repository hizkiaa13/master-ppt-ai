import api from './api';

export const adminService = {
  async getDatabaseHealth() {
    const res = await api.get('/admin/health/database');
    return res.data;
  },

  async getAiHealth() {
    const res = await api.get('/admin/health/ai');
    return res.data;
  },

  async getAiSettings() {
    const res = await api.get('/admin/settings/ai');
    return res.data;
  },

  async updateAiSettings(payload) {
    const res = await api.put('/admin/settings/ai', payload);
    return res.data;
  },

  async resetAiSettings() {
    const res = await api.delete('/admin/settings/ai');
    return res.data;
  },

  async getStats() {
    const res = await api.get('/admin/stats');
    return res.data;
  },

  async getUsers(params = {}) {
    const res = await api.get('/admin/users', { params });
    return res.data;
  },

  async getContent(params = {}) {
    const res = await api.get('/admin/content', { params });
    return res.data;
  },

  async getContentDetail(type, id) {
    const res = await api.get(`/admin/content/${encodeURIComponent(type)}/${encodeURIComponent(id)}`);
    return res.data;
  },

  async getAccessLogs(limit = 30) {
    const res = await api.get('/admin/logs', { params: { limit } });
    return res.data;
  },

  async exportContentCsv(params = {}) {
    const res = await api.get('/admin/content/export', {
      params,
      responseType: 'blob',
    });

    const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `konten-pengguna-master-ppt-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  },
};
