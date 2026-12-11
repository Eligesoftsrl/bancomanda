import { Platform } from 'react-native';
import api, { PeriodFilters } from './api';

export type CompanyInfo = { legal_name: string; vat_number: string; address: string; phone: string; email: string };
export type MenuMessages = { closing_days: string[]; closing_message: string; pending_message: string };
export type FtpSettings = { host: string; port: number; user: string; directory: string; has_password?: boolean; password?: string };
export type OwnerSettings = {
  id: string; name: string; slug: string; company: CompanyInfo; menu: MenuMessages; ftp: FtpSettings; logo_url: string | null;
};
export type StaffPermissions = { sections: string[]; revenue: boolean; cashCollect: boolean };
export type StaffMember = {
  id: string; name: string; username: string; permissions: StaffPermissions; disabled: boolean; last_login: string | null;
  profile_id: string | null; profile_name: string | null;
};
export type StaffInput = { name: string; username: string; password: string; profile_id?: string | null; permissions?: StaffPermissions };
export type TeamProfile = { id: string; name: string; permissions: StaffPermissions; members: number };
export type Rider = { id: string; name: string; phone: string; active: boolean };

// Impostazioni del titolare (solo account titolare)
export const ownerApi = {
  getSettings: async (): Promise<OwnerSettings> => (await api.get('/owner/settings')).data,
  saveSettings: async (s: { company: CompanyInfo; menu: MenuMessages; ftp: FtpSettings }): Promise<OwnerSettings> =>
    (await api.put('/owner/settings', s)).data,
  testFtp: async (ftp: FtpSettings): Promise<{ ok: boolean; message: string }> => (await api.post('/owner/ftp-test', ftp)).data,
  uploadLogo: async (file: { uri: string; name: string; type: string; webFile?: Blob }): Promise<OwnerSettings> => {
    const form = new FormData();
    if (Platform.OS === 'web') {
      const blob = file.webFile || (await (await fetch(file.uri)).blob());
      form.append('file', blob, file.name);
    } else {
      form.append('file', { uri: file.uri, name: file.name, type: file.type } as any);
    }
    return (await api.post('/owner/logo', form, { headers: { 'Content-Type': 'multipart/form-data' } })).data;
  },
  deleteLogo: async (): Promise<OwnerSettings> => (await api.delete('/owner/logo')).data,
  getTeam: async (): Promise<StaffMember[]> => (await api.get('/owner/team')).data,
  createStaff: async (body: StaffInput): Promise<StaffMember> => (await api.post('/owner/team', body)).data,
  updateStaff: async (id: string, body: Partial<{ name: string; profile_id: string; permissions: StaffPermissions; disabled: boolean }>): Promise<StaffMember> =>
    (await api.put(`/owner/team/${id}`, body)).data,
  resetStaffPassword: async (id: string, password: string) => (await api.post(`/owner/team/${id}/password`, { password })).data,
  removeStaff: async (id: string) => (await api.delete(`/owner/team/${id}`)).data,
  getProfiles: async (): Promise<TeamProfile[]> => (await api.get('/owner/profiles')).data,
  createProfile: async (body: { name: string; permissions: StaffPermissions }): Promise<TeamProfile> => (await api.post('/owner/profiles', body)).data,
  updateProfile: async (id: string, body: Partial<{ name: string; permissions: StaffPermissions }>): Promise<TeamProfile> =>
    (await api.put(`/owner/profiles/${id}`, body)).data,
  removeProfile: async (id: string) => (await api.delete(`/owner/profiles/${id}`)).data,
  getRiders: async (): Promise<Rider[]> => (await api.get('/owner/riders')).data,
  createRider: async (body: { name: string; phone: string }): Promise<Rider> => (await api.post('/owner/riders', body)).data,
  updateRider: async (id: string, body: Partial<{ name: string; phone: string; active: boolean }>): Promise<Rider> =>
    (await api.put(`/owner/riders/${id}`, body)).data,
};

// Excel degli ordini del periodo (stessi filtri dell'elenco)
export const downloadOrdersExcel = async (startDate: string, endDate: string, f: PeriodFilters) => {
  const params: Record<string, string> = { start_date: startDate, end_date: endDate };
  if (f.customer?.trim()) params.customer = f.customer.trim();
  if (f.status) params.status = f.status;
  if (f.unpaidOnly) params.unpaid_only = 'true';
  const response = await api.get('/reports/orders-export', { params, responseType: 'blob' });
  const name = `ordini_${startDate}_${endDate}.xlsx`;
  if (Platform.OS !== 'web') throw new Error('Scarica il file Excel dal browser (computer o iPad)');
  const url = URL.createObjectURL(response.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return name;
};
