
import React, { useState, useMemo } from 'react';
import { GoogleGenAI, GenerateContentResponse } from '@google/genai';
import { Scenario, SessionState, TranscriptionEntry } from './types';
import ScenarioSelector from './components/ScenarioSelector';
import PracticeSession from './components/PracticeSession';
import SessionSummary from './components/SessionSummary';
import { CORE_IDENTITY, SCENARIO_PROMPTS, ANALYSIS_PROMPTS, REALTIME_INTERVENTION_PROMPT, POST_SESSION_SUMMARY_PROMPT } from './constants';

const App: React.FC = () => {
  const [scenario, setScenario] = useState<Scenario>(Scenario.None);
  const [sessionState, setSessionState] = useState<SessionState>(SessionState.NotStarted);
  const [sessionSummary, setSessionSummary] = useState<string>('');

  const handleSelectScenario = (selectedScenario: Scenario) => {
    setScenario(selectedScenario);
    setSessionState(SessionState.InProgress);
  };

  const systemPrompt = useMemo(() => {
    if (scenario === Scenario.None) return '';
    return [
      CORE_IDENTITY,
      SCENARIO_PROMPTS[scenario],
      ANALYSIS_PROMPTS,
      REALTIME_INTERVENTION_PROMPT,
    ].join('\n\n');
  }, [scenario]);
  
  const handleSessionEnd = async (transcript: string) => {
    setSessionState(SessionState.Finished);
    try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
        const fullPrompt = `${POST_SESSION_SUMMARY_PROMPT}\n\nHere is the session transcript for analysis:\n\n${transcript}`;
        const response: GenerateContentResponse = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: fullPrompt,
        });
        setSessionSummary(response.text);
    } catch (error) {
        console.error("Error generating session summary:", error);
        setSessionSummary("Sorry, I was unable to generate a summary for this session.");
    }
  };

  const handleRestart = () => {
    setScenario(Scenario.None);
    setSessionState(SessionState.NotStarted);
    setSessionSummary('');
  };

  const renderContent = () => {
    switch (sessionState) {
      case SessionState.InProgress:
        return <PracticeSession scenario={scenario} systemPrompt={systemPrompt} onSessionEnd={handleSessionEnd} />;
      case SessionState.Finished:
        return <SessionSummary summary={sessionSummary} onRestart={handleRestart} />;
      case SessionState.NotStarted:
      default:
        return <ScenarioSelector onSelectScenario={handleSelectScenario} />;
    }
  };

  return <div className="bg-bg-primary min-h-screen">{renderContent()}</div>;
};

export default App;
