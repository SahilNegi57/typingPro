export const topics = [
  "everyday", "morning", "family", "education", "nature", "food", "travel",
  "work", "sports", "shopping", "technology", "reading", "hobbies", "home", "communication",
] as const;

export type Topic = typeof topics[number];
