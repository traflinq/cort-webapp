import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { RootState } from '../store';
import { apiClient, Company, CreateCompanyRequest, UpdateCompanyRequest, QueryCompanyParams } from '../../services/api-client';

const STALE_TIME_MS = 60_000; // 60 seconds
/** Pickers list every company in one request; well above the real count. */
const OPTIONS_LIMIT = 1000;

interface AdminCompaniesState {
    companies: Company[];
    pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
    actionStatus: 'idle' | 'loading' | 'succeeded' | 'failed';
    actionError: string | null;
    lastFetched: number | null;
    /**
     * Full company list for selectors/filters. Kept apart from `companies`,
     * which is the Companies page's paginated, searchable table slice.
     */
    options: {
        items: Company[];
        status: 'idle' | 'loading' | 'succeeded' | 'failed';
        lastFetched: number | null;
    };
}

const initialState: AdminCompaniesState = {
    companies: [],
    pagination: {
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 1,
    },
    status: 'idle',
    error: null,
    actionStatus: 'idle',
    actionError: null,
    lastFetched: null,
    options: { items: [], status: 'idle', lastFetched: null },
};

// Async Thunks

export const fetchAdminCompanies = createAsyncThunk(
    'adminCompanies/fetchCompanies',
    async (params: QueryCompanyParams = {}, { rejectWithValue }) => {
        try {
            const response = await apiClient.getCompanies(params);
            return response.data;
        } catch (err: any) {
            return rejectWithValue(err.message || 'Failed to fetch companies');
        }
    },
    {
        condition: (params, { getState }) => {
            const state = getState() as RootState;
            const { lastFetched, status } = state.adminCompanies;
            if (status === 'loading') return false;
            if (params && Object.keys(params).length > 0) return true;
            if (lastFetched && Date.now() - lastFetched < STALE_TIME_MS) return false;
            return true;
        }
    }
);

export const fetchCompanyOptions = createAsyncThunk(
    'adminCompanies/fetchCompanyOptions',
    async (_: void, { rejectWithValue }) => {
        try {
            const response = await apiClient.getCompanies({ limit: OPTIONS_LIMIT });
            return response.data.data;
        } catch (err: unknown) {
            return rejectWithValue(err instanceof Error ? err.message : 'Failed to fetch companies');
        }
    },
    {
        condition: (_, { getState }) => {
            const { status, lastFetched } = (getState() as RootState).adminCompanies.options;
            if (status === 'loading') return false;
            if (lastFetched && Date.now() - lastFetched < STALE_TIME_MS) return false;
            return true;
        }
    }
);

export const createAdminCompany = createAsyncThunk(
    'adminCompanies/createCompany',
    async (data: CreateCompanyRequest, { rejectWithValue }) => {
        try {
            const response = await apiClient.createCompany(data);
            return response.data; // Should return the created company
        } catch (err: any) {
            return rejectWithValue(err.message || 'Failed to create company');
        }
    }
);

export const updateAdminCompany = createAsyncThunk(
    'adminCompanies/updateCompany',
    async ({ id, data }: { id: number; data: UpdateCompanyRequest }, { rejectWithValue }) => {
        try {
            const response = await apiClient.updateCompany(id, data);
            return response.data; // Should return the updated company
        } catch (err: any) {
            return rejectWithValue(err.message || 'Failed to update company');
        }
    }
);

export const deleteAdminCompany = createAsyncThunk(
    'adminCompanies/deleteCompany',
    async (id: number, { rejectWithValue }) => {
        try {
            await apiClient.deleteCompany(id);
            return id;
        } catch (err: any) {
            return rejectWithValue(err.message || 'Failed to delete company');
        }
    }
);

export const resetCompanyPassword = createAsyncThunk(
    'adminCompanies/resetPassword',
    async ({ id, password }: { id: number; password: string }, { rejectWithValue }) => {
        try {
            await apiClient.resetCompanyPassword(id, password);
            return { id, success: true };
        } catch (err: any) {
            return rejectWithValue(err.message || 'Failed to reset password');
        }
    }
);

export const impersonateCompany = createAsyncThunk(
    'adminCompanies/impersonate',
    async (id: number, { rejectWithValue }) => {
        try {
            const response = await apiClient.impersonateCompany(id);
            return response.data;
        } catch (err: any) {
            return rejectWithValue(err.message || 'Failed to generate login link');
        }
    }
);


export const adminCompaniesSlice = createSlice({
    name: 'adminCompanies',
    initialState,
    reducers: {
        resetActionStatus: (state) => {
            state.actionStatus = 'idle';
            state.actionError = null;
        },
        clearAdminCompanies: (state) => {
            state.companies = [];
            state.status = 'idle';
            state.error = null;
        },
        invalidateCompaniesCache: (state) => {
            state.lastFetched = null;
            state.options.lastFetched = null;
        },
    },
    extraReducers: (builder) => {
        builder
            // Fetch Companies
            .addCase(fetchAdminCompanies.pending, (state) => {
                state.status = 'loading';
                state.error = null;
            })
            .addCase(fetchAdminCompanies.fulfilled, (state, action) => {
                state.status = 'succeeded';
                state.lastFetched = Date.now();
                state.companies = action.payload.data;
                state.pagination = {
                    page: Number(action.payload.pagination?.page) || 1,
                    limit: Number(action.payload.pagination?.limit) || 10,
                    total: Number(action.payload.pagination?.total) || 0,
                    totalPages: Number(action.payload.pagination?.pages) || 1,
                };
            })
            .addCase(fetchAdminCompanies.rejected, (state, action) => {
                state.status = 'failed';
                state.error = action.payload as string;
            })
            // Company options (selectors)
            .addCase(fetchCompanyOptions.pending, (state) => {
                state.options.status = 'loading';
            })
            .addCase(fetchCompanyOptions.fulfilled, (state, action) => {
                state.options = { items: action.payload, status: 'succeeded', lastFetched: Date.now() };
            })
            .addCase(fetchCompanyOptions.rejected, (state) => {
                state.options.status = 'failed';
            })
            // Create Company
            .addCase(createAdminCompany.pending, (state) => {
                state.actionStatus = 'loading';
                state.actionError = null;
            })
            .addCase(createAdminCompany.fulfilled, (state, action) => {
                state.actionStatus = 'succeeded';
                state.options.lastFetched = null;
                // Optimistic update or just invalidation. Since we usually reload, maybe just status update is enough? 
                // Let's prepend to list for responsiveness if it's not paginated strictly or refresh is handled by component
                // Ideally, we should refetch or add to list. 
                // For now, let's just add it if it doesn't break pagination logic too much
                state.companies.unshift(action.payload as unknown as Company);
            })
            .addCase(createAdminCompany.rejected, (state, action) => {
                state.actionStatus = 'failed';
                state.actionError = action.payload as string;
            })
            // Update Company
            .addCase(updateAdminCompany.pending, (state) => {
                state.actionStatus = 'loading';
                state.actionError = null;
            })
            .addCase(updateAdminCompany.fulfilled, (state, action) => {
                state.actionStatus = 'succeeded';
                state.options.lastFetched = null;
                const index = state.companies.findIndex(c => c.id === (action.payload as unknown as Company).id);
                if (index !== -1) {
                    state.companies[index] = action.payload as unknown as Company;
                }
            })
            .addCase(updateAdminCompany.rejected, (state, action) => {
                state.actionStatus = 'failed';
                state.actionError = action.payload as string;
            })
            // Delete Company
            .addCase(deleteAdminCompany.pending, (state) => {
                state.actionStatus = 'loading';
                state.actionError = null;
            })
            .addCase(deleteAdminCompany.fulfilled, (state, action) => {
                state.actionStatus = 'succeeded';
                state.options.lastFetched = null;
                state.companies = state.companies.filter(c => c.id !== action.payload);
            })
            .addCase(deleteAdminCompany.rejected, (state, action) => {
                state.actionStatus = 'failed';
                state.actionError = action.payload as string;
            })
            // Reset Password (just status update)
            .addCase(resetCompanyPassword.pending, (state) => {
                state.actionStatus = 'loading';
                state.actionError = null;
            })
            .addCase(resetCompanyPassword.fulfilled, (state) => {
                state.actionStatus = 'succeeded';
            })
            .addCase(resetCompanyPassword.rejected, (state, action) => {
                state.actionStatus = 'failed';
                state.actionError = action.payload as string;
            });
    },
});

export const { resetActionStatus, clearAdminCompanies, invalidateCompaniesCache } = adminCompaniesSlice.actions;

export const selectAdminCompanies = (state: RootState) => state.adminCompanies.companies;
export const selectAdminCompaniesStatus = (state: RootState) => state.adminCompanies.status;
export const selectAdminCompaniesError = (state: RootState) => state.adminCompanies.error;
export const selectAdminCompaniesActionStatus = (state: RootState) => state.adminCompanies.actionStatus;
export const selectAdminCompaniesActionError = (state: RootState) => state.adminCompanies.actionError;
export const selectCompanyOptions = (state: RootState) => state.adminCompanies.options.items;
export const selectCompanyOptionsStatus = (state: RootState) => state.adminCompanies.options.status;
export const selectAdminCompaniesPagination = (state: RootState) => state.adminCompanies.pagination;

export default adminCompaniesSlice.reducer;
