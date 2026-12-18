// Mirrors backend/marketplace/models.py (GYM_ACTIVITIES and VENUE_SPORTS).
// If you change a list there, change it here too.
export const GYM_ACTIVITIES = ["Strength Training", "CrossFit", "Yoga", "Zumba"];
export const VENUE_SPORTS = ["Football", "Cricket", "Badminton", "Basketball", "Tennis", "Swimming", "Running"];

// Which names can this type of organisation offer? Gyms and venues never share a list.
// "" (all types) shows both groups, each under its own label.
export function groupsFor(orgType) {
  if (orgType === "gym") return [["Gym activities", GYM_ACTIVITIES]];
  if (orgType) return [["Sports", VENUE_SPORTS]];
  return [["Sports", VENUE_SPORTS], ["Gym activities", GYM_ACTIVITIES]];
}

export function isAllowed(orgType, sport) {
  return groupsFor(orgType).some(([, names]) => names.includes(sport));
}

// A gym offers "activities", everything else offers "sports".
export function offersLabel(orgType) {
  return orgType === "gym" ? "Activities" : "Sports";
}