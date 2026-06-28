export async function fetchAllHouseholds(siubenClient, { povertyIndexMax, pageSize }) {
  const households = [];
  let page = 1;

  while (true) {
    const response = await siubenClient.getHouseholds({ page, pageSize, povertyIndexMax });
    households.push(...response.results);

    if (households.length >= response.total || response.results.length === 0) {
      break;
    }
    page += 1;
  }

  return households;
}

export async function checkHouseholdEnrollment(superateClient, household) {
  try {
    const enrollment = await superateClient.getEnrollmentStatus({ cedula: household.cedula });

    if (enrollment.enrollment_status === 'not_enrolled') {
      return { type: 'eligible', household: { ...household, enrollment } };
    }

    return { type: 'skipped', household, reason: enrollment.enrollment_status };
  } catch (error) {
    // 404 = cédula not in Supérate; treat as not enrolled
    if (error.status === 404) {
      return {
        type: 'eligible',
        household: {
          ...household,
          enrollment: {
            cedula: household.cedula,
            enrollment_status: 'not_enrolled',
            program_id: null,
          },
        },
      };
    }

    return { type: 'failed', household, error: error.message ?? String(error) };
  }
}

export async function getEligibleNotEnrolledHouseholds({
  siubenClient,
  superateClient,
  povertyIndexMax,
  pageSize = 100,
}) {
  const households = await fetchAllHouseholds(siubenClient, { povertyIndexMax, pageSize });

  const eligibleHouseholds = [];
  const failedRecords = [];
  const skippedHouseholds = [];

  for (const household of households) {
    const result = await checkHouseholdEnrollment(superateClient, household);

    if (result.type === 'eligible') {
      eligibleHouseholds.push(result.household);
    } else if (result.type === 'skipped') {
      skippedHouseholds.push({ ...result.household, reason: result.reason });
    } else {
      failedRecords.push({ ...result.household, error: result.error });
    }
  }

  return {
    eligibleHouseholds,
    failedRecords,
    skippedHouseholds,
    summary: {
      totalFetched: households.length,
      totalChecked: households.length,
      notEnrolled: eligibleHouseholds.length,
      skipped: skippedHouseholds.length,
      failed: failedRecords.length,
    },
  };
}
