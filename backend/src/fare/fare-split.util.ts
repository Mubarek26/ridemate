export interface FareSplitShare {
  userId: string;
  isBooker: boolean;
  shareEtb: number;
}

export interface FareSplitBreakdown {
  totalFareEtb: number;
  memberCount: number;
  perRiderShareEtb: number;
  bookerShareEtb: number;
  shares: FareSplitShare[];
}

/**
 * Spec Section 9:
 * share = ceil(final_fare_etb / number_of_joined_members), rounded up to the next multiple of 5 birr.
 * The booker's own share is the remainder, so the total is never under the fare.
 */
export function calculateFareSplit(
  finalFareEtb: number,
  memberIds: string[],
  bookerId: string,
): FareSplitBreakdown {
  if (!Number.isInteger(finalFareEtb) || finalFareEtb <= 0) {
    throw new Error('finalFareEtb must be a positive whole birr integer');
  }
  if (memberIds.length === 0) {
    throw new Error('At least one joined member is required');
  }
  if (!memberIds.includes(bookerId)) {
    throw new Error('bookerId must be one of the joined members');
  }

  const memberCount = memberIds.length;
  const rawPerPerson = Math.ceil(finalFareEtb / memberCount);
  const perRiderShareEtb = Math.ceil(rawPerPerson / 5) * 5;

  const nonBookerCount = memberCount - 1;
  const nonBookerTotal = perRiderShareEtb * nonBookerCount;
  const bookerShareEtb = Math.max(0, finalFareEtb - nonBookerTotal);

  const shares: FareSplitShare[] = memberIds.map((userId) => {
    const isBooker = userId === bookerId;
    return {
      userId,
      isBooker,
      shareEtb: isBooker ? bookerShareEtb : perRiderShareEtb,
    };
  });

  return {
    totalFareEtb: finalFareEtb,
    memberCount,
    perRiderShareEtb,
    bookerShareEtb,
    shares,
  };
}
