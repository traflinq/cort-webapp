import { configureStore } from '@reduxjs/toolkit';
import companyReducer from './slices/companySlice';
import dashboardReducer from './slices/dashboardSlice';
import bookingsReducer from './slices/bookingsSlice';
import contractReducer from './slices/contractSlice';
import employeesReducer from './slices/employeeSlice';

/** One store per signed-in user; see UserScopedStoreProvider. */
export const makeCompanyStore = () => configureStore({
    reducer: {
        company: companyReducer,
        dashboard: dashboardReducer,
        bookings: bookingsReducer,
        contract: contractReducer,
        employees: employeesReducer,
    },
});

export type CompanyStore = ReturnType<typeof makeCompanyStore>;
export type CompanyRootState = ReturnType<CompanyStore['getState']>;
export type CompanyDispatch = CompanyStore['dispatch'];
