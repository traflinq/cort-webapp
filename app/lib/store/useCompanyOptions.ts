import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from './hooks';
import { fetchCompanyOptions, selectCompanyOptions, selectCompanyOptionsStatus } from './slices/adminCompaniesSlice';

/** Every company, for admin selectors and filters. Fetched once and refreshed when stale. */
export function useCompanyOptions() {
    const dispatch = useAppDispatch();
    const companies = useAppSelector(selectCompanyOptions);
    const status = useAppSelector(selectCompanyOptionsStatus);

    useEffect(() => {
        dispatch(fetchCompanyOptions());
    }, [dispatch]);

    return { companies, status };
}
