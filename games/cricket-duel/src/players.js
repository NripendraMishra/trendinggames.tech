// The two sides, all invented. They bat from the top of the list; the last is the bowler, the one before him the wicketkeeper. No drawing here.
const squad = (names) => names.map(([name, number]) => ({ name, number: String(number) }));

export const SQUADS = {
  blue: squad([['ARJUN', 18], ['KABIR', 45], ['VIVAAN', 9], ['ISHAN', 23], ['REYANSH', 31], ['ADVAIT', 4], ['NEEL', 66], ['DHRUV', 27], ['ARYAN', 14], ['PARTH', 2], ['RUDRA', 77]]),
  red: squad([['ROHAN', 10], ['AARAV', 11], ['SAMAR', 12], ['YASH', 33], ['PRANAV', 41], ['TEJAS', 15], ['VEER', 8], ['OM', 17], ['KIAN', 5], ['RAGHAV', 1], ['DEV', 7]]),
};
