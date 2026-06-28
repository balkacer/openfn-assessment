import { getEligibleNotEnrolledHouseholds } from './src/eligibility.js';

const households = [
  {
    cedula: '001-1111111-1',
    household_id: 'HH-001',
    poverty_index: 0.38,
    last_survey_date: '2024-09-15',
    phone_number: '+1-809-555-0142',
    num_dependents: 3,
  },
  {
    cedula: '001-2222222-2',
    household_id: 'HH-002',
    poverty_index: 0.42,
    last_survey_date: '2024-08-01',
    phone_number: '+1-809-555-0199',
    num_dependents: 1,
  },
  {
    cedula: '001-3333333-3',
    household_id: 'HH-003',
    poverty_index: 0.35,
    last_survey_date: '2024-07-20',
    phone_number: '+1-809-555-0100',
    num_dependents: 2,
  },
  {
    cedula: '001-4444444-4',
    household_id: 'HH-004',
    poverty_index: 0.40,
    last_survey_date: '2024-06-10',
    phone_number: '+1-809-555-0111',
    num_dependents: 4,
  },
];

const siubenClient = {
  async getHouseholds({ page, pageSize, povertyIndexMax }) {
    const start = (page - 1) * pageSize;
    const results = households.slice(start, start + pageSize);
    return { total: households.length, page, page_size: pageSize, results };
  },
};

const superateClient = {
  async getEnrollmentStatus({ cedula }) {
    if (cedula === '001-2222222-2') {
      return { cedula, enrollment_status: 'enrolled', program_id: 'PROG-1' };
    }
    if (cedula === '001-3333333-3') {
      return { cedula, enrollment_status: 'pending', program_id: null };
    }
    if (cedula === '001-4444444-4') {
      const error = new Error('Supérate service unavailable');
      error.status = 503;
      throw error;
    }
    return { cedula, enrollment_status: 'not_enrolled', program_id: null };
  },
};

const result = await getEligibleNotEnrolledHouseholds({
  siubenClient,
  superateClient,
  povertyIndexMax: 0.45,
  pageSize: 2,
});

console.log(JSON.stringify(result, null, 2));
