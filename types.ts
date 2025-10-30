
export enum Scenario {
  None = 'None',
  JobInterview = 'Job Interview Practice',
  ConflictResolution = 'Difficult Conversation Practice',
  PublicSpeaking = 'Presentation Delivery Practice',
}

export enum SessionState {
  NotStarted = 'NotStarted',
  InProgress = 'InProgress',
  Finished = 'Finished',
}

export type TranscriptionEntry = {
  speaker: 'user' | 'ai';
  text: string;
};
