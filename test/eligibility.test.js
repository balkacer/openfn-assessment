import {
  fetchAllHouseholds,
  getEligibleNotEnrolledHouseholds,
} from '../src/eligibility.js';

function household(cedula, householdId) {
  return {
    cedula,
    household_id: householdId,
    poverty_index: 0.35,
    last_survey_date: '2024-09-15',
    phone_number: '+1-809-555-0142',
    num_dependents: 2,
  };
}

function singlePageSiuben(households) {
  return {
    getHouseholds: async () => ({
      total: households.length,
      page: 1,
      page_size: 100,
      results: households,
    }),
  };
}

describe('fetchAllHouseholds', () => {
  it('paginates until all SIUBEN pages are fetched', async () => {
    const calls = [];
    const siubenClient = {
      getHouseholds: async ({ page, pageSize, povertyIndexMax }) => {
        calls.push({ page, pageSize, povertyIndexMax });
        if (page === 1) {
          return {
            total: 3,
            page: 1,
            page_size: pageSize,
            results: [household('001-1111111-1', 'HH-001'), household('001-2222222-2', 'HH-002')],
          };
        }
        return {
          total: 3,
          page: 2,
          page_size: pageSize,
          results: [household('001-3333333-3', 'HH-003')],
        };
      },
    };

    const results = await fetchAllHouseholds(siubenClient, { povertyIndexMax: 0.5, pageSize: 2 });

    expect(results).toHaveLength(3);
    expect(calls).toHaveLength(2);
    expect(calls[0]).toEqual({ page: 1, pageSize: 2, povertyIndexMax: 0.5 });
    expect(calls[1]).toEqual({ page: 2, pageSize: 2, povertyIndexMax: 0.5 });
  });
});

describe('getEligibleNotEnrolledHouseholds', () => {
  it('returns only not_enrolled households', async () => {
    const households = [
      household('001-1111111-1', 'HH-001'),
      household('001-2222222-2', 'HH-002'),
      household('001-3333333-3', 'HH-003'),
    ];

    const superateClient = {
      getEnrollmentStatus: async ({ cedula }) => {
        const statusByCedula = {
          '001-1111111-1': 'not_enrolled',
          '001-2222222-2': 'enrolled',
          '001-3333333-3': 'pending',
        };
        return {
          cedula,
          enrollment_status: statusByCedula[cedula],
          program_id: statusByCedula[cedula] === 'enrolled' ? 'PROG-1' : null,
        };
      },
    };

    const result = await getEligibleNotEnrolledHouseholds({
      siubenClient: singlePageSiuben(households),
      superateClient,
      povertyIndexMax: 0.5,
    });

    expect(result.eligibleHouseholds).toHaveLength(1);
    expect(result.eligibleHouseholds[0].cedula).toBe('001-1111111-1');
    expect(result.skippedHouseholds).toHaveLength(2);
    expect(result.skippedHouseholds.find((h) => h.cedula === '001-2222222-2').reason).toBe('enrolled');
    expect(result.skippedHouseholds.find((h) => h.cedula === '001-3333333-3').reason).toBe('pending');
    expect(result.failedRecords).toHaveLength(0);
    expect(result.summary).toEqual({
      totalFetched: 3,
      totalChecked: 3,
      notEnrolled: 1,
      skipped: 2,
      failed: 0,
    });
  });

  it('records Supérate failures without stopping the batch', async () => {
    const households = [
      household('001-1111111-1', 'HH-001'),
      household('001-2222222-2', 'HH-002'),
      household('001-3333333-3', 'HH-003'),
    ];

    const superateClient = {
      getEnrollmentStatus: async ({ cedula }) => {
        if (cedula === '001-2222222-2') {
          const error = new Error('Supérate service unavailable');
          error.status = 503;
          throw error;
        }
        return { cedula, enrollment_status: 'not_enrolled', program_id: null };
      },
    };

    const result = await getEligibleNotEnrolledHouseholds({
      siubenClient: singlePageSiuben(households),
      superateClient,
      povertyIndexMax: 0.5,
    });

    expect(result.eligibleHouseholds).toHaveLength(2);
    expect(result.failedRecords).toHaveLength(1);
    expect(result.failedRecords[0].cedula).toBe('001-2222222-2');
    expect(result.failedRecords[0].error).toBe('Supérate service unavailable');
  });

  it('treats Supérate 404 as not_enrolled', async () => {
    const superateClient = {
      getEnrollmentStatus: async () => {
        const error = new Error('Cédula not found');
        error.status = 404;
        throw error;
      },
    };

    const result = await getEligibleNotEnrolledHouseholds({
      siubenClient: singlePageSiuben([household('001-9999999-9', 'HH-099')]),
      superateClient,
      povertyIndexMax: 0.5,
    });

    expect(result.eligibleHouseholds).toHaveLength(1);
    expect(result.eligibleHouseholds[0].enrollment.enrollment_status).toBe('not_enrolled');
    expect(result.failedRecords).toHaveLength(0);
  });
});
